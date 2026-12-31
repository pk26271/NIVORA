// Community, friend requests and legal pages
const top_=`<div class="hm-top"><button type="button" class="ib" data-back aria-label="Back">${I('larrow')}</button></div>`;
const wrap=(title,body,cls='')=>`<div class="hm no-nav ${cls}">${top_}<div class="hm-title"><h1>${title}</h1></div>${body}</div>`;
const badge=g=>`<span class="pg-av">${esc(g.slice(0,2).toUpperCase())}</span>`;
const joinBtn=g=>`<button type="button" class="pg-btn ${db.joined.includes(g)?'soft':''}" data-a="join" data-v="${esc(g)}">${db.joined.includes(g)?'Leave':'Join'}</button>`;
views.communities=()=>wrap('Communities',`<label class="find"><span>${I('search')}</span><input id="cq" placeholder="Search a community" aria-label="Search a community"></label>
<div>${GROUPS.map(g=>`<div class="nrow cm">${badge(g)}<a class="grow" href="#community/${esc(g)}"><b>${esc(g)}</b><span>Community</span></a>${joinBtn(g)}</div>`).join('')||'<p class="hint">No communities yet.</p>'}</div>
<form id="newgroup" class="bar-in"><input name="g" placeholder="New community name" aria-label="New community name" maxlength="30" required><button class="round" aria-label="Create community">${I('plus')}</button></form>`);
views.community=g=>{if(!GROUPS.includes(g))return wrap('Community','<p class="hint">Community not found.</p>');const posts=visible().filter(p=>p.group===g),j=db.joined.includes(g);
return`<div class="hm no-nav">${top_}<div class="hm-title"><div><h1 class="serif">${esc(g)}</h1><span>${j?'You are a member':'Community'}</span></div>${badge(g)}</div>${joinBtn(g)}
<div class="pg-sheet"><div class="feed">${posts.map(post).join('')||'<p class="hint">No posts in this community yet.</p>'}</div>
${j?`<form id="gpost" data-g="${esc(g)}" class="bar-in"><input name="t" placeholder="Write to the community" aria-label="Write to the community" maxlength="500" required><button class="round" aria-label="Post">${I('send')}</button></form>`:'<p class="hint">Join to write here.</p>'}</div></div>`};
views.friends=()=>{const row=(u,sub,extra)=>`<div class="nrow">${av(u)}<a class="grow" href="#user/${esc(u)}"><b>${esc(u)}</b><span>${sub}</span></a>${extra}</div>`;
return wrap('Friend requests',(db.requests.map(u=>row(u,'Wants to be your friend',`<button type="button" class="pg-btn" data-a="accept" data-v="${esc(u)}">Accept</button><button type="button" class="pg-btn soft" data-a="decline" data-v="${esc(u)}" aria-label="Decline">${I('x')}</button>`)).join('')||'<p class="hint">No new requests.</p>')
+(db.friends.length?'<h2 class="sub">Friends</h2>'+db.friends.map(u=>row(u,'Friend',`<a class="pg-btn soft" href="#chat/${esc(u)}" aria-label="Message">${I('chat')}</a>`)).join(''):''))};
const LEGAL=[['user','Terms and Conditions','Respect others. Only post content you own or have permission to use.'],
['lock','Privacy Policy','<b>What we collect:</b> name, username, email, date of birth, profile photo, posts, photos, messages, likes, follows and blocks.<br><b>Why:</b> to run your account and the social features you use.<br><b>Where:</b> Supabase; post photos in your own Google Drive.<br><b>How long:</b> until you delete it or your account.<br><b>Your rights:</b> access, correction, erasure, grievance, nomination and withdrawing consent, in Privacy Center.<br><b>Age:</b> 18 or older only. Post views and profile visits are counted only as totals for the account owner, and kept 90 days. No ads. You may complain to the Data Protection Board of India after using our grievance process.'],
['friends','Community Guidelines','Harassment, hate and spam are not allowed.'],
['mail','Grievance and Contact','Grievance Officer: Praveen Kumar<br>Email: <a href="mailto:Praveenrar519@gmail.com">Praveenrar519@gmail.com</a>'],
['trash','Data deletion','You can permanently delete your account from Settings. To ask for help with your data, email the Grievance Officer.']];
views.legal=()=>wrap('Legal','<p class="hint left">Draft policies, not reviewed by a legal expert.</p>'+LEGAL.map(([i,t,x])=>`<section class="lg"><span class="pg-av dark">${I(i)}</span><div><h2>${t}</h2><p>${x}</p></div></section>`).join(''));
document.addEventListener('input',e=>{if(e.target.id==='cq')document.querySelectorAll('.nrow.cm').forEach(r=>r.hidden=!r.querySelector('b').textContent.toLowerCase().includes(e.target.value.trim().toLowerCase()))});
render();
