// Keep QA pages and downloaded HTML independent of the installed application.
export function setupPWA({qa=false}={}){
 const install=document.querySelector('#installApp');
 if(qa||!['https:','http:'].includes(location.protocol)||!isSecureContext||!('serviceWorker' in navigator))return;
 let promptEvent;
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;install.hidden=false;});
 window.addEventListener('appinstalled',()=>{promptEvent=null;install.hidden=true;});
 install.onclick=async()=>{if(!promptEvent)return;const event=promptEvent;promptEvent=null;install.hidden=true;await event.prompt();await event.userChoice;};
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(registration=>{
  window.addEventListener('online',()=>registration.update().catch(()=>{}));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)registration.update().catch(()=>{});});
 }).catch(error=>console.warn('Offline setup unavailable:',error));
}
