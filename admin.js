// Admin panel. Every action is checked again on the server (nivora_admin)
let isAdmin=false,atab='stats',adata=null,aq='';
const adm=async(act,extra={})=>ok(await sb.rpc(['insights','hidden','words','warn','suspend','unhide','add_word','del_word'].includes(act)?'nivora_mod':'nivora_admin',{act,...extra}));
async function aload(){if(!isAdmin)return;const tab=atab;adata=null;
  try{const d=await adm(tab,tab==='users'?{txt:aq}:{});if(tab===atab){adata=d;render()}}catch(e){console.error(e)}}
const TABS=[['stats','Overview'],['users','Users'],['reports','Reports'],['grievances','Grievances'],['posts','Posts'],['communities','Communities'],['log','Activity']];
const abtn=(label,act,attrs='',cls='soft')=>`<button type="button" class="pg-btn ${cls}" data-ad="${act}" ${attrs}>${label}</button>`;
const card=(title,sub,keys='')=>`<div class="ad-card"><b>${title}</b><span>${sub}</span>${keys?`<div>${keys}</div>`:''}</div>`;
const form=(id,ph,icon)=>`<form class="bar-in" id="${id}"><input name="t" placeholder="${ph}" aria-label="${ph}" maxlength="300" ${id==='adsearch'?`value="${esc(aq)}"`:'required'}><button class="round" aria-label="${ph}">${I(icon)}</button></form>`;
const PANES={
stats:d=>`<div class="ad-grid">${Object.entries(d).filter(([k])=>k!=='signups_open').map(([k,v])=>`<div class="ad-num"><b>${v}</b><span>${k.replace('_',' ')}</span></div>`).join('')}</div>
<h2 class="sub">Announcement to everyone</h2>${form('adsay','Write an announcement','send')}
<h2 class="sub">Signups</h2>${card(d.signups_open?'New signups are open':'New signups are closed','Controls who can create an account',abtn(d.signups_open?'Close signups':'Open signups','signups',`data-n="${d.signups_open?0:1}"`))}`,
users:d=>form('adsearch','Search users','search')+d.map(u=>card(`${esc(u.name)} @${esc(u.username)}`,`Joined ${esc(u.joined)}${u.verified?' · Verified':''}${u.banned?' · Suspended':''}`,abtn(u.verified?'Unverify':'Verify','verify',`data-t="${u.id}"`)+abtn('Warn','warn',`data-t="${u.id}"`)+abtn('Suspend 7 days','suspend',`data-t="${u.id}" data-n="7"`)+abtn(u.banned?'Restore':'Ban','ban',`data-t="${u.id}"`)+abtn('Delete','delete_user',`data-t="${u.id}"`,'red'))).join(''),
reports:d=>d.map(r=>card('@'+esc(r.username),`${esc(r.reason)} · by @${esc(r.by||'deleted')}`,abtn('Resolve','resolve',`data-n="${r.id}"`)+abtn('Suspend','ban',`data-t="${r.target}"`,'red'))).join(''),
grievances:d=>d.map(g=>card(`@${esc(g.username)} · ${esc(g.status)}`,`${esc(g.message)} (${esc(g.day)})${g.reply?'<br>Reply: '+esc(g.reply):''}`,g.status==='open'?abtn('Reply and close','answer',`data-n="${g.id}"`,''):'')).join(''),
posts:d=>d.map(p=>card('@'+esc(p.username),esc(p.body||'Photo post')+(p.photos?` · ${p.photos} photo`:''),abtn('Delete','delete_post',`data-t="${p.id}"`,'red'))).join(''),
communities:d=>form('adcom','New community name','plus')+d.map(c=>card(esc(c.name),c.members+' members',abtn('Delete','del_community',`data-t="${c.id}"`,'red'))).join(''),
log:d=>d.map(l=>card(esc(l.action),`@${esc(l.username||'deleted')} · ${new Date(l.at).toLocaleString()}`)).join('')};
views.admin=()=>{if(!isAdmin)return wrap('Admin','<p class="hint">Only admins can open this page.</p>');
  if(adata===null)setTimeout(()=>adata===null&&aload(),50);
  return wrap('Admin panel',`<div class="ad-tabs">${TABS.map(([k,l])=>`<button type="button" class="${k===atab?'on':''}" data-tab="${k}">${l}</button>`).join('')}</div>${adata===null?'<p class="hint">Loading…</p>':PANES[atab](adata)||'<p class="hint">Nothing here.</p>'}`)};
async function admRun(a,extra){try{await adm(a,extra);$('#modal').close();toast('Done');await aload()}catch(e){toast(e.message)}}
let pending=null;
document.addEventListener('click',e=>{const t=e.target.closest('[data-tab]');if(t){atab=t.dataset.tab;aload();return render()}
  const el=e.target.closest('[data-ad]');if(!el)return;const a=el.dataset.ad,extra={};if(el.dataset.t)extra.target=el.dataset.t;if(el.dataset.n)extra.num=+el.dataset.n;
  if(a==='yes')return admRun(...pending);
  if(a==='answer')return modal(`<h2>Reply</h2><form id="adreply" data-n="${extra.num}"><textarea name="t" rows="4" maxlength="1000" required></textarea><button class="primary">Send and close</button></form>`);
  if(['delete_user','delete_post','del_community','ban','warn','suspend','signups'].includes(a)){pending=[a,extra];return modal(`<h2>Are you sure?</h2><p>${esc(el.textContent)}</p><button type="button" class="pg-btn red" data-ad="yes">Yes, continue</button>`)}
  admRun(a,extra)});
document.addEventListener('submit',e=>{const f=e.target;if(!['adsay','adsearch','adcom','adreply'].includes(f.id))return;e.preventDefault();const t=new FormData(f).get('t').trim();
  if(f.id==='adsearch'){aq=t;return aload()}
  if(f.id==='adreply')return admRun('reply',{num:+f.dataset.n,txt:t});
  if(f.id==='adcom')return admRun('add_community',{txt:t});
  pending=['announce',{txt:t}];modal(`<h2>Send to everyone?</h2><p>${esc(t)}</p><button type="button" class="pg-btn" data-ad="yes">Send</button>`)},true);
const settingsA=views.settings;
views.settings=()=>{const html=settingsA();return isAdmin?html.replace('<section>',`<section><div class="r"><span class="dot">${I('sliders')}</span><a class="grow" href="#admin"><b>Admin panel</b><span class="line">Manage Nivora</span></a></div></section><section>`):html};
if(typeof load==='function'){const beforeA=load;load=async function(){await beforeA();isAdmin=false;adata=null;if(!uid)return;const{data}=await sb.rpc('nivora_admin',{act:'me'});isAdmin=data===true;render()};load().catch(console.error)}
render();
