// Explore and Settings screens
Object.assign(P,{lock:'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',moon:'M20 14a8 8 0 1 1-10-10 7 7 0 0 0 10 10z',cloud:'M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10 0 4 4 0 0 1 0 8z',help:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.5c-1 .5-1 1-1 2M12 17h.01',out:'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',trash:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',hash:'M9 4L7 20M17 4l-2 16M4 9h17M3 15h17',block:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM6 6l12 12',friends:'M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM3 20c0-4 3-6 6-6s6 2 6 6M17 7v6M14 10h6'});
const row=(left,title,sub,right='',href='')=>`<div class="r">${left}<${href?`a href="${href}"`:'div'} class="grow"><b>${title}</b>${sub?`<span class="line">${sub}</span>`:''}</${href?'a':'div'}>${right}</div>`;
const dot=icon=>`<span class="dot">${I(icon)}</span>`;
const head=t=>`<div class="rf-head"><h1>${t}</h1><a class="ib" href="#notifications" aria-label="Notifications">${I('bell')}</a></div>`;
const pill=(label,attrs,soft)=>`<button type="button" class="pill-b ${soft?'soft':''}" ${attrs}>${label}</button>`;
const block=(title,html,none)=>`<section><h2>${title}</h2>${html||`<p class="hint">${none}</p>`}</section>`;
who=u=>{const f=db.following.includes(u);return row(av(u),esc(u),online.has(u)?'Online':'On Nivora',pill(f?'Following':'Follow',`data-a="follow" data-v="${esc(u)}"`,f),'#user/'+esc(u))};
views.explore=()=>{const tags={};visible().forEach(p=>new Set((p.text||'').match(/#[\p{L}\p{N}_]+/gu)).forEach(t=>tags[t]=(tags[t]||0)+1));
const top=Object.entries(tags).sort((a,b)=>b[1]-a[1]).slice(0,4),photos=visible().filter(p=>p.media?.length).slice(0,9),texts=visible().filter(p=>!p.media?.length&&p.by!==db.me.username).slice(0,4);
return`<div class="rf">${head('Explore')}<form id="search" class="rf-search">${I('search')}<input name="q" placeholder="Search people, topics, communities" aria-label="Search" enterkeyhint="search" required></form><div id="results"></div>${state()}
${block('People',PEOPLE.filter(u=>!db.blocked.includes(u)).map(who).join(''),'No other users yet.')}
${block('Communities',GROUPS.map(g=>{const j=db.joined.includes(g);return row(`<span class="dot big">${esc(g.slice(0,2).toUpperCase())}</span>`,esc(g),'Community',pill(j?'Joined':'Join',`data-a="join" data-v="${esc(g)}"`,j),'#community/'+esc(g))}).join(''),'No communities yet.')}
${block('Trending',top.map(([t,n])=>row(dot('hash'),esc(t),n+' post',pill('View',`data-a="find" data-v="${esc(t)}"`,true))).join(''),'Add a #topic to a post and it will show here.')}
${block('Photos',photos.length?`<div class="grid3">${photos.map(p=>`<a class="tile-p" href="#post/${p.id}"><img data-media="${p.id}:0" alt="Post photo"></a>`).join('')}</div>`:'','No photo posts yet.')}
${block('Posts',texts.map(p=>row(av(p.by),esc(p.by),esc(p.text),'','#post/'+p.id)).join(''),'Public posts from others will show here.')}
<div class="pop" id="pop" hidden><a href="#create">New post</a><a href="#messages">Chat</a><a href="#friends">Friend requests</a><a href="#communities">Community</a></div><button type="button" class="rf-fab" data-x="pop" aria-label="Open menu">${I('plus')}</button></div>`};
const sw=(k,label)=>`<input type="checkbox" class="sw" data-s="${k}" aria-label="${label}" ${db[k]?'checked':''}>`;
views.settings=()=>{const drv=typeof driveOn==='undefined'?null:driveOn;
return`<div class="rf">${head('Settings')}
${row(av(db.me.username),esc(db.me.name),'@'+esc(db.me.username),pill('Edit','data-a="editme"'),'#profile')}
<section><h2>Preferences</h2>${row(dot('lock'),'Private account','Hides your follower and following lists',sw('priv','Private account'))}${row(dot('bell'),'Notifications','Not enforced on the server yet',sw('notify','Notifications'))}${row(dot('moon'),'Dark theme','',sw('dark','Dark theme'))}</section>
<section><h2>Account</h2>${row(dot('friends'),'Friend requests',db.requests.length?db.requests.length+' waiting':'No new requests','','#friends')}${row(dot('cloud'),'Google Drive',drv===null?'Not available right now':drv?'Connected':'Not connected',drv===null?'':pill(drv?'Disconnect':'Connect',`data-drive="${drv?'off':'on'}"`,drv))}${row(dot('lock'),'Password','Use "Forgot password" on the login screen')}${db.blocked.map(u=>row(dot('block'),esc(u),'Blocked',pill('Unblock',`data-a="unblock" data-v="${esc(u)}"`,true))).join('')||row(dot('block'),'Blocked users','No blocked users')}${row(dot('help'),'Help and legal','','','#legal')}${row(dot('out'),'<button type="button" class="link" data-a="logout">Logout</button>','')}${row(dot('trash'),'<button type="button" class="link red" data-a="delete">Delete account</button>','')}</section></div>`};
document.addEventListener('click',e=>{const p=$('#pop');if(!p)return;if(e.target.closest('[data-x=pop]'))p.hidden=!p.hidden;else if(!e.target.closest('#pop'))p.hidden=true});
render();
