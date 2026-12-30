// "Privacy and safety" page, and Settings moved into Profile
const MOVE=['Private account','Only people I follow can message me','Who can reply to my posts','Muted accounts','Blocked users','Hidden words','Change password','Log out of all devices','Time on Nivora today'];
const fullSettings=views.settings;
function splitSettings(){const box=document.createElement('div');box.innerHTML=fullSettings();
  const rows=[...box.querySelectorAll('.r')].filter(r=>MOVE.includes(r.querySelector('b')?.textContent.trim()));rows.forEach(r=>r.remove());
  return{box,rows:MOVE.map(t=>rows.find(r=>r.querySelector('b').textContent.trim()===t)).filter(Boolean).map(r=>r.outerHTML).join('')}}
views.safety=()=>wrap('Privacy and safety',splitSettings().rows,'set');
views.settings=()=>{const{box}=splitSettings();box.querySelector('.rf-head')?.remove();
  const sec=box.querySelector('section');sec?.insertAdjacentHTML('beforebegin',`<div class="r"><span class="dot">${I('lock')}</span><a class="grow" href="#safety"><b>Privacy and safety</b><span class="line">Messages, replies, blocked, password</span></a></div>`);
  return wrap('Settings',box.querySelector('.rf')?.innerHTML??box.innerHTML,'set')};
const i=NAV.findIndex(n=>n[0]==='settings');if(i>-1)NAV.splice(i,1);
const ownProfile=views.profile;
views.profile=()=>`<div class="pf-bar"><a class="gear" href="#settings" aria-label="Settings">${I('sliders')}</a></div>${ownProfile()}`;
render();
