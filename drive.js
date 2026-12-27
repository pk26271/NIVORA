// Stage 6: Google Drive photo posts through the "drive" Edge Function
let driveOn=null;const urls=new Map;
async function drive(body){const{data,error}=await sb.functions.invoke('drive',{body});
  if(error){let m='Drive service is not reachable';try{m=(await error.context.json()).error||m}catch{}throw new Error(m)}return data}
async function publishPhotos(){if(C.busy)return;C.busy=true;C.error='';paint();
  try{const form=new FormData;
    for(const p of C.pics)form.append('photo',await(await fetch(shot(p,1600))).blob(),'photo.jpg');
    form.append('alts',JSON.stringify(C.pics.map(p=>p.alt)));form.append('body',C.caption.trim());form.append('aud',C.aud);form.append('loc',C.loc);
    const r=await drive(form);if(!r?.id)throw new Error('Publish was not confirmed');
    C=fresh();toast('Post published');location.hash='home';await load()}
  catch(e){C.busy=false;C.error=e.message;paint()}}
const pics=p=>`<div class="slides">${p.media.map((m,i)=>`<img data-media="${p.id}:${i}" alt="${esc(m.alt||'Post photo')}">`).join('')}</div>`;
const plainPost=post;post=p=>p.media?.length?plainPost(p).replace('<p class="big">',()=>pics(p)+'<p class="big">'):plainPost(p);
async function hydrate(){for(const img of document.querySelectorAll('img[data-media]:not([data-go])')){img.dataset.go=1;const key=img.dataset.media,[id,i]=key.split(':');
  if(!urls.has(key))urls.set(key,drive({action:'media',id,i:+i}).then(b=>URL.createObjectURL(b)));
  urls.get(key).then(u=>img.src=u,e=>{urls.delete(key);img.alt='Photo unavailable: '+e.message})}}
new MutationObserver(hydrate).observe(document.body,{childList:true,subtree:true});
const beforeDrive=load;load=async function(){await beforeDrive();if(!uid){driveOn=null;urls.clear();return}
  const{data,error}=await sb.from('posts').select('id,media').neq('media','[]');
  if(error)return toast('Run stage6.sql in Supabase');
  for(const p of db.posts)p.media=data.find(x=>x.id===p.id)?.media||[];
  try{driveOn=(await drive({action:'status'})).connected}catch{driveOn=null}render()};
const oldSettings=views.settings;views.settings=()=>oldSettings().replace('Not connected. Coming in Stage 6.',()=>driveOn===null?'Drive service is not set up yet.':driveOn?'Connected':'Not connected')
  .replace('<h2>Blocked users',()=>(driveOn===null?'':`<button type="button" data-drive="${driveOn?'off':'on'}">${driveOn?'Disconnect':'Connect'} Google Drive</button>`)+'<h2>Blocked users');
document.addEventListener('click',async e=>{const el=e.target.closest('[data-drive]');if(!el)return;
  if(el.dataset.drive==='off'){try{await drive({action:'disconnect'});driveOn=false;urls.clear();render()}catch(x){toast(x.message)}return}
  const state=crypto.randomUUID(),redirect=new URL('drive.html',location.href.split(/[?#]/)[0]).href;
  localStorage.nivora_oauth=JSON.stringify({state,redirect});
  location.href='https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:GOOGLE_CLIENT_ID,redirect_uri:redirect,response_type:'code',scope:'https://www.googleapis.com/auth/drive.file',access_type:'offline',prompt:'consent',state})});
load().catch(console.error);
