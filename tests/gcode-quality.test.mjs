import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
globalThis.ClipperLib=createRequire(import.meta.url)('../vendor/clipper.cjs');
import {planProject,gcode,area,nearest,region,pocket} from '../src/planner.js';
import {linearMoves,moveLength,fitArcs} from '../src/arcs.js';
import {toolPrograms} from '../src/tool-files.js';
import {materialSections,heightAt,envelopeIndex} from '../src/material.js';
const circle=(r,n=128,x=0,y=0)=>Array.from({length:n},(_,i)=>({x:x+r*Math.cos(i*2*Math.PI/n),y:y+r*Math.sin(i*2*Math.PI/n)}));
const project=(paths,config={})=>({useArcs:true,stock:{width:200,height:150,thickness:12},items:[{id:'a',name:'a',paths,config:{mode:'inner',diameter:6,depth:3,stepdown:3,tolerance:0.1,...config}}]});
const path=points=>({closed:true,points});
// Independent modal reader: validate every emitted arc center and return motion.
function decode(code){let at={x:0,y:0,z:2},feed=250;const moves=[];
 for(const line of code.split('\n')){const match=/^G([0123])\s/.exec(line);if(!match)continue;const g=Number(match[1]),words=Object.fromEntries([...line.matchAll(/([XYZIJF])(-?[\d.]+)/g)].map(m=>[m[1],Number(m[2])])),to={x:words.X??at.x,y:words.Y??at.y,z:words.Z??at.z};feed=words.F??feed;
  if(g>=2){assert('I' in words&&'J' in words);const center={x:at.x+words.I,y:at.y+words.J},r=Math.hypot(words.I,words.J);assert(Math.abs(r-Math.hypot(to.x-center.x,to.y-center.y))<0.00051,'inconsistent controller arc radii');assert.equal(to.z,at.z);let sweep=Math.atan2(to.y-center.y,to.x-center.x)-Math.atan2(at.y-center.y,at.x-center.x);if(g===2){while(sweep>=0)sweep-=2*Math.PI;}else while(sweep<=0)sweep+=2*Math.PI;assert(Math.abs(sweep)<=2*Math.PI+0.0002,'arc exceeds full circle');moves.push({from:at,to,rapid:false,feed,arc:{center,sweep,clockwise:g===2}});
  }else if(Math.hypot(to.x-at.x,to.y-at.y,to.z-at.z)>1e-6)moves.push({from:at,to,rapid:g===0,feed});at=to;
 }return moves;
}
test('circle and circular holes export G2/G3 with accurate incremental I/J, compact modal feeds and matching preview',()=>{
 for(const mode of ['outer','inner']){const p=planProject(project([path(circle(20))],{mode})),code=gcode(p),decoded=decode(code);assert(p.moves.some(m=>m.arc));assert.match(code,/^G[23] .*I.*J/m);assert.equal(decoded.length,p.moves.length);
  for(let i=0;i<decoded.length;i++){const a=decoded[i],b=p.moves[i];assert.equal(Boolean(a.arc),Boolean(b.arc));assert.equal(a.rapid,b.rapid);for(const axis of ['x','y','z'])assert(Math.abs(a.to[axis]-b.to[axis])<0.0051);assert.equal(a.feed,b.feed);}
  assert(Math.abs(p.stats.seconds-p.moves.reduce((sum,m)=>sum+moveLength(m)/m.feed*60,0))<1e-7);
  const flat=linearMoves(p.moves),sim=materialSections(p);assert(flat.length>p.moves.length);assert(sim.cuts.length>0);
  assert(code.startsWith('G21\nG90\n'));assert(code.endsWith('G0 Z2 F250\nG0 X0 Y0 F3000\n'));assert(!/^G(?:17|94|91\.1)|^M/m.test(code));
 }
});
test('large 1020 mm circles still reconstruct arcs and rounded coordinates decode without radius mismatch',()=>{
 const p=project([path(circle(510))],{mode:'outer'});p.stock={width:2440,height:1220,thickness:25};const plan=planProject(p);assert(plan.moves.some(m=>m.arc));decode(gcode(plan));
});
test('arc fitting never crosses a plunge, tab height, feed, rapid, sharp corner or operation boundary',()=>{
 const p=planProject(project([path(circle(30))],{mode:'outer',depth:8,stepdown:3,useTabs:true,tabWidth:5,tabHeight:3}));assert(p.moves.some(m=>m.arc));assert(p.moves.some(m=>!m.rapid&&m.to.z===-5));for(const m of p.moves.filter(m=>m.arc))assert.equal(m.from.z,m.to.z);decode(gcode(p));
 const pts=[{x:0,y:0,z:-1},{x:10,y:0,z:-1},{x:10,y:10,z:-1},{x:0,y:10,z:-1},{x:0,y:0,z:-1}],moves=pts.slice(1).map((to,i)=>({from:pts[i],to,op:0,rapid:false,feed:1200}));assert(fitArcs(moves).every(m=>!m.arc));
});
test('5.8–6.2 mm round holes use a 6 mm bit as layered vertical drilling, not XY interpolation',()=>{
 for(const mode of ['inner','pocket','vcarve'])for(const diameter of [5.8,6,6.2]){const p=planProject(project([path(circle(diameter/2,96,12,-8))],{mode,stepdown:1}));assert.equal(p.operations[0].strokes.length,1);assert(p.operations[0].strokes[0].drill);const cuts=p.moves.filter(m=>!m.rapid);assert.equal(cuts.length,3);assert.deepEqual(cuts.map(m=>m.to.z),[-1,-2,-3]);assert(cuts.every(m=>m.from.x===m.to.x&&m.from.y===m.to.y&&m.feed===250));assert(p.moves.filter(m=>m.rapid&&m.from.z<0).every(m=>m.to.z===2));}
});
test('drill recognition preserves external round parts, ellipses and retained islands',()=>{
 const outer=planProject(project([path(circle(3))],{mode:'outer'}));assert(!outer.operations[0].strokes.some(s=>s.drill));assert(outer.moves.some(m=>m.arc));
 const ellipse=circle(3.2).map(p=>({...p,y:p.y*0.96})),p=planProject(project([path(ellipse)],{mode:'pocket'}));assert(!p.operations[0].strokes.some(s=>s.drill));
 assert.throws(()=>planProject(project([path(circle(3)),path(circle(0.5))],{mode:'pocket'})),/沒有可加工/);
});
test('pocket offsets are conventional with CW outer walls / CCW islands and never sweep across the island',()=>{
 const p=planProject(project([path(circle(45,512)),path(circle(18,512))],{mode:'pocket',diameter:3,stepover:35}));assert.equal(p.operations[0].strokes.length,1);const arcs=p.moves.filter(m=>m.arc);assert(arcs.some(m=>m.arc.clockwise));assert(arcs.some(m=>!m.arc.clockwise));
 for(const m of linearMoves(p.moves).filter(m=>!m.rapid&&m.from.z<0))for(let k=0;k<=4;k++){const x=m.from.x+(m.to.x-m.from.x)*k/4,y=m.from.y+(m.to.y-m.from.y)*k/4;assert(Math.hypot(x,y)>=19.47,'cutter entered island');assert(Math.hypot(x,y)<=43.53);}
 const sim=materialSections(p),index=envelopeIndex(sim.cuts);assert.equal(heightAt(index,0,0),0);assert(heightAt(index,30,0)<-2.99);
});
test('closest closed-contour entry lies on an edge, retaining winding and reducing linking distance',()=>{
 const points=[{x:10,y:10},{x:30,y:10},{x:30,y:30},{x:10,y:30}],out=nearest([{points,closed:true}],{x:20,y:0})[0];assert.deepEqual(out.points[0],{x:20,y:10});assert.equal(Math.sign(area(out.points)),Math.sign(area(points)));
});
test('precision slider changes complex linear G-code while preserving sharp corners and hole masks',()=>{
 const points=Array.from({length:161},(_,i)=>({x:-40+i*0.5,y:8*Math.sin(i/14)+0.6*Math.sin(i*0.85)})),paths=[{closed:false,points}];
 const fine=planProject(project(paths,{mode:'engrave',tolerance:0.1})),coarse=planProject(project(paths,{mode:'engrave',tolerance:2}));assert(coarse.moves.length<fine.moves.length*0.75,`${coarse.moves.length} vs ${fine.moves.length}`);assert(gcode(coarse).length<gcode(fine).length);
 for(const tolerance of [0.1,20]){const p=planProject(project([path(circle(40)),path(circle(15))],{mode:'pocket',tolerance}));for(const m of linearMoves(p.moves).filter(m=>!m.rapid&&m.from.z<0))assert(Math.hypot(m.to.x,m.to.y)>=17.97);}
});
test('every tool file independently retracts before returning to center and uses only requested header setup',()=>{
 const p=project([path(circle(20))],{mode:'outer'});p.items.push({id:'b',name:'b',paths:[path(circle(5,96,55,0))],config:{mode:'inner',diameter:3,toolId:'other',depth:2,stepdown:2,tolerance:1}});const plan=planProject(p),files=toolPrograms(plan);assert.equal(files.length,2);
 for(const file of files){assert(file.content.startsWith('G21\nG90\n'));const moves=decode(file.content),last=moves.at(-1);assert.deepEqual(last.to,{x:0,y:0,z:2});assert(moves.filter(m=>m.rapid&&Math.hypot(m.to.x-m.from.x,m.to.y-m.from.y)>1e-6).every(m=>m.from.z===2&&m.to.z===2));}
});
