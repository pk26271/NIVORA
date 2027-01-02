// Call screens and compact profile actions
Object.assign(P,{spk:'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',micoff:'M9 5a3 3 0 0 1 6 2v4M9 9v2a3 3 0 0 0 5 2M5 11a7 7 0 0 0 11 6M12 18v3M4 4l16 16',
camoff:'M3 7h3M10 7h5v5M15 15v2H3V7M15 10l6-3v10l-3-1.500M4 4l16 16',end:'M3 15c0-3 4-6 9-6s9 3 9 6l-2 2-4-1.500v-3a12 12 0 0 0-6 0v3L5 17z',flip2:'M5 9a7 7 0 0 1 13-2l1 2M19 4v5h-5M19 15a7 7 0 0 1-13 2l-1-2M5 20v-5h5',
qr:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2'});
const key=(k,icon,text,cls='')=>`<span class="ck ${cls}"><button type="button" data-k="${k}" aria-label="${text}">${I(icon)}</button><small>${text}</small></span>`;
const face=(u,cls)=>photos[u]?`<img class="${cls}" src="${esc(photos[u])}" alt="">`:`<span class="${cls} ini">${esc(u.slice(0,2).toUpperCase())}</span>`;
ui=function(status){const c=call,v=c.video,micOn=c.stream?.getAudioTracks()[0]?.enabled!==false,camOn=c.stream?.getVideoTracks()[0]?.enabled!==false;
  box.hidden=false;box.className=(v?'vid':'aud')+(c.live?' live':'')+(c.incoming?' inc':'')+(c.mini?' mini':'');
  const keys=c.incoming?key('end','end','Decline','stop')+key('accept',v?'video':'phone','Accept','go')
    :v?key('cam',camOn?'video':'camoff','Camera',camOn?'':'off')+key('mute',micOn?'mic':'micoff','Mute',micOn?'':'off')+key('spk','spk','Speaker',c.silent?'off':'')+key('flip','flip2','Flip')+key('end','end','End','stop')
    :key('spk','spk','Speaker',c.silent?'off':'')+key('end','end','End call','stop big')+key('mute',micOn?'mic':'micoff','Mute',micOn?'':'off');
  box.innerHTML=`${photos[c.name]&&!v?`<img class="cbg" src="${esc(photos[c.name])}" alt="">`:''}<video id="far" autoplay playsinline></video><video id="near" autoplay playsinline muted></video>
<div class="ctop"><button type="button" data-k="mini" aria-label="Back to app">${I('larrow')}</button><div><b>${esc(c.name)}</b><small class="cstat">${esc(status)}</small></div></div>
<div class="cmid">${v?face(c.name,'big-face'):`<div class="solo">${face(c.name,'big-face')}</div><div class="duo">${face(db.me.username,'mid-face')}<span class="chev">›››</span>${face(c.name,'mid-face')}</div>`}<p class="in-with">In call with</p><h2>${esc(c.name)}</h2><p id="cstat">${esc(status)}</p>
${v||c.incoming?'':`<div class="tool"><button type="button" data-k="chat" aria-label="Open chat">${I('chat')}</button><button type="button" data-k="profile" aria-label="Open profile">${I('user')}</button></div>`}</div>
<div class="ckeys">${keys}</div><button type="button" class="return" data-k="full">Return to call</button>`;
  if(c.stream)$('#near').srcObject=c.stream;const far=$('#far');if(c.remote)far.srcObject=c.remote;far.muted=!!c.silent};
setInterval(()=>{if(!call?.pc||call.pc.connectionState!=='connected')return;call.t0??=Date.now();if(!call.live){call.live=true;box.classList.add('live')}
  const s=Math.floor((Date.now()-call.t0)/1000),t=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');box.querySelectorAll('#cstat,.cstat').forEach(e=>e.textContent=t)},500);
const say=()=>$('#cstat')?.textContent||'';
document.addEventListener('click',async e=>{const el=e.target.closest('[data-k]');if(!el||!call)return;const c=call,k=el.dataset.k;
  if(k==='mute'||k==='cam'){ui(say());return}
  if(k==='spk'){c.silent=!c.silent;ui(say());toast(c.silent?'Their sound is off':'Their sound is on')}
  if(k==='mini'||k==='chat'||k==='profile'){c.mini=true;box.classList.add('mini');if(k!=='mini')location.hash=(k==='chat'?'chat/':'user/')+c.name}
  if(k==='full'){c.mini=false;box.classList.remove('mini')}
  if(k==='flip'){try{c.facing=c.facing==='environment'?'user':'environment';const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:c.facing}}),t=s.getVideoTracks()[0],old=c.stream.getVideoTracks()[0];
    if(call!==c)return t.stop();t.enabled=old.enabled;await c.pc?.getSenders().find(x=>x.track?.kind==='video')?.replaceTrack(t);c.stream.removeTrack(old);old.stop();c.stream.addTrack(t);$('#near').srcObject=c.stream}catch{toast('Could not switch the camera')}}});
// Profile: one row of actions instead of four wide buttons
for(const name of['profile','user']){const base=views[name];views[name]=u=>{const box_=document.createElement('div');box_.innerHTML=base(u);const all=[...box_.querySelectorAll('.wide')];if(all.length<2)return box_.innerHTML;
  const bar=document.createElement('div');bar.className='pf-actions';all[0].before(bar);all.forEach((b,i)=>{if(i){const t=b.textContent.trim();b.setAttribute('aria-label',t);b.className='pf-round';b.innerHTML=I(t==='QR code'?'qr':t==='Collections'?'save':'share')}bar.append(b)});return box_.innerHTML}}
render();
