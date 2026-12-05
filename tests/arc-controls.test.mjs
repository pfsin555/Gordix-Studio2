import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
globalThis.ClipperLib=createRequire(import.meta.url)('../vendor/clipper.cjs');
import {planProject,gcode} from '../src/planner.js';
import {fitArcs} from '../src/arcs.js';
import {newProject,readProject} from '../src/project.js';
const stock={width:1200,height:1220,thickness:25};
const circle=(r,n=128)=>Array.from({length:n},(_,i)=>({x:12.345+r*Math.cos(i*2*Math.PI/n),y:6.789+r*Math.sin(i*2*Math.PI/n)}));
const project=(points,options={},config={})=>({stock,...options,items:[{id:'a',name:'a',paths:[{points,closed:true}],config:{mode:'inner',diameter:6,depth:3,stepdown:3,tolerance:1,...config}}]});
test('G2/G3 are opt-in and all exported motion numbers have at most two decimals',()=>{
 for(const useArcs of [false,true]){const plan=planProject(project(circle(40),{useArcs},{feed:1234.567})),code=gcode(plan);assert.equal(/^G[23] /m.test(code),useArcs);assert(!/\b[XYZIJF]-?\d+\.\d{3}/.test(code));assert(!/\b[XYZIJF]-0(?:\s|$)/m.test(code));assert.match(code,/F1234\.57/);if(!useArcs)assert(plan.moves.every(m=>!m.arc));}
 const p=newProject();assert.equal(p.useArcs,false);assert.equal(readProject({...p,useArcs:true}).useArcs,true);delete p.useArcs;assert.equal(readProject(p).useArcs,false);assert.throws(()=>readProject({...p,useArcs:1}),/invalidProject/);
});
test('50–100 cm furniture circles merge into a single full-circle command with error below 0.1 mm',()=>{
 for(const radius of [250,500]){const plan=planProject(project(circle(radius),{useArcs:true},{mode:'engrave'})),arcs=plan.moves.filter(m=>m.arc),code=gcode(plan);assert.equal(arcs.length,1);assert.equal(code.split('\n').filter(line=>/^G[23] /.test(line)).length,1);assert(Math.abs(Math.abs(arcs[0].arc.sweep)-2*Math.PI)<1e-6);assert(arcs[0].arc.maxError<0.1);
  const m=arcs[0],a={x:Number(m.from.x.toFixed(2)),y:Number(m.from.y.toFixed(2))},r=Math.hypot(a.x-m.arc.center.x,a.y-m.arc.center.y);assert(Math.hypot(m.arc.center.x-12.345,m.arc.center.y-6.789)+Math.abs(r-radius)<0.1);
 }
});
test('G1-only furniture curves respond to path tolerance without exporting arcs',()=>{
 const points=circle(400,256).map(p=>({...p,y:p.y*0.6})),fine=planProject(project(points,{useArcs:false},{tolerance:0.1})),coarse=planProject(project(points,{useArcs:false},{tolerance:1}));assert(coarse.moves.length<fine.moves.length*0.75);assert(gcode(coarse).length<gcode(fine).length);assert(!/^G[23] /m.test(gcode(coarse)));
});
test('merging is checked against original curved samples; large polygon corners never become a false circle',()=>{
 const makeMoves=points=>[...points.slice(1),points[0]].map((to,i)=>({from:points[i],to,rapid:false,feed:1200,op:0}));
 const points=circle(25,192).map((p,i)=>{const a=i*2*Math.PI/192,d=0.025*Math.sin(3*a);return {...p,x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a),z:-2};}),merged=fitArcs(makeMoves(points));assert.equal(merged.length,1);assert(merged[0].arc.maxError<0.1);
 const {center}=merged[0].arc,start=merged[0].from,r=Math.hypot(Number(start.x.toFixed(2))-center.x,Number(start.y.toFixed(2))-center.y);
 for(const p of points)assert(Math.abs(Math.hypot(p.x-center.x,p.y-center.y)-r)<0.1);
 const polygon=circle(200,32).map(p=>({...p,z:-2}));assert(fitArcs(makeMoves(polygon)).every(m=>!m.arc),'32-sided furniture polygons exceed the circularization error limit');
});
test('two-decimal partial arc I/J centers pass a tight controller radius check after rounding',()=>{
 const points=Array.from({length:129},(_,i)=>{const a=0.3+i*Math.PI/192;return {x:3.456+25*Math.cos(a),y:-7.891+25*Math.sin(a),z:-2};}),moves=points.slice(1).map((to,i)=>({from:points[i],to,rapid:false,feed:1200,op:0})),optimized=fitArcs(moves),arcs=optimized.filter(m=>m.arc);assert(arcs.length>0);
 for(const m of arcs){const p={x:Number(m.from.x.toFixed(2)),y:Number(m.from.y.toFixed(2))},q={x:Number(m.to.x.toFixed(2)),y:Number(m.to.y.toFixed(2))},c=m.arc.center;assert(Math.abs(Math.hypot(p.x-c.x,p.y-c.y)-Math.hypot(q.x-c.x,q.y-c.y))<=0.000501);assert(m.arc.maxError<0.1);}
});
