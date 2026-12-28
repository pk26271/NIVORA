// Popup menus as bottom sheets, and the single post page styled like Home
P.copy='M8 8h12v12H8zM16 8V4H4v12h4';
const ICONS=[[/^friend/i,'friends'],[/^notification/i,'bell'],[/^settings/i,'sliders'],[/^(un)?pin/i,'pin'],[/delete|wipe/i,'trash'],[/^heart/i,'heart'],[/^copy/i,'copy'],[/^edit/i,'pencil'],[/^message/i,'chat'],[/^report/i,'help'],[/block/i,'block'],[/profile/i,'user']];
const openModal=modal;
modal=function(html){openModal(html);const d=$('#modal');
  const close=d.querySelector(':scope > p:last-child > [data-a=close]');if(close){close.className='x';close.setAttribute('aria-label','Close');close.innerHTML=I('x')}
  d.querySelectorAll(':scope > button, :scope > .row > *, :scope > p > a').forEach(el=>{const href=el.getAttribute('href')||'',text=el.textContent.trim();
    if(route()[0]==='notifications'&&href==='#notifications')return el.remove();
    el.classList.add('item');if(el.classList.contains('danger'))el.classList.add('warn');el.classList.remove('btn','danger');
    if(href.startsWith('#chat/')&&href.slice(6)===text){el.innerHTML=av(text)+`<b>${esc(text)}</b>`;return}
    const icon=(ICONS.find(([r])=>r.test(text))||[0,'go'])[1];el.innerHTML=`<span class="ic-c">${I(icon)}</span><b>${esc(text)}</b>`;if(/delete|block/i.test(text))el.classList.add('warn')})};
const onePost=views.post;
views.post=id=>`<div class="hm"><div class="hm-top"><button type="button" class="ib" data-back aria-label="Back">${I('larrow')}</button></div><div class="hm-title"><h1>Post</h1></div><div class="feed">${onePost(id)}</div></div>`;
document.addEventListener('click',e=>{if(e.target.closest('[data-back]'))history.length>1?history.back():location.hash='home'});
render();
