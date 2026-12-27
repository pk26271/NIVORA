// Demo mode: data is stored only in this browser. Stage 5 replaces `db` with Supabase.
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const seed={user:null,me:{name:'Demo User',username:'demo',bio:'Nivora par naya'},following:[],friends:[],requests:['aman'],blocked:[],joined:[],recent:[],dark:false,notify:true,priv:false,
chats:{riya:[{me:false,t:'Hi! Kaise ho?',at:'10:20',unread:true}]},
posts:[{id:1,by:'riya',text:'Aaj chhat se suraj dhalte dekha. #shaam',likes:24,comments:[],aud:'Public'},{id:2,by:'kabir',text:'Pehli baar pottery try ki. #art',likes:8,comments:[],aud:'Public'}]};
let db;try{db={...seed,...JSON.parse(localStorage.nivora||'{}')}}catch{db=structuredClone(seed)}
const save=()=>{try{localStorage.nivora=JSON.stringify(db);return true}catch{toast('Storage bhar gaya, save nahi hua');return false}};
const PEOPLE=['riya','kabir','meera','aman'],GROUPS=['Photography','Kitaabein','Coders'];
let draft='',tmr;
function toast(m){$('#toast').textContent=m;clearTimeout(tmr);tmr=setTimeout(()=>$('#toast').textContent='',2500)}
function modal(html){const d=$('#modal');d.innerHTML=html+'<p><button data-a="close">Band karein</button></p>';d.open||d.showModal()}
const b=(label,a,v='',cls='')=>`<button type="button" class="${cls}" data-a="${a}" data-v="${esc(v)}">${label}</button>`;
const field=(l,n,type='text',val='')=>`<label>${l}<input name="${n}" type="${type}" value="${esc(val)}" required></label>`;
const empty=t=>`<div class="card muted">${t}</div>`;
const who=u=>`<div class="card"><div class="row between"><a href="#user/${u}">@${u}</a><span class="row">${b(db.following.includes(u)?'Following':'Follow','follow',u)}</span></div></div>`;
const post=p=>`<article class="card"><div class="row between"><a href="#user/${esc(p.by)}">@${esc(p.by)}</a>${b('⋯','options',p.id)}</div>${p.img?`<img src="${p.img}" alt="Post photo">`:''}<p class="big">${esc(p.text)}</p><span class="muted">${esc(p.aud)} ${esc(p.loc||'')}</span><div class="row">${b('Like '+p.likes,'like',p.id,p.liked?'on':'')}${b('Reply '+p.comments.length,'comments',p.id)}${b(p.saved?'Saved':'Save','save',p.id,p.saved?'on':'')}${b('Share','share',p.id)}</div></article>`;
const visible=()=>db.posts.filter(p=>!db.blocked.includes(p.by));
const list=(a,f,t)=>a.length?a.map(f).join(''):empty(t);
const views={
login:()=>`<h1>Wapas aaye, achha laga.</h1><p class="muted">Email aur password se login karein.</p><form id="login" novalidate>${field('Email','id')}${field('Password','password','password')}${b('Password dikhayein','eye')}<label class="check"><input type="checkbox" name="remember">Mujhe yaad rakhein</label><p class="err"></p><button class="primary">Login karein</button></form>${b('Password bhool gaye?','forgot')}<a href="#signup">Account banayein</a>`,
signup:()=>`<h1>Account banayein</h1><form id="signup" novalidate>${field('Poora naam','name')}${field('Username','username')}${field('Email','email','email')}${field('Password (8+)','password','password')}${field('Password dobara','confirm','password')}${field('Janm tithi','dob','date')}${b('Password dikhayein','eye')}<label class="check"><input type="checkbox" name="terms"><span><a href="#legal">Terms aur Privacy</a> se sehmat hoon</span></label><p class="err"></p><button class="primary">Account banayein</button></form><a href="#login">Login</a>`,
home:()=>`<div class="row between"><h1>Namaste, ${esc(db.me.name)}</h1><a class="btn" href="#notifications">Alerts</a></div><a class="btn primary" href="#create">Kuch likhein</a>${list(visible(),post,'Abhi koi post nahi. Pehli post likhein.')}`,
explore:()=>`<h1>Explore</h1><form id="search"><input name="q" placeholder="Log, topic ya community" required><button class="primary">Dhoondhein</button></form><div class="row">${db.recent.map(q=>b(esc(q),'find',q)).join('')}</div><div id="results"></div><h2>Trending</h2><div class="row">${['#shaam','#art'].map(t=>b(t,'find',t)).join('')}</div><h2>Log</h2>${PEOPLE.filter(u=>!db.blocked.includes(u)).map(who).join('')}<h2>Communities</h2><a class="btn" href="#communities">Saari dekhein</a><h2>Photos</h2>${list(visible().filter(p=>p.img),post,'Abhi koi photo post nahi.')}`,
create:()=>`<h1>Nayi post</h1><form id="create"><label>Caption<textarea name="text" rows="4" maxlength="500"></textarea></label><label>Photo (gallery ya camera)<input type="file" id="file" accept="image/*"></label><img id="preview" alt="Preview" hidden><div class="row">${b('Ghumayein','edit','rotate')}${b('Black & white','edit','gray')}${b('Roshni','edit','bright')}${b('Photo hatayein','edit','remove')}</div><label>Kaun dekhe<select name="aud"><option>Public</option><option>Friends</option><option>Sirf main</option></select></label><label>Location (optional)<input name="loc"></label><progress id="prog" max="100" hidden></progress><p class="err"></p><button class="primary">Publish</button></form>`,
messages:()=>`<h1>Messages</h1><input id="chatq" placeholder="Conversation dhoondhein">${list(Object.keys(db.chats).filter(u=>!db.blocked.includes(u)),u=>{const m=db.chats[u];return`<a class="card chatrow" href="#chat/${u}"><b>@${u}${m.some(x=>x.unread)?' • naya':''}</b><span class="muted">${esc(m.at(-1)?.t||'')}</span></a>`},'Koi chat nahi. Kisi ki profile se Message dabayein.')}`,
chat:u=>{if(!u||db.blocked.includes(u))return empty('Chat available nahi');const m=db.chats[u]||[];m.forEach(x=>x.unread=false);save();return`<h1><a href="#user/${esc(u)}">@${esc(u)}</a></h1>${list(m,x=>`<div class="bubble ${x.me?'me':''}">${esc(x.t)}<div class="muted">${x.at}</div></div>`,'Pehla message bhejein.')}<form id="send" data-u="${esc(u)}"><input name="t" placeholder="Message" required><button class="primary">Bhejein</button></form>`},
profile:()=>`<div class="card"><h1>${esc(db.me.name)}</h1><span class="muted">@${esc(db.me.username)}</span><p>${esc(db.me.bio)}</p><div class="row">${b(db.following.length+' Following','people','following')}${b('0 Followers','people','followers')}${b(db.friends.length+' Friends','people','friends')}</div><div class="row">${b('Edit profile','editme')}<a class="btn" href="#friends">Requests</a><a class="btn" href="#settings">Account options</a></div></div><h2>Meri posts</h2>${list(db.posts.filter(p=>p.by===db.me.username),post,'Abhi koi post nahi.')}<h2>Saved (sirf aapko dikhta hai)</h2>${list(visible().filter(p=>p.saved),post,'Kuch save nahi kiya.')}`,
user:u=>db.blocked.includes(u)?empty('Aapne ise block kiya hai.'):`<h1>@${esc(u)}</h1><div class="row">${b(db.following.includes(u)?'Unfollow':'Follow','follow',u,'primary')}${b(db.friends.includes(u)?'Friends':'Friend request','friend',u)}<a class="btn" href="#chat/${esc(u)}">Message</a>${b('Report','report',u)}${b('Block','block',u)}</div>${list(db.posts.filter(p=>p.by===u),post,'Abhi koi post nahi.')}`,
friends:()=>`<h1>Friend requests</h1>${list(db.requests,u=>`<div class="card"><a href="#user/${u}">@${u}</a><div class="row">${b('Accept','accept',u,'primary')}${b('Decline','decline',u)}</div></div>`,'Koi nayi request nahi.')}`,
communities:()=>`<h1>Communities</h1>${GROUPS.map(g=>`<div class="card"><a href="#community/${g}">${g}</a><div class="row">${b(db.joined.includes(g)?'Chhodein':'Join','join',g)}</div></div>`).join('')}<form id="newgroup"><input name="g" placeholder="Nayi community ka naam" required maxlength="30"><button>Banayein</button></form>`,
community:g=>`<h1>${esc(g)}</h1>${b(db.joined.includes(g)?'Chhodein':'Join','join',g,'primary')}${list(visible().filter(p=>p.group===g),post,'Is community mein abhi koi post nahi.')}${db.joined.includes(g)?`<form id="gpost" data-g="${esc(g)}"><input name="t" placeholder="Community mein likhein" required><button>Post</button></form>`:''}`,
notifications:()=>`<h1>Notifications</h1>${db.requests.length?'<a class="card" href="#friends">Nayi friend request hai</a>':empty('Sab dekh liya.')}`,
post:id=>list(visible().filter(p=>p.id==id),post,'Post nahi mili.'),
settings:()=>`<h1>Settings</h1><div class="card"><h2>Account</h2>${b('Personal info edit karein','editme')}<label class="check"><input type="checkbox" data-s="priv" ${db.priv?'checked':''}>Private account</label><label class="check"><input type="checkbox" data-s="notify" ${db.notify?'checked':''}>Notifications</label><label class="check"><input type="checkbox" data-s="dark" ${db.dark?'checked':''}>Dark theme</label><span class="muted">Privacy aur notification rules Stage 5 mein server par lagenge.</span></div><div class="card"><h2>Security</h2><span class="muted">Password badalna Stage 5 (Supabase Auth) mein aayega.</span><h2>Google Drive</h2><span class="muted">Connected nahi hai. Connect/Disconnect Stage 6 mein.</span></div><h2>Blocked users</h2>${list(db.blocked,u=>`<div class="row">@${u} ${b('Unblock','unblock',u)}</div>`,'Koi blocked nahi.')}<a class="btn" href="#legal">Help, support aur legal</a>${b('Logout','logout')}${b('Account delete karein','delete','','danger')}`,
legal:()=>'<h1>Legal</h1><p class="muted">Draft placeholders. Kisi legal expert ne review nahi kiya.</p>'+[['Terms and Conditions','Dusron ka samman karein. Sirf apna ya permission wala content daalein.'],['Privacy Policy','Demo mein data sirf isi browser mein rehta hai.'],['Community Guidelines','Harassment, nafrat aur spam allowed nahi.'],['Grievance aur Contact','[Apna naam aur email yahan likhein]'],['Data deletion','Settings se account delete karne par demo data mit jaata hai.']].map(([t,x])=>`<div class="card"><h2>${t}</h2><p>${x}</p></div>`).join('')+'<a href="#home">Wapas</a>'
};
const route=()=>location.hash.slice(1).split('/').map(s=>decodeURIComponent(s).replace(/[<>"'&]/g,''));
function render(){let[v,arg]=route();if(!views[v])v='home';if(!db.user&&!['login','signup','legal'].includes(v))v='login';
document.body.classList.toggle('dark',db.dark);$('#app').innerHTML=views[v](arg);
$('#nav').innerHTML=db.user?['home','explore','create','messages','profile','settings'].map(n=>`<a href="#${n}" class="${n===v?'active':''}" ${n==='settings'?'aria-label="Settings"':''}>${n==='settings'?'⚙':n==='create'?'Likhein':n[0].toUpperCase()+n.slice(1)}</a>`).join(''):''}
const toggle=(a,x)=>a.includes(x)?a.splice(a.indexOf(x),1):a.push(x);
function paint(){const i=$('#preview');i.hidden=!draft;i.src=draft}
function transform(kind){if(kind==='remove'){draft='';$('#file').value='';return paint()}if(!draft)return toast('Pehle photo chunein');
const im=new Image;im.onload=()=>{const k=Math.min(1,800/Math.max(im.width,im.height)),w=im.width*k,h=im.height*k,c=document.createElement('canvas'),r=kind==='rotate';c.width=r?h:w;c.height=r?w:h;const x=c.getContext('2d');x.filter=kind==='gray'?'grayscale(1)':kind==='bright'?'brightness(1.15)':'none';if(r){x.translate(h,0);x.rotate(Math.PI/2)}x.drawImage(im,0,0,w,h);draft=c.toDataURL('image/jpeg',.8);paint()};im.onerror=()=>toast('Ye photo khul nahi payi');im.src=draft}
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const{a,v}=el.dataset,p=db.posts.find(x=>x.id==v);
if(a==='close')return $('#modal').close();
if(a==='eye'){const f=el.closest('form')||$('#login');f.querySelectorAll('[name=password],[name=confirm]').forEach(i=>i.type=i.type==='password'?'text':'password');return}
if(a==='forgot')return modal('<p>Password reset email Stage 5 (Supabase) mein chalu hoga.</p>');
if(a==='edit')return transform(v);
if(a==='like'){p.liked=!p.liked;p.likes+=p.liked?1:-1}
if(a==='save')p.saved=!p.saved;
if(a==='follow')toggle(db.following,v);
if(a==='join')toggle(db.joined,v);
if(a==='friend')return toast(db.friends.includes(v)?'Aap friends hain':'Request bheji (demo)');
if(a==='accept'){db.friends.push(v);toggle(db.requests,v)}
if(a==='decline')toggle(db.requests,v);
if(a==='unblock')toggle(db.blocked,v);
if(a==='share'){const u=location.href.split('#')[0]+'#post/'+v;return navigator.clipboard?.writeText(u).then(()=>toast('Link copy hua'),()=>modal(esc(u)))??modal(esc(u))}
if(a==='comments')return modal(`<h2>Replies</h2>${p.comments.map(c=>`<p>${esc(c)}</p>`).join('')||'<p>Abhi koi reply nahi.</p>'}<form id="reply" data-id="${v}"><input name="t" required placeholder="Reply likhein"><button class="primary">Bhejein</button></form>`);
if(a==='options')return modal(p.by===db.me.username?b('Post delete karein','remove',v,'danger'):b('Report','report',p.by)+b('Block @'+esc(p.by),'block',p.by));
if(a==='remove'){db.posts=db.posts.filter(x=>x.id!=v);$('#modal').close()}
if(a==='report')return modal(`<h2>Report @${esc(v)}</h2><form id="report"><select><option>Spam</option><option>Harassment</option><option>Galat content</option></select><button class="primary">Report bhejein</button></form>`);
if(a==='block')return modal(`<p>@${esc(v)} ko block karein?</p>${b('Haan, block','doblock',v,'danger')}`);
if(a==='doblock'){db.blocked.push(v);$('#modal').close()}
if(a==='people')return modal(`<h2>${v}</h2>`+(v==='followers'?'<p>Abhi koi nahi.</p>':db[v].map(u=>`<p>@${u}</p>`).join('')||'<p>Abhi koi nahi.</p>'));
if(a==='editme')return modal(`<form id="me">${field('Naam','name','text',db.me.name)}${field('Bio','bio','text',db.me.bio)}<label>Profile photo<input type="file" accept="image/*" disabled></label><span class="muted">Profile photo upload Stage 5 mein.</span><button class="primary">Save</button></form>`);
if(a==='logout'){db.user=null;location.hash='login'}
if(a==='delete')return modal(`<p>Saara demo data hamesha ke liye mit jayega.</p>${b('Haan, delete','wipe','','danger')}`);
if(a==='wipe'){localStorage.removeItem('nivora');location.hash='';return location.reload()}
if(a==='find')return search(v);
save();render()});
function search(q){q=q.trim().toLowerCase();db.recent=[q,...db.recent.filter(x=>x!==q)].slice(0,4);save();const h=[...PEOPLE.filter(u=>u.includes(q)&&!db.blocked.includes(u)).map(who),...GROUPS.filter(g=>g.toLowerCase().includes(q)).map(g=>`<a class="card" href="#community/${g}">${g}</a>`),...visible().filter(p=>p.text.toLowerCase().includes(q)).map(post)];$('#results').innerHTML=h.join('')||empty('Kuch nahi mila.')}
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f)),err=m=>(f.querySelector('.err').textContent=m),now=new Date().toTimeString().slice(0,5);
if(f.id==='login'){if(!d.id?.trim()||(d.password||'').length<8)return err('Username aur kam se kam 8 character ka password likhein.');db.user=d.id;location.hash='home'}
if(f.id==='signup'){if(Object.values(d).some(x=>!x.trim())||!d.dob)return err('Saari fields bharein.');if(!/^\w{3,20}$/.test(d.username))return err('Username: 3-20 letters, numbers ya _');if(!/^\S+@\S+\.\S+$/.test(d.email))return err('Sahi email likhein.');if(d.password.length<8||d.password!==d.confirm)return err('Password 8+ ho aur dono same hon.');if(!d.terms)return err('Terms se sehmati zaroori hai.');db.me={name:d.name,username:d.username,bio:''};db.user=d.username;location.hash='home'}
if(f.id==='create'){if(!d.text.trim()&&!draft)return err('Kuch likhein ya photo chunein.');const pr=$('#prog'),btn=f.querySelector('.primary');pr.hidden=false;btn.disabled=true;pr.value=70;setTimeout(()=>{db.posts.unshift({id:Date.now(),by:db.me.username,text:d.text,img:draft,aud:d.aud,loc:d.loc,likes:0,comments:[]});if(save()){draft='';toast('Publish ho gaya');location.hash='home'}else{db.posts.shift();btn.disabled=false;pr.hidden=true}},500);return}
if(f.id==='search')return search(d.q);
if(f.id==='send')(db.chats[f.dataset.u]??=[]).push({me:true,t:d.t,at:now});
if(f.id==='reply'){db.posts.find(p=>p.id==f.dataset.id).comments.push(d.t);$('#modal').close()}
if(f.id==='me'){Object.assign(db.me,d);$('#modal').close()}
if(f.id==='report'){$('#modal').close();return toast('Demo: report server par nahi gayi')}
if(f.id==='newgroup'){const g=d.g.replace(/[^\p{L}\p{N} ]/gu,'').trim();if(g&&!GROUPS.includes(g)){GROUPS.push(g);db.groups=GROUPS}}
if(f.id==='gpost')db.posts.unshift({id:Date.now(),by:db.me.username,group:f.dataset.g,text:d.t,aud:'Public',likes:0,comments:[]});
save();render()});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.s){db[t.dataset.s]=t.checked;save();render()}
if(t.id==='file'&&t.files[0]){const r=new FileReader;r.onload=()=>{draft=r.result;transform('fit')};r.readAsDataURL(t.files[0])}});
document.addEventListener('input',e=>{if(e.target.id==='chatq')document.querySelectorAll('.chatrow').forEach(c=>c.hidden=!c.textContent.toLowerCase().includes(e.target.value.toLowerCase()))});
GROUPS.push(...(db.groups||[]).filter(g=>!GROUPS.includes(g)));
addEventListener('hashchange',()=>{$('#modal').close();draft='';render();scrollTo(0,0)});render();
