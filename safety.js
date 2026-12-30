// Safety: report post, mute, message privacy, break reminder, extra admin tabs
let muted=[],dmFrom='everyone';
P.mute='M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6';
TABS.push(['insights','Insights'],['hidden','Hidden posts'],['words','Word filter']);
PANES.insights=d=>d.map(x=>card(esc(x.day),`${x.signups} signups · ${x.posts} posts · ${x.messages} messages`)).join('');
PANES.hidden=d=>d.map(p=>card('@'+esc(p.username),esc(p.body||'Photo post'),abtn('Restore','unhide',`data-t="${p.id}"`)+abtn('Delete','delete_post',`data-t="${p.id}"`,'red'))).join('');
PANES.words=d=>form('adword','Block a word or phrase','plus')+d.map(w=>card(esc(w),'Blocked in posts and comments',abtn('Remove','del_word',`data-w="${esc(w)}"`))).join('');
document.addEventListener('submit',e=>{if(e.target.id!=='adword')return;e.preventDefault();admRun('add_word',{txt:new FormData(e.target).get('t').trim()})},true);
const sbtn=(icon,label,attr)=>`<button type="button" class="item" ${attr}><span class="ic-c">${I(icon)}</span><b>${label}</b></button>`;
// Runs after app.js has opened the post menu
document.addEventListener('click',e=>{const o=e.target.closest('[data-a=options]');if(!o)return;const p=db.posts.find(x=>String(x.id)===o.dataset.v);if(!p||p.by===db.me.username)return;
  $('#modal [data-a=report]')?.remove();
  $('#modal').insertAdjacentHTML('afterbegin',sbtn('help','Report post',`data-sf="rpost" data-v="${p.id}"`)+sbtn('mute','Mute @'+esc(p.by),`data-sf="mute" data-v="${esc(p.by)}"`))});
views.muted=()=>wrap('Muted accounts',muted.map(u=>`<div class="nrow">${av(u)}<span class="grow"><b>${esc(u)}</b><span>Posts hidden from your feed</span></span><button type="button" class="pg-btn soft" data-sf="unmute" data-v="${esc(u)}">Unmute</button></div>`).join('')||'<p class="hint">You have not muted anyone.</p>');
document.addEventListener('click',async e=>{const w=e.target.closest('[data-w]');if(w)return admRun('del_word',{txt:w.dataset.w});
  const el=e.target.closest('[data-sf]');if(!el)return;const{sf,v}=el.dataset;
  if(sf==='rpost')return modal(`<h2>Report post</h2><form id="preport" data-id="${v}"><select name="r"><option>Spam</option><option>Harassment or bullying</option><option>Hate speech</option><option>Nudity or sexual content</option><option>Violence</option><option>Self-harm</option><option>False information</option><option>Child safety</option></select><button class="primary">Send report</button></form>`);
  try{ok(sf==='mute'?await sb.from('mutes').insert({muted:ids[v]}):await sb.from('mutes').delete().match({user_id:uid,muted:ids[v]}));$('#modal').close();toast(sf==='mute'?'Muted':'Unmuted');await load()}catch(x){console.error(x)}});
document.addEventListener('submit',async e=>{const f=e.target;if(f.id!=='preport')return;e.preventDefault();const p=db.posts.find(x=>String(x.id)===f.dataset.id),reason=new FormData(f).get('r');
  const{error}=await sb.from('reports').insert({target:ids[p.by],post_id:p.id,reason:'Post: '+reason});$('#modal').close();
  toast(!error?'Report sent. Thank you.':error.code==='23505'?'You already reported this':error.message);
  if(!error&&reason==='Self-harm')modal('<h2>You are not alone</h2><p>If someone is in immediate danger, call 112. Free mental health support in India: Tele-MANAS 14416.</p>')},true);
const settingsS=views.settings;
views.settings=()=>settingsS().replace('<h2>Preferences</h2>',`<h2>Preferences</h2><div class="r"><span class="dot">${I('chat')}</span><div class="grow"><b>Only people I follow can message me</b><span class="line">Also applies to calls</span></div><input type="checkbox" class="sw" data-dm aria-label="Only people I follow can message me" ${dmFrom==='following'?'checked':''}></div><div class="r"><span class="dot">${I('mute')}</span><a class="grow" href="#muted"><b>Muted accounts</b><span class="line">${muted.length} muted</span></a></div>`);
document.addEventListener('change',async e=>{if(!e.target.matches('[data-dm]'))return;dmFrom=e.target.checked?'following':'everyone';const{error}=await sb.from('profiles').update({dm_from:dmFrom}).eq('id',uid);if(error)toast('Run safety.sql first')});
setInterval(()=>{if(!document.hidden&&typeof uid!=='undefined'&&uid)toast('You have been here for a while. Time for a short break?')},45*60*1000);
if(typeof load==='function'){const beforeS=load;load=async function(){await beforeS();muted=[];if(!uid)return;
  const[m,me]=await Promise.all([sb.from('mutes').select('muted').eq('user_id',uid),sb.from('profiles').select('dm_from').eq('id',uid).single()]);
  if(m.error)return;muted=m.data.map(x=>nameOf(x.muted)).filter(Boolean);dmFrom=me.data?.dm_from||'everyone';db.posts=db.posts.filter(p=>!muted.includes(p.by));save();render()};load().catch(console.error)}
render();
