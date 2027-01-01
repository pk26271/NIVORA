// Loads last: one data load at a time, smooth redraws, text-size fix, user search in New chat
let hold=0,painted=false,lastHash='',running=null,again=false;
const drawNow=render;render=function(){
  if(hold&&painted&&location.hash===lastHash)return;
  const a=document.activeElement,keep=a&&a.closest?.('#app')&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&a.type!=='file'?{sel:a.id?'#'+a.id:a.name?`#app [name="${a.name}"]`:'',v:a.value}:null;
  const moved=location.hash!==lastHash,y=scrollY;drawNow();lastHash=location.hash;
  if(moved){const el=$('#app');el.classList.remove('enter');void el.offsetWidth;el.classList.add('enter')}
  else{scrollTo(0,y);const n=keep?.sel&&$(keep.sel);if(n&&n.type!=='checkbox'){n.value=keep.v;n.focus({preventScroll:true})}}};
const loadAll=load;load=function(){
  if(running){again=true;return running}
  running=(async()=>{hold++;try{do{again=false;await loadAll()}while(again)}finally{hold--;running=null;painted=!!db.user;render()}})();return running};
load().catch(e=>{console.error(e);loadError=true}).finally(()=>{loading=false;render()});
// Large text: screen height must be divided by the zoom, or bottom buttons fall off
function fitZoom(){const z=get_('zoom',1),root=document.documentElement.style;document.body.style.zoom=z;root.setProperty('--z',z);root.setProperty('--vh',(visualViewport?.height||innerHeight)/z+'px')}
visualViewport?.addEventListener('resize',fitZoom);addEventListener('resize',fitZoom);addEventListener('hashchange',fitZoom);
document.addEventListener('change',e=>{if(e.target.dataset?.local==='zoom')fitZoom()});fitZoom();
// New chat with search over all users
const personRow=u=>`<a class="item" href="#chat/${esc(u)}">${av(u)}<b>${esc(u)}</b></a>`;
const known=()=>PEOPLE.filter(u=>u!==db.me.username&&!db.blocked.includes(u));
const listHtml=a=>a.map(personRow).join('')||'<p class="hint">No user found.</p>';
window.addEventListener('click',e=>{if(!e.target.closest('[data-cv=new]'))return;e.stopPropagation();
  modal(`<h2>New chat</h2><label class="dsearch"><span>${I('search')}</span><input id="uq" placeholder="Search by username or name" aria-label="Search users" autocomplete="off" autocapitalize="none"></label><div id="ulist">${listHtml(known())}</div>`)},true);
let qTimer,qNo=0;
document.addEventListener('input',e=>{if(e.target.id!=='uq')return;const q=e.target.value.replace(/[^\p{L}\p{N}_ ]/gu,'').trim().toLowerCase(),box=$('#ulist'),mine=++qNo;clearTimeout(qTimer);
  const local=known().filter(u=>u.toLowerCase().includes(q));box.innerHTML=listHtml(local);
  if(q.length<2||typeof uid==='undefined'||!uid)return;
  qTimer=setTimeout(async()=>{const{data}=await sb.from('profiles').select('id,username').or(`username.ilike.%${q}%,name.ilike.%${q}%`).limit(30);if(mine!==qNo||!data)return;
    for(const p of data){ids[p.username]=p.id;if(p.id!==uid&&!PEOPLE.includes(p.username))PEOPLE.push(p.username)}
    box.innerHTML=listHtml([...new Set([...local,...data.filter(p=>p.id!==uid).map(p=>p.username)])].filter(u=>!db.blocked.includes(u)))},250)});
// Replies sheet, styled like the chat reference
const plainModal=modal;modal=function(h){$('#modal').classList.remove('cmt');plainModal(h)};
const bubbles=p=>p.comments.map(c=>{const m=String(c).match(/^@([^:]+): ([^]*)$/),u=m?m[1]:'user',t=m?m[2]:c,me=u===db.me.username;
  return`<div class="cm ${me?'me':''}">${me?'':`<a href="#user/${esc(u)}" aria-label="${esc(u)}">${av(u)}</a>`}<div>${me?'':`<b>${esc(u)}</b>`}<span>${esc(t)}</span></div></div>`}).join('')||'<p class="hint">No replies yet. Start the conversation.</p>';
window.addEventListener('click',e=>{const el=e.target.closest('[data-a=comments]');if(!el)return;const p=db.posts.find(x=>String(x.id)===el.dataset.v);if(!p)return;e.stopPropagation();e.preventDefault();
  modal(`<h2>Replies</h2><div class="cm-list">${bubbles(p)}</div><form id="creply" data-id="${esc(String(p.id))}"><input name="t" placeholder="Message" aria-label="Write a reply" autocomplete="off" maxlength="300" required><button class="cm-send" aria-label="Send">${I('send')}</button></form>`);
  $('#modal').classList.add('cmt');const l=$('.cm-list');l.scrollTop=l.scrollHeight},true);
document.addEventListener('pointerdown',e=>{if(e.target.closest('.cm-send'))e.preventDefault()});
document.addEventListener('submit',async e=>{const f=e.target;if(f.id!=='creply')return;e.preventDefault();
  const input=f.t,text=input.value.trim(),p=db.posts.find(x=>String(x.id)===f.dataset.id),btn=f.querySelector('button');if(!text||!p||btn.disabled)return;btn.disabled=true;
  const{error}=await sb.from('comments').insert({post_id:p.id,body:text});btn.disabled=false;if(error)return toast(error.message);
  p.comments.push('@'+db.me.username+': '+text);save();input.value='';const l=f.parentNode.querySelector('.cm-list');if(l){l.innerHTML=bubbles(p);l.scrollTop=l.scrollHeight}
  document.querySelectorAll(`[data-a=comments][data-v="${CSS.escape(String(p.id))}"] span`).forEach(n=>n.textContent=p.comments.length)});
