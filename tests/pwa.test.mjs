import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/sw.js',import.meta.url),'utf8');
function worker({scope='https://example.com/Gordix-Studio2/',fail=false}={}){
 const events={},stores=new Map(),deleted=[],network=[],claims=[];
 const caches={open:async key=>{if(!stores.has(key))stores.set(key,new Map());return {addAll:async urls=>{if(fail)throw Error('offline');for(const url of urls)stores.get(key).set(url,'cached:'+url);},match:async url=>stores.get(key).get(url)};},keys:async()=>[...stores.keys()],delete:async key=>{deleted.push(key);return stores.delete(key);}};
 const self={registration:{scope},clients:{claim:async()=>claims.push(1)},addEventListener:(key,fn)=>events[key]=fn};
 vm.runInNewContext(source,{self,caches,URL,fetch:async request=>{network.push(request);return 'network';}});
 const run=async key=>{let task;events[key]({waitUntil:value=>task=value});await task;};
 return {events,stores,deleted,network,claims,run};
}
test('PWA preloads only the five published resources and refuses incomplete offline installation',async()=>{
 const w=worker();await w.run('install');const urls=[...w.stores.values()][0];assert.equal(urls.size,5);assert(urls.has('https://example.com/Gordix-Studio2/index.html'));assert(![...urls.keys()].some(url=>url.includes('/src/')));await assert.rejects(worker({fail:true}).run('install'),/offline/);
});
test('offline navigation and install assets use the matching scope cache; edits are never transmitted',async()=>{
 const w=worker();await w.run('install');let response;const send=(url,options={})=>{response=undefined;w.events.fetch({request:{url,method:'GET',mode:'navigate',...options},respondWith:value=>response=value});return response;};
 assert.match(await send('https://example.com/Gordix-Studio2/?source=installed'),/^cached:.*index.html$/);
 assert.match(await send('https://example.com/Gordix-Studio2/icons/icon-512.png',{mode:'cors'}),/^cached:/);
 assert.equal(send('https://example.com/Gordix-Studio2/index.html?qa=1'),undefined);
 assert.equal(send('https://example.com/another-app/'),undefined);assert.equal(send('https://external.test/'),undefined);
 assert.equal(send('https://example.com/Gordix-Studio2/',{method:'POST'}),undefined);assert.equal(w.network.length,0);
});
test('activation removes only this app scope cache and never forces a version change in open windows',async()=>{
 const w=worker();await w.run('install');w.stores.set('gordix-studio2-/Gordix-Studio2/-old',new Map());w.stores.set('gordix-studio2-/another-app/-old',new Map());w.stores.set('unrelated',new Map());await w.run('activate');assert.deepEqual(w.deleted,['gordix-studio2-/Gordix-Studio2/-old']);assert.equal(w.claims.length,1);assert(!source.includes('skipWaiting('));
});
test('manifest and minimal publication support installation beneath a GitHub repository path',()=>{
 const manifest=JSON.parse(fs.readFileSync(new URL('../manifest.webmanifest',import.meta.url)));assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./');assert.equal(manifest.display,'standalone');assert.deepEqual(manifest.icons.map(i=>i.sizes),['192x192','512x512']);
 const root=new URL('../dist/',import.meta.url);assert.deepEqual(fs.readdirSync(root).sort(),['icons','index.html','manifest.webmanifest','sw.js']);assert.deepEqual(fs.readdirSync(new URL('icons/',root)).sort(),['icon-192.png','icon-512.png']);for(const size of [192,512]){const bytes=fs.readFileSync(new URL(`icons/icon-${size}.png`,root));assert.equal(bytes.readUInt32BE(16),size);assert.equal(bytes.readUInt32BE(20),size);}
});
test('install prompt can be accepted once; installed event hides the action; QA never registers a worker',async()=>{
 const code=fs.readFileSync(new URL('../src/pwa.js',import.meta.url),'utf8').replace('export function','function'),events={},button={hidden:true},registrations=[];
 const context=vm.createContext({document:{querySelector:()=>button,addEventListener(){}},window:{addEventListener:(key,fn)=>events[key]=fn},location:{protocol:'https:'},isSecureContext:true,navigator:{serviceWorker:{register:async(...args)=>{registrations.push(args);return {update:async()=>{}};}}},console});vm.runInContext(code+';setupPWA({qa:true});',context);assert.equal(registrations.length,0);vm.runInContext('setupPWA();',context);assert.equal(registrations.length,1);let prompted=0,prevented=0;events.beforeinstallprompt({preventDefault:()=>prevented++,prompt:async()=>prompted++,userChoice:Promise.resolve({outcome:'accepted'})});assert.equal(button.hidden,false);await button.onclick();await button.onclick();assert.equal(prompted,1);assert.equal(prevented,1);events.appinstalled();assert.equal(button.hidden,true);
});

