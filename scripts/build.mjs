import fs from 'node:fs';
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
 let table=read('src/table-config/original.html').replace('<script src="./tailwind.js"></script>',()=>'<script>'+escapeScript(read('src/table-config/tailwind.js'))+'</script>').replace('<script src="lang-tabs.js"></script>',()=>'<script>'+escapeScript(read('src/table-config/lang-tabs.js'))+'</script>');
 table=table.replace(/<link[^>]+(?:rel="manifest"|rel="apple-touch-icon")[^>]*>/g,'').replace(/<!-- PWA Service Worker Registration -->[\s\S]*?<\/script>/,'').replace('</body>',()=>'<script>'+escapeScript(bundle('src/table-bridge.js'))+'</script></body>');
 fs.writeFileSync(path.join(root,'table_conf.html'),table);
 const app='globalThis.__GORDIX_TABLE_SOURCE__='+JSON.stringify(table)+';\n'+'globalThis.__GORDIX_WORKER_SOURCE__='+JSON.stringify(worker)+';\n'+bundle('src/app.js');
 const vendor=['vendor/clipper.js','vendor/three.min.js','vendor/OrbitControls.js'].map(read).join('\n').replace(/\/\/# sourceMappingURL=.*$/gm,'').replace(/[ \t]+$/gm,'');
 const escapeHTML=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const licenses=['LICENSE','docs/THIRD_PARTY.md','docs/Gordix-studio-LICENSE.txt','docs/cubiio3_test-LICENSE.txt','docs/three-LICENSE.txt','docs/clipper-LICENSE.txt','docs/jsbn-LICENSE.txt'].map(file=>file+'\n'+read(file).replace(/[ \t]+$/gm,'')).join('\n\n');
 let html=read('src/workspace.html').replace(/<link rel="stylesheet" href="style.css">/,'<style>\n'+read('style.css')+'\n</style>');
 html=html.replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/g,'');
 html=html.replace('</body>',()=>'<template id="license-notices"><pre>'+escapeHTML(licenses)+'</pre></template>\n<script>\n'+escapeScript(vendor)+'\n</script>\n<script>\n(()=>{\n'+escapeScript(app)+'\n})();\n</script>\n</body>');
 fs.writeFileSync(path.join(root,'index.html'),html);
 return {html,worker,app};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=build();console.log('Built standalone index.html ('+Math.round(Buffer.byteLength(result.html)/1024)+' KiB); no runtime dependencies.');
}
