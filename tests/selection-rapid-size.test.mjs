import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {itemsInRect,selectionRect} from '../src/selection.js';
import {shapeGeometry} from '../src/transforms.js';
import {normalize,splitImport} from '../src/importers.js';
import {groupItems} from '../src/groups.js';
import {DEFAULT_CONFIG,rapidFeed} from '../src/config.js';
import {newProject,readProject} from '../src/project.js';
import {pathSegments,PATH_COLORS} from '../src/path-display.js';
globalThis.ClipperLib=createRequire(import.meta.url)('../vendor/clipper.cjs');
const {planProject,gcode}=await import('../src/planner.js');
const item=(id,x,y,width=20,height=20)=>({id,name:id,x,y,width,height,rotation:0,geometry:shapeGeometry('rect'),config:{...DEFAULT_CONFIG}});
test('marquee selects crossed geometry, reversed drags and rotated objects',()=>{
 const a=item('a',-30,0),b={...item('b',30,0),rotation:45},line={...item('line',0,30,100,1),geometry:{paths:[{closed:false,points:[{x:0,y:0.5},{x:1,y:0.5}]}]}};
 assert.deepEqual(itemsInRect([a,b,line],selectionRect({x:45,y:15},{x:-45,y:-15})),['a','b']);assert.deepEqual(itemsInRect([line],selectionRect({x:-2,y:29},{x:2,y:31})),['line']);assert.deepEqual(itemsInRect([a,b],selectionRect({x:-5,y:-5},{x:5,y:5})),[]);
 const group=groupItems([item('outer',0,0,80,60),item('hole',0,0,20,20)],'g','g');assert.deepEqual(itemsInRect([group],selectionRect({x:-2,y:-2},{x:2,y:2})),[]);assert.deepEqual(itemsInRect([group],selectionRect({x:25,y:0},{x:30,y:5})),['g']);
});
test('image import size supports independent height without losing relative hole placement',()=>{
 const g=normalize([{closed:true,points:[{x:0,y:0},{x:100,y:0},{x:100,y:100},{x:0,y:100}]},{closed:true,points:[{x:20,y:20},{x:40,y:20},{x:40,y:40},{x:20,y:40}]}]);g.importWidth=140;g.importHeight=70;const parts=splitImport(g);assert.equal(parts[0].width,140);assert.equal(parts[0].height,70);assert(Math.abs(parts[1].width-28)<1e-7);assert(Math.abs(parts[1].height-14)<1e-7);assert(Math.abs(parts[1].x+28)<1e-7);assert(Math.abs(parts[1].y+14)<1e-7);
});
test('G0 Z uses F250, XY uses F3000 and cutting feeds are restored with matching estimates',()=>{
 const project={stock:{width:120,height:100,thickness:12},items:[{id:'a',name:'a',paths:[{closed:true,points:[{x:-30,y:-20},{x:30,y:-20},{x:30,y:20},{x:-30,y:20}]}],config:{...DEFAULT_CONFIG,depth:5,stepdown:2}}]},plan=planProject(project),code=gcode(plan);let modal=null;
 for(const m of plan.moves)if(m.rapid)assert.equal(m.feed,Math.hypot(m.to.x-m.from.x,m.to.y-m.from.y)>1e-6?3000:250);
 for(const line of code.split('\n')){const match=line.match(/ F([\d.]+)/);if(match)modal=Number(match[1]);if(/^G0 /.test(line))assert.equal(modal,/[XY]/.test(line)?3000:250);if(/^G1 /.test(line))assert.equal(modal,/[XY]/.test(line)?1200:250);}
 assert(Math.abs(plan.stats.seconds-plan.moves.reduce((sum,m)=>sum+Math.hypot(m.to.x-m.from.x,m.to.y-m.from.y,m.to.z-m.from.z)/m.feed*60,0))<1e-7);assert.equal(rapidFeed({x:0,y:0,z:2},{x:0,y:0,z:5}),250);
});
test('precision accepts 0.1 to 20 mm and saved legacy precision is clamped to the slider range',()=>{
 const p=newProject();p.items=[item('a',0,0)];p.items[0].config.tolerance=0.03;assert.equal(readProject(p).items[0].config.tolerance,0.1);for(const tolerance of [0.1,20])assert(planProject({stock:p.stock,items:[{...p.items[0],paths:[{closed:true,points:[{x:-10,y:-10},{x:10,y:-10},{x:10,y:10},{x:-10,y:10}]}],config:{...DEFAULT_CONFIG,tolerance}}]}).moves.length);
});
test('red rapid segments and green cutting segments contain separate move geometry',()=>{
 const moves=[{rapid:true,from:{x:0,y:0,z:2},to:{x:10,y:0,z:2}},{rapid:false,from:{x:10,y:0,z:2},to:{x:10,y:0,z:-3}}],parts=pathSegments(moves);assert.deepEqual(parts.rapid,[0,0,2,10,0,2]);assert.deepEqual(parts.cutting,[10,0,2,10,0,-3]);assert.equal(PATH_COLORS.rapid,0xef4444);assert.equal(PATH_COLORS.cutting,0x22c55e);
});
