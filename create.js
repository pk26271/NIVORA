// Create flow: camera (default) / gallery > edit > details, or text > details
Object.assign(P,{camera:'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',image:'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15 9h.01',text:'M5 6h14M5 12h14M5 18h9',x:'M6 6l12 12M18 6L6 18',flip:'M5 9a7 7 0 0 1 13-2l1 2M19 4v5h-5M19 15a7 7 0 0 1-13 2l-1-2M5 20v-5h5',flash:'M13 3L5 14h6l-1 7 8-11h-6z',crop:'M7 3v14h14M3 7h14v14',rotate:'M5 12a7 7 0 1 0 2-5M5 3v5h5',sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2',contrast:'M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18',drop:'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z',filter:'M9 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM15 9a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',zoom:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4 4M8 11h6M11 8v6',undo:'M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6'});
const DEF={z:1,x:0,y:0,r:0,b:100,c:100,s:100,g:0,se:0,ratio:0};
const FILTERS={Original:{b:100,c:100,s:100,g:0,se:0},Warm:{b:104,c:100,s:115,g:0,se:25},Soft:{b:108,c:90,s:90,g:0,se:0},Vivid:{b:100,c:115,s:140,g:0,se:0},Mono:{b:105,c:110,s:100,g:100,se:0}};
const fresh=()=>({step:'camera',pics:[],i:0,tool:'',caption:'',loc:'',aud:'Public',topics:'',busy:false,error:'',facing:'environment',torch:false,shot:null});
let C=fresh(),stream=null;
const stopCam=()=>{stream?.getTracks().forEach(t=>t.stop());stream=null};
const go=s=>{if(s!=='camera')stopCam();C.step=s;C.error='';paint()};
const cb=(c,label,icon,v='',cls='')=>`<button type="button" class="${cls}" data-c="${c}" data-v="${v}" aria-label="${label}">${icon?I(icon):''}${cls.includes('act')?'':`<span>${label}</span>`}</button>`;
const bar=(title,back,right='')=>`<header>${cb(back,'Back','back','','act')}<b>${title}</b><span>${right}</span></header>`;
const next=(to,label='Next')=>cb('go',label,'',to,'primary');
const picker=(label,icon,attrs,cls='')=>`<label class="pick ${cls}">${I(icon)}<span>${label}</span><input type="file" accept="image/*" data-pick ${attrs} hidden></label>`;
function draw(p,cv,max=900){const e=p.e,side=e.r%180!==0,iw=side?p.img.height:p.img.width,ih=side?p.img.width:p.img.height,ratio=e.ratio||iw/ih;
  const W=Math.round(ratio>=1?max:max*ratio),H=Math.round(ratio>=1?max/ratio:max);cv.width=W;cv.height=H;
  const k=Math.max(W/iw,H/ih)*e.z,mx=(iw*k-W)/2,my=(ih*k-H)/2;e.x=Math.max(-1,Math.min(1,e.x));e.y=Math.max(-1,Math.min(1,e.y));
  const g=cv.getContext('2d');g.filter=`brightness(${e.b}%) contrast(${e.c}%) saturate(${e.s}%) grayscale(${e.g}%) sepia(${e.se}%)`;
  g.translate(W/2+e.x*mx,H/2+e.y*my);g.rotate(e.r*Math.PI/180);g.drawImage(p.img,-p.img.width*k/2,-p.img.height*k/2,p.img.width*k,p.img.height*k)}
const shot=(p,max)=>{const c=document.createElement('canvas');draw(p,c,max);return c.toDataURL('image/jpeg',.92)};
const redraw=()=>{const c=$('#stage');if(c)draw(C.pics[C.i],c)};
const snap=()=>{const p=C.pics[C.i];p.hist.push({...p.e});if(p.hist.length>30)p.hist.shift()};
function add(src){return new Promise(res=>{const img=new Image;img.onload=()=>{if(C.pics.length<10)C.pics.push({img,src,e:{...DEF},hist:[],alt:''});res()};img.onerror=()=>{toast('Could not open one photo');res()};img.src=src})}
const thumbs=(edit)=>`<div class="thumbs">${C.pics.map((p,i)=>`<div class="thumb ${i===C.i?'sel':''}"><button type="button" data-c="sel" data-v="${i}" aria-label="Photo ${i+1}"><img src="${p.src}" alt=""><i>${i+1}</i></button>${edit?`<span>${i?cb('left','Move earlier','back',i,'act'):''}${cb('del','Remove photo','x',i,'act')}</span>`:''}</div>`).join('')}</div>`;
const audience=()=>`<label>Audience<select data-f="aud">${[['Public','Public'],['Followers','Followers'],['Friends','Friends (only you, until friends launch)'],['Sirf main','Private']].map(([v,l])=>`<option value="${v}" ${C.aud===v?'selected':''}>${l}</option>`).join('')}</select></label>`;
const counter=(max)=>`<small class="muted" id="count">${C.caption.length}/${max}</small>`;
const fullText=()=>[C.caption.trim(),C.topics.split(/[\s,#]+/).filter(Boolean).map(t=>'#'+t).join(' ')].filter(Boolean).join('\n');
const TOOLS=[['crop','Crop','crop'],['zoom','Zoom','zoom'],['rotate','Rotate','rotate'],['b','Brightness','sun'],['c','Contrast','contrast'],['s','Saturation','drop'],['bw','B&W','contrast'],['filters','Filters','filter']];
function panel(){const t=C.tool,e=C.pics[C.i].e;if(!t)return'';
  let body='';
  if(t==='crop')body=[['Original',0],['1:1',1],['4:5',.8],['16:9',16/9]].map(([l,v])=>cb('ratio',l,'',v,e.ratio===v?'on':'')).join('');
  else if(t==='filters')body=Object.keys(FILTERS).map(n=>cb('filter',n,'',n)).join('');
  else{const[min,max,step]=t==='zoom'?[1,4,.05]:[50,150,1],k=t==='zoom'?'z':t;body=`<input type="range" data-r="${k}" min="${min}" max="${max}" step="${step}" value="${e[k]}" aria-label="${t}">`}
  return`<div class="panel">${body}${cb('tool','Apply','','','primary')}</div>`}
const modes=on=>`<div class="modes">${[['text','Text','text'],['gallery','Gallery','image'],['camera','Camera','camera']].map(([k,l,i])=>k==='gallery'?picker(l,i,'multiple','mode'):`<button type="button" class="mode ${on===k?'on':''}" data-c="${k==='camera'?'cam':'text'}" aria-pressed="${on===k}">${I(i)}<span>${l}</span></button>`).join('')}</div>`;
const publishBtn=()=>C.pics.length?`<button class="primary" disabled>Publish</button>`:`<button class="primary" data-c="publish" ${C.busy?'disabled':''}>${C.busy?'Publishing…':C.error?'Retry':'Publish'}</button>`;
const STEPS={
camera:()=>`<div class="cam">${C.shot?`<img src="${C.shot}" alt="Captured photo">`:'<video autoplay playsinline muted></video>'}
<div class="camtop">${cb('close','Close','x','','act glass')}<b>nivora</b>${cb('torch','Flash','flash','',`act glass ${C.torch?'lit':''}`)}</div>
${C.error?`<div class="note"><p>${C.error}</p>${cb('cam','Try again','','','primary')}${picker('Use device camera','camera','capture="environment"','btn')}</div>`:''}
<div class="cambottom">${C.shot?`<div class="confirm">${cb('retake','Retake','')}${cb('use','Use photo','','','primary')}</div>`:`<div class="controls">${picker(C.pics.length?`<img src="${C.pics.at(-1).src}" alt="">`:I('image'),'plus','multiple','recent').replace(/<svg class="ic"[^]*?<\/svg><span>/,'<span>')}<button type="button" class="shutter" data-c="snap" aria-label="Take photo"></button>${cb('flip','Switch camera','flip','','act glass')}</div>${C.pics.length?cb('edit',`Edit ${C.pics.length} selected`,'','','primary pill'):''}${modes('camera')}`}</div></div>`,
edit:()=>bar('Edit','cam',next('details'))+`<div class="view"><canvas id="stage" aria-label="Photo preview. Drag to move, pinch to zoom"></canvas></div>${thumbs(true)}${panel()}<div class="tools">${cb('undo','Undo','undo')}${cb('reset','Reset','x')}${TOOLS.map(([k,l,i])=>cb('tool',l,i,k,C.tool===k?'on':'')).join('')}</div>`,
text:()=>bar('Text post','close',next('details'))+`<div class="body"><textarea class="write" data-f="caption" maxlength="500" placeholder="What is on your mind?">${esc(C.caption)}</textarea>${counter(500)}<label>Topics (optional)<input data-f="topics" value="${esc(C.topics)}" placeholder="books, travel"></label></div>${modes('text')}`,
details:()=>{const n=C.pics.length;return bar('New post',n?'edit':'text')+`<div class="body">${n?`<div class="slides">${C.pics.map(p=>`<img src="${shot(p,900)}" alt="${esc(p.alt)}">`).join('')}</div><label>Caption<textarea data-f="caption" rows="3" maxlength="500">${esc(C.caption)}</textarea>${counter(500)}</label>`:`<div class="card"><p class="big">${esc(fullText()||'Nothing written yet')}</p></div>`}<label>Location (optional)<input data-f="loc" maxlength="80" value="${esc(C.loc)}"></label>${audience()}${n?'<div class="card">Photo publishing needs photo storage, which is not set up yet. You can save the edited photos for now.</div>'+cb('download','Save to device',''):''}${C.error?`<p class="err" role="alert">${esc(C.error)}</p>`:''}</div><footer>${publishBtn()}</footer>`}};
function paint(){const f=$('#flow');if(!f)return;f.innerHTML=STEPS[C.step]();if(C.step==='edit')redraw();const v=f.querySelector('video');if(v&&stream)v.srcObject=stream}
async function startCam(){stopCam();C.step='camera';C.error='';C.shot=null;C.torch=false;paint();
  try{const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:C.facing,width:{ideal:1920}},audio:false});
    if(C.step!=='camera'||route()[0]!=='create')return s.getTracks().forEach(t=>t.stop());if(document.hidden)return s.getTracks().forEach(t=>t.stop());stopCam();stream=s;paint()}
  catch(e){C.error=e.name==='NotAllowedError'?'Camera permission was denied.':'No camera is available here.';paint()}}
const acts={
  close:()=>{C=fresh();location.hash='home'},go,edit:()=>go('edit'),details:()=>go('details'),text:()=>go('text'),
  cam:startCam,flip:()=>{C.facing=C.facing==='user'?'environment':'user';startCam()},retake:startCam,
  torch:async()=>{const t=stream?.getVideoTracks()[0];if(!t?.getCapabilities?.().torch)return toast('Flash is not supported on this camera');C.torch=!C.torch;await t.applyConstraints({advanced:[{torch:C.torch}]});paint()},
  snap:()=>{const v=$('#flow video');if(!v?.videoWidth)return;const c=document.createElement('canvas');const box=v.clientWidth/v.clientHeight,w=Math.min(v.videoWidth,v.videoHeight*box),h=w/box;c.width=w;c.height=h;c.getContext('2d').drawImage(v,(v.videoWidth-w)/2,(v.videoHeight-h)/2,w,h,0,0,w,h);C.shot=c.toDataURL('image/jpeg',.95);stopCam();paint()},
  use:async()=>{await add(C.shot);C.shot=null;C.i=C.pics.length-1;go('edit')},
  sel:v=>{C.i=+v;paint()},
  del:v=>{C.pics.splice(+v,1);C.i=Math.max(0,Math.min(C.i,C.pics.length-1));C.pics.length?paint():startCam()},
  left:v=>{const i=+v;[C.pics[i-1],C.pics[i]]=[C.pics[i],C.pics[i-1]];C.i=i-1;paint()},
  tool:v=>{if(v==='rotate'){snap();const e=C.pics[C.i].e;e.r=(e.r+90)%360;return redraw()}if(v==='bw'){snap();const e=C.pics[C.i].e;e.g=e.g?0:100;return redraw()}if(v)snap();C.tool=v;paint()},
  ratio:v=>{snap();C.pics[C.i].e.ratio=+v;paint()},filter:v=>{snap();Object.assign(C.pics[C.i].e,FILTERS[v]);redraw()},
  undo:()=>{const p=C.pics[C.i],h=p.hist.pop();if(!h)return toast('Nothing to undo');p.e=h;paint()},
  reset:()=>{snap();C.pics[C.i].e={...DEF};paint()},
  download:()=>C.pics.forEach((p,i)=>{const a=document.createElement('a');a.href=shot(p,1600);a.download=`nivora-${i+1}.jpg`;a.click()}),
  publish:async()=>{if(C.busy)return;const body=fullText();if(!body||body.length>500){C.error=body?'Keep text and topics within 500 characters.':'Write something first.';return paint()}
    C.busy=true;C.error='';paint();
    try{const{error}=await sb.from('posts').insert({body,aud:C.aud,location:C.loc||null});if(error)throw error;C=fresh();toast('Post published');location.hash='home';await load()}
    catch(e){C.busy=false;C.error=e.message||'Publishing failed';paint()}}};
views.create=()=>'<div id="flow" class="flow"></div>';
let wasOn=false;const prev=render;render=function(){prev();const on=route()[0]==='create'&&!!db.user;document.body.classList.toggle('inflow',on);const entered=on&&!wasOn;wasOn=on;if(on){$('#nav').innerHTML='';entered?startCam():paint()}else stopCam()};
document.addEventListener('click',e=>{const el=e.target.closest('[data-c]');if(el)acts[el.dataset.c]?.(el.dataset.v)});
document.addEventListener('change',async e=>{const t=e.target;if(!t.matches('[data-pick]')||!t.files.length)return;
  for(const f of [...t.files].filter(f=>f.type.startsWith('image/')))await add(URL.createObjectURL(f));C.i=Math.max(0,C.pics.length-1);go('edit')});
document.addEventListener('input',e=>{const t=e.target,{f,r}=t.dataset;
  if(f==='alt')C.pics[C.i].alt=t.value;else if(f){C[f]=t.value;if(f==='caption')$('#count').textContent=t.value.length+'/500'}
  if(r){C.pics[C.i].e[r]=+t.value;redraw()}});
// Drag to reposition, pinch to zoom
const pts=new Map;
document.addEventListener('pointerdown',e=>{if(e.target.id!=='stage')return;e.target.setPointerCapture(e.pointerId);if(!pts.size)snap();pts.set(e.pointerId,[e.clientX,e.clientY])});
document.addEventListener('pointermove',e=>{const o=pts.get(e.pointerId);if(!o||!$('#stage'))return;const p=C.pics[C.i].e,box=$('#stage').getBoundingClientRect(),other=[...pts].find(([id])=>id!==e.pointerId)?.[1];
  if(other){const a=Math.hypot(o[0]-other[0],o[1]-other[1]),n=Math.hypot(e.clientX-other[0],e.clientY-other[1]);if(a)p.z=Math.max(1,Math.min(4,p.z*n/a))}
  else{p.x+=(e.clientX-o[0])*2/box.width;p.y+=(e.clientY-o[1])*2/box.height}
  pts.set(e.pointerId,[e.clientX,e.clientY]);redraw()});
for(const t of['pointerup','pointercancel'])document.addEventListener(t,e=>pts.delete(e.pointerId));
document.addEventListener('visibilitychange',()=>{if(route()[0]!=='create')return;if(document.hidden)stopCam();else if(C.step==='camera'&&!C.shot)startCam()});
render();
