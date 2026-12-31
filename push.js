// Turn push notifications on or off for this device
let pushOn=false;
const canPush='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
const currentSub=async()=>{try{return canPush?await(await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription():null}catch{return null}};
async function enablePush(){if(!canPush)return toast('This browser does not support notifications');
  if(await Notification.requestPermission()!=='granted')return toast('Allow notifications in your phone settings');
  const{data,error}=await sb.functions.invoke('push',{body:{action:'key'}});if(error||!data?.key)return toast('Push service is not set up yet');
  const reg=await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;
  const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(data.key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))});
  const j=sub.toJSON(),r=await sb.from('push_subs').upsert({endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth});
  if(r.error){await sub.unsubscribe();return toast(r.error.message)}pushOn=true;toast('Notifications are on');render()}
async function disablePush(){const s=await currentSub();if(s){await sb.from('push_subs').delete().eq('endpoint',s.endpoint);await s.unsubscribe()}pushOn=false;toast('Notifications are off');render()}
const settingsP=views.settings;
views.settings=()=>{const h=settingsP(),k=h.lastIndexOf('</div>');return h.slice(0,k)+`<div class="r"><span class="dot">${I('bell')}</span><div class="grow"><b>Push notifications</b><span class="line">Get alerts when the app is closed</span></div><button type="button" class="pill-b ${pushOn?'soft':''}" data-push="${pushOn?'off':'on'}">${pushOn?'Turn off':'Turn on'}</button></div>`+h.slice(k)};
document.addEventListener('click',e=>{const el=e.target.closest('[data-push]');if(el)(el.dataset.push==='on'?enablePush():disablePush()).catch(x=>{console.error(x);toast(x.message)})});
const pushLoad=load;load=async function(){await pushLoad();const s=await currentSub();if(!uid){if(s)await s.unsubscribe();pushOn=false;return}pushOn=!!s;render()};
load().catch(console.error);
