// Stage 5C: friends, communities, notifications, block/report, account delete
let groupIds={},notes=[],followers=[],asked={},noteChannel=null;
async function social(){
  if(!uid){notes=[];if(noteChannel){sb.removeChannel(noteChannel);noteChannel=null}return}
  const[fr,cm,mem,bl,fo,nt,gp]=(await Promise.all([
    sb.from('friends').select('requester,addressee,status'),sb.from('communities').select('id,name').order('name'),
    sb.from('members').select('community_id').eq('user_id',uid),sb.from('blocks').select('blocked'),
    sb.from('follows').select('follower').eq('following',uid),
    sb.from('notifications').select('actor,kind,read_at,created_at').order('created_at',{ascending:false}).limit(50),
    sb.from('posts').select('id,community_id').not('community_id','is',null)])).map(ok);
  const names=a=>a.map(nameOf).filter(Boolean);
  db.friends=names(fr.filter(f=>f.status==='accepted').map(f=>f.requester===uid?f.addressee:f.requester));
  db.requests=names(fr.filter(f=>f.status==='pending'&&f.addressee===uid).map(f=>f.requester));
  asked=Object.fromEntries(names(fr.filter(f=>f.status==='pending'&&f.requester===uid).map(f=>f.addressee)).map(n=>[n,1]));
  groupIds=Object.fromEntries(cm.map(c=>[c.name,c.id]));GROUPS.splice(0,GROUPS.length,...cm.map(c=>c.name));
  db.joined=cm.filter(c=>mem.some(m=>m.community_id===c.id)).map(c=>c.name);
  db.blocked=names(bl.map(b=>b.blocked));followers=names(fo.map(f=>f.follower));notes=nt;
  for(const p of db.posts){const g=gp.find(x=>x.id===p.id);if(g)p.group=cm.find(c=>c.id===g.community_id)?.name}
  noteChannel??=sb.channel('notes-'+uid).on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:'user_id=eq.'+uid},()=>{toast('New notification');if(!['create','chat'].includes(route()[0]))load().catch(console.error)}).subscribe();
  save();render();
}
const coreLoad=load;
load=async function(){await coreLoad();try{await social()}catch(e){console.error(e);toast('Run stage5c.sql in Supabase')}};
views.notifications=()=>{if(notes.some(n=>!n.read_at)){const at=new Date().toISOString();notes.forEach(n=>n.read_at??=at);sb.from('notifications').update({read_at:at}).is('read_at',null).then()}
  return`<h1>Notifications</h1>${db.requests.length?'<a class="card" href="#friends">Review friend requests</a>':''}${list(notes,n=>{const u=nameOf(n.actor)||'user';return`<a class="card" href="#user/${esc(u)}"><span><b>@${esc(u)}</b> ${esc(n.kind)}</span><span class="muted">${new Date(n.created_at).toLocaleString()}</span></a>`},'No notifications yet.')}`};
const oldProfile=views.profile;views.profile=()=>oldProfile().replace('0 Followers',followers.length+' Followers');
const done=async(q,msg)=>{ok(await q);$('#modal').close();await load();if(msg)toast(msg)};
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el)return;const{a,v}=el.dataset;
  if(a==='people'&&v==='followers'){stop(e);return modal('<h2>Followers</h2>'+(followers.map(u=>`<p>@${esc(u)}</p>`).join('')||'<p>No one yet.</p>'))}
  if(!['friend','accept','decline','doblock','unblock','join','wipe'].includes(a))return;stop(e);el.disabled=true;
  try{
    if(a==='friend'){if(db.friends.includes(v))return toast('You are friends');if(asked[v])return toast('Request already sent');if(db.requests.includes(v))return location.hash='friends';await done(sb.from('friends').insert({addressee:ids[v]}),'Request sent')}
    if(a==='accept')await done(sb.from('friends').update({status:'accepted'}).match({requester:ids[v],addressee:uid}));
    if(a==='decline')await done(sb.from('friends').delete().match({requester:ids[v],addressee:uid}));
    if(a==='doblock')await done(sb.from('blocks').insert({blocked:ids[v]}),'User blocked');
    if(a==='unblock')await done(sb.from('blocks').delete().match({blocker:uid,blocked:ids[v]}));
    if(a==='join'){const id=groupIds[v];await done(db.joined.includes(v)?sb.from('members').delete().match({community_id:id,user_id:uid}):sb.from('members').insert({community_id:id}))}
    if(a==='wipe'){if(window.eraseFiles)await eraseFiles();ok(await sb.rpc('delete_me'));await sb.auth.signOut({scope:'local'});localStorage.removeItem('nivora');location.hash='signup';location.reload()}
  }catch(x){console.error(x)}finally{el.disabled=false}
},true);
document.addEventListener('submit',async e=>{const f=e.target;if(!['report','newgroup','gpost'].includes(f.id))return;stop(e);
  const btn=f.querySelector('button');btn.disabled=true;
  try{
    if(f.id==='report'){const u=$('#modal h2').textContent.split('@')[1];await done(sb.from('reports').insert({target:ids[u],reason:f.querySelector('select').value}),'Report sent')}
    if(f.id==='newgroup'){const name=new FormData(f).get('g').trim();if(name.length<2)return toast('Name is too short');const c=ok(await sb.from('communities').insert({name}).select('id').single());await done(sb.from('members').insert({community_id:c.id}),'Community created')}
    if(f.id==='gpost'){const body=new FormData(f).get('t').trim().slice(0,500);if(body)await done(sb.from('posts').insert({body,community_id:groupIds[f.dataset.g]}),'Posted')}
  }catch(x){console.error(x)}finally{btn.disabled=false}
},true);
load().catch(console.error);
