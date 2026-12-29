// Chat extras: photos, edit/delete, hearts, pin/delete chat, WebRTC calls
Object.assign(P,{phone:'M6.5 3.5h2.8l1.6 4.2-2.1 1.5a12 12 0 0 0 6 6l1.5-2.1 4.2 1.6v2.8a2.5 2.5 0 0 1-2.7 2.5C10 19.5 4.5 14 4 6.2a2.5 2.5 0 0 1 2.5-2.7z',video:'M5 6h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM16 10.5l5-3v9l-5-3',mic:'M12 4a3 3 0 0 0-3 3v4a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',pin:'M9 4h6l-1 6 4 4H6l4-4zM12 14v7'});
let prefs={},chan=null;
const baseChats=loadChats;
loadChats=async function(){
  const[m,p]=await Promise.all([sb.from('messages').select('id,sender,receiver,body,media,hearts,edited_at,read_at,created_at').order('created_at',{ascending:false}).limit(500),sb.from('chat_prefs').select('other,pinned,cleared_at')]);
  if(m.error||p.error){toast('Run chat.sql in Supabase');return baseChats()}
  prefs={};for(const x of p.data){const n=nameOf(x.other);if(n)prefs[n]=x}
  const paths=m.data.filter(x=>x.media).map(x=>x.media),urls={};
  if(paths.length){const{data}=await sb.storage.from('chat').createSignedUrls(paths,3600);data?.forEach(d=>urls[d.path]=d.signedUrl)}
  db.chats={};for(const x of m.data.reverse()){const me=x.sender===uid,u=nameOf(me?x.receiver:x.sender);if(!u||(prefs[u]?.cleared_at&&new Date(x.created_at)<=new Date(prefs[u].cleared_at)))continue;
    (db.chats[u]??=[]).push({id:x.id,me,t:x.body,media:x.media,url:urls[x.media],heart:x.hearts?.length||0,edited:!!x.edited_at,read:!!x.read_at,unread:!me&&!x.read_at,ts:x.created_at,at:new Date(x.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})})}};
const cbtn=(icon,label,attr)=>`<button type="button" class="ib" aria-label="${label}" ${attr}>${I(icon)}</button>`;
views.chat=u=>{if(!u||db.blocked.includes(u))return`<div class="card">Chat not available. <a href="#messages">Back</a></div>`;const m=db.chats[u]||[];m.forEach(x=>x.unread=false);save();let last='';
return`<div class="chat cv one" data-u="${esc(u)}"><header><div class="cbar"><a class="ib" href="#messages" aria-label="Back">${I('larrow')}</a></div><div class="who-row"><div><h1>${esc(u)}</h1><span class="status ${online.has(u)?'on-now':''}">${online.has(u)?'Online':'Offline'}</span></div><span class="calls">${cbtn('phone','Audio call',`data-call="audio" data-v="${esc(u)}"`)}${cbtn('video','Video call',`data-call="video" data-v="${esc(u)}"`)}</span><a href="#user/${esc(u)}" aria-label="View profile">${av(u,'lg')}</a></div></header>
<div class="sheet"><div class="msgs" id="msgs">${state()}${m.map(x=>{const d=day(x.ts),s=d!==last?`<div class="date">${last=d}</div>`:'';return s+`<div class="bubble ${x.me?'me':''} ${x.heart?'hearted':''}" data-id="${x.id}">${x.media?`<img src="${esc(x.url||'')}" alt="Photo">`:esc(x.t)}<small>${x.edited?'edited ':''}${x.at}${x.me?`<span title="${x.read?'Read':'Sent'}">${I(x.read?'checks':'check')}</span>`:''}</small>${x.heart?`<span class="react">${I('heart')}${x.heart>1?x.heart:''}</span>`:''}</div>`}).join('')||(loading?'':'<p class="hint">Send the first message.</p>')}</div>
<form id="send" data-u="${esc(u)}"><label class="ib" aria-label="Send photo">${I('image')}<input type="file" accept="image/*" data-chatphoto hidden></label><input name="t" placeholder="Write a message" aria-label="Write a message" autocomplete="off" maxlength="2000" required><button class="primary send" aria-label="Send">${I('send')}</button></form></div></div>`};
const baseList=views.messages;
views.messages=()=>{const box=document.createElement('div');box.innerHTML=baseList();const rows=box.querySelector('.rows');
  [...rows.querySelectorAll('.chatrow')].reverse().forEach(r=>{const u=decodeURIComponent(r.getAttribute('href').slice(6));r.dataset.chat=u;if(prefs[u]?.pinned){r.insertAdjacentHTML('beforeend',I('pin'));rows.prepend(r)}});return box.innerHTML};
const find=id=>Object.values(db.chats).flat().find(x=>String(x.id)===String(id));
const run=async q=>{ok(await q);await refreshChat()};
const heart=id=>run(sb.rpc('nivora_heart',{mid:+id})).catch(console.error);
function msgMenu(id){const x=find(id);if(!x)return;const b=(a,l)=>`<button data-m="${a}" data-v="${id}">${l}</button>`;
  modal(`<div class="row">${b('heart','Heart')}${x.media?'':b('copy','Copy')}${x.me&&!x.media?b('edit','Edit'):''}${x.me?b('del','Delete'):''}</div>`)}
const chatMenu=u=>modal(`<h2>${esc(u)}</h2><div class="row"><button data-m="pin" data-v="${esc(u)}">${prefs[u]?.pinned?'Unpin':'Pin'}</button><button data-m="clear" data-v="${esc(u)}">Delete chat for me</button></div>`);
document.addEventListener('click',async e=>{const c=e.target.closest('[data-call]');if(c)return startCall(c.dataset.v,c.dataset.call==='video');
  const el=e.target.closest('[data-m]');if(!el)return;const{m,v}=el.dataset,x=find(v);
  try{if(m==='edit')return modal(`<form id="medit" data-id="${v}"><textarea name="t" rows="3" maxlength="2000" required>${esc(x.t)}</textarea><button class="primary">Save</button></form>`);
    if(m==='del')return modal(`<p>Delete this message for everyone?</p><button class="danger" data-m="delyes" data-v="${v}">Delete</button>`);
    $('#modal').close();
    if(m==='copy')await navigator.clipboard.writeText(x.t);
    if(m==='heart')await heart(v);
    if(m==='delyes'){if(x.media)await sb.storage.from('chat').remove([x.media]);await run(sb.from('messages').delete().eq('id',+v))}
    if(m==='pin')await run(sb.from('chat_prefs').upsert({user_id:uid,other:ids[v],pinned:!prefs[v]?.pinned}));
    if(m==='clear')await run(sb.from('chat_prefs').upsert({user_id:uid,other:ids[v],pinned:false,cleared_at:new Date().toISOString()}));
    if(m==='pin'||m==='clear')render()}catch(err){console.error(err);toast(err.message)}});
document.addEventListener('submit',async e=>{if(e.target.id!=='medit')return;e.preventDefault();const t=new FormData(e.target).get('t').trim();if(!t)return;$('#modal').close();await run(sb.rpc('nivora_edit_message',{mid:+e.target.dataset.id,txt:t})).catch(console.error)},true);
document.addEventListener('change',async e=>{if(!e.target.matches('[data-chatphoto]'))return;const file=e.target.files[0],u=route()[1];if(!file||!ids[u])return;toast('Sending photo…');
  try{const img=await createImageBitmap(file),k=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*k;c.height=img.height*k;c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.85)),path=`${uid}/${ids[u]}/${crypto.randomUUID()}.jpg`;
    ok(await sb.storage.from('chat').upload(path,blob,{contentType:'image/jpeg'}));await run(sb.from('messages').insert({receiver:ids[u],body:'Photo',media:path}))}catch(err){console.error(err);toast('Photo not sent: '+err.message)}});
// Long press and double tap
let timer=null,held=false,start=null,tap={id:null,at:0};
document.addEventListener('pointerdown',e=>{held=false;const t=e.target.closest('.bubble[data-id],[data-chat]');if(!t)return;start=[e.clientX,e.clientY];
  timer=setTimeout(()=>{timer=null;held=true;t.dataset.id?msgMenu(t.dataset.id):chatMenu(t.dataset.chat)},500)});
const cancel=()=>{clearTimeout(timer);timer=null};
document.addEventListener('pointermove',e=>{if(timer&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>10)cancel()});
document.addEventListener('pointercancel',cancel);
document.addEventListener('pointerup',e=>{const short=!!timer;cancel();const t=e.target.closest('.bubble[data-id]');if(!t||!short)return;const id=t.dataset.id;
  if(tap.id===id&&Date.now()-tap.at<300){tap={id:null,at:0};heart(id)}else{tap={id,at:Date.now()};const img=e.target.closest('.bubble img');if(img)setTimeout(()=>{if(tap.id===id)modal(`<img src="${img.src}" alt="Photo">`)},320)}});
window.addEventListener('click',e=>{if(held&&e.target.closest('[data-chat],.bubble')){e.preventDefault();e.stopPropagation();held=false}},true);
document.addEventListener('contextmenu',e=>{if(e.target.closest('.bubble,[data-chat]'))e.preventDefault()});
// Calls
let call=null;
const box=document.createElement('div');box.id='call';box.hidden=true;document.body.append(box);
const signal=(to,data)=>sb.from('signals').insert({receiver:to,data}).then(r=>r.error&&toast('Call failed: '+r.error.message));
function ui(status){box.hidden=false;const k=(a,i,l,c='')=>`<button type="button" class="${c}" data-k="${a}" aria-label="${l}">${I(i)}</button>`;
  box.innerHTML=`<video id="far" autoplay playsinline></video><video id="near" autoplay playsinline muted></video><div class="cinfo"><h2>${esc(call.name)}</h2><p id="cstat">${status}</p></div><div class="ckeys">${call.incoming?k('accept',call.video?'video':'phone','Accept','go')+k('end','x','Decline','stop'):k('mute','mic','Mute')+(call.video?k('cam','video','Camera on or off'):'')+k('end','x','End call','stop')}</div>`;
  if(call.stream)$('#near').srcObject=call.stream;if(call.remote)$('#far').srcObject=call.remote}
function hang(tell=true,msg){if(!call)return;if(tell)signal(call.peer,{t:'end',call:call.id});clearTimeout(call.ring);call.stream?.getTracks().forEach(t=>t.stop());call.pc?.close();call=null;box.hidden=true;box.innerHTML='';if(msg)toast(msg)}
async function connect(c){c.stream=await navigator.mediaDevices.getUserMedia({audio:true,video:c.video});if(call!==c)return c.stream.getTracks().forEach(t=>t.stop());
  c.pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});c.stream.getTracks().forEach(t=>c.pc.addTrack(t,c.stream));
  c.pc.ontrack=e=>{c.remote=e.streams[0];const f=$('#far');if(f)f.srcObject=c.remote};
  c.pc.onconnectionstatechange=()=>{if(call!==c)return;const s=c.pc.connectionState;if(s==='connected'){clearTimeout(c.ring);$('#cstat').textContent='Connected'}if(s==='failed')hang(true,'Could not connect on this network')}}
const gathered=pc=>new Promise(r=>{if(pc.iceGatheringState==='complete')return r();pc.addEventListener('icegatheringstatechange',()=>pc.iceGatheringState==='complete'&&r());setTimeout(r,2500)});
async function startCall(u,video){if(call||!ids[u])return;const c=call={id:crypto.randomUUID(),peer:ids[u],name:u,video};ui('Calling…');
  try{await connect(c);if(call!==c)return;ui('Ringing…');await c.pc.setLocalDescription(await c.pc.createOffer());await gathered(c.pc);if(call!==c)return;
    await signal(c.peer,{t:'offer',call:c.id,video,sdp:c.pc.localDescription});c.ring=setTimeout(()=>hang(true,'No answer'),45000)}
  catch(e){console.error(e);hang(false,'Allow camera and microphone to call')}}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-k]');if(!el||!call)return;const c=call,k=el.dataset.k;
  if(k==='end')return hang();
  if(k==='mute'||k==='cam'){const t=(k==='mute'?c.stream?.getAudioTracks():c.stream?.getVideoTracks())?.[0];if(t){t.enabled=!t.enabled;el.classList.toggle('off',!t.enabled)}return}
  if(k==='accept'){c.incoming=false;clearTimeout(c.ring);try{ui('Connecting…');await connect(c);if(call!==c)return;ui('Connecting…');await c.pc.setRemoteDescription(c.offer);await c.pc.setLocalDescription(await c.pc.createAnswer());await gathered(c.pc);if(call===c)await signal(c.peer,{t:'answer',call:c.id,sdp:c.pc.localDescription})}catch(x){console.error(x);hang(true,'Could not answer the call')}}});
async function onSignal({new:row}){const d=row.data,from=nameOf(row.sender);sb.from('signals').delete().eq('id',row.id).then(()=>{});
  if(!from||db.blocked.includes(from))return;
  if(d.t==='offer'){if(Date.now()-new Date(row.created_at)>60000)return;if(call)return signal(row.sender,{t:'end',call:d.call});
    call={id:d.call,peer:row.sender,name:from,video:d.video,offer:d.sdp,incoming:true};ui(d.video?'Incoming video call':'Incoming audio call');call.ring=setTimeout(()=>hang(false),45000);navigator.vibrate?.([400,200,400])}
  else if(call?.id===d.call&&row.sender===call.peer){if(d.t==='end')hang(false,'Call ended');if(d.t==='answer')await call.pc.setRemoteDescription(d.sdp)}}
const beforeX=load;load=async function(){await beforeX();if(!uid){hang(false);if(chan){sb.removeChannel(chan);chan=null}return}
  const again=()=>refreshChat().catch(console.error);
  chan??=sb.channel('chatx-'+uid).on('postgres_changes',{event:'INSERT',schema:'public',table:'signals',filter:'receiver=eq.'+uid},onSignal)
    .on('postgres_changes',{event:'UPDATE',schema:'public',table:'messages',filter:'receiver=eq.'+uid},again)
    .on('postgres_changes',{event:'DELETE',schema:'public',table:'messages'},again).subscribe()};
load().catch(console.error);
