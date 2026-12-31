// DPDP: consent, privacy center, data rights, blocked users page
const CONSENT='2027-01';
const NOTICE='Nivora uses your name, username, email and date of birth to run your account; your posts, photos, messages and connections to provide the social features. Data is processed by Supabase and Google Drive. Post views and profile visits are counted to show account owners totals, never who viewed. No ads.';
const item=(icon,title,sub,attr,href)=>`<${href?`a href="${href}"`:'button type="button"'} class="pv" ${attr||''}><span class="pg-av dark">${I(icon)}</span><span class="grow"><b>${title}</b><span>${sub}</span></span></${href?'a':'button'}>`;
views.blocked=()=>wrap('Blocked users',db.blocked.map(u=>`<div class="nrow">${av(u)}<span class="grow"><b>${esc(u)}</b><span>Blocked</span></span><button type="button" class="pg-btn soft" data-a="unblock" data-v="${esc(u)}">Unblock</button></div>`).join('')||'<p class="hint">You have not blocked anyone.</p>');
views.privacy=()=>wrap('Privacy Center',`<p class="hint left">${NOTICE}</p>
${item('save','Download my data','A copy of your account data','data-pv="export"')}
${item('pencil','Correct my data','Edit your name, bio and photo','data-a="editme"')}
${item('user','Nominate a person','Who can act for you after death or incapacity','data-pv="nominee"')}
${item('help','Raise a grievance','Reply within 90 days','data-pv="grievance"')}
${item('lock','Withdraw consent','Stops your use of Nivora','data-pv="withdraw"')}
${item('trash','Erase my data','Delete your account','data-a="delete"')}
${item('mail','Privacy notice and contact','Policies and Grievance Officer','','#legal')}`);
const oldSettings_=views.settings;
views.settings=()=>{const box=document.createElement('div');box.innerHTML=oldSettings_();
  box.querySelectorAll('.r').forEach(r=>{if(r.querySelector('[data-a=unblock]')||r.querySelector('b')?.textContent==='Blocked users')r.remove()});
  const link=(icon,t,s,h)=>`<div class="r"><span class="dot">${I(icon)}</span><a class="grow" href="${h}"><b>${t}</b><span class="line">${s}</span></a></div>`;
  box.querySelector('section:last-of-type').insertAdjacentHTML('afterbegin',link('block','Blocked users',db.blocked.length+' blocked','#blocked')+link('lock','Privacy Center','Your data and consent','#privacy'));return box.innerHTML};
const gate=document.createElement('div');gate.id='gate';gate.hidden=true;document.body.append(gate);
async function checkConsent(){if(!uid){gate.hidden=true;return}
  const{data,error}=await sb.from('consents').select('version,action').eq('user_id',uid).order('id',{ascending:false}).limit(1);
  if(error)return;const ok_=data[0]?.action==='given'&&data[0].version===CONSENT;gate.hidden=ok_;
  if(!ok_)gate.innerHTML=`<div><h2>Your consent</h2><p>${NOTICE}</p><p>You can withdraw this consent any time in Privacy Center.</p><label class="agree"><input type="checkbox" id="gok">I am 18 or older and I consent</label><button class="primary" data-pv="accept">Continue</button><button data-pv="export">Download my data</button><button data-pv="erase">Delete my account</button><button data-pv="out">Log out</button></div>`}
async function eraseFiles(){
  for(const p of db.posts.filter(p=>p.by===db.me.username&&p.media?.length))await sb.functions.invoke('drive',{body:{action:'cleanup',id:p.id}});
  await sb.storage.from('avatars').remove([uid+'/avatar.jpg']);
  const{data}=await sb.from('messages').select('media').eq('sender',uid).not('media','is',null);
  if(data?.length)await sb.storage.from('chat').remove(data.map(m=>m.media))}
async function exportData(){const out={exported_at:new Date().toISOString()};
  const q={profile:['profiles','id'],date_of_birth:['private_profiles','id'],posts:['posts','author'],comments:['comments','user_id'],likes:['likes','user_id'],saved:['saves','user_id'],messages_sent:['messages','sender'],messages_received:['messages','receiver'],following:['follows','follower'],followers:['follows','following'],blocked:['blocks','blocker'],communities:['members','user_id'],consents:['consents','user_id'],grievances:['grievances','user_id'],nominee:['nominees','user_id']};
  for(const[k,[t,c]]of Object.entries(q)){const{data,error}=await sb.from(t).select('*').eq(c,uid);out[k]=error?'could not export':data}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}));a.download='nivora-my-data.json';a.click()}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-pv]');if(!el)return;const k=el.dataset.pv;
  try{if(k==='export'){toast('Preparing your data…');await exportData()}
    if(k==='nominee')modal('<h2>Nominee</h2><form id="pvnom"><input name="name" placeholder="Full name" maxlength="60" required><input name="contact" placeholder="Email or phone" minlength="5" maxlength="100" required><button class="primary">Save</button></form>');
    if(k==='grievance'){const{data}=await sb.from('grievances').select('message,status,reply').order('id',{ascending:false}).limit(5);
      modal(`<h2>Grievance</h2><form id="pvgr"><textarea name="message" rows="4" minlength="10" maxlength="1000" placeholder="Describe the problem" required></textarea><button class="primary">Submit</button></form>${(data||[]).map(g=>`<p><b>${esc(g.status)}</b>: ${esc(g.message)}${g.reply?'<br>Reply: '+esc(g.reply):''}</p>`).join('')}`)}
    if(k==='withdraw')modal('<p>You cannot use Nivora after withdrawing. Your data stays until you delete your account.</p><button class="danger" data-pv="yes">Withdraw consent</button>');
    if(k==='yes'){ok(await sb.from('consents').insert({version:CONSENT,action:'withdrawn'}));$('#modal').close();await checkConsent()}
    if(k==='accept'){if(!$('#gok').checked)return toast('Please tick the box to continue');ok(await sb.from('consents').insert({version:CONSENT,action:'given'}));gate.hidden=true}
    if(k==='erase'){if(el.textContent!=='Tap again to delete forever'){el.textContent='Tap again to delete forever';return}await eraseFiles();ok(await sb.rpc('delete_me'));await sb.auth.signOut({scope:'local'});localStorage.removeItem('nivora');location.reload()}
    if(k==='out'){await sb.auth.signOut();gate.hidden=true;location.hash='login';await load()}
  }catch(x){console.error(x);toast(x.message)}});
document.addEventListener('submit',async e=>{const f=e.target;if(f.id!=='pvnom'&&f.id!=='pvgr')return;e.preventDefault();const d=Object.fromEntries(new FormData(f));
  const{error}=f.id==='pvnom'?await sb.from('nominees').upsert({user_id:uid,...d}):await sb.from('grievances').insert(d);
  if(error)return toast(error.message);$('#modal').close();toast(f.id==='pvnom'?'Nominee saved':'Grievance submitted')},true);
if(typeof load==='function'){const beforeP=load;load=async function(){await beforeP();await checkConsent()};load().catch(console.error)}
render();
