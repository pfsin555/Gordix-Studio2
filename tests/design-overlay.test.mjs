import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {designSegments,DESIGN_COLOR} from '../src/path-display.js';
import {worldPaths} from '../src/importers.js';
import {Preview} from '../src/preview.js';
test('original transformed artwork preserves holes and open strokes at Z0 without cutter compensation',()=>{
 const item={x:30,y:-20,width:80,height:40,rotation:90,geometry:{paths:[
  {closed:true,points:[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1},{x:0,y:0}]},
  {closed:true,points:[{x:0.4,y:0.4},{x:0.6,y:0.4},{x:0.5,y:0.6}]},
  {closed:false,points:[{x:0,y:0.5},{x:0.5,y:0.5},{x:1,y:0.5}]}
 ]}},paths=worldPaths(item),original=JSON.stringify(paths),positions=designSegments(paths);
 assert.equal(positions.length,(4+3+2)*6);for(let i=2;i<positions.length;i+=3)assert.equal(positions[i],0);assert.deepEqual(positions.slice(0,6),[50,-60,0,50,20,0]);assert.equal(JSON.stringify(paths),original);
 item.config={diameter:6,depth:9};assert.deepEqual(designSegments(worldPaths(item)),positions,'cutter and depth changes must not offset the original drawing');
});
test('Three.js artwork overlay is independent, lazy, exactly Z0, and rebuilt with current geometry',()=>{
 const context=vm.createContext({console});vm.runInContext(readFileSync(new URL('../vendor/three.min.js',import.meta.url),'utf8'),context);const T=context.THREE,preview=Object.create(Preview.prototype),checks={showModel:true,showPaths:false,showDesign:false},originalDocument=globalThis.document;
 globalThis.document={querySelector:selector=>({checked:checks[selector.slice(1)]})};
 try{Object.assign(preview,{T,group:new T.Group(),render(){},home(){throw Error('camera must be preserved');}});
  const plan={stock:{width:100,height:100,thickness:10},moves:[]},sim={stockFaces:[],bottomFaces:[],surfaces:[],walls:[],cuts:[],curved:false},paths=[{closed:false,points:[{x:-10,y:5,z:-9},{x:20,y:15,z:8}]}],snapshot=JSON.stringify(plan);
  preview.show(plan,sim,{preserveCamera:true,designPaths:paths});assert.equal(preview.design,null,'unchecked overlay must not allocate line buffers');preview.setVisibility(false,false,true);
  const overlay=preview.design,line=overlay.children[0];assert(overlay.visible);assert(!preview.model.visible&&!preview.paths.visible);assert.equal(line.material.color.getHex(),DESIGN_COLOR);assert.equal(line.material.depthTest,false);assert.equal(line.material.depthWrite,false);assert.deepEqual(Array.from(line.geometry.attributes.position.array),[-10,5,0,20,15,0]);
  preview.setVisibility(true,true,false);assert(!overlay.visible&&preview.model.visible&&preview.paths.visible);assert.equal(preview.design,overlay,'checkbox changes must not rebuild the model or toolpaths');assert.equal(JSON.stringify(plan),snapshot);
  let disposed=false;line.geometry.addEventListener('dispose',()=>disposed=true);checks.showDesign=true;preview.show(plan,sim,{preserveCamera:true,designPaths:[{closed:false,points:[{x:40,y:5},{x:60,y:5}]}]});assert(disposed);assert(preview.design.visible);assert.deepEqual(Array.from(preview.design.children[0].geometry.attributes.position.array),[40,5,0,60,5,0]);
 }finally{if(originalDocument===undefined)delete globalThis.document;else globalThis.document=originalDocument;}
});
