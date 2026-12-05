import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {normalize,worldPaths,tracePixels,splitImport} from '../src/importers.js';
import {groupItems,ungroupItem,selectionFrame,transformSelection,suggestModes} from '../src/groups.js';
import {traceContours} from '../src/tracing.js';
import {DEFAULT_CONFIG,applyTool,defaultTools} from '../src/config.js';
import {newProject,readProject} from '../src/project.js';
import {toolPrograms,programsZip} from '../src/tool-files.js';
globalThis.ClipperLib=createRequire(import.meta.url)('../vendor/clipper.cjs');
const {planProject,inside}=await import('../src/planner.js');
const {simulate}=await import('../src/simulation.js');
const rect=(x,y,w,h)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const item=(id,points,mode='outer')=>{const g=normalize([{points,closed:true}]),xs=points.map(p=>p.x),ys=points.map(p=>p.y);return {id,name:id,geometry:g,width:g.width,height:g.height,x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2,rotation:0,enabled:true,lockAspect:true,config:{...DEFAULT_CONFIG,mode}};};
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('group, transform, save and ungroup retain independent contours and hole topology',()=>{
 const outer=item('outer',rect(-40,-30,80,60)),hole=item('hole',rect(-12,-10,24,20),'inner'),g=groupItems([outer,hole],'g','Group');assert.equal(g.members.length,2);assert.equal(g.geometry.paths.length,2);
 g.width*=1.1;g.height*=0.8;g.rotation=25;g.x=5;g.y=-3;
 const p=newProject();p.items=[g];p.selected='g';p.selection=['g'];const saved=readProject(JSON.parse(JSON.stringify(p)));assert.equal(saved.items[0].members.length,2);assert.equal(saved.version,5);
 const children=ungroupItem(saved.items[0]);assert.deepEqual(children.map(i=>i.config.mode),['outer','inner']);const expected=worldPaths(g),actual=children.flatMap(worldPaths);for(let i=0;i<expected.length;i++)for(let j=0;j<expected[i].points.length;j++){close(expected[i].points[j].x,actual[i].points[j].x);close(expected[i].points[j].y,actual[i].points[j].y);}
 const invalid=JSON.parse(JSON.stringify(p));invalid.items[0].members[1].id=invalid.items[0].members[0].id;assert.throws(()=>readProject(invalid),/invalidProject/);
});
test('multi-selection applies shared move, scale and rotation while retaining group member geometry',()=>{
 const a=item('a',rect(-30,-20,20,20)),b=item('b',rect(10,0,20,20)),frame=selectionFrame([a,b]),target={...frame,x:10,y:5,width:frame.width*1.5,height:frame.height*1.5,rotation:90},out=transformSelection([a,b],frame,target);
 for(let i=0;i<2;i++){const src=[a,b][i];close(out[i].width,src.width*1.5);close(out[i].rotation,90);close(out[i].x,10-(src.y-frame.y)*1.5);close(out[i].y,5+(src.x-frame.x)*1.5);}
 const group=groupItems([a,b],'g','g'),other=item('c',rect(35,0,10,10)),f=selectionFrame([group,other]),scaled=transformSelection([group,other],f,{...f,width:f.width*1.3,height:f.height*0.7,rotation:33});const parts=ungroupItem(scaled[0]),paths=worldPaths(scaled[0]);for(let i=0;i<parts.length;i++)for(let j=0;j<paths[i].points.length;j++){close(worldPaths(parts[i])[0].points[j].x,paths[i].points[j].x);close(worldPaths(parts[i])[0].points[j].y,paths[i].points[j].y);}
});
test('group pocketing retains its hole on every pass and in material simulation',()=>{
 const g=groupItems([item('a',rect(-40,-30,80,60)),item('b',rect(-12,-10,24,20),'inner')],'g','g');g.config={...g.config,mode:'pocket',depth:2,stepdown:1};const plan=planProject({stock:{width:120,height:100,thickness:12},items:[{...g,paths:worldPaths(g)}]});
 for(const m of plan.moves.filter(m=>!m.rapid&&m.from.z<0&&m.to.z<0))for(let k=0;k<=20;k++){const p={x:m.from.x+(m.to.x-m.from.x)*k/20,y:m.from.y+(m.to.y-m.from.y)*k/20},dx=Math.max(-12-p.x,0,p.x-12),dy=Math.max(-10-p.y,0,p.y-10);assert(Math.hypot(dx,dy)>=1.485,'sweep entered expanded hole');}
 const sim=simulate(plan,120),center=sim.heights[Math.round(50/sim.dy)*(sim.nx+1)+Math.round(60/sim.dx)];close(center,0);
});
test('automatic suggestions distinguish outlines, holes, nested islands and open lines',()=>{
 const geometry=normalize([{points:rect(0,0,100,80),closed:true},{points:rect(20,20,60,40),closed:true},{points:rect(30,30,10,10),closed:true},{points:[{x:110,y:0},{x:120,y:10}],closed:false}]);const modes=suggestModes(splitImport(geometry));assert.deepEqual(modes.map(m=>m.mode),['outer','inner','outer','engrave']);
});
function pixels(w,h,fn){const data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=(y*w+x)*4,[gray,alpha=255]=fn(x+0.5,y+0.5);data[k]=data[k+1]=data[k+2]=gray;data[k+3]=alpha;}return data;}
test('subpixel curves reduce circle contour error, preserve rectangular corners and transparent background',()=>{
 const data=pixels(96,96,(x,y)=>[Math.max(0,Math.min(255,128+(Math.hypot(x-48,y-48)-30)*255))]);const plain=traceContours(data,96,96,128,0)[0].points,smooth=traceContours(data,96,96,128,0.6)[0].points,rms=points=>Math.sqrt(points.reduce((n,p)=>n+(Math.hypot(p.x-48,p.y-48)-30)**2,0)/points.length);assert(rms(smooth)<rms(plain)*0.85);assert(smooth.length>plain.length);
 const square=traceContours(pixels(40,40,(x,y)=>[x>5&&x<35&&y>5&&y<35?0:255]),40,40,128,0.6)[0].points;for(const p of [{x:5.5,y:5},{x:34.5,y:5},{x:5,y:34.5},{x:35,y:34.5}])assert(square.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<0.8),'corner was rounded away');
 assert.equal(traceContours(pixels(10,10,()=>[0,0]),10,10).length,0);
});
test('threshold changes contours while smoothing retains a narrow stem and enclosed white hole',()=>{
 const data=pixels(80,80,(x,y)=>[x>10&&x<70&&y>10&&y<70&&!(x>25&&x<55&&y>25&&y<55)?100:255]);assert.equal(traceContours(data,80,80,90).length,0);const g=tracePixels(data,80,80,160);assert.equal(g.paths.length,2);assert(!inside({x:0.5,y:0.5},g.paths.map(p=>p.points)));
 const narrow=pixels(30,30,(x,y)=>[x>14&&x<16&&y>3&&y<27?0:255]);assert.equal(traceContours(narrow,30,30,160).length,1);
});
test('tool-separated files preserve A/B/A order, have independent XY safe entry and no tool-change commands',()=>{
 const tools=defaultTools(),items=[item('a',rect(-40,-30,20,20),'pocket'),item('b',rect(0,0,20,20),'vcarve'),item('c',rect(25,0,15,15),'outer')];items[1].config=applyTool({...items[1].config,depth:1},tools[2]);const plan=planProject({stock:{width:120,height:100,thickness:12},items:items.map(i=>({...i,paths:worldPaths(i)}))}),files=toolPrograms(plan);assert.equal(files.length,3);assert.deepEqual(files.map(f=>f.toolId),['flat-3','v-6-90','flat-3']);
 for(const [i,file]of files.entries()){assert(file.name.startsWith(String(i+1).padStart(2,'0')));assert(!/\bM0\b|\bM6\b|\bT\d/.test(file.content));assert(file.content.includes('G0 Z2 F250\n'));assert(/^G0 X[-\d.]+ Y[-\d.]+(?: F3000)?$/m.test(file.content));assert(file.content.endsWith('G0 Z2 F250\nG0 X0 Y0 F3000\n'));}
 const zip=programsZip(files),view=new DataView(zip.buffer);assert.equal(view.getUint32(0,true),0x04034b50);assert.equal(view.getUint32(zip.length-22,true),0x06054b50);assert.equal(view.getUint16(zip.length-14,true),3);for(const f of files)assert(new TextDecoder().decode(zip).includes(f.content));
});
