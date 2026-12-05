import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {svgWidthMm,normalize,splitImport,worldPaths} from '../src/importers.js';
import {resizeDimensions,startTransform,transformAt,shapeGeometry} from '../src/transforms.js';
import {newProject,readProject} from '../src/project.js';
import {DEFAULT_CONFIG} from '../src/config.js';
globalThis.ClipperLib=createRequire(import.meta.url)('../vendor/clipper.cjs');
const {pocket,region,planProject,gcode}=await import('../src/planner.js');
const rect=(x,y,w,h)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test('original SVG size precedence and 96 dpi conversions; no size defaults to 100 mm',()=>{
 close(svgWidthMm('1020mm','0 0 500 100'),1020);close(svgWidthMm('102cm'),1020);close(svgWidthMm('2in'),50.8);
 close(svgWidthMm('96px'),25.4);close(svgWidthMm('96'),25.4);close(svgWidthMm('72pt'),25.4);close(svgWidthMm('6pc'),25.4);close(svgWidthMm('40q'),10);
 close(svgWidthMm(null,'0 0 960 480'),254);close(svgWidthMm('100%',null),100);close(svgWidthMm(null,null),100);close(svgWidthMm('bad',null,'20mm',2),40);
});
test('split paths preserve full 1020 mm assembly, hole positions, layer and open paths',()=>{
 const g=normalize([{points:rect(10,20,102,50),closed:true,layer:'frame'},{points:rect(30,30,10,10),closed:true},{points:[{x:55,y:30},{x:65,y:40}],closed:false}]);g.importWidth=1020;
 const parts=splitImport(g);assert.equal(parts.length,3);close(parts[0].width,1020);close(parts[0].height,500);close(parts[1].width,100);close(parts[1].x,-260);close(parts[1].y,-100);assert.equal(parts[0].layer,'frame');assert(!parts[2].geometry.paths[0].closed);
 const original=worldPaths({...parts[1],rotation:0})[0].points;close(Math.min(...original.map(p=>p.x)),-310);close(Math.max(...original.map(p=>p.x)),-210);
 delete g.importWidth;close(splitImport(g)[0].width,100);
});
test('aspect lock applies to numeric and side-handle resizing and persists in gx',()=>{
 const item={id:'a',name:'a',x:0,y:0,width:40,height:20,rotation:0,geometry:shapeGeometry('rect'),config:{...DEFAULT_CONFIG}};
 assert.deepEqual(resizeDimensions(item,'width',100),{width:100,height:50});assert.deepEqual(resizeDimensions(item,'height',10,false),{width:40,height:10});
 assert.throws(()=>resizeDimensions(item,'height',2000),/invalidDimensions/);
 const drag=startTransform(item,{x:20,y:0},'e'),out=transformAt(drag,{x:60,y:0},true);close(out.width/out.height,2);close(out.x-out.width/2,drag.anchor.x);
 const p=newProject();p.items=[item];assert.equal(readProject(p).items[0].lockAspect,true);item.lockAspect=false;assert.equal(readProject(p).items[0].lockAspect,false);assert.equal(DEFAULT_CONFIG.mode,'outer');
});
test('each connected pocket remains one continuous stroke for both strategies, even around islands',()=>{
 for(const strategy of ['raster','offset'])for(const loops of [[rect(-45,-35,90,70)],[rect(-45,-35,90,70),rect(-15,-12,30,24)],[rect(-45,-35,90,70),rect(-32,-22,14,44),rect(18,-22,14,44)]]){
  const cfg={...DEFAULT_CONFIG,mode:'pocket',diameter:4,strategy,depth:3,stepdown:1};const strokes=pocket(region(loops),cfg);assert.equal(strokes.length,1,strategy+' same pocket must not retract');
  const p=planProject({stock:{width:120,height:100,thickness:12},items:[{id:'x',name:'x',paths:loops.map(points=>({points,closed:true})),config:cfg}]});assert.equal(p.moves.filter(m=>!m.rapid&&m.from.z===2&&m.to.z<0).length,1,'one entry for all layers');
  const down=p.moves.filter(m=>!m.rapid&&m.from.x===m.to.x&&m.from.y===m.to.y&&m.to.z<m.from.z);assert.deepEqual(down.map(m=>m.to.z),[-1,-2,-3]);assert(down.every(m=>m.feed===250));assert.equal(p.moves.filter(m=>m.rapid&&m.from.z<0).length,1,'only retract after the entire pocket');
 }
});
test('disconnected pockets retain safe retracts and compact G-code never repeats unchanged axis words',()=>{
 const cfg={...DEFAULT_CONFIG,mode:'pocket',diameter:3};const loops=[rect(-40,-25,25,40),rect(15,-25,25,40)],p=planProject({stock:{width:120,height:100,thickness:12},items:[{id:'x',name:'x',paths:loops.map(points=>({points,closed:true})),config:cfg}]});
 assert.equal(p.operations[0].strokes.length,2);assert.equal(p.moves.filter(m=>!m.rapid&&m.from.z===2&&m.to.z<0).length,2);
 const code=gcode(p);let prev={};for(const line of code.split('\n').slice(0,-3)){if(line.startsWith('(Operation'))prev={};if(!/^G[01] /.test(line))continue;for(const [,axis,v]of line.matchAll(/([XYZ])(-?[\d.]+)/g)){assert.notEqual(prev[axis],v,'redundant '+axis+' in '+line);prev[axis]=v;}}
 const full=p.moves.map(m=>`${m.rapid?'G0':'G1'} X${m.to.x.toFixed(4)} Y${m.to.y.toFixed(4)} Z${m.to.z.toFixed(4)}${m.rapid?'':' F'+m.feed}`).join('\n');assert(code.length<full.length*0.65);
});
