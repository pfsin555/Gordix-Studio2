import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {makeIcons} from './pwa-assets.mjs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n').replace(/^\uFEFF/,'');
const id=file=>file.replaceAll('\\','/');
// Repository modules use named imports/exports only. Keep module scopes separate,
// preserving the original code rather than concatenating conflicting declarations.
export function bundle(entry){
 const modules=new Map(),visiting=new Set();
 function visit(file){
  file=id(file);if(modules.has(file))return;if(visiting.has(file))throw Error('Circular module: '+file);visiting.add(file);
  let code=read(file),exports=new Set();
  code=code.replace(/^\s*import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?/gm,(_,bindings,relative)=>{
   const dependency=id(path.posix.normalize(path.posix.join(path.posix.dirname(file),relative)));visit(dependency);
   return 'const {'+bindings.replace(/\s+as\s+/g,':')+'}=__modules['+JSON.stringify(dependency)+'];';
  });
  code=code.replace(/^\s*import\s*['"]([^'"]+)['"];?/gm,(_,relative)=>{
   if(relative.endsWith('vendor/clipper.js'))return '';throw Error('Unsupported bare import: '+relative);
  });
  code=code.replace(/export\s+(?=(?:async\s+)?(?:function|class|const|let|var)\b)/g,'');
  const original=read(file);for(const match of original.matchAll(/export\s+(?:(?:async\s+)?function|class|const|let|var)\s+(\w+)/g))exports.add(match[1]);
  code=code.replace(/export\s*\{([^}]+)\};?/g,(_,names)=>{for(const name of names.split(',').map(s=>s.trim()).filter(Boolean))exports.add(name);return '';});
  code=code.replaceAll('import.meta.url','document.baseURI');
  if(/^\s*(?:import|export)\s/m.test(code))throw Error('Unbundled module syntax: '+file);
  modules.set(file,'__modules['+JSON.stringify(file)+']=(()=>{\n'+code+'\nreturn {'+[...exports].join(',')+'};\n})();');visiting.delete(file);
 }
 visit(entry);return 'const __modules=Object.create(null);\n'+[...modules.values()].join('\n');
}
export function build(){
 const escapeScript=code=>code.replace(/<\/script/gi,'<\\/script').replace(/<script/gi,'\\x3cscript').replace(/<!--/g,'\\x3c!--');
 const worker=read('vendor/clipper.js')+'\n'+bundle('src/worker.js');
 let table=read('src/table-config/original.html').replace('<link rel="stylesheet" href="src/table-config/layout.css">',()=>'<style>'+read('src/table-config/layout.css')+'</style>').replace('<script src="lang-select.js"></script>',()=>'<script>'+escapeScript(read('src/table-config/lang-select.js'))+'</script>');
 table=table.replace(/<link[^>]+(?:rel="manifest"|rel="apple-touch-icon")[^>]*>/g,'').replace(/<!-- PWA Service Worker Registration -->[\s\S]*?<\/script>/,'').replace('</body>',()=>'<script>'+escapeScript(bundle('src/table-bridge.js'))+'</script></body>');
 let guide=read('src/params-guide/original.html').replace('<link rel="stylesheet" href="src/params-guide/layout.css">',()=>'<style>'+read('src/table-config/layout.css')+'\n'+read('src/params-guide/layout.css')+'</style>').replace('<script src="lang-select.js"></script>',()=>'<script>'+escapeScript(read('src/table-config/lang-select.js'))+'</script>');
 guide=guide.replace('</body>',()=>'<script>'+escapeScript(bundle('src/guide-bridge.js'))+'</script></body>');
 const app='globalThis.__GORDIX_GUIDE_SOURCE__='+JSON.stringify(guide)+';\n'+'globalThis.__GORDIX_TABLE_SOURCE__='+JSON.stringify(table)+';\n'+'globalThis.__GORDIX_WORKER_SOURCE__='+JSON.stringify(worker)+';\n'+bundle('src/app.js');
 const vendor=['vendor/clipper.js','vendor/three.min.js','vendor/OrbitControls.js'].map(read).join('\n').replace(/\/\/# sourceMappingURL=.*$/gm,'').replace(/[ \t]+$/gm,'');
 const escapeHTML=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const licenses=['LICENSE','docs/THIRD_PARTY.md','docs/Gordix-studio-LICENSE.txt','docs/cubiio3_test-LICENSE.txt','docs/three-LICENSE.txt','docs/clipper-LICENSE.txt','docs/jsbn-LICENSE.txt'].map(file=>file+'\n'+read(file).replace(/[ \t]+$/gm,'')).join('\n\n');
 let html=read('src/workspace.html').replace(/<link rel="stylesheet" href="style.css">/,'<style>\n'+read('style.css')+'\n</style>');
 html=html.replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/g,'');
 const runtime=vendor+'\n;(()=>{\n'+app+'\n})();',archive=gzipSync(runtime,{level:9});archive[9]=255;const payload=archive.toString('base64');
 const bootstrap='(async()=>{document.body.inert=true;try{const bytes=Uint8Array.from(atob('+JSON.stringify(payload)+'),c=>c.charCodeAt(0)),source=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text(),script=document.createElement("script");script.textContent=source;document.body.append(script);document.body.inert=false;}catch(error){const status=document.getElementById("status");if(status){status.textContent="載入失敗 / Loading failed / 読込失敗: "+error.message;status.className="error";}document.body.inert=false;console.error(error);}})();';
 html=html.replace('</body>',()=>'<template id="license-notices"><pre>'+escapeHTML(licenses)+'</pre></template>\n<script>\n'+escapeScript(bootstrap)+'\n</script>\n</body>');
 fs.writeFileSync(path.join(root,'index.html'),html);
 makeIcons(root,read('src/workspace.html'));
 const hash=createHash('sha256').update(runtime).update(html.replace(payload,'PACKED_RUNTIME')).update(read('manifest.webmanifest')).update(read('src/sw.js'));
 fs.writeFileSync(path.join(root,'sw.js'),read('src/sw.js').replace('__BUILD_ID__',hash.digest('hex').slice(0,20)));
 const site=path.join(root,'dist');if(path.dirname(site)!==root)throw Error('Invalid publish directory');fs.rmSync(site,{recursive:true,force:true});fs.mkdirSync(path.join(site,'icons'),{recursive:true});
 // Explicit allowlist: source, test fixtures and development helpers never publish.
 for(const file of ['index.html','sw.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'])fs.copyFileSync(path.join(root,file),path.join(site,file));
 return {html,worker,app,runtime,table,guide};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=build();console.log('Built standalone index.html ('+Math.round(Buffer.byteLength(result.html)/1024)+' KiB); no runtime dependencies.');
}
