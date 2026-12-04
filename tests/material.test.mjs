import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
globalThis.ClipperLib=createRequire(import.meta.url)('../vendor/clipper.cjs');
const {DEFAULT_CONFIG,stockValid,validateTool,toolForMode,applyTool}=await import('../src/config.js');
const {planProject,gcode}=await import('../src/planner.js');
const {materialSections,prepareCuts,envelopeIndex,heightAt}=await import('../src/material.js');
const {planTabsForPath,tabCountForLength}=await import('../src/tabs.js');
const {newProject,readProject}=await import('../src/project.js');
const {shapeGeometry}=await import('../src/transforms.js');
const {normalize}=await import('../src/importers.js');
const rect=(w,h)=>[{x:-w/2,y:-h/2},{x:w/2,y:-h/2},{x:w/2,y:h/2},{x:-w/2,y:h/2}];
const project=(config={},stock={width:120,height:100,thickness:10},w=80,h=60)=>({stock,items:[{id:'a',name:'Part',config:{...DEFAULT_CONFIG,...config},paths:[{points:rect(w,h),closed:true}]}]});
test('empty projects, centered coordinates, precision and full-sheet stock limits',()=>{
 const p=newProject();assert.equal(p.items.length,0);assert.equal(p.version,4);assert.equal(p.origin,'center');assert.equal(DEFAULT_CONFIG.tolerance,1);
 assert(stockValid({width:2440,height:1220,thickness:25}));for(const k of ['width','height','thickness']){const s={width:2440,height:1220,thickness:25};s[k]+=0.01;assert(!stockValid(s));}
 const plan=planProject(project({mode:'outer'}));assert(plan.moves.some(m=>m.to.x<0));assert(plan.moves.some(m=>m.to.x>0));assert(plan.moves.some(m=>m.to.y<0));assert(plan.moves.some(m=>m.to.y>0));assert(gcode(plan).includes('origin stock center'));
 assert(plan.moves.filter(m=>!m.rapid).every(m=>m.to.z<=0));
});
test('old lower-left projects migrate once to stock-center coordinates',()=>{
 const p=newProject();p.items.push({id:'x',name:'Old',geometry:shapeGeometry('rect'),x:150,y:100,width:50,height:30,rotation:0,config:{...DEFAULT_CONFIG}});p.version=3;delete p.origin;
 const out=readProject(p);assert.equal(out.items[0].x,0);assert.equal(out.items[0].y,0);assert.equal(out.items[0].width,50);assert.equal(readProject(out).items[0].x,0);
});
test('ball end mills are selectable and retained in saved projects',()=>{
 const p=newProject(),tool=validateTool({id:'ball',name:'6 mm ball',type:'ball',diameter:6,angle:90});p.tools.push(tool);assert.equal(toolForMode(p.tools,'pocket','ball').id,'ball');assert.equal(toolForMode(p.tools,'engrave','ball').id,'ball');assert.equal(toolForMode(p.tools,'vcarve','ball').type,'v');
 p.items.push({id:'a',name:'Ball',geometry:shapeGeometry('rect'),x:0,y:0,width:30,height:30,rotation:0,config:applyTool(DEFAULT_CONFIG,tool)});assert.equal(readProject(p).items[0].config.toolType,'ball');
});
test('automatic tab counts follow original GORDIX arc length thresholds and avoid corners',()=>{
 assert.equal(tabCountForLength(200),2);assert.equal(tabCountForLength(200.1),3);assert.equal(tabCountForLength(600),3);assert.equal(tabCountForLength(600.1),4);
 const path=[...rect(80,60),rect(80,60)[0]],p=planTabsForPath(path,9);assert.equal(p.spans.length,3);
 for(const tab of p.spans){assert(tab.s1>tab.s0);assert(tab.s0>=1);assert(tab.s1<=p.L-1);assert(p.cum.every(s=>Math.abs(tab.sc-s)>4.5));}
});
test('inside/outside profiles retain physical bridge width and height across depth passes',()=>{
 for(const mode of ['outer','inner']){const p=planProject(project({mode,diameter:4,depth:10,useTabs:true,tabWidth:5,tabHeight:3})),op=p.operations[0],index=envelopeIndex(prepareCuts(p));assert(op.tabs[0].count>=2);
  for(const center of op.tabs[0].centers)assert(Math.abs(heightAt(index,center.x,center.y)+7)<0.001,'bridge must remain 3 mm above the bottom');
  assert(op.strokes.some(s=>s.points.some(p=>p.z===-7)));assert(p.moves.some(m=>!m.rapid&&m.from.x===m.to.x&&m.from.y===m.to.y&&m.from.z===-7&&m.to.z< -7&&m.feed===250));
  for(const m of p.moves)if(m.rapid&&(m.from.x!==m.to.x||m.from.y!==m.to.y))assert(m.from.z===2&&m.to.z===2);
 }
});
test('flat pockets have planar vector floors and explicit vertical sidewalls',()=>{
 const plan=planProject(project({depth:3})),sim=materialSections(plan);assert.equal(sim.kind,'contours');assert(sim.walls.length>0);assert(sim.surfaces.length>0);assert(!sim.curved);assert(sim.stockFaces.length);
 for(const s of sim.surfaces)for(const p of [s.outer,...s.holes].flat())assert(Math.abs(p.z+3)<1e-6,'floor must not use sloping stock-grid triangles');
 assert(sim.walls.some(w=>w.za.top===0&&w.za.bottom===-3));assert(sim.cell<=0.04);
});
test('large-sheet through-cut preserves tabs without allocating a sheet-sized height grid',()=>{
 const plan=planProject(project({mode:'outer',diameter:6,depth:25,stepdown:3,useTabs:true},{width:2440,height:1220,thickness:25},2380,1160)),sim=materialSections(plan);
 assert.equal(plan.operations[0].tabs[0].count,4);assert(!('heights' in sim));assert(sim.walls.length>0);assert(sim.surfaces.length<30);assert(sim.stockFaces.length>=2);
 for(const p of sim.surfaces.flatMap(s=>[s.outer,...s.holes].flat()))assert(p.z<=0&&p.z>=-25);
});
test('ball sweep is spherical and differs from a flat-bottom cutter',()=>{
 const stock={width:100,height:100,thickness:10},stub=type=>({stock,operations:[{config:{...DEFAULT_CONFIG,toolType:type,diameter:6}}],moves:[{rapid:false,op:0,from:{x:-10,y:0,z:-2},to:{x:10,y:0,z:-2}}]});
 const ball=envelopeIndex(prepareCuts(stub('ball'))),flat=envelopeIndex(prepareCuts(stub('flat')));assert.equal(heightAt(ball,0,0),-2);assert(Math.abs(heightAt(ball,0,1)-(-2+3-Math.sqrt(8)))<1e-6);assert.equal(heightAt(ball,0,2.99),0);assert.equal(heightAt(flat,0,1),-2);
 const sim=materialSections(stub('ball'));assert(sim.curved);assert(sim.surfaces.length>5);assert(sim.surfaces.every(s=>[s.outer,...s.holes].flat().every(p=>p.z<=0)));
});
test('tiny SVG coordinates normalize to full artwork size',()=>{
 const n=normalize([{closed:true,points:[{x:0,y:0},{x:0.001,y:0},{x:0.001,y:0.002},{x:0,y:0.002}]}]);assert.equal(n.width,0.001);assert.equal(n.height,0.002);assert.equal(Math.max(...n.paths[0].points.map(p=>p.x)),1);assert.equal(Math.max(...n.paths[0].points.map(p=>p.y)),1);
});
