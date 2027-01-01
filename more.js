// Follow requests, comment control, account security
let sent=new Set,incoming=[];
async function followOrRequest(v){
  if(sent.has(v)){ok(await sb.from('follow_requests').delete().match({follower:uid,following:ids[v]}));return toast('Request cancelled')}
  const{error}=await sb.from('follows').insert({following:ids[v]});if(!error)return;
  if(error.code!=='42501')return ok({error});
  ok(await sb.from('follow_requests').insert({following:ids[v]}));toast('Follow request sent')}
const friendsM=views.friends;
views.friends=()=>{const rows=incoming.map(u=>`<div class="nrow">${av(u)}<a class="grow" href="#user/${esc(u)}"><b>${esc(u)}</b><span>Wants to follow you</span></a><button type="button" class="pg-btn" data-fr="yes" data-v="${esc(u)}">Approve</button><button type="button" class="pg-btn soft" data-fr="no" data-v="${esc(u)}" aria-label="Decline">${I('x')}</button></div>`).join('');
  return friendsM().replace('<div class="hm-title"><h1>Friend requests</h1></div>',()=>'<div class="hm-title"><h1>Requests</h1></div>'+(rows?'<h2 class="sub">Follow requests</h2>'+rows+'<h2 class="sub">Friend requests</h2>':''))};
const settingsM=views.settings;
views.settings=()=>settingsM().replace('Hides your follower and following lists','Only approved followers see your posts').replace('<h2>Preferences</h2>',()=>'<h2>Preferences</h2>'+`<div class="r"><span class="dot">${I('friends')}</span><div class="grow"><b>Follow requests</b><span class="line">${incoming.length} waiting</span></div><a class="pill-b soft btn" href="#friends">View</a></div>`);
document.addEventListener('click',async e=>{const el=e.target.closest('[data-fr]');if(!el)return;const{fr,v}=el.dataset;
  try{if(fr==='pass')return modal('<h2>New password</h2><form id="newpass"><input name="p" type="password" minlength="8" placeholder="New password" required><button class="primary">Save</button></form>');
    if(fr==='all'){await sb.auth.signOut({scope:'global'});location.hash='login';return load()}
    ok(fr==='yes'?await sb.rpc('nivora_approve',{who:ids[v]}):await sb.from('follow_requests').delete().match({follower:ids[v],following:uid}));await load()}catch(x){console.error(x)}});
// Show "Requested" on buttons for pending follow requests
new MutationObserver(()=>document.querySelectorAll('[data-a=follow]').forEach(b=>{if(sent.has(b.dataset.v)&&b.textContent!=='Requested')b.textContent='Requested'})).observe(document.getElementById('app'),{childList:true,subtree:true});
if(typeof load==='function'){const beforeM=load;load=async function(){await beforeM();sent=new Set;incoming=[];if(!uid)return;
  const[r]=await Promise.all([sb.from('follow_requests').select('follower,following')]);
  if(r.error)return;sent=new Set(r.data.filter(x=>x.follower===uid).map(x=>nameOf(x.following)));incoming=r.data.filter(x=>x.following===uid).map(x=>nameOf(x.follower)).filter(Boolean);
  if(incoming.length&&route()[0]==='home')toast(incoming.length+' follow request(s) waiting');render()}}
render();
