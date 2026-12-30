// Stories, edit post, who liked, pin post, share profile, suggestions
let stories=[],suggest=[],pins={};
const bubble=(u,label,attr)=>`<button type="button" class="st" ${attr}>${av(u)}<span>${esc(label)}</span></button>`;
const homeF=views.home;
views.home=()=>{const by=[...new Set(stories.map(s=>s.by))];
  const strip=`<div class="strip-st"><label class="st"><span class="st-add">${I('plus')}</span><span>Add story</span><input type="file" accept="image/*" data-story hidden></label>${by.map(u=>bubble(u,u===db.me.username?'Your story':u,`data-st="${esc(u)}"`)).join('')}</div>`;
  return homeF().replace('<div class="feed">',()=>strip+'<div class="feed">')};
const exploreF=views.explore;
views.explore=()=>exploreF().replace('<div id="results"></div>',m=>m+(suggest.length?`<section><h2>People you may know</h2>${suggest.map(s=>`<div class="r">${av(s.username)}<a class="grow" href="#user/${esc(s.username)}"><b>${esc(s.username)}</b><span class="line">Followed by ${s.mutual} you follow</span></a><button type="button" class="pill-b" data-a="follow" data-v="${esc(s.username)}">Follow</button></div>`).join('')}</section>`:''));
for(const name of['profile','user']){const base=views[name];views[name]=u=>{const who_=name==='profile'?db.me.username:u,box=document.createElement('div');box.innerHTML=base(u);
  const pin=pins[who_]&&box.querySelector(`.tile-p[href="#post/${pins[who_]}"]`);if(pin){pin.insertAdjacentHTML('beforeend',`<i class="pinned">${I('pin')}</i>`);pin.parentNode.prepend(pin)}
  box.querySelector('.wide')?.insertAdjacentHTML('afterend',`<button type="button" class="wide" data-ft="share" data-v="${esc(who_)}">Share profile</button>`);return box.innerHTML}}
document.addEventListener('click',e=>{const o=e.target.closest('[data-a=options]');if(!o)return;const p=db.posts.find(x=>String(x.id)===o.dataset.v);if(!p)return;const mine=p.by===db.me.username;
  $('#modal').insertAdjacentHTML('afterbegin',sbtn('heart','Who liked this',`data-ft="likes" data-v="${p.id}"`)+(mine?sbtn('pencil','Edit post',`data-ft="edit" data-v="${p.id}"`)+sbtn('pin',pins[p.by]===String(p.id)?'Unpin from profile':'Pin to profile',`data-ft="pin" data-v="${p.id}"`):''))});
// Story viewer
const sv=document.createElement('div');sv.id='story';sv.hidden=true;document.body.append(sv);let queue=[],at=0,stimer;
const closeStory=()=>{clearTimeout(stimer);sv.hidden=true;sv.innerHTML=''};
async function show(i){clearTimeout(stimer);const s=queue[i];if(!s)return closeStory();at=i;const mine=s.by===db.me.username;sv.hidden=false;
  sv.innerHTML=`<img src="${esc(s.url)}" alt="Story by ${esc(s.by)}" data-ft="next"><div class="st-top"><div class="st-bar">${queue.map((_,n)=>`<i class="${n<i?'done':n===i?'now':''}"></i>`).join('')}</div><b>${esc(s.by)}</b><button type="button" data-ft="close" aria-label="Close">${I('x')}</button></div><div class="st-foot"><p>${esc(s.caption)}</p>${mine?`<span id="seen"></span><button type="button" data-ft="delstory">${I('trash')}</button>`:''}</div>`;
  stimer=setTimeout(()=>show(i+1),6000);
  if(mine){const{data}=await sb.from('story_views').select('viewer').eq('story_id',s.id);const el=$('#seen');if(el&&queue[at]===s)el.textContent='Seen by '+((data||[]).map(v=>nameOf(v.viewer)).filter(Boolean).join(', ')||'no one yet')}
  else sb.from('story_views').insert({story_id:s.id}).then(()=>{})}
document.addEventListener('click',async e=>{const s=e.target.closest('[data-st]');if(s){queue=stories.filter(x=>x.by===s.dataset.st);return show(0)}
  const el=e.target.closest('[data-ft]');if(!el)return;const{ft,v}=el.dataset,p=db.posts.find(x=>String(x.id)===v);
  try{if(ft==='close')closeStory();if(ft==='next')show(at+1);
    if(ft==='delstory'){const s=queue[at];closeStory();await sb.storage.from('stories').remove([s.media]);ok(await sb.from('stories').delete().eq('id',s.id));await load()}
    if(ft==='share'){const url=location.href.split(/[?#]/)[0]+'#user/'+v;if(navigator.share)await navigator.share({title:'@'+v+' on Nivora',url});else{await navigator.clipboard.writeText(url);toast('Profile link copied')}}
    if(ft==='likes'){const rows=ok(await sb.from('likes').select('user_id').eq('post_id',v));modal('<h2>Liked by</h2>'+(rows.map(r=>nameOf(r.user_id)).filter(Boolean).map(u=>`<p><a href="#user/${esc(u)}">@${esc(u)}</a></p>`).join('')||'<p>No likes yet.</p>'))}
    if(ft==='edit')modal(`<h2>Edit post</h2><form id="pedit2" data-id="${v}"><textarea name="t" rows="4" maxlength="500">${esc(p.text)}</textarea><button class="primary">Save</button></form>`);
    if(ft==='pin'){const next=pins[db.me.username]===v?null:v;ok(await sb.from('profiles').update({pinned_post:next}).eq('id',uid));$('#modal').close();toast(next?'Pinned to profile':'Unpinned');await load()}
  }catch(x){if(x.name!=='AbortError'){console.error(x);toast(x.message)}}});
document.addEventListener('submit',async e=>{if(e.target.id!=='pedit2')return;e.preventDefault();const{error}=await sb.rpc('nivora_edit_post',{pid:e.target.dataset.id,txt:new FormData(e.target).get('t')});if(error)return toast(error.message);$('#modal').close();toast('Post updated');await load()},true);
document.addEventListener('change',async e=>{if(!e.target.matches('[data-story]')||!e.target.files[0])return;const file=e.target.files[0];toast('Adding story…');
  try{const img=await createImageBitmap(file),k=Math.min(1,1440/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.85)),media=`${uid}/${crypto.randomUUID()}.jpg`;
    ok(await sb.storage.from('stories').upload(media,blob,{contentType:'image/jpeg'}));ok(await sb.from('stories').insert({media}));toast('Story added. Your followers can see it for 24 hours.');await load()}catch(x){console.error(x);toast('Story not added: '+x.message)}});
if(typeof eraseFiles==='function'){const oldErase=eraseFiles;eraseFiles=async()=>{await oldErase();const{data}=await sb.from('stories').select('media').eq('author',uid);if(data?.length)await sb.storage.from('stories').remove(data.map(x=>x.media))}}
async function loadFeatures(){stories=[];suggest=[];pins={};if(!uid)return;
  const{data,error}=await sb.from('stories').select('id,author,media,caption,created_at').order('created_at');if(error)return;
  const day_=Date.now()-864e5,old=data.filter(s=>new Date(s.created_at)<day_),live_=data.filter(s=>new Date(s.created_at)>=day_);
  if(old.length){await sb.storage.from('stories').remove(old.map(s=>s.media));await sb.from('stories').delete().in('id',old.map(s=>s.id))}
  if(live_.length){const{data:urls}=await sb.storage.from('stories').createSignedUrls(live_.map(s=>s.media),3600);stories=live_.map(s=>({...s,by:nameOf(s.author),url:urls?.find(x=>x.path===s.media)?.signedUrl})).filter(s=>s.by&&s.url)}
  const[sg,pn]=await Promise.all([sb.rpc('nivora_suggest'),sb.from('profiles').select('username,pinned_post').not('pinned_post','is',null).limit(200)]);
  suggest=sg.data||[];for(const x of pn.data||[])pins[x.username]=x.pinned_post;render()}
if(typeof load==='function'){const beforeF2=load;load=async function(){await beforeF2();await loadFeatures()};load().catch(console.error)}
render();
