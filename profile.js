// Profile page: large photo view <-> compact view, with a 3-column grid
const prof={},photos={};let big=true,tab='work',lastUser='';
const live=()=>typeof sb!=='undefined'&&typeof uid!=='undefined'&&!!uid;
async function fetchProfile(u){prof[u]={busy:true};
  try{const id=u===db.me.username?uid:ids[u];if(!id)throw new Error('User not found');
    const count=(t,c)=>sb.from(t).select('*',{count:'exact',head:true}).eq(c,id);
    const[row,fo,po,list]=await Promise.all([sb.from('profiles').select('*').eq('id',id).single(),sb.rpc('nivora_follow_counts',{target:id}),count('posts','author'),
      sb.from('posts').select('*').eq('author',id).order('created_at',{ascending:false}).limit(60)]);
    prof[u]={...ok(row),followers:fo.data?.[0]?.followers||0,following:fo.data?.[0]?.following||0,total:po.count||0,posts:ok(list)}}
  catch(e){console.error(e);prof[u]={error:true}}
  render()}
const tile=p=>`<a class="tile-p" href="#post/${p.id}">${p.media?.length?`<img data-media="${p.id}:0" alt="${esc(p.media[0].alt||'Post photo')}">${p.media.length>1?`<i>${p.media.length}</i>`:''}`:`<span>${esc(p.body??p.text)}</span>`}</a>`;
function page(u){const me=u===db.me.username;if(u!==lastUser){big=true;tab='work';lastUser=u}
  if(!me&&db.blocked.includes(u))return`<div class="card">You have blocked this user.</div>`;
  if(live()&&!prof[u])setTimeout(()=>prof[u]||fetchProfile(u));
  const d=prof[u]||{},mine=db.posts.filter(p=>p.by===u),posts=tab==='saved'&&me?visible().filter(p=>p.saved):d.posts||mine;
  const name=me?db.me.name:d.name||u,bio=me?db.me.bio:d.bio||'';
  const face=d.avatar?`<img src="${esc(d.avatar)}" alt="Photo of ${esc(name)}">`:`<b>${esc(u.slice(0,2).toUpperCase())}</b>`;
  return`<div class="pf ${big?'big-v':''}"><button type="button" class="face" data-p="flip" aria-label="${big?'Show compact profile':'Show large photo'}">${face}</button>
<div class="row between"><h1>${esc(name)}${d.verified?'<svg class="tick" viewBox="0 0 24 24" aria-label="Verified"><circle cx="12" cy="12" r="10"/><path d="M7.5 12l3 3 6-6"/></svg>':''}</h1>${me?'':`<button type="button" class="act" data-p="menu" data-v="${esc(u)}" aria-label="More options">${I('more')}</button>`}</div>
<span class="muted">@${esc(u)}</span>${bio?`<p class="bio">${esc(bio)}</p>`:''}
<div class="stats"><a href="#followers/${esc(u)}"><b>${d.followers??0}</b> Followers</a><span><b>${d.total??mine.length}</b> Post</span><a href="#following/${esc(u)}"><b>${d.following??(me?db.following.length:0)}</b> Following</a></div>
${me?'<button type="button" class="wide" data-a="editme">Edit profile</button>':`<button type="button" class="wide" data-a="follow" data-v="${esc(u)}">${db.following.includes(u)?'Following':I('plus')+'Follow'}</button>`}
<div class="row between work"><h2>${tab==='saved'?'Saved':'My Work'}</h2>${me?`<button type="button" class="act" data-p="tab">${tab==='saved'?'My Work':'Saved'}</button>`:''}</div>
${d.error?'<p class="err">Could not load this profile. Run avatar.sql and reload.</p>':''}
<div class="grid3">${posts.map(tile).join('')}</div>${posts.length?'':`<p class="muted">${d.busy?'Loading…':'No posts yet.'}</p>`}</div>`}
views.profile=()=>page(db.me.username);views.user=u=>page(u);
function editModal(){modal(`<form id="pedit"><label>Profile photo<input type="file" name="photo" accept="image/*"></label><label>Name<input name="name" maxlength="60" required value="${esc(db.me.name)}"></label><label>Bio<textarea name="bio" rows="3" maxlength="200">${esc(db.me.bio)}</textarea></label><button class="primary">Save</button></form>`)}
document.addEventListener('click',e=>{const a=e.target.closest('[data-a=editme]');if(a){e.preventDefault();e.stopImmediatePropagation();return editModal()}
  const el=e.target.closest('[data-p]');if(!el)return;const v=el.dataset.v;
  if(el.dataset.p==='flip'){big=!big;render()}
  if(el.dataset.p==='tab'){tab=tab==='saved'?'work':'saved';render()}
  if(el.dataset.p==='menu')modal(`<div class="row"><button data-a="friend" data-v="${esc(v)}">${db.friends.includes(v)?'Friends':'Friend request'}</button><a class="btn" href="#chat/${esc(v)}">Message</a><button data-a="report" data-v="${esc(v)}">Report</button><button data-a="block" data-v="${esc(v)}">Block</button></div>`)},true);
async function cropSquare(file){const img=await createImageBitmap(file),s=Math.min(img.width,img.height),c=document.createElement('canvas');c.width=c.height=Math.min(s,900);
  c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,'image/jpeg',.85))}
document.addEventListener('submit',async e=>{const f=e.target;if(f.id!=='pedit')return;e.preventDefault();e.stopImmediatePropagation();
  if(!live())return toast('Log in first');const btn=f.querySelector('.primary');btn.disabled=true;
  try{const d=new FormData(f),change={name:d.get('name').trim(),bio:d.get('bio').trim()},file=d.get('photo');
    if(file?.size){const path=uid+'/avatar.jpg';ok(await sb.storage.from('avatars').upload(path,await cropSquare(file),{upsert:true,contentType:'image/jpeg'}));
      change.avatar=sb.storage.from('avatars').getPublicUrl(path).data.publicUrl+'?v='+Date.now()}
    ok(await sb.from('profiles').update(change).eq('id',uid));$('#modal').close();toast('Profile saved');await load()}
  catch(x){console.error(x);toast(x.message)}finally{btn.disabled=false}},true);
// Show profile photos in feed, chats and Explore too
const initials=av;av=(u,cls='')=>photos[u]?initials(u,cls).replace(u.slice(0,2).toUpperCase(),()=>`<img src="${esc(photos[u])}" alt="">`):initials(u,cls);
if(typeof load==='function'){const before=load;load=async function(){await before();for(const k in prof)delete prof[k];if(!live())return;
  const{data}=await sb.from('profiles').select('username,avatar').not('avatar','is',null).limit(200);
  if(data){for(const p of data)photos[p.username]=p.avatar}render()};load().catch(console.error)}
render();
