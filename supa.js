// Supabase: auth, profile, posts, likes, follows, comments, saves, realtime chat.
const sb=supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{flowType:'pkce'}});
let uid=null,ids={},channel=null,presence=null;
const nameOf=id=>Object.keys(ids).find(n=>ids[n]===id);
async function loadChats(){
  const rows=ok(await sb.from('messages').select('sender,receiver,body,read_at,created_at').order('created_at',{ascending:false}).limit(500)).reverse();
  db.chats={};
  for(const m of rows){const me=m.sender===uid,u=nameOf(me?m.receiver:m.sender);if(!u)continue;
    (db.chats[u]??=[]).push({me,t:m.body,at:new Date(m.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),unread:!me&&!m.read_at,read:!!m.read_at,ts:m.created_at})}
}
function markRead(){const[v,u]=route();if(uid&&v==='chat'&&ids[u])sb.from('messages').update({read_at:new Date().toISOString()}).eq('sender',ids[u]).eq('receiver',uid).is('read_at',null).then(({error})=>error&&console.error(error))}
// New message aane par type kiya hua text bachakar screen dobara banata hai
async function refreshChat(){await loadChats();const[v]=route();if(v!=='chat'&&v!=='messages')return save();
  const q=v==='chat'?'#send [name=t]':'#chatq',old=$(q)?.value;markRead();render();if(old&&$(q))$(q).value=old}
function listen(){if(channel)return;
  channel=sb.channel('dm-'+uid).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'receiver=eq.'+uid},()=>{toast('New message');refreshChat().catch(console.error)})
    .on('postgres_changes',{event:'UPDATE',schema:'public',table:'messages',filter:'sender=eq.'+uid},()=>refreshChat().catch(console.error)).subscribe();
  const p=sb.channel('online',{config:{presence:{key:uid}}});presence=p;
  p.on('presence',{event:'sync'},()=>{online=new Set(Object.keys(p.presenceState()).map(nameOf));const v=route()[0];if(v==='chat'||v==='messages')render()}).subscribe(s=>s==='SUBSCRIBED'&&localStorage.nivora_hide!=='1'&&p.track({at:Date.now()}))}
const ok=({data,error})=>{if(error){toast(error.message);throw error}return data};
async function load(){
  const{data:{session}}=await sb.auth.getSession();
  uid=session?.user.id||null;if(!uid){db.posts=[];db.chats={};db.requests=[];db.friends=[];db.following=[];}
  if(!uid){if(channel){sb.removeChannel(channel);sb.removeChannel(presence);channel=null;online=new Set}db.user=null;save();return render()}
  const people=ok(await sb.from('profiles').select('id,username,name,bio').limit(1000));
  ids=Object.fromEntries(people.map(p=>[p.username,p.id]));
  const me=people.find(p=>p.id===uid)||ok(await sb.from('profiles').select().eq('id',uid).single());
  db.me=me;db.user=me.username;PEOPLE.splice(0,PEOPLE.length,...people.filter(p=>p.id!==uid).map(p=>p.username));
  db.following=ok(await sb.from('follows').select('following').eq('follower',uid)).map(f=>people.find(p=>p.id===f.following)?.username).filter(Boolean);
  db.posts=ok(await sb.from('posts').select('id,body,aud,location,author:profiles!posts_author_fkey(username),likes(user_id),comments(body,user_id,created_at)').order('created_at',{ascending:false}).limit(50))
    .map(p=>({id:p.id,by:p.author.username,text:p.body,aud:p.aud,loc:p.location,likes:p.likes.length,liked:p.likes.some(l=>l.user_id===uid),comments:p.comments.sort((a,b)=>a.created_at.localeCompare(b.created_at)).map(c=>'@'+(nameOf(c.user_id)||'user')+': '+c.body)}));
  const saved=ok(await sb.from('saves').select('post_id')).map(x=>x.post_id);db.posts.forEach(p=>p.saved=saved.includes(p.id));
  await loadChats();listen();
  save();if(['#login','#signup',''].includes(location.hash))location.hash='home';markRead();render();
}
// Capture phase: runs before the demo handlers in app.js
const stop=e=>{e.preventDefault();e.stopImmediatePropagation()};
document.addEventListener('submit',async e=>{const f=e.target;if(!['login','signup','create','me','newpass'].includes(f.id))return;stop(e);
  const d=Object.fromEntries(new FormData(f)),btn=f.querySelector('.primary'),err=m=>{const x=f.querySelector('.err');x?x.textContent=m:toast(m)};
  btn.disabled=true;
  try{
    if(f.id==='login'){let email=(d.ident||"").trim().replace(/^@/,'');
      if(!email.includes('@')){const r=await sb.rpc('nivora_login_email',{u:email,p:d.password});
        if(r.error)return err('Username login is not set up. Use your email.');
        if(r.data==='LOCKED')return err('Too many attempts. Wait 15 minutes or log in with email.');
        if(!r.data)return err('Invalid login credentials');email=r.data}
      const{error}=await sb.auth.signInWithPassword({email,password:d.password});if(error)return err(error.message);await load()}
    if(f.id==='signup'){const u=d.username.trim().toLowerCase();
      if(!d.name.trim()||!d.dob)return err('Fill in all fields.');
      if(!/^[a-z0-9_]{3,20}$/.test(u))return err('Username: 3-20 letters, numbers or _');
      if(/^(admin|support|help|official|nivora|moderator|security)/.test(u))return err('Usernames starting with admin, support, help, official, nivora, moderator or security are reserved.');
      if(d.password.length<8||d.password!==d.confirm)return err('Passwords must match and be 8+ characters.');
      if(!d.terms)return err('You must accept the terms.');
      if(!d.consent)return err('Your consent is needed to create an account.');
      const adult=new Date(d.dob);adult.setFullYear(adult.getFullYear()+18);if(adult>new Date())return err('You must be 18 or older to use Nivora.');
      const mail=d.email.trim().toLowerCase(),dom=mail.split('@')[1]||'',typo={'gmial.com':'gmail.com','gmai.com':'gmail.com','gamil.com':'gmail.com','gmail.co':'gmail.com','gmail.con':'gmail.com','gnail.com':'gmail.com','yaho.com':'yahoo.com','hotmial.com':'hotmail.com','outlok.com':'outlook.com'}[dom];
      if(!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(mail))return err('Enter a valid email address.');
      if(typo)return err('Did you mean @'+typo+'?');
      const{data,error}=await sb.auth.signUp({email:d.email.trim(),password:d.password,options:{data:{username:u,name:d.name.trim(),dob:d.dob,consent_version:'2027-01'},emailRedirectTo:location.origin+location.pathname}});
      if(error)return err(/database/i.test(error.message)?'Could not create the account. The username may be taken, or signups are closed.':/already registered/i.test(error.message)?'This email already has an account. Log in or use Forgot password.':error.message);
      if(data.session)await load();else err('Open the link we emailed you to confirm your account, then log in. Check Spam too.')}
    if(f.id==='create'){if($('#preview').src&&!$('#preview').hidden)return err('Photo posts arrive in Stage 6 (Google Drive). Remove the photo for now.');
      if(!d.text.trim())return err('Write something.');
      ok(await sb.from('posts').insert({body:d.text.trim(),aud:d.aud,location:d.loc||null}));await load();location.hash='home'}
    if(f.id==='me'){ok(await sb.from('profiles').update({name:d.name,bio:d.bio}).eq('id',uid));$('#modal').close();await load()}
    if(f.id==='newpass'){ok(await sb.auth.updateUser({password:d.p}));$('#modal').close();toast('Password changed')}
  }catch(x){console.error(x);err("Error: "+x.message)}finally{btn.disabled=false}
},true);
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el)return;const{a,v}=el.dataset;
  if(!['like','save','follow','remove','logout','forgot'].includes(a))return;stop(e);
  try{
    if(a==='like'){const p=db.posts.find(x=>x.id===v);ok(p.liked?await sb.from('likes').delete().match({post_id:v,user_id:uid}):await sb.from('likes').insert({post_id:v}))}
    if(a==='save'){const p=db.posts.find(x=>x.id===v);ok(p.saved?await sb.from('saves').delete().match({post_id:v,user_id:uid}):await sb.from('saves').insert({post_id:v}))}
    if(a==='follow'){if(!ids[v])return toast('User not found');if(db.following.includes(v))ok(await sb.from('follows').delete().match({follower:uid,following:ids[v]}));else if(window.followOrRequest)await followOrRequest(v);else ok(await sb.from('follows').insert({following:ids[v]}))}
    if(a==='remove'){await sb.functions.invoke('drive',{body:{action:'cleanup',id:v}});ok(await sb.from('posts').delete().eq('id',v));$('#modal').close()}
    if(a==='logout'){await sb.auth.signOut();location.hash='login'}
    if(a==='forgot'){const m=$('#login [name=ident]').value.trim();if(!m)return toast('Enter your email first');ok(await sb.auth.resetPasswordForEmail(m,{redirectTo:location.origin+location.pathname}));return toast('Reset email sent')}
    await load();
  }catch(x){console.error(x)}
},true);
document.addEventListener('submit',async e=>{const f=e.target;if(f.id!=='send'&&f.id!=='reply')return;stop(e);
  const text=new FormData(f).get('t').trim(),btn=f.querySelector('.primary');if(!text)return;btn.disabled=true;
  try{
    if(f.id==='send'){const to=ids[f.dataset.u];if(!to)return toast('User not found');ok(await sb.from('messages').insert({receiver:to,body:text}));f.reset();await refreshChat()}
    else{ok(await sb.from('comments').insert({post_id:f.dataset.id,body:text.slice(0,300)}));$('#modal').close();await load();toast('Reply sent')}
  }catch(x){console.error(x);err("Error: "+x.message)}finally{btn.disabled=false}
},true);
addEventListener('hashchange',markRead);
sb.auth.onAuthStateChange(ev=>{if(ev==='PASSWORD_RECOVERY')setTimeout(()=>modal('<form id="newpass"><label>New password<input name="p" type="password" minlength="8" required></label><button class="primary">Save</button></form>'))});


// If polish.js is not uploaded, still load the data
addEventListener('DOMContentLoaded',()=>{if(typeof running==='undefined')load().catch(e=>{console.error(e);loadError=true}).finally(()=>{loading=false;render()})});
