// Followers / Following pages
let lists={};
async function fetchList(key,u,kind){lists[key]={busy:true};
  try{const id=u===db.me.username?uid:ids[u];if(!id)throw new Error('User not found');
    const who_=ok(await sb.from('profiles').select('private').eq('id',id).single());
    lists[key]={hidden:who_.private&&id!==uid,users:ok(await sb.rpc('nivora_follow_list',{target:id,kind})).map(x=>x.username)}}
  catch(e){console.error(e);lists[key]={error:true,users:[]}}
  render()}
function followPage(u,kind){u=u||db.me.username;const key=kind+':'+u,d=lists[key];
  if(!d&&typeof uid!=='undefined'&&uid)setTimeout(()=>lists[key]||fetchList(key,u,kind));
  const tab=(k,l)=>`<a class="${k===kind?'on':''}" href="#${k}/${esc(u)}">${l}</a>`;
  const rows=(d?.users||[]).map(n=>n===db.me.username?`<div class="r">${av(n)}<a class="grow" href="#profile"><b>${esc(n)}</b><span class="line">You</span></a></div>`:who(n)).join('');
  const msg=!d||d.busy?'Loading…':d.error?'Could not load. Run follows.sql and reload.':d.hidden?'This account is private.':kind==='followers'?'No followers yet.':'Not following anyone yet.';
  return`<div class="rf fl"><div class="rf-head"><a class="ib" href="#${u===db.me.username?'profile':'user/'+esc(u)}" aria-label="Back">${I('larrow')}</a><h1>${esc(u)}</h1></div>
<div class="tabs">${tab('followers','Followers')}${tab('following','Following')}</div>
<label class="rf-search">${I('search')}<input id="flq" placeholder="Search" aria-label="Search"></label>
<div id="flrows">${rows||`<p class="hint">${msg}</p>`}</div></div>`}
views.followers=u=>followPage(u,'followers');views.following=u=>followPage(u,'following');
document.addEventListener('input',e=>{if(e.target.id==='flq')document.querySelectorAll('#flrows .r').forEach(r=>r.hidden=!r.querySelector('b').textContent.toLowerCase().includes(e.target.value.trim().toLowerCase()))});
addEventListener('hashchange',()=>{lists={};render()});
document.addEventListener('change',async e=>{if(e.target.dataset?.s!=='priv'||typeof uid==='undefined'||!uid)return;
  const{error}=await sb.from('profiles').update({private:e.target.checked}).eq('id',uid);if(error)toast('Run follows.sql to enable private accounts')});
if(typeof load==='function'){const beforeF=load;load=async function(){await beforeF();lists={};if(typeof uid==='undefined'||!uid)return;
  const{data}=await sb.from('profiles').select('private').eq('id',uid).single();if(data){db.priv=!!data.private;save()}render()};load().catch(console.error)}
render();
