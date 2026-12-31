// Security, notifications, app preferences, recently deleted
const get_=(k,d)=>{try{return JSON.parse(localStorage['nivora_'+k]??'null')??d}catch{return d}},put=(k,v)=>{try{localStorage['nivora_'+k]=JSON.stringify(v)}catch{}};
let pf={},restricted=[],noStory=[],trash=[];
const line=(icon,t,s,right='',href)=>`<div class="r"><span class="dot">${I(icon)}</span><${href?`a href="${href}"`:'div'} class="grow"><b>${t}</b><span class="line">${s}</span></${href?'a':'div'}>${right}</div>`;
const sbt=(label,attr)=>`<button type="button" class="pill-b soft" ${attr}>${label}</button>`;
const swt=(k,on,t)=>`<input type="checkbox" class="sw" data-pref="${k}" aria-label="${t}" ${on?'checked':''}>`;
const sel=(k,cur,opts)=>`<select data-local="${k}" aria-label="${k}">${opts.map(([v,l])=>`<option value="${v}" ${String(v)===String(cur)?'selected':''}>${l}</option>`).join('')}</select>`;
views.security=()=>{const d=fetchPage('sec',async()=>{const[s,f]=await Promise.all([sb.rpc('nivora_sessions'),sb.auth.mfa.listFactors()]);const st=await sb.from('strikes').select('id');return{s:ok(s),on:ok(f).totp?.length>0,strikes:st.data?.length||0}});
  return wrap('Security',note(d)||line('lock','2-step verification',d.on?'On':'Use an authenticator app',sbt(d.on?'Turn off':'Set up',`data-s3="${d.on?'mfaoff':'mfa'}"`))+line('help','Account status',d.strikes?d.strikes+' warning(s)':'No warnings')+line('out','Deactivate account','Hidden until you log in again',sbt('Deactivate','data-s3="deact"'))
  +'<h2>Where you are logged in</h2>'+d.s.map(x=>line('user',esc((x.device||'Unknown device').match(/Android|iPhone|iPad|Windows|Mac|Linux/)?.[0]||'Device'),(x.here?'This device · ':'')+new Date(x.since).toLocaleString(),x.here?'':sbt('Log out',`data-s3="end" data-v="${x.id}"`))).join(''),'set')};
views.notif=()=>wrap('Notifications',[['likes','Likes'],['comments','Replies'],['follows','New followers'],['friends','Friend requests'],['messages','Message alerts']].map(([k,t])=>line('bell',t,'',swt(k,pf[k]!==false,t))).join('')
  +line('moon','Quiet mode','No push from 10 PM to 7 AM',swt('quiet',pf.quiet,'Quiet mode'))+line('bell','Pause all push',pf.paused_until&&new Date(pf.paused_until)>new Date?'Paused until '+new Date(pf.paused_until).toLocaleTimeString():'Off',sbt('Pause 8 hours','data-s3="pause"'))+line('checks','Read receipts','Others see when you read',swt('receipts',pf.receipts!==false,'Read receipts')),'set');
views.app=()=>wrap('App and content',line('sliders','Text size','',sel('zoom',get_('zoom',1),[[1,'Normal'],[1.1,'Large'],[1.2,'Larger']]))+line('sliders','Daily time reminder','',sel('limit',get_('limit',0),[[0,'Off'],[30,'30 min'],[60,'1 hour'],[120,'2 hours']]))
  +line('search','Search history','Recent searches on this device',sbt('Clear','data-s3="clear"'))+line('heart','Favourites',get_('fav',[]).join(', ')||'Add from a profile menu')+line('x','Not interested',get_('skip',[]).length+' posts hidden',sbt('Reset','data-s3="unskip"'))
  +line('help','Help centre','Common questions',sbt('Open','data-s3="help"'))+line('mail','Report a problem','Goes to the admins',sbt('Write','data-s3="problem"')),'set');
views.trash=()=>wrap('Recently deleted',trash.map(p=>`<div class="ad-card"><b>${esc(p.body||'Photo post')}</b><span>Removed for good 30 days after deletion</span><div>${pbtn('Restore',`data-s3="restore" data-v="${p.id}"`)}</div></div>`).join('')||'<p class="hint">Nothing here.</p>');
const settings3=views.settings;
views.settings=()=>{const h=settings3(),k=h.lastIndexOf('</div>');return h.slice(0,k)+'<h2>More</h2>'+line('lock','Security','2-step, devices, deactivate','','#security')+line('bell','Notification choices','Likes, replies, quiet mode','','#notif')+line('sliders','App and content','Text size, time, help','','#app')+line('trash','Recently deleted',trash.length+' posts','','#trash')+h.slice(k)};
// Message requests: people you do not follow and never answered
const chats3=views.messages;views.messages=()=>{const box=document.createElement('div');box.innerHTML=chats3();const rows=box.querySelector('.rows');
  const req=[...rows?.querySelectorAll('.chatrow')||[]].filter(r=>{const u=r.dataset.chat;return u&&!db.following.includes(u)&&!(db.chats[u]||[]).some(m=>m.me)});
  if(req.length){rows.insertAdjacentHTML('beforeend','<p class="req">Message requests</p>');req.forEach(r=>rows.append(r))}return box.innerHTML};
// Post and profile menus
document.addEventListener('click',e=>{const o=e.target.closest('[data-a=options]'),m=e.target.closest('[data-p=menu]');
  if(o){const p=db.posts.find(x=>String(x.id)===o.dataset.v);if(p&&p.by!==db.me.username)$('#modal').insertAdjacentHTML('afterbegin',sbtn('x','Not interested',`data-s3="skip" data-v="${p.id}"`))}
  if(m){const u=esc(m.dataset.v);$('#modal').insertAdjacentHTML('afterbegin',sbtn('block',restricted.includes(m.dataset.v)?'Unrestrict':'Restrict',`data-s3="restrict" data-v="${u}"`)+sbtn('eye',noStory.includes(m.dataset.v)?'Show my story':'Hide my story',`data-s3="story" data-v="${u}"`)+sbtn('heart',get_('fav',[]).includes(m.dataset.v)?'Remove favourite':'Add to favourites',`data-s3="fav" data-v="${u}"`))}});
const flip=(a,v)=>a.includes(v)?a.filter(x=>x!==v):[...a,v];
const prefSave=async o=>{Object.assign(pf,o);ok(await sb.from('prefs').upsert({user_id:uid,...o}))};
// Delete moves the post to Recently deleted
window.addEventListener('click',async e=>{const el=e.target.closest('[data-a=remove]');if(!el)return;e.preventDefault();e.stopPropagation();
  const{error}=await sb.rpc('nivora_trash',{pid:el.dataset.v});if(error)return toast('Run settings2.sql first');$('#modal').close();toast('Moved to Recently deleted');await load()},true);
document.addEventListener('click',async e=>{const el=e.target.closest('[data-s3]');if(!el)return;const{s3,v}=el.dataset;
  try{if(s3==='clear'){db.recent=[];save();return toast('Search history cleared')}
    if(s3==='help')return modal('<h2>Help centre</h2><p><b>Forgot password?</b> Use the link on the login screen.</p><p><b>Someone is bothering you?</b> Open their profile, then Block, Restrict or Report.</p><p><b>Delete your data?</b> Settings, Privacy Center.</p>');
    if(s3==='problem')return modal('<h2>Report a problem</h2><form id="prob"><textarea name="m" rows="4" minlength="10" maxlength="900" required></textarea><button class="primary">Send</button></form>');
    if(s3==='skip'||s3==='unskip'){put('skip',s3==='skip'?[...get_('skip',[]),v]:[]);$('#modal').close();return load()}
    if(s3==='fav'){put('fav',flip(get_('fav',[]),v));$('#modal').close();return load()}
    if(s3==='restrict'||s3==='story'){const r=s3==='restrict',on=(r?restricted:noStory).includes(v),t=r?'restricts':'story_hidden',own=r?'user_id':'owner',col=r?'other':'viewer';
      ok(on?await sb.from(t).delete().match({[own]:uid,[col]:ids[v]}):await sb.from(t).insert({[col]:ids[v]}));$('#modal').close();toast('Done');return load()}
    if(s3==='pause'){await prefSave({paused_until:new Date(Date.now()+8*36e5).toISOString()});return render()}
    if(s3==='end'){ok(await sb.rpc('nivora_end_session',{sid:v}));cache={};toast('Logged out there');return render()}
    if(s3==='restore'){ok(await sb.rpc('nivora_trash',{pid:v,restore:true}));toast('Restored');return load()}
    if(s3==='deact')return modal('<h2>Deactivate?</h2><p>Your posts and stories are hidden until you log in again.</p><button type="button" class="pg-btn red" data-s3="deactyes">Deactivate</button>');
    if(s3==='deactyes'){await prefSave({deactivated:true});await sb.auth.signOut();$('#modal').close();location.hash='login';return load()}
    if(s3==='mfa'){const f=ok(await sb.auth.mfa.listFactors());for(const x of f.all.filter(x=>x.status!=='verified'))await sb.auth.mfa.unenroll({factorId:x.id});const d=ok(await sb.auth.mfa.enroll({factorType:'totp'}));
      return modal(`<h2>Set up 2-step</h2><p>Add this key in Google Authenticator or any TOTP app:</p><p><b>${esc(d.totp.secret)}</b></p><button type="button" class="pg-btn" data-copykey="${esc(d.totp.secret)}">Copy key</button><p class="muted">In Google Authenticator tap +, then Enter a setup key, and paste it.</p><p><a class="btn" href="${esc(d.totp.uri)}">Open authenticator app</a></p><p><a class="btn" href="${STORE}" target="_blank" rel="noopener">Download Google Authenticator</a></p><form id="mfaon" data-id="${d.id}"><input name="c" inputmode="numeric" maxlength="6" placeholder="6 digit code" required><button class="primary">Turn on</button></form>`)}
    if(s3==='mfaoff'){const f=ok(await sb.auth.mfa.listFactors());for(const x of f.totp)ok(await sb.auth.mfa.unenroll({factorId:x.id}));cache={};toast('2-step is off');return render()}
  }catch(x){console.error(x);toast(x.message)}});
const gate2=document.createElement('div');gate2.id='gate2';gate2.hidden=true;document.body.append(gate2);
document.addEventListener('submit',async e=>{const f=e.target;if(!['prob','mfaon','mfain'].includes(f.id))return;e.preventDefault();
  if(f.id==='prob'){const{error}=await sb.from('grievances').insert({message:'Problem: '+new FormData(f).get('m')});if(error)return toast(error.message);$('#modal').close();return toast('Sent. Thank you.')}
  const{error}=await sb.auth.mfa.challengeAndVerify({factorId:f.dataset.id,code:new FormData(f).get('c').trim()});if(error)return toast('Wrong code, try again');
  if(f.id==='mfaon'){$('#modal').close();cache={};toast('2-step is on');return render()}gate2.hidden=true;await load()},true);
gate2.addEventListener('click',async e=>{if(e.target.closest('[data-out]')){await sb.auth.signOut();gate2.hidden=true;location.hash='login';await load()}});
document.addEventListener('change',async e=>{const{pref,local}=e.target.dataset||{};
  if(local){put(local,+e.target.value);if(local==='zoom')document.body.style.zoom=e.target.value}
  if(pref)try{await prefSave({[pref]:e.target.checked})}catch{toast('Run settings2.sql first')}});
document.body.style.zoom=get_('zoom',1);
setInterval(()=>{const lim=get_('limit',0);let m=0;try{m=+localStorage['nivora_time_'+new Date().toDateString()]||0}catch{}if(lim&&m===lim&&!document.hidden)toast('You reached your daily time of '+lim+' minutes')},60000);
if(typeof loadChats==='function'){const base3=loadChats;loadChats=async function(){await base3();const{data}=await sb.from('messages').select('id').eq('sender',uid).eq('hide_read',true);const h=new Set((data||[]).map(x=>x.id));for(const c of Object.values(db.chats))c.forEach(m=>{if(h.has(m.id))m.read=false})}}
if(typeof load==='function'){const before3=load;load=async function(){await before3();pf={};restricted=[];noStory=[];trash=[];if(!uid){gate2.hidden=true;return}
  const a=await sb.auth.mfa?.getAuthenticatorAssuranceLevel();if(a?.data?.nextLevel==='aal2'&&a.data.currentLevel!=='aal2'){const f=(await sb.auth.mfa.listFactors()).data?.totp?.[0];if(f){gate2.hidden=false;gate2.innerHTML=`<div><h2>2-step verification</h2><p>Enter the code from your authenticator app.</p><form id="mfain" data-id="${f.id}"><input name="c" inputmode="numeric" maxlength="6" required><button class="primary">Verify</button></form><button type="button" data-out>Log out</button></div>`;return}}
  gate2.hidden=true;const p=await sb.from('prefs').select('*').eq('user_id',uid);if(p.error)return;pf=p.data[0]||{};if(pf.deactivated){await prefSave({deactivated:false});toast('Welcome back. Your account is active again.')}
  const[r,s,t]=await Promise.all([sb.from('restricts').select('other'),sb.from('story_hidden').select('viewer'),sb.from('posts').select('id,body,deleted_at').eq('author',uid).not('deleted_at','is',null)]);
  restricted=(r.data||[]).map(x=>nameOf(x.other)).filter(Boolean);noStory=(s.data||[]).map(x=>nameOf(x.viewer)).filter(Boolean);
  const old=(t.data||[]).filter(x=>Date.now()-new Date(x.deleted_at)>30*864e5);for(const x of old){await sb.functions.invoke('drive',{body:{action:'cleanup',id:x.id}});await sb.from('posts').delete().eq('id',x.id)}
  trash=(t.data||[]).filter(x=>!old.includes(x));const skip=new Set([...get_('skip',[]),...trash.map(x=>String(x.id))]),fav=get_('fav',[]);
  db.posts=db.posts.filter(p=>!skip.has(String(p.id))).sort((x,y)=>fav.includes(y.by)-fav.includes(x.by));save();render()};load().catch(console.error)}
const prof3=views.profile;views.profile=()=>{const box=document.createElement('div');box.innerHTML=prof3();trash.forEach(p=>box.querySelector(`.tile-p[href="#post/${p.id}"]`)?.remove());return box.innerHTML};
render();
document.addEventListener('click',async e=>{const b=e.target.closest('[data-copykey]');if(!b)return;try{await navigator.clipboard.writeText(b.dataset.copykey);b.textContent='Copied';toast('Key copied')}catch{toast('Press and hold the key above to copy it')}});
// If no authenticator app opens, send the person to the store
const STORE=/iPhone|iPad|iPod/.test(navigator.userAgent)?'https://apps.apple.com/app/google-authenticator/id388497605':'https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2';
document.addEventListener('click',e=>{if(!e.target.closest('a[href^="otpauth:"]'))return;let opened=false;const seen=()=>opened=true;
  addEventListener('blur',seen,{once:true});document.addEventListener('visibilitychange',seen,{once:true});
  setTimeout(()=>{removeEventListener('blur',seen);document.removeEventListener('visibilitychange',seen);if(opened||document.hidden)return;
    toast('Authenticator app not found. Download it first.');if(!window.open(STORE,'_blank'))location.href=STORE},1500)});
