// Push notifications only. No file caching, so updates show at once.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('push',e=>{const d=e.data?.json()||{};e.waitUntil((async()=>{
  const open=await clients.matchAll({type:'window',includeUncontrolled:true});if(open.some(c=>c.visibilityState==='visible'))return;
  await self.registration.showNotification(d.title||'Nivora',{body:d.body||'',icon:'icon-192.png',tag:d.tag,renotify:!!d.tag,silent:false,vibrate:[200,100,200],data:{url:d.url||'./index.html'}})})())});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=new URL(e.notification.data.url,self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>l[0]?l[0].navigate(url).then(c=>c?.focus()):clients.openWindow(url)))});
