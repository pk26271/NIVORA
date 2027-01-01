// Comment control, hidden words, password, sign out everywhere, time spent, scam warning
let repliesFrom='everyone';
const words=()=>{try{return JSON.parse(localStorage.nivora_words||'[]')}catch{return[]}};
const today=()=>'nivora_time_'+new Date().toDateString();
setInterval(()=>{try{if(!document.hidden)localStorage[today()]=(+localStorage[today()]||0)+1}catch{}},60000);
const hideText=t=>words().some(w=>String(t).toLowerCase().includes(w));
const srow=(icon,title,sub,right)=>`<div class="r"><span class="dot">${I(icon)}</span><div class="grow"><b>${title}</b><span class="line">${sub}</span></div>${right}</div>`;
const sb_=(label,k)=>`<button type="button" class="pill-b soft" data-s2="${k}">${label}</button>`;
const settingsT=views.settings;
views.settings=()=>settingsT().replace('<h2>Preferences</h2>',()=>'<h2>Preferences</h2>'
  +srow('chat','Who can reply to my posts','',`<select data-replies aria-label="Who can reply to my posts" style="width:auto">${[['everyone','Everyone'],['following','People I follow'],['followers','My followers'],['off','No one']].map(([v,l])=>`<option value="${v}" ${v===repliesFrom?'selected':''}>${l}</option>`).join('')}</select>`)
  +srow('block','Hidden words',words().length+' words hidden from your feed',sb_('Edit','words'))
  +srow('lock','Change password','',sb_('Change','pass'))
  +srow('out','Log out of all devices','Use this if a phone is lost',sb_('Log out','all'))
  +srow('sliders','Time on Nivora today',(()=>{try{return(+localStorage[today()]||0)+' minutes on this device'}catch{return'Not available'}})(),''));
document.addEventListener('click',async e=>{const el=e.target.closest('[data-s2]');if(!el)return;const k=el.dataset.s2;
  if(k==='words')modal(`<h2>Hidden words</h2><form id="hwords"><textarea name="w" rows="3" placeholder="Separate words with commas">${esc(words().join(', '))}</textarea><button class="primary">Save</button></form>`);
  if(k==='pass')modal('<h2>New password</h2><form id="newpass"><input name="p" type="password" minlength="8" autocomplete="new-password" placeholder="At least 8 characters" required><button class="primary">Save</button></form>');
  if(k==='all')modal('<h2>Log out everywhere?</h2><p>Every device, including this one, will be logged out.</p><button type="button" class="pg-btn red" data-s2="allyes">Log out</button>');
  if(k==='allyes'){await sb.auth.signOut({scope:'global'});$('#modal').close();location.hash='login';await load()}});
document.addEventListener('change',async e=>{if(!e.target.matches('[data-replies]'))return;repliesFrom=e.target.value;const{error}=await sb.from('profiles').update({comments_from:repliesFrom}).eq('id',uid);toast(error?'Run safety2.sql first':'Saved')});
// window capture runs before the other handlers
window.addEventListener('submit',e=>{const f=e.target;
  if(f.id==='hwords'){e.preventDefault();e.stopPropagation();try{localStorage.nivora_words=JSON.stringify(new FormData(f).get('w').toLowerCase().split(',').map(x=>x.trim()).filter(x=>x.length>1).slice(0,50))}catch{}$('#modal').close();load()}
  if(f.id==='send'&&/\b(otp|password|cvv|upi pin|atm pin)\b/i.test(new FormData(f).get('t')))setTimeout(()=>toast('Safety tip: never share an OTP, PIN or password'),300)},true);
if(typeof load==='function'){const beforeT=load;load=async function(){await beforeT();if(!uid)return;
  db.posts=db.posts.filter(p=>p.by===db.me.username||!hideText(p.text));db.posts.forEach(p=>p.comments=p.comments.filter(c=>!hideText(c)));
  const{data}=await sb.from('profiles').select('comments_from').eq('id',uid).single();repliesFrom=data?.comments_from||'everyone';save();render()}}
render();
