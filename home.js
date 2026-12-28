// Home and Notifications screens
const unreadNotes=()=>typeof notes==='undefined'?0:notes.filter(n=>!n.read_at).length;
views.home=()=>{const n=unreadNotes();return`<div class="hm"><div class="hm-top"><span class="brand">${LOGO}<b>nivora</b></span><a class="ib bell" href="#notifications" aria-label="Notifications">${I('bell')}${n?`<em>${n}</em>`:''}</a></div>
<div class="hm-title"><div><h1>Home</h1><span>Hello, ${esc(db.me.name.split(' ')[0])}</span></div><a href="#profile" aria-label="My profile">${av(db.me.username,'lg')}</a></div>
<a class="find" href="#explore"><span>${I('search')}</span>Search a friend</a>
<div class="feed">${state()||visible().map(post).join('')||'<p class="hint">Your feed is empty. Follow people or write a post.</p>'}</div>
<a class="hm-fab" href="#create" aria-label="New post">${I('pencil')}</a></div>`};
const when=t=>{const d=new Date(t);return day(t)==='Today'?d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):day(t)};
views.notifications=()=>{const all=typeof notes==='undefined'?[]:notes,fresh=new Set(all.filter(n=>!n.read_at));
  if(fresh.size){const at=new Date().toISOString();fresh.forEach(n=>n.read_at=at);sb.from('notifications').update({read_at:at}).is('read_at',null).then(r=>r.error&&console.error(r.error))}
  const asks=db.requests.map(u=>`<div class="nrow new">${av(u)}<a class="grow" href="#user/${esc(u)}"><b>${esc(u)}</b><span>Friend request</span></a><button type="button" class="yes" data-a="accept" data-v="${esc(u)}">Accept</button><button type="button" data-a="decline" data-v="${esc(u)}" aria-label="Decline">${I('x')}</button></div>`).join('');
  const rows=all.map(n=>{const u=nameOf(n.actor)||'user';return`<a class="nrow ${fresh.has(n)?'new':''}" href="#user/${esc(u)}">${av(u)}<span class="grow"><b>${esc(u)}</b><span>${esc(n.kind)}</span></span><small>${when(n.created_at)}</small></a>`}).join('');
  return`<div class="hm no-nav"><div class="hm-top"><a class="ib" href="#home" aria-label="Back">${I('larrow')}</a><button type="button" class="ib" data-cv="menu" aria-label="More options">${I('dots')}</button></div>
<div class="hm-title"><h1>Notifications</h1></div>${asks+rows||'<p class="hint">No notifications yet.</p>'}</div>`};
render();
