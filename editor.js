/* NIVORA editor.js - camera, gallery, editing, share */
const LOOKS = { Normal: "", Clarendon: "contrast(1.2) saturate(1.35)", Gingham: "brightness(1.05) sepia(.15)",
  Moon: "grayscale(1) contrast(1.1)", Lark: "brightness(1.1) saturate(1.15)", Reyes: "sepia(.25) brightness(1.1) contrast(.85)",
  Juno: "saturate(1.6) contrast(1.1)", Slumber: "saturate(.65) brightness(1.05) sepia(.2)", Crema: "sepia(.2) saturate(.9)",
  Ludwig: "brightness(1.05) contrast(1.15)", Aden: "hue-rotate(-20deg) saturate(.85) brightness(1.15)",
  Perpetua: "brightness(1.05) hue-rotate(10deg)", Amaro: "brightness(1.15) saturate(1.3)", Valencia: "sepia(.15) contrast(1.08)",
  Inkwell: "grayscale(1) brightness(1.1)", Willow: "grayscale(.6) brightness(1.1)", Vintage: "sepia(.55) contrast(.9)",
  Cool: "hue-rotate(15deg) saturate(1.1)", Pop: "saturate(2)", Noir: "grayscale(1) contrast(1.5)", Dream: "brightness(1.15) blur(1px)" };

// name: [min, max, start]
const SLIDERS = { Brightness: [50, 150, 100], Contrast: [50, 150, 100], Saturation: [0, 200, 100], Hue: [-180, 180, 0],
  Sepia: [0, 100, 0], Grayscale: [0, 100, 0], Invert: [0, 100, 0], Blur: [0, 10, 0], Warmth: [-100, 100, 0],
  Tint: [-100, 100, 0], Fade: [0, 100, 0], Vignette: [0, 100, 0], Grain: [0, 100, 0], Exposure: [-100, 100, 0],
  Zoom: [100, 300, 100], Straighten: [-45, 45, 0], "Move X": [-100, 100, 0], "Move Y": [-100, 100, 0] };

const RATIOS = { Original: 0, "1:1": 1, "4:5": 0.8, "5:4": 1.25, "3:4": 0.75, "4:3": 4 / 3, "16:9": 16 / 9, "9:16": 9 / 16 };

function openStudio() {
  const section = $("#create");
  const box = el("div", "", { className: "studio" });
  section.replaceChildren(box);
  let photo, edit, stream;

  const freshEdit = () => ({ look: "Normal", ratio: 0, turn: 0, flipX: 1, flipY: 1, frame: "", items: [],
    pen: false, color: "#ffffff", values: Object.fromEntries(Object.entries(SLIDERS).map(([k, v]) => [k, v[2]])) });
  const stopCamera = () => stream?.getTracks().forEach((t) => t.stop());
  const chips = (names, action) => {
    const row = el("div", "", { className: "chips" });
    row.append(...names.map((n) => button(n, () => action(n))));
    return row;
  };

  /* ----- 1. Choose ----- */
  function choose() {
    stopCamera();
    const file = el("input", "", { type: "file", accept: "image/*", hidden: true });
    file.onchange = () => file.files[0] && run(() => load(file.files[0]));
    box.replaceChildren(el("h2", "New post"), file,
      button("📷 Camera", () => camera("environment")),
      button("🖼️ Gallery", () => file.click()),
      button("✍️ Text only", () => details(null)));
  }

  async function load(blob) {
    photo = await createImageBitmap(blob);
    edit = freshEdit();
    editor();
  }

  /* ----- 2. Camera with live filters ----- */
  async function camera(facing) {
    stopCamera();
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 } } });
    if (!box.isConnected) return stopCamera();
    const video = el("video", "", { autoplay: true, muted: true, playsInline: true, srcObject: stream });
    let look = "Normal";
    box.replaceChildren(button("‹ Back", choose), video,
      chips(Object.keys(LOOKS), (n) => { look = n; video.style.filter = LOOKS[n]; }),
      button("⟳ Flip camera", () => camera(facing === "user" ? "environment" : "user")),
      button("⬤ Capture", async () => {
        const shot = el("canvas", "", { width: video.videoWidth, height: video.videoHeight });
        shot.getContext("2d").drawImage(video, 0, 0);
        stopCamera();
        photo = await createImageBitmap(shot);
        edit = freshEdit();
        edit.look = look;
        editor();
      }));
    const watch = setInterval(() => {
      if (!video.isConnected) { clearInterval(watch); video.srcObject.getTracks().forEach((t) => t.stop()); }
    }, 500);
  }

  /* ----- 3. Editor ----- */
  const canvas = el("canvas");

  function draw() {
    const v = edit.values;
    const sideways = edit.turn % 180 !== 0;
    const ratio = edit.ratio || (sideways ? photo.height / photo.width : photo.width / photo.height);
    const w = ratio >= 1 ? 1080 : Math.round(1080 * ratio);
    const h = Math.round(w / ratio);
    Object.assign(canvas, { width: w, height: h });
    const c = canvas.getContext("2d");

    c.save();
    c.filter = `${LOOKS[edit.look]} brightness(${v.Brightness + v.Exposure / 2}%) contrast(${v.Contrast}%) ` +
      `saturate(${v.Saturation}%) hue-rotate(${v.Hue}deg) sepia(${v.Sepia}%) grayscale(${v.Grayscale}%) ` +
      `invert(${v.Invert}%) blur(${v.Blur}px)`;
    c.translate(w / 2 + (v["Move X"] / 200) * w, h / 2 + (v["Move Y"] / 200) * h);
    c.rotate(((edit.turn + v.Straighten) * Math.PI) / 180);
    const scale = Math.max(w / (sideways ? photo.height : photo.width), h / (sideways ? photo.width : photo.height)) * v.Zoom / 100;
    c.scale(scale * edit.flipX, scale * edit.flipY);
    c.drawImage(photo, -photo.width / 2, -photo.height / 2);
    c.restore();

    const paint = (style, alpha, mode = "source-over") => {
      c.save();
      Object.assign(c, { fillStyle: style, globalAlpha: alpha, globalCompositeOperation: mode });
      c.fillRect(0, 0, w, h);
      c.restore();
    };
    if (v.Warmth) paint(v.Warmth > 0 ? "#ff8a00" : "#0077ff", Math.abs(v.Warmth) / 150, "soft-light");
    if (v.Tint) paint(v.Tint > 0 ? "#ff00aa" : "#00cc66", Math.abs(v.Tint) / 200, "soft-light");
    if (v.Fade) paint("#ffffff", v.Fade / 250);
    if (v.Vignette) {
      const shade = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) / 4, w / 2, h / 2, Math.max(w, h) * 0.7);
      shade.addColorStop(0, "transparent");
      shade.addColorStop(1, "black");
      paint(shade, v.Vignette / 100);
    }
    for (let i = 0; i < v.Grain * 120; i++) {
      c.fillStyle = i % 2 ? "rgba(255,255,255,.25)" : "rgba(0,0,0,.25)";
      c.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    if (edit.frame) {
      c.strokeStyle = edit.frame;
      c.lineWidth = w * 0.07;
      c.strokeRect(0, 0, w, h);
    }
    for (const item of edit.items) {
      c.fillStyle = c.strokeStyle = item.color;
      if (item.line) {
        Object.assign(c, { lineWidth: 10, lineCap: "round", lineJoin: "round" });
        c.beginPath();
        item.line.forEach(([x, y]) => c.lineTo(x, y));
        c.stroke();
      } else {
        c.font = `700 ${item.size}px Sora, sans-serif`;
        c.textAlign = "center";
        c.fillText(item.text, w / 2, h * item.y);
      }
    }
  }

  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * canvas.width / r.width, (e.clientY - r.top) * canvas.height / r.height];
  };
  canvas.onpointerdown = (e) => { if (edit.pen) edit.items.push({ color: edit.color, line: [point(e)] }); };
  canvas.onpointermove = (e) => {
    if (!edit.pen || !e.buttons) return;
    edit.items.at(-1)?.line?.push(point(e));
    draw();
  };

  function editor() {
    const panel = el("div");
    const slider = (name) => {
      const [min, max] = SLIDERS[name];
      const range = el("input", "", { type: "range", min, max });
      range.value = edit.values[name];
      range.oninput = () => { edit.values[name] = Number(range.value); draw(); };
      return range;
    };
    const change = (action) => () => { action(); draw(); };
    const addText = (size, y, text) => text && edit.items.push({ text, size, y, color: edit.color });
    const tools = {
      "Rotate left": change(() => (edit.turn = (edit.turn + 270) % 360)),
      "Rotate right": change(() => (edit.turn = (edit.turn + 90) % 360)),
      "Flip H": change(() => (edit.flipX *= -1)), "Flip V": change(() => (edit.flipY *= -1)),
      Text: change(() => addText(70, 0.5, prompt("Text"))),
      Title: change(() => addText(110, 0.14, prompt("Title"))),
      Caption: change(() => addText(48, 0.92, prompt("Text at bottom"))),
      Sticker: change(() => addText(220, 0.6, prompt("Type an emoji", "😍"))),
      Draw: () => { edit.pen = !edit.pen; canvas.style.touchAction = edit.pen ? "none" : "auto"; alert(edit.pen ? "Draw on the photo" : "Drawing off"); },
      Color: () => { const c = el("input", "", { type: "color" }); c.oninput = () => (edit.color = c.value); panel.replaceChildren(c); },
      "White frame": change(() => (edit.frame = "#fff")), "Black frame": change(() => (edit.frame = "#000")),
      "No frame": change(() => (edit.frame = "")),
      Undo: change(() => edit.items.pop()),
      Reset: change(() => (edit = freshEdit())),
    };
    const tabs = {
      Filters: () => panel.replaceChildren(chips(Object.keys(LOOKS), (n) => { edit.look = n; draw(); })),
      Adjust: () => {
        const holder = el("div");
        panel.replaceChildren(holder, chips(Object.keys(SLIDERS), (n) => holder.replaceChildren(el("small", n), slider(n))));
      },
      Crop: () => panel.replaceChildren(chips(Object.keys(RATIOS), (n) => { edit.ratio = RATIOS[n]; draw(); })),
      Tools: () => panel.replaceChildren(chips(Object.keys(tools), (n) => tools[n]())),
    };
    const top = el("div", "", { className: "topline" });
    top.append(button("‹ Back", choose), button("Next ›", () => {
      draw();
      return new Promise((done) => canvas.toBlob((blob) => { details(blob); done(); }, "image/jpeg", 0.9));
    }));
    box.replaceChildren(top, canvas, panel, chips(Object.keys(tabs), (n) => tabs[n]()));
    draw();
    tabs.Filters();
  }

  /* ----- 4. Caption, location, hashtags, share ----- */
  function details(blob) {
    const caption = el("textarea", "", { placeholder: "Write a caption", rows: 4, maxLength: 1500 });
    const place = el("input", "", { type: "text", placeholder: "📍 Location", maxLength: 80 });
    const tags = el("input", "", { type: "text", placeholder: "#hashtags", maxLength: 200 });
    const who = el("select");
    who.append(new Option("Public", "public"));
    if (!blob) who.append(new Option("Followers only", "followers"), new Option("Only me", "private"));
    const preview = blob ? el("img", "", { src: URL.createObjectURL(blob), alt: "Preview" }) : el("span");

    box.replaceChildren(button("‹ Back", () => (blob ? editor() : choose())), preview, caption, place, tags, who,
      button("Post", async () => {
        const body = [caption.value.trim(), place.value.trim() && "📍 " + place.value.trim(), tags.value.trim()]
          .filter(Boolean).join("\n");
        if (!blob && !body) throw new Error("Write something first.");
        if (blob) await connectDrive(); // Google window must open from this tap
        share(blob, body, who.value);
        await go("index.html");
      }));
  }

  choose();
}

/* ----- Upload with a progress line; continues while you browse ----- */
function sendToDrive(blob, folderId, onProgress) {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    const info = JSON.stringify({ name: `nivora-${Date.now()}.jpg`, parents: [folderId] });
    form.append("metadata", new Blob([info], { type: "application/json" }));
    form.append("file", blob);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart");
    xhr.setRequestHeader("Authorization", "Bearer " + driveToken);
    xhr.upload.onprogress = (e) => onProgress(e.loaded / e.total);
    xhr.onload = () => xhr.status < 300 ? resolve(JSON.parse(xhr.response).id) : reject(new Error("Drive error " + xhr.status));
    xhr.onerror = () => reject(new Error("Upload failed. Check your internet."));
    xhr.send(form);
  });
}

async function share(blob, body, visibility) {
  const bar = el("div", "", { className: "upload" });
  const fill = el("i");
  const label = el("span");
  bar.append(label, fill);
  document.body.append(bar);
  const step = (percent) => {
    label.textContent = `Posting... ${Math.round(percent)}%`;
    fill.style.width = percent + "%";
  };
  try {
    step(3);
    let driveId;
    if (blob) {
      driveId = await sendToDrive(blob, await getFolder(), (part) => step(5 + part * 80));
      await driveRequest(`drive/v3/files/${driveId}/permissions`, sendJson({ role: "reader", type: "anyone" }));
    }
    step(92);
    const post = await must(db.from("posts").insert({ body, visibility }).select().single());
    if (driveId) await must(db.from("post_media").insert({ post_id: post.id, drive_id: driveId }));
    step(100);
    clearCache();
    await showFeed();
  } catch (error) {
    alert("Post failed: " + error.message);
  }
  bar.remove();
}
