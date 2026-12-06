import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {build} from '../scripts/build.mjs';
const output=build();
test('standalone HTML contains all runtime code, styles and help without external imports',()=>{
 const markup=output.html.replace(/<script>[\s\S]*?<\/script>/g,'');assert(!/<script\b[^>]*\bsrc=/.test(markup));assert(!/<link\b[^>]*rel="stylesheet"/.test(markup));assert(!/href="docs\//.test(output.html));
 const scripts=[...output.html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);assert.equal(scripts.length,1);
 for(const source of scripts)new vm.Script(source);assert(output.html.includes('id="helpDialog"'));assert(output.runtime.includes('__GORDIX_WORKER_SOURCE__'));new vm.Script(output.runtime);
 assert(!/^\s*(?:import|export)\s/m.test(output.worker));
});
test('embedded classic worker computes toolpaths and removal with no module fetches',()=>{
 let response;const updates=[];const context=vm.createContext({navigator:{userAgent:'test'},postMessage:value=>{response=value;if(value.phase)updates.push(value);},console});context.self=context;
 vm.runInContext(output.worker,context,{timeout:10000});context.input={id:9,progress:true,project:{stock:{width:100,height:100,thickness:10},items:[{id:'p',name:'Wide V',paths:[{closed:true,points:[{x:-30,y:-30},{x:30,y:-30},{x:30,y:30},{x:-30,y:30}]}],config:{mode:'vcarve',diameter:6,depth:2,stepdown:3,feed:1200,stepover:25,tolerance:0.15,angle:90,strategy:'offset',safeZ:90,plunge:999,spindle:24000}}]}};
 vm.runInContext('self.onmessage({data:input})',context,{timeout:20000});assert(!response.error,response.error);assert.equal(response.id,9);assert(response.plan.moves.length>0);assert(response.simulation.kind==='contours'&&response.simulation.surfaces.length>0);assert(response.plan.operations.every(op=>op.config.safeZ===2&&op.config.plunge===250&&!('spindle' in op.config)));
 assert.equal(response.simulation.mode,'actual');assert(updates.some(p=>p.phase==='planning')&&updates.some(p=>p.phase==='preview'));assert(updates.length>5);assert(updates.every((p,i)=>p.id===9&&p.progress>=0&&p.progress<=96&&(!i||p.progress>updates[i-1].progress)));const original=JSON.stringify(response.plan);context.input={id:10,plan:response.plan,previewMode:'actual'};
 vm.runInContext('self.onmessage({data:input})',context,{timeout:20000});assert(!response.error,response.error);assert.equal(response.simulation.mode,'actual');assert.equal(JSON.stringify(response.plan),original,'display mode must reuse the unchanged plan');
});

test('settings HTML embeds exact script contents without replacement-token corruption',()=>{const table=readFileSync(new URL('../table_conf.html',import.meta.url),'utf8');const scripts=[...table.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);assert.equal(scripts.length,3);for(const source of scripts)new vm.Script(source);const markup=table.replace(/<script>[\s\S]*?<\/script>/g,'');assert(!/<script[^>]+src=/.test(markup));assert(!markup.includes('postcssPlugin'));assert(markup.includes('id="valS"'));});

test('single-file gzip payload restores the complete offline runtime without network dependencies',()=>{const encoded=output.html.match(/atob\("([A-Za-z0-9+/=]+)"\)/)[1],decoded=gunzipSync(Buffer.from(encoded,'base64')).toString('utf8');assert.equal(decoded,output.runtime);assert(Buffer.byteLength(output.html)<750*1024);assert(!output.html.includes('cdn.tailwindcss.com'));assert(!decoded.includes('cdn.tailwindcss.com'));assert(decoded.includes('__GORDIX_TABLE_SOURCE__')&&decoded.includes('__GORDIX_WORKER_SOURCE__'));});

test('parameter guide is embedded locally with shared styles and no external script imports',()=>{const html=readFileSync(new URL('../params.html',import.meta.url),'utf8'),scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);assert.equal(scripts.length,3);for(const s of scripts)new vm.Script(s);const markup=html.replace(/<script>[\s\S]*?<\/script>/g,'');assert(!/<script[^>]+src=/.test(markup));assert(!/<link[^>]+rel="stylesheet"/.test(markup));assert(markup.includes('calc-material')&&markup.includes('tab-laser'));assert(output.runtime.includes('__GORDIX_GUIDE_SOURCE__'));assert(markup.includes('guideLightTheme')&&markup.includes('guideDarkTheme'));});
