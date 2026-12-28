// Chat screens: conversations list and single chat
Object.assign(P,{larrow:'M20 12H4M10 6l-6 6 6 6',dots:'M12 5h.01M12 12h.01M12 19h.01',pencil:'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',send:'M21 3L3 10.5l7 3.5 3.5 7zM10 14l5-5'});
const ib=(icon,label,attrs)=>`<button type="button" class="ib" aria-label="${label}" ${attrs}>${I(icon)}</button>`;
views.messages=()=>{const c=Object.keys(db.chats).filter(u=>!db.blocked.includes(u)&&db.chats[u].length).sort((a,z)=>String(db.chats[z].at(-1).ts).localeCompare(String(db.chats[a].at(-1).ts)));
return`<div class="cv list-v"><div class="cv-top"><a class="ib" href="#home" aria-label="Back">${I('larrow')}</a>${ib('dots','More options','data-cv="menu"')}</div>
<h1>Conversations</h1><label class="find"><span>${I('search')}</span><input id="chatq" placeholder="Search a friend" aria-label="Search a friend"></label>
<div class="rows">${state()}${c.map(u=>{const m=db.chats[u],l=m.at(-1),n=m.filter(x=>x.unread).length;return`<a class="chatrow ${n?'new':''}" href="#chat/${esc(u)}">${av(u)}<span class="grow"><b>${esc(u)}</b><span class="line">${l.me?'You: ':''}${esc(l.t)}</span></span>${n?`<em>${n}</em>`:''}</a>`}).join('')||(loading?'':'<p class="hint">No conversations yet. Tap the pencil to start one.</p>')}</div>
${ib('pencil','New chat','data-cv="new"').replace('class="ib"','class="fab"')}</div>`};
views.chat=u=>{if(!u||db.blocked.includes(u))return`<div class="card">Chat not available. <a href="#messages">Back</a></div>`;const m=db.chats[u]||[];m.forEach(x=>x.unread=false);save();let last='';
return`<div class="chat cv one"><header><a class="ib" href="#messages" aria-label="Back">${I('larrow')}</a><div class="who-row"><div><h1>${esc(u)}</h1><span class="status ${online.has(u)?'on-now':''}">${online.has(u)?'Online':'Offline'}</span></div><a href="#user/${esc(u)}" aria-label="View profile">${av(u,'lg')}</a></div></header>
<div class="sheet"><div class="msgs" id="msgs">${state()}${m.map(x=>{const d=day(x.ts),s=d!==last?`<div class="date">${last=d}</div>`:'';return s+`<div class="bubble ${x.me?'me':''}">${esc(x.t)}<small>${x.at}${x.me?`<span title="${x.read?'Read':'Sent'}">${I(x.read?'checks':'check')}</span>`:''}</small></div>`}).join('')||(loading?'':'<p class="hint">Send the first message.</p>')}</div>
<form id="send" data-u="${esc(u)}"><input name="t" placeholder="Write a message" aria-label="Write a message" autocomplete="off" maxlength="2000" required><button class="primary send" aria-label="Send">${I('send')}</button></form></div></div>`};
document.addEventListener('click',e=>{const el=e.target.closest('[data-cv]');if(!el)return;
  if(el.dataset.cv==='menu')modal('<div class="row"><a class="btn" href="#friends">Friend requests</a><a class="btn" href="#notifications">Notifications</a><a class="btn" href="#settings">Settings</a></div>');
  else modal('<h2>New chat</h2><div class="row">'+(PEOPLE.filter(u=>!db.blocked.includes(u)).map(u=>`<a class="btn" href="#chat/${esc(u)}">${esc(u)}</a>`).join('')||'<p>No other users yet.</p>')+'</div>')});
render();
