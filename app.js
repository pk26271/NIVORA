/* NIVORA - app.js */

/* ---------- 2. Helpers ---------- */
let db;
let me = null;
let driveToken = null;
let driveExpiry = 0;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

// Creates an element. Text is added safely, never as HTML.
function el(tag, text = "", props = {}) {
  const node = Object.assign(document.createElement(tag), props);
  node.textContent = text;
  return node;
}

function button(label, action) {
  const node = el("button", label, { type: "button" });
  node.onclick = () => run(action, node);
  return node;
}

// Runs an action and shows any error
async function run(action, node) {
  if (node) node.disabled = true;
  try {
    await action();
  } catch (error) {
    alert(error.message);
  }
  if (node) node.disabled = false;
}

async function must(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

function needLogin() {
  if (!me) {
    location.href = "login.html";
    throw new Error("Please log in first.");
  }
}

// Finds a button in a section by its label and gives it an action
function onButton(section, label, action) {
  const node = $$(`#${section} button`).find((b) => b.textContent.trim() === label);
  if (node) node.onclick = () => run(action, node);
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = el("script", "", { src, onload: resolve });
    script.onerror = () => reject(new Error("Could not load " + src));
    document.head.append(script);
  });
}

/* ---------- 3. Account ---------- */
async function logIn() {
  const [email, password] = $$("#account input");
  await must(db.auth.signInWithPassword({ email: email.value, password: password.value }));
  location.href = "index.html";
}

async function signUp() {
  const [username, email, password, accept] = $$("#account input");
  const name = username.value.trim().toLowerCase();

  if (!/^[a-z0-9_]{3,20}$/.test(name)) throw new Error("Username: 3-20 letters, numbers or _");
  if (password.value.length < 8) throw new Error("Password needs 8+ characters.");
  if (!accept.checked) throw new Error("Please accept the Terms and Privacy Policy.");

  const data = await must(db.auth.signUp({
    email: email.value,
    password: password.value,
    options: { data: { username: name } },
  }));

  if (data.session) location.href = "index.html";
  else alert("Check your email, then log in.");
}

async function loadUser() {
  const { data } = await db.auth.getSession();
  if (!data.session) return;

  const { user } = data.session;
  me = await must(db.from("profiles").select().eq("id", user.id).maybeSingle());

  if (!me) {
    const username = user.user_metadata.username || "user_" + user.id.slice(0, 8);
    me = await must(db.from("profiles").insert({ id: user.id, username }).select().single());
  }

  if ($("#profile")) {
  $("#profile h3").textContent = "@" + me.username;
  $('#profile input[type="text"]').value = me.username;
  $("#profile textarea").value = me.bio || "";
  }
  await Promise.all([showFeed(), showCounts()]);
}

async function logOut() {
  await db.auth.signOut();
  clearCache();
  location.href = "login.html";
}

async function deleteAccount() {
  needLogin();
  if (!confirm("Delete your account and all posts? Drive files will remain.")) return;
  await must(db.rpc("delete_me"));
  await logOut();
}

/* ---------- 4. Google Drive ---------- */
function connectDrive() {
  if (driveToken && Date.now() < driveExpiry) return Promise.resolve(driveToken);

  return new Promise((resolve, reject) => {
    google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: "https://www.googleapis.com/auth/drive.file",
      callback: (result) => {
        if (result.error) return reject(new Error(result.error));
        driveToken = result.access_token;
        driveExpiry = Date.now() + (result.expires_in - 60) * 1000;
        resolve(driveToken);
      },
      error_callback: () => reject(new Error("Google window was closed or blocked.")),
    }).requestAccessToken();
  });
}

async function driveRequest(path, options = {}) {
  const token = await connectDrive();
  const response = await fetch("https://www.googleapis.com/" + path, {
    ...options,
    headers: { Authorization: "Bearer " + token, ...options.headers },
  });
  if (!response.ok) throw new Error("Google Drive error " + response.status);
  return response.status === 204 ? null : response.json();
}

const sendJson = (body) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

async function getFolder() {
  const type = "application/vnd.google-apps.folder";
  const query = encodeURIComponent(`name='NIVORA' and mimeType='${type}' and trashed=false`);
  const { files } = await driveRequest("drive/v3/files?q=" + query);
  if (files.length) return files[0].id;

  const folder = await driveRequest("drive/v3/files", sendJson({ name: "NIVORA", mimeType: type }));
  return folder.id;
}

async function uploadPhoto(file, folderId) {
  const form = new FormData();
  const info = JSON.stringify({ name: file.name, parents: [folderId] });
  form.append("metadata", new Blob([info], { type: "application/json" }));
  form.append("file", file);

  const { id } = await driveRequest("upload/drive/v3/files?uploadType=multipart", {
    method: "POST",
    body: form,
  });
  // Public post photos: anyone with the link can view
  await driveRequest(`drive/v3/files/${id}/permissions`, sendJson({ role: "reader", type: "anyone" }));
  return id;
}

/* ---------- 5. Posts ---------- */
async function publish() {
  needLogin();
  const text = $("#create textarea").value.trim();
  const files = [...$('#create input[type="file"]').files];
  const choice = $("#create select").value;
  const visibility = { "Public": "public", "Followers only": "followers", "Only me": "private" }[choice];

  if (!visibility) throw new Error("Communities are not available yet.");
  if (!text && !files.length) throw new Error("Write something or add a photo.");
  if (files.length && visibility !== "public") throw new Error("Photos need a Public post.");

  const photoIds = [];
  if (files.length) {
    await connectDrive();
    const folderId = await getFolder();
    for (const file of files) photoIds.push(await uploadPhoto(file, folderId));
  }

  const post = await must(db.from("posts").insert({ body: text, visibility }).select().single());
  if (photoIds.length) {
    const rows = photoIds.map((drive_id) => ({ post_id: post.id, drive_id }));
    await must(db.from("post_media").insert(rows));
  }

  clearCache();
  $("#create textarea").value = "";
  $('#create input[type="file"]').value = "";
  await showFeed();
  location.href = "index.html";
}

// Home shows the feed (#feed). Profile shows only your posts (#myfeed).
async function showFeed() {
  const mine = $("#myfeed");
  const box = mine || $("#feed");
  if (!me || !box) return;

  let query = db
    .from("posts")
    .select("*, profiles!posts_user_id_fkey(username, avatar), post_media(drive_id), likes(user_id), comments(body, profiles(username))")
    .order("created_at", { ascending: false })
    .limit(50);

  if (mine) {
    query = query.eq("user_id", me.id);
  } else if ($("#home select").value === "Following") {
    const follows = await must(db.from("follows").select("following").eq("follower", me.id));
    query = query.in("user_id", follows.map((f) => f.following));
  }

  const posts = await must(query);
  if (!box.isConnected) return;
  renderFeed(posts);
  try {
    sessionStorage.setItem(cacheKey(), JSON.stringify({ me, posts }));
  } catch {}
}

/* ----- Cache: shows old posts at once, then refreshes quietly ----- */
const cacheKey = () => "nv-" + ($("#myfeed") ? "mine" : "home-" + $("#home select").value);

// Unchanged posts stay on screen, so nothing blinks
function renderFeed(posts) {
  const mine = $("#myfeed");
  if (mine) return renderGrid(mine, posts, true);

  const box = $("#feed");
  const old = new Map([...box.children].map((card) => [card.dataset.id, card]));
  posts.forEach((post, index) => {
    const json = JSON.stringify(post);
    let card = old.get(String(post.id));
    if (!card || card.dataset.json !== json) {
      card?.remove();
      card = postCard(post, false);
      Object.assign(card.dataset, { id: post.id, json });
    }
    if (box.children[index] !== card) box.insertBefore(card, box.children[index] || null);
  });
  while (box.children.length > posts.length) box.lastChild.remove();
  $("#home .empty").hidden = posts.length > 0;
}

/* ----- 3 column grid and full screen post ----- */
function renderGrid(box, posts, canDelete) {
  const json = JSON.stringify(posts);
  if (box.dataset.json === json) return;
  box.dataset.json = json;
  box.className = "grid";
  box.replaceChildren(...posts.map((post) => {
    const photo = post.post_media[0];
    const tile = el("button", photo ? "" : post.body.slice(0, 60), { type: "button" });
    if (photo) tile.append(el("img", "", { src: `https://drive.google.com/thumbnail?id=${photo.drive_id}&sz=w400`, alt: "Post" }));
    tile.onclick = () => openPost(post, canDelete);
    return tile;
  }));
  if (!posts.length) box.append(el("p", "No posts yet."));
}

function openPost(post, canDelete) {
  const viewer = el("div", "", { className: "viewer" });
  const back = el("button", "‹ Back", { type: "button" });
  back.onclick = () => history.back();
  const card = postCard(post, canDelete);
  viewer.append(back, card);
  document.body.append(viewer);
  history.pushState({}, "", location.href);
  // close after delete
  new MutationObserver((_, watcher) => {
    if (!card.isConnected) { watcher.disconnect(); history.back(); showFeed(); }
  }).observe(viewer, { childList: true });
}

function showCached() {
  if (!$("#feed") && !$("#myfeed")) return;
  if ($("#home .empty")) $("#home .empty").hidden = true;
  try {
    const saved = JSON.parse(sessionStorage.getItem(cacheKey()));
    if (!saved) return;
    me = saved.me;
    renderFeed(saved.posts);
  } catch {}
}

function clearCache() {
  try {
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith("nv-"))
      .forEach((key) => sessionStorage.removeItem(key));
  } catch {}
}

function postCard(post, canDelete) {
  const card = el("fieldset");
  const title = el("legend");
  title.append(userLink(post.profiles.username));
  card.append(title, el("p", post.body));

  for (const photo of post.post_media) {
    const src = `https://drive.google.com/thumbnail?id=${photo.drive_id}&sz=w1000`;
    const image = el("img", "", { src, alt: "Post photo", loading: "lazy" });
    image.onerror = () => image.replaceWith(el("p", "Photo unavailable."));
    card.append(image);
  }

  // Like: only the button changes, the page does not reload
  let liked = post.likes.some((like) => like.user_id === me.id);
  let count = post.likes.length;
  const label = () => `${liked ? "Unlike" : "Like"} (${count})`;
  const likeButton = button(label(), async () => {
    const likes = db.from("likes");
    await must(liked
      ? likes.delete().match({ post_id: post.id, user_id: me.id })
      : likes.insert({ post_id: post.id }));
    liked = !liked;
    count += liked ? 1 : -1;
    likeButton.textContent = label();
  });
  card.append(likeButton);

  if (post.user_id !== me.id) {
    card.append(button("Report", async () => {
      const reason = prompt("Why are you reporting this?");
      if (!reason) return;
      await must(db.from("reports").insert({ post_id: post.id, reason }));
      alert("Report sent.");
    }));
  }

  if (canDelete) {
    card.append(button("Delete", async () => {
      if (!confirm("Delete this post and its Drive photos?")) return;
      for (const photo of post.post_media) {
        await driveRequest("drive/v3/files/" + photo.drive_id, { method: "DELETE" })
          .catch((error) => {
            if (!error.message.endsWith("404")) throw error;
          });
      }
      await must(db.from("posts").delete().eq("id", post.id));
      card.remove();
      clearCache();
      await showCounts();
    }));
  }

  const comments = el("div");
  for (const c of post.comments) comments.append(el("p", `@${c.profiles.username}: ${c.body}`));

  const input = el("input", "", { type: "text", placeholder: "Comment", maxLength: 500 });
  card.append(comments, input, button("Add comment", async () => {
    const body = input.value.trim();
    if (!body) return;
    await must(db.from("comments").insert({ post_id: post.id, body }));
    comments.append(el("p", `@${me.username}: ${body}`));
    input.value = "";
  }));
  styleCard(card, post);
  return card;
}

/* ---------- 6. Explore and profile ---------- */
async function search() {
  needLogin();
  const term = $("#explore input").value.toLowerCase().replace(/[^a-z0-9_]/g, "");
  const users = await must(db.from("profiles").select().neq("id", me.id).ilike("username", `%${term}%`).limit(20));
  const follows = await must(db.from("follows").select("following").eq("follower", me.id));

  const cards = users.map((user) => {
    const card = el("fieldset");
    const following = follows.some((f) => f.following === user.id);
    const title = el("legend");
    title.append(userLink(user.username));
    title.prepend(userPhoto(user));
    card.append(title, el("p", user.bio));
    card.append(button(following ? "Unfollow" : "Follow", async () => {
      await must(following
        ? db.from("follows").delete().match({ follower: me.id, following: user.id })
        : follow(user.id));
      await search();
      await showCounts();
    }));
    card.append(button("Block", async () => {
      await must(db.from("follows").delete().match({ follower: me.id, following: user.id }));
      await must(db.from("blocks").insert({ blocked: user.id }));
      await search();
    }));
    return card;
  });

  if (!$("#results")) return;
  $("#results").replaceChildren(...cards);
  $("#explore .empty").hidden = cards.length > 0;
}

async function showCounts() {
  if (!$("#profile")) return;
  const count = async (table, column) => {
    const result = await db.from(table).select("*", { count: "exact", head: true }).eq(column, me.id);
    return result.count || 0;
  };
  const followers = await count("follows", "following");
  const following = await count("follows", "follower");
  const posts = await count("posts", "user_id");
  const line = $("#profile h3 + p");
  if (line) showStats(line, posts, followers, following);
}

async function saveProfile() {
  needLogin();
  const username = $('#profile input[type="text"]').value.trim().toLowerCase();
  const bio = $("#profile textarea").value;
  await must(db.from("profiles").update({ username, bio }).eq("id", me.id));
  await loadUser();
  alert("Profile saved.");
}

async function sendReport() {
  needLogin();
  const reason = $("#privacy textarea").value.trim();
  if (!reason) throw new Error("Write the reason first.");
  await must(db.from("reports").insert({ reason }));
  $("#privacy textarea").value = "";
  alert("Report sent.");
}

async function exportData() {
  needLogin();
  const data = { profile: me };
  const tables = { posts: "user_id", comments: "user_id", likes: "user_id", follows: "follower", blocks: "blocker" };
  for (const [table, column] of Object.entries(tables)) {
    data[table] = await must(db.from(table).select().eq(column, me.id));
  }
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)]));
  el("a", "", { href: url, download: "nivora-data.json" }).click();
}

/* ---------- 7. Start ---------- */
async function initPage() {
  $("#home select")?.closest("section").append(el("div", "", { id: "feed" }));
  $("#explore .empty")?.before(el("div", "", { id: "results" }));

  // "Your posts" list on the profile page
  const heading = $$("#profile h3").find((h) => h.textContent.trim() === "Your posts");
  if (heading) {
    heading.nextElementSibling.remove();
    heading.after(el("div", "Loading...", { id: "myfeed" }));
  }

  // Dark theme on every page
  let isDark = false;
  try { isDark = localStorage.getItem("dark") !== "0"; } catch {}
  document.documentElement.classList.toggle("dark", isDark);
  const dark = $("#dark");
  if (dark) {
    dark.checked = isDark;
    dark.onchange = () => {
      document.documentElement.classList.toggle("dark", dark.checked);
      try { localStorage.setItem("dark", dark.checked ? "1" : "0"); } catch {}
    };
  }

  showCached(); // before any network request

  if (!db) {
    await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js");
    loadScript("https://accounts.google.com/gsi/client").catch(() => {}); // loads in background
    db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }

  onButton("account", "Log in", logIn);
  onButton("account", "Create account", signUp);
  onButton("create", "Publish", publish);
  onButton("explore", "Search", search);
  onButton("profile", "Save profile", saveProfile);
  onButton("drive", "Connect Google Drive", async () => {
    await connectDrive();
    alert("Drive connected.");
  });
  onButton("drive", "Disconnect", () => {
    if (!driveToken) throw new Error("Drive is not connected in this session.");
    if (!confirm("Disconnect Drive? Some photos may stop showing. Files are not deleted.")) return;
    google.accounts.oauth2.revoke(driveToken);
    driveToken = null;
  });
  onButton("drive", "Retry media", showFeed);
  onButton("privacy", "Export my data", exportData);
  onButton("privacy", "Log out", logOut);
  onButton("privacy", "Delete account", deleteAccount);
  onButton("privacy", "Send report", sendReport);
  if ($("#home select")) $("#home select").onchange = () => run(showFeed);
  $$("#home option").filter((o) => o.text === "Community").forEach((o) => (o.disabled = true));

  // Features that are not built yet are switched off
  $$('#communities :is(input, textarea, select, button), #profile input[type="file"]')
    .forEach((node) => (node.disabled = true));
  $$("#drive button, #privacy button")
    .filter((b) => ["Delete NIVORA files", "Save settings"].includes(b.textContent.trim()))
    .forEach((node) => (node.disabled = true));

  // Send people to the right page
  const { data } = await db.auth.getSession();
  const onAuthPage = document.body.classList.contains("auth");
  if (!data.session && !onAuthPage && !document.body.classList.contains("legal")) {
    return location.replace("login.html");
  }
  if (data.session && onAuthPage) return location.replace("index.html");

  await loadUser();
  await social();
  if ($("#create")) {
    if (!window.openStudio) await loadScript("editor.js");
    openStudio();
  }
  layout();

  if ($("#explore")) {
    let timer;
    $("#explore input").oninput = () => {
      clearTimeout(timer);
      timer = setTimeout(() => run(search), 300);
    };
    const name = new URLSearchParams(location.search).get("u");
    if (name) await showUser(name);
  }
}

/* ---------- Layout helpers ---------- */
function showStats(line, posts, followers, following) {
  line.className = "stats";
  line.replaceChildren(...[[posts, "Posts"], [followers, "Followers"], [following, "Following"]].map(([n, text]) => {
    const item = el("span", text);
    item.prepend(el("b", n));
    return item;
  }));
}

function styleCard(card, post) {
  card.className = "post";
  const head = el("div", "", { className: "person" });
  const time = el("small", new Date(post.created_at).toLocaleDateString([], { day: "numeric", month: "short" }));
  head.append(userPhoto(post.profiles), userLink(post.profiles.username), time);
  card.querySelector("legend").replaceWith(head);

  const buttons = [...card.querySelectorAll(":scope > button")];
  const [like, ...others] = buttons.slice(0, -1);
  const add = buttons.at(-1);
  const input = card.querySelector(":scope > input");
  const comments = card.querySelector(":scope > div:not(.person)");

  const heart = () => {
    const liked = like.textContent.startsWith("Unlike") || like.textContent.startsWith("♥");
    const count = like.textContent.match(/\d+/)?.[0] || 0;
    const text = (liked ? "♥ " : "♡ ") + count;
    if (like.textContent !== text) like.textContent = text;
  };
  new MutationObserver(heart).observe(like, { childList: true });
  heart();

  const panel = el("div", "", { hidden: true });
  panel.append(comments, input, add);
  const talk = el("button", "💬 " + post.comments.length, { type: "button" });
  talk.onclick = () => (panel.hidden = !panel.hidden);

  const actions = el("div", "", { className: "actions" });
  actions.append(like, talk, ...others);
  card.append(actions, panel);
}

function fold(title, nodes) {
  const box = el("details");
  box.append(el("summary", title), ...nodes);
  return box;
}

// Arranges each screen like the design
function layout() {
  const bar = $(".bar");
  if (bar && document.body.classList.contains("index") && !bar.querySelector(".quick")) {
    const quick = el("span", "", { className: "quick" });
    quick.append(el("a", "🔍", { href: "explore.html" }), el("a", "🔔", { href: "profile.html" }));
    bar.lastElementChild.replaceWith(quick);
  }

  $$("#account input:not([type=checkbox])").forEach((input) => {
    input.placeholder ||= input.parentElement.textContent.trim();
  });

  const profile = $("#profile");
  if (profile && !profile.querySelector("details") && me) {
    const counts = profile.querySelector("h3 + p");
    const posts = $$("#profile h3").find((h) => h.textContent.trim() === "Your posts");
    const form = [];
    for (let node = counts.nextElementSibling; node && node !== posts; node = node.nextElementSibling) form.push(node);
    counts.after(el("p", me.bio || "", { className: "bio" }), fold("Edit Profile", form));
    if (!me.avatar) profile.querySelector("h3").before(userPhoto(me));
  }

  const privacy = $("#privacy");
  if (privacy && !privacy.querySelector("details")) {
    const nodes = [...privacy.children].filter((n) => n.tagName !== "H2");
    const from = (text) => nodes.findIndex((n) => n.textContent.trim() === text);
    const blocked = from("Blocked users");
    const report = from("Report a problem");
    if (blocked > 0 && report > blocked) {
      privacy.append(
        fold("Privacy & Security", nodes.slice(0, blocked)),
        fold("Blocked Users", nodes.slice(blocked, blocked + 2)),
        fold("Help & Support", nodes.slice(report, report + 3)),
        ...nodes.slice(report + 3));
    }
  }
  for (const id of ["drive", "terms", "policy", "grievance"]) {
    const section = $("#" + id);
    if (!section || section.querySelector("details")) continue;
    const heading = section.querySelector("h2");
    const box = fold(heading.textContent.trim(), [...section.children].filter((n) => n !== heading));
    box.open = location.hash === "#" + id;
    heading.replaceWith(box);
  }
}

/* ---------- 8. Change screens without reloading ---------- */
const pageCache = new Map();
let currentPath = location.pathname + location.search;
let latest = 0;

const views = new Map();
async function go(url, push = true) {
  if (/(index|profile)\.html$/.test(currentPath)) {
    views.set(currentPath, { y: window.scrollY, cls: document.body.className,
      nodes: [...document.querySelectorAll("body > header, body > main, body > nav")] });
  }
  const target = new URL(url, location.href);
  const ticket = ++latest;

  const saved = views.get(target.pathname + target.search);
  if (saved) {
    if (push) history.pushState({}, "", target.href);
    currentPath = target.pathname + target.search;
    document.body.className = saved.cls;
    document.querySelectorAll("body > header, body > main, body > nav").forEach((n) => n.remove());
    document.body.prepend(...saved.nodes);
    window.scrollTo(0, saved.y);
    await Promise.all([showFeed(), showCounts()]);
    return;
  }

  if (!pageCache.has(target.pathname)) {
    const response = await fetch(target.pathname);
    if (!response.ok) return location.assign(target.href);
    pageCache.set(target.pathname, await response.text());
  }
  if (ticket !== latest) return; // a newer tap won

  const doc = new DOMParser().parseFromString(pageCache.get(target.pathname), "text/html");
  if (push) history.pushState({}, "", target.href);
  currentPath = target.pathname + target.search;
  document.title = doc.title;
  document.body.className = doc.body.className;
  document.body.replaceChildren(...doc.querySelectorAll("body > header, body > main, body > nav"));
  window.scrollTo(0, 0);
  await initPage();
}

document.addEventListener("click", (event) => {
  const link = event.target.closest("a[href]");
  if (!link) return;
  const url = new URL(link.href);
  // login, signup and legal pages load normally
  if (url.origin !== location.origin || !url.pathname.endsWith(".html")) return;
  if (/(login|signup|legal)\.html$/.test(url.pathname)) return;
  if (document.body.matches(".auth, .legal")) return;
  event.preventDefault();
  run(() => go(url.href));
});

window.addEventListener("popstate", () => {
  document.querySelector(".viewer")?.remove();
  if (currentPath !== location.pathname + location.search) run(() => go(location.href, false));
});

/* ---------- 9. Another user's profile ---------- */
const userLink = (name) => el("a", "@" + name, { href: "explore.html?u=" + encodeURIComponent(name) });

async function showUser(name) {
  const box = $("#results");
  const user = await must(db.from("profiles").select().eq("username", name).maybeSingle());
  $("#explore .empty").hidden = true;
  if (!user) return box.replaceChildren(el("p", "User not found."));

  const [followers, following, followRows, posts] = await Promise.all([
    must(db.from("follows").select("follower").eq("following", user.id)),
    must(db.from("follows").select("following").eq("follower", user.id)),
    must(db.from("follows").select("following").match({ follower: me.id, following: user.id })),
    must(db.from("posts")
      .select("*, profiles!posts_user_id_fkey(username, avatar), post_media(drive_id), likes(user_id), comments(body, profiles(username))")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50)),
  ]);

  const card = el("fieldset");
  card.append(el("h2", "@" + user.username), el("p", user.bio));
  

  if (user.id !== me.id) {
    const isFollowing = followRows.length > 0;
    card.append(button(isFollowing ? "Unfollow" : "Follow", async () => {
      await must(isFollowing
        ? db.from("follows").delete().match({ follower: me.id, following: user.id })
        : follow(user.id));
      clearCache();
      await showUser(name);
    }));
  }

  if (user.avatar) card.prepend(avatar(user.avatar));
  if (user.id !== me.id) {
    card.append(el("a", "Message", { className: "cta", href: "messages.html?to=" + user.username }));
  }

  const stats = el("p");
  showStats(stats, posts.length, followers.length, following.length);
  card.append(stats);

  // Followers and following lists
  const list = el("div");
  const showList = async (ids) => {
    const people = await must(db.from("profiles").select("username").in("id", ids));
    list.replaceChildren(...people.map((p) => {
      const row = el("p");
      row.append(userLink(p.username));
      return row;
    }));
  };
  card.append(
    button("Followers", () => showList(followers.map((f) => f.follower))),
    button("Following", () => showList(following.map((f) => f.following))),
    list
  );

  if (!box.isConnected) return;
  const grid = el("div");
  renderGrid(grid, posts, false);
  box.replaceChildren(card, grid);
}

/* ---------- 10. Follow requests, notifications, photo, password ---------- */
async function follow(userId) {
  const target = await must(db.from("profiles").select("is_private").eq("id", userId).single());
  if (!target.is_private) return must(db.from("follows").insert({ following: userId }));
  await must(db.from("follow_requests").upsert(
    { requester: me.id, target: userId }, { ignoreDuplicates: true }));
  alert("Follow request sent.");
}

function avatar(data) {
  const image = el("img", "", { src: data, alt: "Profile photo" });
  image.style.cssText = "width:72px;height:72px;border-radius:50%;object-fit:cover";
  return image;
}

// Makes the photo small (128px) before saving it
async function saveAvatar(file) {
  const picture = await createImageBitmap(file);
  const canvas = el("canvas", "", { width: 128, height: 128 });
  const side = Math.min(picture.width, picture.height);
  canvas.getContext("2d").drawImage(picture,
    (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, 128, 128);
  me.avatar = canvas.toDataURL("image/jpeg", 0.8);
  await must(db.from("profiles").update({ avatar: me.avatar }).eq("id", me.id));
  alert("Photo saved.");
}

async function showActivity() {
  const heading = $$("#profile h3").find((h) => h.textContent.trim() === "Notifications");
  if (!heading) return;
  const box = heading.nextElementSibling;
  const requests = await must(db.from("follow_requests").select("requester").eq("target", me.id));
  const notes = await must(db.from("notifications")
    .select("kind, actor").eq("user_id", me.id).order("id", { ascending: false }).limit(20));
  const ids = [...requests.map((r) => r.requester), ...notes.map((n) => n.actor)];
  const people = await must(db.from("profiles").select("id, username").in("id", ids));
  const name = (id) => people.find((p) => p.id === id)?.username || "someone";
  const words = { likes: "liked your post", comments: "commented on your post",
    follows: "started following you", follow_requests: "asked to follow you" };

  const rows = requests.map((r) => {
    const row = el("p");
    row.append(userLink(name(r.requester)), " wants to follow you ",
      button("Accept", async () => {
        await must(db.rpc("accept_request", { r: r.requester }));
        await showActivity();
      }),
      button("Reject", async () => {
        await must(db.from("follow_requests").delete().match({ requester: r.requester, target: me.id }));
        await showActivity();
      }));
    return row;
  });
  for (const n of notes) {
    const row = el("p");
    row.append(userLink(name(n.actor)), " " + words[n.kind]);
    rows.push(row);
  }
  box.replaceWith(el("div"));
  heading.nextElementSibling.replaceChildren(...(rows.length ? rows : [el("p", "No notifications yet.")]));
}

/* ---------- 11. Encrypted messages ---------- */
// Private key stays in this browser (IndexedDB) and cannot be exported.
function keyStore(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("nivora", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("keys");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const request = action(open.result.transaction("keys", mode).objectStore("keys"));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    };
  });
}

async function myKey() {
  let pair = await keyStore("readonly", (s) => s.get(me.id));
  if (!pair) {
    pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveKey"]);
    await keyStore("readwrite", (s) => s.put(pair, me.id));
  }
  const publicKey = await crypto.subtle.exportKey("jwk", pair.publicKey);
  if (me.public_key?.x !== publicKey.x) {
    await must(db.from("profiles").update({ public_key: publicKey }).eq("id", me.id));
    me.public_key = publicKey;
  }
  return pair.privateKey;
}

const toText = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer)));
const toBytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function showChat() {
  const section = $("#messages");
  if (!section) return;
  const mine = await myKey();
  const name = new URLSearchParams(location.search).get("to");
  const box = el("div");
  section.querySelector(".empty")?.remove();
  section.append(box);

  if (!name) {
    const rows = await must(db.from("follows").select("following").eq("follower", me.id));
    const people = await must(db.from("profiles").select("username, avatar").in("id", rows.map((r) => r.following)));
    box.replaceChildren(...people.map((p) => {
      const row = el("a", "", { className: "person card", href: "messages.html?to=" + p.username });
      row.append(userPhoto(p), el("b", "@" + p.username));
      return row;
    }));
    if (!people.length) box.append(el("p", "Follow someone, or open a profile and tap Message."));
    return;
  }

  const other = await must(db.from("profiles").select().eq("username", name).maybeSingle());
  if (!other?.public_key) return box.append(el("p", "This user must open Messages once before you can chat."));

  const theirs = await crypto.subtle.importKey("jwk", other.public_key,
    { name: "ECDH", namedCurve: "P-256" }, false, []);
  const key = await crypto.subtle.deriveKey({ name: "ECDH", public: theirs }, mine,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);

  const list = el("div");
  const input = el("input", "", { type: "text", placeholder: "Message", maxLength: 1000 });
  const timer = el("select");
  timer.append(new Option("Do not disappear", 0), new Option("1 hour", 1), new Option("1 day", 24));
  let shown = "";

  async function refresh() {
    const rows = await must(db.from("messages").select()
      .or(`and(sender.eq.${me.id},receiver.eq.${other.id}),and(sender.eq.${other.id},receiver.eq.${me.id})`)
      .order("id", { ascending: false }).limit(50));
    const ids = rows.map((m) => m.id).join();
    if (ids === shown) return;
    shown = ids;
    const lines = await Promise.all(rows.reverse().map(async (m) => {
      let text = "(cannot decrypt on this device)";
      try {
        const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: toBytes(m.iv) }, key, toBytes(m.body));
        text = new TextDecoder().decode(plain);
      } catch {}
      const bubble = el("p", text, { className: m.sender === me.id ? "msg mine" : "msg" });
      bubble.append(el("small", new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })));
      return bubble;
    }));
    list.replaceChildren(...lines);
    window.scrollTo(0, document.body.scrollHeight);
  }

  const head = el("div", "", { className: "person" });
  head.append(el("a", "‹", { className: "back", href: "messages.html" }), userPhoto(other), userLink(other.username));
  const composer = el("div", "", { className: "composer" });
  const send = button("Send", async () => {
    const text = input.value.trim();
    if (!text) return;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const secret = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text));
    const hours = Number(timer.value);
    await must(db.from("messages").insert({
      receiver: other.id, iv: toText(iv), body: toText(secret),
      expires_at: hours ? new Date(Date.now() + hours * 3600000).toISOString() : null,
    }));
    input.value = "";
    await refresh();
  });
  composer.append(timer, input, send);
  input.onkeydown = (event) => { if (event.key === "Enter") send.click(); };
  list.className = "chat";
  box.append(head, list, composer);

  await refresh();
  const poll = setInterval(() => {
    if (!box.isConnected) return clearInterval(poll);
    refresh().catch(() => {});
  }, 4000);
}

/* ---------- 13. Communities ---------- */
const field = (type, placeholder) => el("input", "", { type, placeholder });

async function showCommunities() {
  const section = $("#communities");
  if (!section) return;
  const id = Number(new URLSearchParams(location.search).get("c"));
  const box = el("div");
  section.replaceChildren(el("h2", "Communities"), box);
  const redraw = () => showCommunities();

  // List and create
  if (!id) {
    const all = await must(db.from("communities").select().order("id", { ascending: false }).limit(50));
    const name = field("text", "Community name");
    const about = field("text", "About");
    const type = el("select");
    type.append(new Option("Public", ""), new Option("Private", "1"));
    box.append(name, about, type, button("Create community", async () => {
      await must(db.from("communities").insert(
        { name: name.value.trim(), about: about.value, is_private: Boolean(type.value) }));
      await redraw();
    }));
    for (const c of all) {
      const row = el("p");
      row.append(el("a", c.name + (c.is_private ? " (private)" : ""), { href: "settings.html?c=" + c.id }));
      box.append(row);
    }
    return;
  }

  // One community
  const c = await must(db.from("communities").select().eq("id", id).single());
  const members = await must(db.from("community_members")
    .select("user_id, role, approved, profiles(username)").eq("community_id", id));
  const mine = members.find((m) => m.user_id === me.id);
  const role = mine?.approved ? mine.role : null;
  const row = { community_id: id };
  box.append(el("h3", c.name), el("p", c.about), el("a", "All communities", { href: "settings.html?c=0" }));

  if (!mine) {
    box.append(button(c.is_private ? "Request to join" : "Join", async () => {
      await must(db.from("community_members").insert({ ...row, approved: !c.is_private }));
      await redraw();
    }));
  } else if (mine.role !== "admin") {
    box.append(button(mine.approved ? "Leave" : "Cancel request", async () => {
      await must(db.from("community_members").delete().match({ ...row, user_id: me.id }));
      await redraw();
    }));
  }

  // Admins and moderators manage members
  if (role === "admin" || role === "moderator") {
    for (const m of members) {
      if (m.user_id === me.id || m.role === "admin") continue;
      if (role === "moderator" && m.role !== "member") continue;
      const line = el("p");
      const change = (values) => async () => {
        await must(db.from("community_members").update(values).match({ ...row, user_id: m.user_id }));
        await redraw();
      };
      line.append(userLink(m.profiles.username), ` (${m.approved ? m.role : "wants to join"}) `);
      if (!m.approved) line.append(button("Approve", change({ approved: true })));
      else if (role === "admin") {
        const next = m.role === "member" ? "moderator" : "member";
        line.append(button("Make " + next, change({ role: next })));
      }
      line.append(button("Remove", async () => {
        await must(db.from("community_members").delete().match({ ...row, user_id: m.user_id }));
        await redraw();
      }));
      box.append(line);
    }
  }

  if (role) {
    const text = field("text", "Start a discussion");
    box.append(text, button("Post", async () => {
      await must(db.from("community_posts").insert({ ...row, body: text.value.trim() }));
      await redraw();
    }));
  }

  const posts = await must(db.from("community_posts").select("*, profiles(username)")
    .eq("community_id", id).order("id", { ascending: false }).limit(50));
  for (const p of posts) {
    const card = el("fieldset");
    card.append(userLink(p.profiles.username), el("p", p.body));
    if (p.user_id === me.id || role === "admin" || role === "moderator") {
      card.append(button("Delete", async () => {
        await must(db.from("community_posts").delete().eq("id", p.id));
        await redraw();
      }));
    }
    box.append(card);
  }
}

/* ---------- 14. Admin panel (Grievance Officer) ---------- */
async function showAdmin() {
  const section = $("#privacy");
  if (!section || !(await must(db.rpc("is_admin")))) return;
  const box = el("div");
  section.prepend(box);

  async function load() {
    const reports = await must(db.from("reports").select("id, reason, post_id, created_at, posts(body)")
      .eq("resolved", false).order("id").limit(50));
    box.replaceChildren(el("h3", `Open reports (${reports.length})`));
    for (const r of reports) {
      const card = el("fieldset");
      card.append(el("p", new Date(r.created_at).toLocaleString()), el("p", "Reason: " + r.reason),
        el("p", r.posts ? "Post: " + r.posts.body : "No post attached"));
      if (r.posts) {
        card.append(button("Remove post", async () => {
          if (!confirm("Remove this post?")) return;
          await must(db.from("posts").delete().eq("id", r.post_id));
          await load();
        }));
      }
      card.append(button("Mark resolved", async () => {
        await must(db.from("reports").update({ resolved: true }).eq("id", r.id));
        await load();
      }));
      box.append(card);
    }
  }
  await load();
}

/* ---------- 12. Connect the new features to the screens ---------- */
async function social() {
  if ($("#account")) {
    $("#account").append(button("Forgot password?", async () => {
      const email = $('#account input[type="email"]').value.trim();
      if (!email) throw new Error("Type your email first.");
      await must(db.auth.resetPasswordForEmail(email,
        { redirectTo: new URL("settings.html", location.href).href }));
      alert("Check your email for the reset link.");
    }));
  }
  if (!me) return;
  await myKey();

  if ($("#profile")) {
    const photo = $('#profile input[type="file"]');
    photo.disabled = false;
    photo.onchange = () => run(() => saveAvatar(photo.files[0]));
    if (me.avatar) $("#profile h3").before(avatar(me.avatar));
    await showActivity();
  }

  if ($("#privacy")) {
    const visibility = $("#privacy select");
    visibility.selectedIndex = me.is_private ? 1 : 0;
    const save = $$("#privacy button").find((b) => b.textContent.trim() === "Save settings");
    save.disabled = false;
    save.onclick = () => run(async () => {
      me.is_private = visibility.selectedIndex === 1;
      await must(db.from("profiles").update({ is_private: me.is_private }).eq("id", me.id));
      clearCache();
      alert("Saved.");
    }, save);
    const password = el("input", "", { type: "password", placeholder: "New password (8+ characters)" });
    $("#privacy").append(password, button("Change password", async () => {
      if (password.value.length < 8) throw new Error("Password needs 8+ characters.");
      await must(db.auth.updateUser({ password: password.value }));
      password.value = "";
      alert("Password changed.");
    }));
  }

  if ($("#privacy")) await showBlocked();
  await showChat();
  try {
    await showCommunities();
    await showAdmin();
  } catch (error) {
    console.warn("Run update3.sql to use step 4.", error.message);
  }
  $("#explore h2")?.after(el("a", "Communities", { className: "cta", href: "settings.html?c=0" }));
}

/* ---------- 15. Photo in search, auto refresh, install ---------- */
function userPhoto(user) {
  const image = el("img", "", { src: user.avatar || "icon-192.png", alt: "" });
  image.style.cssText = "width:36px;height:36px;border-radius:50%;margin:0 8px 0 0;vertical-align:middle";
  return image;
}

// New posts from others appear without reopening the app
const refreshFeed = () => {
  const typing = document.activeElement?.matches("input, textarea");
  if (me && db && !document.hidden && !typing && $("#feed")) showFeed().catch(() => {});
};
setInterval(refreshFeed, 15000);
document.addEventListener("visibilitychange", refreshFeed);

document.head.append(
  el("link", "", { rel: "manifest", href: "manifest.json" }),
  el("link", "", { rel: "icon", href: "icon-192.png" })
);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

/* ---------- 16. Unblock and small toast messages ---------- */
async function showBlocked() {
  const heading = $$("#privacy h3").find((h) => h.textContent.trim() === "Blocked users");
  if (!heading) return;
  const box = heading.nextElementSibling;
  const rows = await must(db.from("blocks").select("blocked").eq("blocker", me.id));
  const people = await must(db.from("profiles").select("id, username").in("id", rows.map((r) => r.blocked)));
  box.replaceChildren(...people.map((p) => {
    const row = el("span", "@" + p.username + " ");
    row.append(button("Unblock", async () => {
      await must(db.from("blocks").delete().match({ blocker: me.id, blocked: p.id }));
      clearCache();
      await showBlocked();
    }));
    return row;
  }));
  if (!people.length) box.textContent = "Nobody is blocked.";
}

window.alert = (message) => {
  const text = String(message).includes('table "messages"')
    ? "Message not sent. One of you may have blocked the other."
    : message;
  const toast = el("div", text, { className: "toast" });
  document.body.append(toast);
  setTimeout(() => toast.remove(), 3500);
};

run(initPage);
