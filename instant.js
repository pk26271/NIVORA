// Like, save, follow, join and reply update in place: no reload, no blink
const busyKeys=new Set;
async function quick(key,apply,undo,request){if(busyKeys.has(key))return;busyKeys.add(key);apply();save();
  try{const{error}=await request();if(error)throw error}catch(e){undo();save();toast(e.message)}finally{busyKeys.delete(key)}}
const same=(a,v)=>document.querySelectorAll(`[data-a="${a}"][data-v="${CSS.escape(v)}"]`);
async function follow(v){if(busyKeys.has('f'+v)||!ids[v])return;busyKeys.add('f'+v);
  const reqs=typeof sent==='undefined'?new Set:sent,label=t=>same('follow',v).forEach(b=>{b.textContent=t;if(b.matches('.pg-btn,.pill-b'))b.classList.toggle('soft',t!=='Follow')});
  const drop=()=>{const i=db.following.indexOf(v);if(i>-1)db.following.splice(i,1)};
  try{if(db.following.includes(v)){ok(await sb.from('follows').delete().match({follower:uid,following:ids[v]}));drop();label('Follow')}
    else if(reqs.has(v)){ok(await sb.from('follow_requests').delete().match({follower:uid,following:ids[v]}));reqs.delete(v);label('Follow')}
    else{label('Following');const{error}=await sb.from('follows').insert({following:ids[v]});
      if(!error)db.following.push(v);else if(error.code==='42501'){ok(await sb.from('follow_requests').insert({following:ids[v]}));reqs.add(v);label('Requested');toast('Follow request sent')}else{label('Follow');toast(error.message)}}
    save()}catch(e){console.error(e)}finally{busyKeys.delete('f'+v)}}
window.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el||typeof uid==='undefined'||!uid)return;const{a,v}=el.dataset;
  if(!['like','save','follow','join'].includes(a))return;
  e.preventDefault();e.stopPropagation();
  if(a==='like'||a==='save'){const p=db.posts.find(x=>String(x.id)===v);if(!p)return;
    const flag=a==='like'?'liked':'saved',table=a==='like'?'likes':'saves',was=!!p[flag];
    const set=on=>{if(!!p[flag]===on)return;p[flag]=on;if(a==='like')p.likes+=on?1:-1;same(a,v).forEach(b=>{b.classList.toggle('on',on);const n=b.querySelector('span');if(a==='like'&&n)n.textContent=p.likes})};
    return quick(a+v,()=>set(!was),()=>set(was),()=>was?sb.from(table).delete().match({post_id:v,user_id:uid}):sb.from(table).insert({post_id:v}))}
  if(a==='follow')return follow(v);
  const list_=db.joined,was=list_.includes(v);
  const set=on=>{const i=list_.indexOf(v);if(on&&i<0)list_.push(v);if(!on&&i>-1)list_.splice(i,1);
    same(a,v).forEach(b=>{b.textContent=on?'Leave':'Join';if(b.matches('.pg-btn,.pill-b'))b.classList.toggle('soft',on)})};
  quick(a+v,()=>set(!was),()=>set(was),()=>(was?sb.from('members').delete().match({community_id:groupIds[v],user_id:uid}):sb.from('members').insert({community_id:groupIds[v]})))},true);
window.addEventListener('submit',async e=>{const f=e.target;if(f.id!=='reply')return;e.preventDefault();e.stopPropagation();
  const text=new FormData(f).get('t').trim(),id=f.dataset.id,p=db.posts.find(x=>String(x.id)===id);if(!text||!p)return;$('#modal').close();
  const{error}=await sb.from('comments').insert({post_id:id,body:text.slice(0,300)});if(error)return toast(error.message);
  p.comments.push('@'+db.me.username+': '+text);save();same('comments',id).forEach(b=>{const n=b.querySelector('span');if(n)n.textContent=p.comments.length});toast('Reply sent')},true);
