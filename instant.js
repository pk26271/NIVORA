// Like, save, follow, join and reply update in place: no reload, no blink
const busyKeys=new Set;
async function quick(key,apply,undo,request){if(busyKeys.has(key))return;busyKeys.add(key);apply();save();
  try{const{error}=await request();if(error)throw error}catch(e){undo();save();toast(e.message)}finally{busyKeys.delete(key)}}
const same=(a,v)=>document.querySelectorAll(`[data-a="${a}"][data-v="${CSS.escape(v)}"]`);
window.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el||typeof uid==='undefined'||!uid)return;const{a,v}=el.dataset;
  if(!['like','save','follow','join'].includes(a))return;
  if(a==='follow'&&typeof followOrRequest==='function')return;
  e.preventDefault();e.stopPropagation();
  if(a==='like'||a==='save'){const p=db.posts.find(x=>String(x.id)===v);if(!p)return;
    const flag=a==='like'?'liked':'saved',table=a==='like'?'likes':'saves',was=!!p[flag];
    const set=on=>{if(!!p[flag]===on)return;p[flag]=on;if(a==='like')p.likes+=on?1:-1;same(a,v).forEach(b=>{b.classList.toggle('on',on);const n=b.querySelector('span');if(a==='like'&&n)n.textContent=p.likes})};
    return quick(a+v,()=>set(!was),()=>set(was),()=>was?sb.from(table).delete().match({post_id:v,user_id:uid}):sb.from(table).insert({post_id:v}))}
  const list_=a==='follow'?db.following:db.joined,was=list_.includes(v);
  const set=on=>{const i=list_.indexOf(v);if(on&&i<0)list_.push(v);if(!on&&i>-1)list_.splice(i,1);
    same(a,v).forEach(b=>{b.textContent=a==='follow'?(on?'Following':'Follow'):(on?'Leave':'Join');if(b.matches('.pg-btn,.pill-b'))b.classList.toggle('soft',on)})};
  quick(a+v,()=>set(!was),()=>set(was),()=>a==='follow'?(was?sb.from('follows').delete().match({follower:uid,following:ids[v]}):sb.from('follows').insert({following:ids[v]}))
    :(was?sb.from('members').delete().match({community_id:groupIds[v],user_id:uid}):sb.from('members').insert({community_id:groupIds[v]})))},true);
window.addEventListener('submit',async e=>{const f=e.target;if(f.id!=='reply')return;e.preventDefault();e.stopPropagation();
  const text=new FormData(f).get('t').trim(),id=f.dataset.id,p=db.posts.find(x=>String(x.id)===id);if(!text||!p)return;$('#modal').close();
  const{error}=await sb.from('comments').insert({post_id:id,body:text.slice(0,300)});if(error)return toast(error.message);
  p.comments.push('@'+db.me.username+': '+text);save();same('comments',id).forEach(b=>{const n=b.querySelector('span');if(n)n.textContent=p.comments.length});toast('Reply sent')},true);
// Background reloads draw the screen once, when all data is ready
let quiet=0,ready=false;const drawScreen=render;render=function(){if(quiet&&ready)return;drawScreen()};
const fullLoad=load;load=async function(){quiet++;try{await fullLoad()}finally{quiet--;if(!quiet){ready=db.posts.length>0;const y=scrollY;drawScreen();scrollTo(0,y)}}};
load().catch(console.error);
