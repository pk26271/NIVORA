// Stage 5A: auth, profile, text posts, likes, follows. Baaki features abhi demo hain.
const sb=supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{flowType:'pkce'}});
let uid=null,ids={};
const ok=({data,error})=>{if(error){toast(error.message);throw error}return data};
async function load(){
  const{data:{session}}=await sb.auth.getSession();
  uid=session?.user.id||null;db.posts=[];db.chats={};db.requests=[];db.friends=[];db.following=[];
  if(!uid){db.user=null;save();return render()}
  const people=ok(await sb.from('profiles').select('id,username,name,bio').limit(100));
  ids=Object.fromEntries(people.map(p=>[p.username,p.id]));
  const me=people.find(p=>p.id===uid)||ok(await sb.from('profiles').select().eq('id',uid).single());
  db.me=me;db.user=me.username;PEOPLE.splice(0,PEOPLE.length,...people.filter(p=>p.id!==uid).map(p=>p.username));
  db.following=ok(await sb.from('follows').select('following').eq('follower',uid)).map(f=>people.find(p=>p.id===f.following)?.username).filter(Boolean);
  db.posts=ok(await sb.from('posts').select('id,body,aud,location,author:profiles!posts_author_fkey(username),likes(user_id)').order('created_at',{ascending:false}).limit(50))
    .map(p=>({id:p.id,by:p.author.username,text:p.body,aud:p.aud,loc:p.location,likes:p.likes.length,liked:p.likes.some(l=>l.user_id===uid),comments:[]}));
  save();if(['#login','#signup',''].includes(location.hash))location.hash='home';render();
}
// Capture phase: app.js ke demo handlers se pehle chalta hai
const stop=e=>{e.preventDefault();e.stopImmediatePropagation()};
document.addEventListener('submit',async e=>{const f=e.target;if(!['login','signup','create','me','newpass'].includes(f.id))return;stop(e);
  const d=Object.fromEntries(new FormData(f)),btn=f.querySelector('.primary'),err=m=>{const x=f.querySelector('.err');x?x.textContent=m:toast(m)};
  btn.disabled=true;
  try{
    if(f.id==='login'){const{error}=await sb.auth.signInWithPassword({email:d.id.trim(),password:d.password});if(error)return err(error.message);await load()}
    if(f.id==='signup'){const u=d.username.trim().toLowerCase();
      if(!d.name.trim()||!d.dob)return err('Saari fields bharein.');
      if(!/^[a-z0-9_]{3,20}$/.test(u))return err('Username: 3-20 letters, numbers ya _');
      if(d.password.length<8||d.password!==d.confirm)return err('Password 8+ ho aur dono same hon.');
      if(!d.terms)return err('Terms se sehmati zaroori hai.');
      const{data,error}=await sb.auth.signUp({email:d.email.trim(),password:d.password,options:{data:{username:u,name:d.name.trim(),dob:d.dob},emailRedirectTo:location.origin+location.pathname}});
      if(error)return err(/database/i.test(error.message)?'Shayad username pehle se liya hua hai.':error.message);
      if(data.session)await load();else err('Email check karke account confirm karein.')}
    if(f.id==='create'){if($('#preview').src&&!$('#preview').hidden)return err('Photo posts Stage 6 (Google Drive) mein aayenge. Abhi photo hatayein.');
      if(!d.text.trim())return err('Kuch likhein.');
      ok(await sb.from('posts').insert({body:d.text.trim(),aud:d.aud,location:d.loc||null}));await load();location.hash='home'}
    if(f.id==='me'){ok(await sb.from('profiles').update({name:d.name,bio:d.bio}).eq('id',uid));$('#modal').close();await load()}
    if(f.id==='newpass'){ok(await sb.auth.updateUser({password:d.p}));$('#modal').close();toast('Password badal gaya')}
  }catch(x){console.error(x)}finally{btn.disabled=false}
},true);
document.addEventListener('click',async e=>{const el=e.target.closest('[data-a]');if(!el)return;const{a,v}=el.dataset;
  if(['comments','save','delete','friend','block','report','join'].includes(a)){stop(e);return toast('Ye Stage 5 ke agle hisse mein judega')}
  if(!['like','follow','remove','logout','forgot'].includes(a))return;stop(e);
  try{
    if(a==='like'){const p=db.posts.find(x=>x.id===v);ok(p.liked?await sb.from('likes').delete().match({post_id:v,user_id:uid}):await sb.from('likes').insert({post_id:v}))}
    if(a==='follow'){if(!ids[v])return toast('User nahi mila');ok(db.following.includes(v)?await sb.from('follows').delete().match({follower:uid,following:ids[v]}):await sb.from('follows').insert({following:ids[v]}))}
    if(a==='remove'){ok(await sb.from('posts').delete().eq('id',v));$('#modal').close()}
    if(a==='logout'){await sb.auth.signOut();location.hash='login'}
    if(a==='forgot'){const m=$('#login [name=id]').value.trim();if(!m)return toast('Pehle email likhein');ok(await sb.auth.resetPasswordForEmail(m,{redirectTo:location.origin+location.pathname}));return toast('Reset email bheja gaya')}
    await load();
  }catch(x){console.error(x)}
},true);
document.addEventListener('submit',e=>{if(['send','gpost','reply'].includes(e.target.id)){stop(e);toast('Ye Stage 5 ke agle hisse mein judega')}},true);
sb.auth.onAuthStateChange(ev=>{if(ev==='PASSWORD_RECOVERY')setTimeout(()=>modal('<form id="newpass"><label>Naya password<input name="p" type="password" minlength="8" required></label><button class="primary">Save</button></form>'))});
load().catch(console.error);
