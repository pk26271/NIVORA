// Small comforts: double-tap like, links, post time, photo viewer, typing, online strip, drafts, offline, refresh, invite
P.refresh='M20 11a8 8 0 1 0-2 6M20 4v7h-7';
let times={},wantTag='',typingCh=null,typingKey='',typingTimer;
const ago=t=>{const s=(Date.now()-new Date(t))/1000;return s<60?'just now':s<3600?Math.floor(s/60)+'m ago':s<86400?Math.floor(s/3600)+'h ago':s<604800?Math.floor(s/86400)+'d ago':new Date(t).toLocaleDateString([],{day:'numeric',month:'short'})};
const plain=post;post=p=>{let h=plain(p).replace(/(<p class="big">)([^]*?)(<\/p>)/,(m,a,t,z)=>a+t.replace(/(^|\s)#([\p{L}\p{N}_]+)/gu,'$1<a data-tag="#$2" href="#explore">#$2</a>').replace(/(^|\s)@([a-z0-9_]{3,20})/g,'$1<a href="#user/$2">@$2</a>')+z);
  return times[p.id]?h.replace('<span class="muted">',`<span class="muted">${ago(times[p.id])} · `):h};
const homeX=views.home;views.home=()=>homeX().replace('<a class="ib bell"',`<span class="grow"></span><button type="button" class="ib" data-x2="refresh" aria-label="Refresh">${I('refresh')}</button><a class="ib bell"`);
const chatsX=views.messages;views.messages=()=>{const on=[...online].filter(u=>u&&u!==db.me.username&&!db.blocked.includes(u));
  return on.length?chatsX().replace('<div class="rows">',()=>`<div class="on-strip">${on.map(u=>`<a href="#chat/${esc(u)}">${av(u)}<span>${esc(u)}</span></a>`).join('')}</div><div class="rows">`):chatsX()};
const settingsX=views.settings;views.settings=()=>{const h=settingsX(),k=h.lastIndexOf('</div>');return h.slice(0,k)+`<div class="r"><span class="dot">${I('share')}</span><div class="grow"><b><button type="button" class="link" data-x2="invite">Invite friends</button></b><span class="line">Share the Nivora link</span></div></div>`+h.slice(k)};
// Photo viewer
const pv=document.createElement('div');pv.id='photo';pv.hidden=true;document.body.append(pv);
pv.addEventListener('click',()=>pv.hidden=true);
let last={el:null,at:0},one;
document.addEventListener('click',async e=>{
  const tag=e.target.closest('[data-tag]');if(tag){wantTag=tag.dataset.tag;return}
  const x=e.target.closest('[data-x2]');if(x){if(x.dataset.x2==='refresh'){toast('Refreshing…');await load();toast('Up to date')}
    else{const url=location.href.split(/[?#]/)[0];try{navigator.share?await navigator.share({title:'Join me on Nivora',url}):(await navigator.clipboard.writeText(url),toast('Link copied'))}catch{}}return}
  const card=e.target.closest('article.card');if(!card||e.target.closest('button,a'))return;
  const now=Date.now();if(last.el===card&&now-last.at<320){clearTimeout(one);last={el:null,at:0};
    const like=card.querySelector('[data-a=like]');card.insertAdjacentHTML('beforeend',`<span class="pop-heart">${I('heart')}</span>`);navigator.vibrate?.(30);
    setTimeout(()=>{card.querySelector('.pop-heart')?.remove();if(like&&!like.classList.contains('on'))like.click()},600)}
  else{last={el:card,at:now};const img=e.target.closest('img');if(img?.src&&!img.closest('.person'))one=setTimeout(()=>{pv.innerHTML=`<img src="${img.src}" alt="${esc(img.alt)}">`;pv.hidden=false},330)}});
addEventListener('hashchange',()=>{pv.hidden=true;
  if(wantTag&&route()[0]==='explore'){const q=wantTag;wantTag='';setTimeout(()=>{search(q);$('#results')?.scrollIntoView()},100)}
  if(route()[0]==='home'&&$('#toast').textContent==='Post published')localStorage.removeItem('nivora_draft')});
// Text post draft
document.addEventListener('input',e=>{if(e.target.matches('textarea.write'))try{localStorage.nivora_draft=e.target.value}catch{}});
document.addEventListener('click',e=>{if(!e.target.closest('[data-c=text]'))return;const t=$('textarea.write');let d='';try{d=localStorage.nivora_draft||''}catch{}
  if(t&&!t.value&&d){t.value=d;t.dispatchEvent(new Event('input',{bubbles:true}));toast('Draft restored')}});
// Offline notice
const off=document.createElement('div');off.id='offline';off.textContent='You are offline';off.hidden=navigator.onLine;document.body.append(off);
addEventListener('offline',()=>off.hidden=false);addEventListener('online',()=>{off.hidden=true;load()});
// Typing indicator
function joinTyping(){const[v,u]=route(),key=v==='chat'&&uid&&ids[u]?[uid,ids[u]].sort().join('_'):'';if(key===typingKey)return;
  if(typingCh)sb.removeChannel(typingCh);typingKey=key;typingCh=null;if(!key)return;
  typingCh=sb.channel('typing_'+key).on('broadcast',{event:'typing'},({payload})=>{const s=$('.who-row .status');if(!s||payload.from===uid)return;s.textContent='typing…';clearTimeout(typingTimer);typingTimer=setTimeout(()=>{const n=$('.who-row .status');if(n)n.textContent=online.has(route()[1])?'Online':'Offline'},2500)}).subscribe()}
let typedAt=0;document.addEventListener('input',e=>{if(e.target.closest('#send')&&typingCh&&Date.now()-typedAt>1500){typedAt=Date.now();typingCh.send({type:'broadcast',event:'typing',payload:{from:uid}})}});
const renderX=render;render=function(){renderX();if(typeof uid!=='undefined'&&typeof sb!=='undefined')joinTyping()};
if(typeof load==='function'){const beforeX2=load;load=async function(){await beforeX2();if(!uid)return;const{data}=await sb.from('posts').select('id,created_at').order('created_at',{ascending:false}).limit(100);
  times=Object.fromEntries((data||[]).map(p=>[p.id,p.created_at]));render()};load().catch(console.error)}
render();
