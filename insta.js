// Account type, insights, your activity, close friends, archive, like counts, activity status
let meX={},closeF=[],archived=[],hideLikes=new Set,idays=7,cache={};
const nrow=(u,sub,btn='')=>`<div class="nrow">${av(u)}<a class="grow" href="#user/${esc(u)}"><b>${esc(u)}</b><span>${sub}</span></a>${btn}</div>`;
const pbtn=(label,attr,soft)=>`<button type="button" class="pg-btn ${soft?'soft':''}" ${attr}>${label}</button>`;
function fetchPage(key,fn){if(cache[key]===undefined){cache[key]=null;fn().then(d=>{cache[key]=d;render()},e=>{console.error(e);cache[key]={error:e.message};render()})}return cache[key]}
const note=d=>d===null?'<p class="hint">Loading…</p>':d?.error?'<p class="hint">Run insta.sql in Supabase, then reload.</p>':'';
views.pro=()=>wrap('Account type and tools',`<form id="pro" class="ig"><label>Account type<select name="account_type">${[['personal','Personal'],['creator','Creator'],['business','Business']].map(([v,l])=>`<option value="${v}" ${meX.account_type===v?'selected':''}>${l}</option>`).join('')}</select></label>
<label>Category<input name="category" maxlength="30" placeholder="Artist, Shop, Education" value="${esc(meX.category||'')}"></label><label>Public contact email<input name="contact_email" type="email" maxlength="100" value="${esc(meX.contact_email||'')}"></label>
<p class="hint left">Category and email show on your profile for Creator and Business accounts.</p><button class="primary">Save</button></form>${pbtn('Request verification','data-ig="verify"',true)}`);
views.insights=()=>{const d=fetchPage('in'+idays,async()=>ok(await sb.rpc('nivora_insights',{days:idays})));
  return wrap('Insights',`<div class="ad-tabs">${[7,30,90].map(n=>pbtn(n+' days',`data-days="${n}"`,n!==idays)).join('')}</div>${note(d)||`<div class="ad-grid">${Object.entries(d).filter(([k])=>k!=='top').map(([k,v])=>`<div class="ad-num"><b>${v}</b><span>${k.replaceAll('_',' ')}</span></div>`).join('')}</div><h2 class="sub">Top posts</h2>${d.top.map(p=>`<a class="ad-card" href="#post/${p.id}"><b>${esc(p.body||'Photo post')}</b><span>${p.views} views · ${p.likes} likes</span></a>`).join('')||'<p class="hint">No posts yet.</p>'}`}`)};
views.activity=()=>{const d=fetchPage('act',async()=>{const l=ok(await sb.from('likes').select('post_id').eq('user_id',uid).limit(50)),c=ok(await sb.from('comments').select('post_id,body').eq('user_id',uid).order('created_at',{ascending:false}).limit(50));
    const p=l.length?ok(await sb.from('posts').select('id,body').in('id',l.map(x=>x.post_id))):[],s=(await sb.auth.getSession()).data.session;return{p,c,joined:s?.user.created_at}});
  const list_=(t,a,text)=>`<h2 class="sub">${t}</h2>${a.map(x=>`<a class="ad-card" href="#post/${x.post_id||x.id}"><b>${esc(text(x))}</b></a>`).join('')||'<p class="hint">Nothing yet.</p>'}`;
  return wrap('Your activity',note(d)||`${d.joined?`<p class="hint left">Joined ${new Date(d.joined).toLocaleDateString()}</p>`:''}${list_('Posts you liked',d.p,x=>x.body||'Photo post')}${list_('Your replies',d.c,x=>x.body)}`)};
views.close=()=>wrap('Close friends',`<p class="hint left">Choose “Close friends” as the audience to share a post only with them.</p>${[...new Set([...db.following,...db.friends,...closeF])].map(u=>nrow(u,closeF.includes(u)?'Close friend':'Not added',pbtn(closeF.includes(u)?'Remove':'Add',`data-ig="close" data-v="${esc(u)}"`,closeF.includes(u)))).join('')||'<p class="hint">Follow people first.</p>'}`);
views.archive=()=>wrap('Archive',archived.map(p=>`<div class="ad-card"><b>${esc(p.body||'Photo post')}</b><div>${pbtn('Restore',`data-ig="unarchive" data-v="${p.id}"`)}</div></div>`).join('')||'<p class="hint">Archived posts are hidden from others and kept here.</p>');
const settingsI=views.settings;
views.settings=()=>{const row=(icon,t,s,href)=>`<div class="r"><span class="dot">${I(icon)}</span><a class="grow" href="${href}"><b>${t}</b><span class="line">${s}</span></a></div>`;
  const tog=(k,icon,t,s,on)=>`<div class="r"><span class="dot">${I(icon)}</span><div class="grow"><b>${t}</b><span class="line">${s}</span></div><input type="checkbox" class="sw" data-igt="${k}" aria-label="${t}" ${on?'checked':''}></div>`;
  let off=false;try{off=localStorage.nivora_hide==='1'}catch{}
  const html=`<h2>Professional</h2>${row('user','Account type and tools',({creator:'Creator',business:'Business'})[meX.account_type]||'Personal','#pro')}${row('sliders','Insights','Reach, views and growth','#insights')}
<h2>How you use Nivora</h2>${row('heart','Your activity','Likes and replies','#activity')}${row('save','Archive',archived.length+' posts','#archive')}${row('friends','Close friends',closeF.length+' people','#close')}
${tog('likes','heart','Hide like counts','On your posts',meX.hide_likes)}${tog('status','eye','Show activity status','Let others see when you are online',!off)}`;
  const h=settingsI(),k=h.lastIndexOf('</div>');return h.slice(0,k)+html+h.slice(k)};
const plainI=post;post=p=>{const h=plainI(p);return hideLikes.has(p.by)&&p.by!==db.me.username?h.replace(/(data-a="like"[^]*?<\/svg>)<span>\d+<\/span>/,'$1'):h};
for(const name of['profile','user']){const base=views[name];views[name]=u=>{const who_=name==='profile'?db.me.username:u,d=prof[who_],box=document.createElement('div');box.innerHTML=base(u);
  if(d&&d.account_type&&d.account_type!=='personal')box.querySelector('.bio,.stats')?.insertAdjacentHTML('beforebegin',`<span class="ig-cat">${esc(d.category||(d.account_type==='business'?'Business':'Creator'))}</span>${d.contact_email?`<a class="btn ig-mail" href="mailto:${esc(d.contact_email)}">${I('mail')}Contact</a>`:''}`);
  if(name==='profile')archived.forEach(p=>box.querySelector(`.tile-p[href="#post/${p.id}"]`)?.remove());return box.innerHTML}}
document.addEventListener('click',e=>{const o=e.target.closest('[data-a=options]');if(!o)return;const p=db.posts.find(x=>String(x.id)===o.dataset.v);if(p?.by===db.me.username)$('#modal').insertAdjacentHTML('afterbegin',sbtn('save','Archive',`data-ig="archive" data-v="${p.id}"`))});
document.addEventListener('click',async e=>{const n=e.target.closest('[data-days]');if(n){idays=+n.dataset.days;return render()}
  const el=e.target.closest('[data-ig]');if(!el)return;const{ig,v}=el.dataset;
  try{if(ig==='verify'){ok(await sb.from('grievances').insert({message:'Verification request for @'+db.me.username}));return toast('Request sent to admins')}
    if(ig==='close')ok(closeF.includes(v)?await sb.from('close_friends').delete().match({owner:uid,friend:ids[v]}):await sb.from('close_friends').insert({friend:ids[v]}));
    if(ig==='archive'||ig==='unarchive'){ok(await sb.rpc('nivora_archive',{pid:v,hide:ig==='archive'}));$('#modal').close();toast(ig==='archive'?'Archived':'Restored')}
    await load()}catch(x){console.error(x);toast(x.message)}});
document.addEventListener('submit',async e=>{if(e.target.id!=='pro')return;e.preventDefault();const{error}=await sb.from('profiles').update(Object.fromEntries(new FormData(e.target))).eq('id',uid);if(error)return toast(error.message);toast('Saved');await load()},true);
document.addEventListener('change',async e=>{const k=e.target.dataset?.igt;if(!k)return;
  if(k==='status'){try{localStorage.nivora_hide=e.target.checked?'':'1'}catch{}return location.reload()}
  meX.hide_likes=e.target.checked;const{error}=await sb.from('profiles').update({hide_likes:meX.hide_likes}).eq('id',uid);if(error)toast('Run insta.sql first')});
// Count views: each post once per visit, sent in small batches
const counted=new Set;let batch=[];
const io=new IntersectionObserver(list_=>{for(const x of list_){const id=x.target.querySelector('[data-a=like]')?.dataset.v;if(x.isIntersecting&&id&&!counted.has(id)){counted.add(id);batch.push(id)}}},{threshold:.6});
new MutationObserver(()=>document.querySelectorAll('article.card').forEach(c=>io.observe(c))).observe($('#app'),{childList:true,subtree:true});
setInterval(()=>{if(batch.length&&uid)sb.rpc('nivora_seen',{ids:batch.splice(0,50)}).then(()=>{})},5000);
addEventListener('hashchange',()=>{cache={};const[v,u]=route();if(v==='user'&&uid&&ids[u]&&!counted.has('u'+u)){counted.add('u'+u);sb.rpc('nivora_seen',{who:ids[u]}).then(()=>{})}});
if(typeof load==='function'){const beforeI=load;load=async function(){await beforeI();cache={};meX={};closeF=[];archived=[];hideLikes=new Set;if(!uid)return;
  const me=await sb.from('profiles').select('account_type,category,contact_email,hide_likes').eq('id',uid).single();if(me.error)return;meX=me.data;
  const[c,a,h]=await Promise.all([sb.from('close_friends').select('friend'),sb.from('posts').select('id,body').eq('author',uid).eq('archived',true),sb.from('profiles').select('username').eq('hide_likes',true).limit(500)]);
  closeF=(c.data||[]).map(x=>nameOf(x.friend)).filter(Boolean);archived=a.data||[];hideLikes=new Set((h.data||[]).map(x=>x.username));
  db.posts=db.posts.filter(p=>!archived.some(x=>x.id===p.id));save();render()};load().catch(console.error)}
render();
