import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
globalThis.ClipperLib=createRequire(import.meta.url)('../vendor/clipper.cjs');
import {planProject} from '../src/planner.js';
import {fastPreview} from '../src/preview-model.js';
import {simulate} from '../src/simulation.js';
import {createPreviewCache,incrementalSimulation} from '../src/preview-cache.js';
import {Preview} from '../src/preview.js';
const square=x=>[{x:x-10,y:-10},{x:x+10,y:-10},{x:x+10,y:10},{x:x-10,y:10}];
test('both preview modes color V removal red and pocket floors/walls blue while keeping other cuts brown',()=>{
 const context=vm.createContext({console});vm.runInContext(readFileSync(new URL('../vendor/three.min.js',import.meta.url),'utf8'),context);const T=context.THREE,originalDocument=globalThis.document;globalThis.document={querySelector:()=>({checked:false})};
 try{const plan=planProject({stock:{width:120,height:60,thickness:10},items:[{id:'p',name:'Pocket',paths:[{closed:true,points:square(-35)}],config:{mode:'pocket',depth:1,diameter:3}},{id:'v',name:'V',paths:[{closed:true,points:square(0)}],config:{mode:'vcarve',depth:1,diameter:6,angle:90}},{id:'o',name:'Cut',paths:[{closed:true,points:square(35)}],config:{mode:'outer',depth:2,diameter:3}}]});
  for(const sim of [fastPreview(plan),simulate(plan),incrementalSimulation(plan,createPreviewCache())]){const preview=Object.create(Preview.prototype);Object.assign(preview,{T,group:new T.Group(),render(){},home(){}});preview.show(plan,sim);const meshes=[];preview.model.traverse(m=>{if(m.isMesh)meshes.push(m);});const colors=meshes.map(m=>m.material.color.getHex());assert(colors.includes(0xef4444),'V surface should be red');assert(colors.includes(0x3b82f6),'pocket surface should be blue');assert(colors.includes(0x67452c),'profile surface should stay brown');assert(colors.includes(0xd8c3a1),'stock should stay beige');assert(sim.cuts.some(c=>c.mode==='pocket'));assert(sim.cuts.some(c=>c.mode==='outer'));if(sim.parts){const original=preview.partCache.get(sim.parts[0].key);preview.show(plan,sim);assert.equal(preview.partCache.get(sim.parts[0].key),original);assert(original.parent===preview.model,'unchanged mesh must be reattached without rebuilding');}}
 }finally{globalThis.document=originalDocument;}
});
