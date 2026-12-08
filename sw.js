const PREFIX='gordix-studio2-'+new URL(self.registration.scope).pathname+'-';
const CACHE=PREFIX+'fbb9dae87cc8e362d026';
const SHELL=['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];
const absolute=path=>new URL(path,self.registration.scope).href;
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await Promise.all(SHELL.map(async path=>{
   const url=absolute(path);
   const response=await fetch(new Request(url,{cache:'reload'}));
   if(!response.ok)throw new Error('Precache failed: '+url+' ('+response.status+')');
   await cache.put(url,response);
  }));
  await self.skipWaiting();
 })());
});
self.addEventListener('message',event=>{
 if(event.data?.type==='SKIP_WAITING')self.skipWaiting();
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url),base=new URL(self.registration.scope);
 if(request.method!=='GET'||url.origin!==base.origin||!url.pathname.startsWith(base.pathname)||url.searchParams.has('qa'))return;
 const shell=SHELL.map(absolute);let key=url.href;
 if(request.mode==='navigate'&&(url.pathname===base.pathname||url.pathname===base.pathname+'index.html'))key=absolute('./index.html');
 if(!shell.includes(key))return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(key)||fetch(request);})());
});