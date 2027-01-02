// Reply, reactions, voice, view once, story reply, QR, collections, older posts, data saver
P.mic2='M12 4a3 3 0 0 0-3 3v4a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3';P.once='M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10 9l2-1v8';
const EMOJI=['❤️','😂','😮','😢','🙏','👍'];let replyTo=null,onceNext=false,rec=null;
const msg=id=>Object.values(db.chats).flat().find(x=>String(x.id)===String(id));
const label=m=>/\.(webm|m4a|ogg)$/.test(m.media||'')?'Voice message':m.media?'Photo':m.t;
const chatsP=loadChats;loadChats=async function(){await chatsP();const{data,error}=await sb.from('messages').select('id,reply_to,reacts,once,opened_at').order('created_at',{ascending:false}).limit(500);if(error)return;
  const x=new Map(data.map(d=>[d.id,d]));for(const c of Object.values(db.chats))c.forEach(m=>Object.assign(m,x.get(m.id)))};
const chatP=views.chat;views.chat=u=>{const box=document.createElement('div');box.innerHTML=chatP(u);const form=box.querySelector('#send');if(!form)return box.innerHTML;
  box.querySelectorAll('.bubble[data-id]').forEach(b=>{const m=msg(b.dataset.id);if(!m)return;const img=b.querySelector('img');
    if(m.once&&img)img.outerHTML=m.me?`<span>View once photo${m.opened_at?' · opened':''}</span>`:m.opened_at?'<span>Opened</span>':`<button type="button" class="once" data-pl="open" data-v="${m.id}">${I('once')} View once photo</button>`;
    else if(img&&/\.(webm|m4a|ogg)$/.test(m.media||''))img.outerHTML=`<audio controls preload="none" src="${esc(m.url||'')}"></audio>`;
    const q=m.reply_to&&msg(m.reply_to);if(q)b.insertAdjacentHTML('afterbegin',`<span class="quote">${esc(label(q).slice(0,60))}</span>`);
    const r=Object.values(m.reacts||{});if(r.length){b.insertAdjacentHTML('beforeend',`<span class="emo">${esc([...new Set(r)].join(''))}${r.length>1?r.length:''}</span>`);b.classList.add('hearted')}});
  const q=replyTo&&msg(replyTo);if(q)form.insertAdjacentHTML('beforebegin',`<div class="replybar"><span>Replying to: ${esc(label(q).slice(0,50))}</span><button type="button" data-pl="noreply" aria-label="Cancel reply">${I('x')}</button></div>`);
  form.querySelector('.send').insertAdjacentHTML('beforebegin',`<button type="button" class="ib ${onceNext?'lit':''}" data-pl="once" aria-label="Send next photo as view once">${I('once')}</button><button type="button" class="ib ${rec?'rec':''}" data-pl="mic" aria-label="${rec?'Stop and send':'Record voice message'}">${I('mic2')}</button>`);return box.innerHTML};
const plusModal=modal;modal=function(h){const id=h.match(/data-m="heart" data-v="(\d+)"/)?.[1];plusModal(h);if(id)$('#modal').insertAdjacentHTML('afterbegin',`<div class="emorow">${EMOJI.map(e=>`<button type="button" data-pl="react" data-v="${id}" data-e="${e}">${e}</button>`).join('')}<button type="button" data-pl="reply" data-v="${id}">Reply</button></div>`)};
// Swipe a message to the right to reply
let swipe=null;document.addEventListener('pointerdown',e=>{const b=e.target.closest('.bubble[data-id]');swipe=b?[b.dataset.id,e.clientX,e.clientY]:null});
document.addEventListener('pointerup',e=>{if(swipe&&e.clientX-swipe[1]>60&&Math.abs(e.clientY-swipe[2])<30){replyTo=swipe[0];render();$('#send [name=t]')?.focus()}swipe=null});
async function sendMedia(u,blob,ext,extra){const path=`${uid}/${ids[u]}/${crypto.randomUUID()}.${ext}`;ok(await sb.storage.from('chat').upload(path,blob,{contentType:blob.type}));ok(await sb.from('messages').insert({receiver:ids[u],media:path,...extra}));await refreshChat()}
async function voice(){if(rec)return rec.stop();const u=route()[1];const stream=await navigator.mediaDevices.getUserMedia({audio:true}),type=MediaRecorder.isTypeSupported('audio/webm')?'audio/webm':'audio/mp4',parts=[];
  rec=new MediaRecorder(stream,{mimeType:type});rec.ondataavailable=e=>parts.push(e.data);const limit=setTimeout(()=>rec?.stop(),60000);
  rec.onstop=()=>{clearTimeout(limit);stream.getTracks().forEach(t=>t.stop());rec=null;render();sendMedia(u,new Blob(parts,{type}),type==='audio/webm'?'webm':'m4a',{body:'Voice message'}).catch(x=>toast('Not sent: '+x.message))};rec.start();render();toast('Recording. Tap the mic again to send.')}
window.addEventListener('change',async e=>{const t=e.target;if(!onceNext||!t.matches?.('[data-chatphoto]')||!t.files[0])return;e.stopPropagation();const u=route()[1];
  try{const img=await createImageBitmap(t.files[0]),k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));onceNext=false;await sendMedia(u,blob,'jpg',{body:'Photo',once:true})}catch(x){toast('Not sent: '+x.message)}},true);
window.addEventListener('submit',async e=>{const f=e.target;if(f.id!=='send'||!replyTo)return;e.preventDefault();e.stopPropagation();const text=new FormData(f).get('t').trim(),to=ids[f.dataset.u];if(!text||!to)return;
  const{error}=await sb.from('messages').insert({receiver:to,body:text,reply_to:+replyTo});if(error)return toast(error.message);replyTo=null;f.reset();await refreshChat()},true);
// Buttons
const saver=()=>get_('saver',0)===1,wanted=new Set;
document.addEventListener('click',async e=>{const el=e.target.closest('[data-pl]');if(!el)return;const{pl,v}=el.dataset;
  try{if(pl==='noreply'){replyTo=null;render()}if(pl==='once'){onceNext=!onceNext;render();toast(onceNext?'Next photo can be viewed once':'View once is off')}
    if(pl==='mic')await voice();if(pl==='reply'){replyTo=v;$('#modal').close();render();$('#send [name=t]')?.focus()}
    if(pl==='react'){$('#modal').close();ok(await sb.rpc('nivora_react',{mid:+v,e:el.dataset.e}));await refreshChat()}
    if(pl==='open'){const m=msg(v),d=ok(await sb.storage.from('chat').createSignedUrl(m.media,60)),blob=await(await fetch(d.signedUrl)).blob();ok(await sb.rpc('nivora_open_once',{mid:+v}));m.opened_at=new Date().toISOString();render();modal(`<img src="${URL.createObjectURL(blob)}" alt="View once photo">`)}
    if(pl==='qr'){modal(`<h2>@${esc(v)}</h2><div id="qr"></div>`);const draw_=()=>new QRCode($('#qr'),{text:location.href.split(/[?#]/)[0]+'#user/'+v,width:220,height:220});
      if(window.QRCode)draw_();else{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';s.onload=draw_;s.onerror=()=>toast('Could not load the QR code');document.head.append(s)}}
    if(pl==='folder')modal(`<h2>Add to collection</h2><form id="folder" data-id="${v}"><input name="n" placeholder="Collection name" maxlength="30" required><button class="primary">Save</button></form>`);
    if(pl==='more'){const dates=db.posts.map(p=>times[p.id]).filter(Boolean).sort();if(!dates.length)return toast('No older posts');
      const rows=ok(await sb.from('posts').select('id,body,aud,location,media,created_at,author:profiles!posts_author_fkey(username),likes(user_id),comments(body,user_id,created_at)').lt('created_at',dates[0]).order('created_at',{ascending:false}).limit(30));
      for(const p of rows){times[p.id]=p.created_at;if(!db.posts.some(x=>x.id===p.id))db.posts.push({id:p.id,by:p.author.username,text:p.body,aud:p.aud,loc:p.location,media:p.media,likes:p.likes.length,liked:p.likes.some(l=>l.user_id===uid),comments:p.comments.map(c=>'@'+(nameOf(c.user_id)||'user')+': '+c.body)})}
      if(!rows.length)toast('No older posts');render()}
  }catch(x){console.error(x);toast(x.message)}});
document.addEventListener('submit',async e=>{const f=e.target;if(f.id==='folder'){e.preventDefault();const{error}=await sb.from('saves').upsert({post_id:f.dataset.id,folder:new FormData(f).get('n').trim()});if(error)return toast(error.message);$('#modal').close();cache={};toast('Saved to collection')}
  if(f.id==='sreply'){e.preventDefault();const t=new FormData(f).get('t').trim();if(!t)return;const{error}=await sb.from('messages').insert({receiver:ids[f.dataset.u],body:'Replied to your story: '+t});if(error)return toast(error.message);f.reset();toast('Reply sent')}},true);
// Story reply box
new MutationObserver(()=>{const s=$('#story'),by=s?.querySelector('.st-top b')?.textContent;if(!by||by===db.me.username||s.querySelector('#sreply'))return;
  s.querySelector('.st-foot').insertAdjacentHTML('beforeend',`<form id="sreply" data-u="${esc(by)}"><input name="t" placeholder="Reply to story" maxlength="300" autocomplete="off"></form>`);s.querySelector('#sreply input').onfocus=()=>clearTimeout(stimer)}).observe($('#story'),{childList:true});
document.addEventListener('click',e=>{const o=e.target.closest('[data-a=options]');if(o)$('#modal').insertAdjacentHTML('afterbegin',sbtn('save','Add to collection',`data-pl="folder" data-v="${o.dataset.v}"`))});
views.collections=()=>{const d=fetchPage('col',async()=>{const s=ok(await sb.from('saves').select('post_id,folder').eq('user_id',uid));const p=s.length?ok(await sb.from('posts').select('id,body').in('id',s.map(x=>x.post_id))):[];return s.map(x=>({...x,post:p.find(y=>y.id===x.post_id)})).filter(x=>x.post)});
  const names=d?.map?[...new Set(d.map(x=>x.folder||'All saved'))]:[];return wrap('Collections',note(d)||names.map(n=>`<h2 class="sub">${esc(n)}</h2>${d.filter(x=>(x.folder||'All saved')===n).map(x=>`<a class="ad-card" href="#post/${x.post_id}"><b>${esc(x.post.body||'Photo post')}</b></a>`).join('')}`).join('')||'<p class="hint">Save a post to see it here.</p>')};
const profP=views.profile;views.profile=()=>profP().replace(/(<button type="button" class="wide" data-ft="share"[^>]*>[^<]*<\/button>)/,`$1<button type="button" class="wide" data-pl="qr" data-v="${esc(db.me.username)}">QR code</button><a class="btn wide" href="#collections">Collections</a>`);
const homeP=views.home;views.home=()=>{const h=homeP(),k=h.indexOf('<a class="hm-fab"');return k<0||!db.posts.length?h:h.slice(0,k)+'<button type="button" class="more-b" data-pl="more">Load older posts</button>'+h.slice(k)};
const appP=views.app;views.app=()=>{const h=appP(),k=h.lastIndexOf('</div>');return h.slice(0,k)+line('cloud','Data saver','Photos load only when you tap',`<input type="checkbox" class="sw" data-saver aria-label="Data saver" ${saver()?'checked':''}>`)+h.slice(k)};
document.addEventListener('change',e=>{if(e.target.matches('[data-saver]'))put('saver',e.target.checked?1:0)});
const driveP=drive;drive=async function(b){if(b?.action==='media'&&saver()&&!wanted.has(b.id+':'+b.i))throw new Error('tap to load');return driveP(b)};
document.addEventListener('click',e=>{const img=e.target.closest('img[data-media]:not([src])');if(!img||!saver())return;wanted.add(img.dataset.media);delete img.dataset.go;img.parentNode.append(document.createTextNode(''))},true);
render();
