import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
globalThis.ClipperLib=createRequire(import.meta.url)('../vendor/clipper.cjs');
import {fastPreview} from '../src/preview-model.js';
import {materialSections,envelopeIndex,heightAt} from '../src/material.js';
import {planProject,gcode} from '../src/planner.js';
import {DEFAULT_CONFIG} from '../src/config.js';
const stock={width:120,height:100,thickness:10};
const rect=(w,h)=>[{x:-w/2,y:-h/2},{x:w/2,y:-h/2},{x:w/2,y:h/2},{x:-w/2,y:h/2}];
const circle=r=>Array.from({length:128},(_,i)=>({x:r*Math.cos(i*Math.PI/64),y:r*Math.sin(i*Math.PI/64)}));
const job=(config={},loops=[rect(80,60)])=>({stock,items:[{id:'a',name:'a',config:{...DEFAULT_CONFIG,...config},paths:loops.map(points=>({points,closed:true}))}]});
const field=sim=>envelopeIndex(sim.cuts,sim.masks);
const lanes=(type,step)=>({stock,operations:[{config:{...DEFAULT_CONFIG,mode:type==='v'?'vcarve':'pocket',toolType:type,diameter:6,depth:2},strokes:[-step/2,step/2].map(y=>({points:[{x:-20,y,z:-2},{x:20,y,z:-2}],closed:false}))}],get moves(){throw Error('fast preview must not inspect execution moves');}});
test('fast preview uses operation contours without execution moves and keeps V/ball stepover ridges',()=>{
 for(const type of ['v','ball'])for(const step of [1,3]){const sim=fastPreview(lanes(type,step)),index=field(sim),d=step/2,expected=-2+(type==='v'?d:3-Math.sqrt(9-d*d));assert.equal(sim.mode,'fast');assert.equal(heightAt(index,0,-step/2),-2);assert(Math.abs(heightAt(index,0,0)-expected)<1e-7);assert(sim.surfaces.some(s=>s.outer.some(p=>p.z>-1.99&&p.z<0)),'model must include raised curved surfaces');assert(sim.passLines.length>0);}
});
test('larger stepover leaves higher ridges while a flat end mill keeps a flat floor with pass marks',()=>{
 for(const type of ['v','ball']){const fine=field(fastPreview(lanes(type,1))),coarse=field(fastPreview(lanes(type,3)));assert(heightAt(coarse,0,0)>heightAt(fine,0,0)+0.2);}
 const sim=fastPreview(lanes('flat',3));assert.equal(heightAt(field(sim),0,0),-2);assert(sim.passLines.length===12);assert(sim.surfaces.every(s=>s.outer.every(p=>p.z===-2)));
});
test('open pass ends are square display bands, while actual simulation retains round cutter ends',()=>{
 const p=lanes('flat',3),fast=fastPreview(p);assert(heightAt(field(fast),22.5,4)<0,'square end should retain its corner');
 const actual=materialSections({stock,operations:p.operations,moves:[{op:0,rapid:false,from:{x:-20,y:1.5,z:-2},to:{x:20,y:1.5,z:-2}}]});assert.equal(heightAt(field(actual),22.5,4),0,'round end must exclude the square corner');
});
test('masked fast pockets protect islands and external profiles retain the finished part',()=>{
 for(const mode of ['pocket','vcarve','outer']){const plan=planProject(job({mode,diameter:6,depth:2},[rect(80,60),rect(24,20)])),sim=fastPreview(plan),index=field(sim);assert.equal(heightAt(index,0,0),0);assert(sim.stockFaces.some(s=>s.outer.length>0));assert(sim.walls.length>0||sim.curved);if(mode==='outer')assert.equal(heightAt(index,30,15),0);else assert(heightAt(index,25,0)<(mode==='vcarve'?-1.2:-1.95));}
});
test('tabs keep their height; actual round holes retain the cutter diameter even with drill tolerance',()=>{
 const plan=planProject(job({mode:'outer',depth:10,useTabs:true,tabWidth:5,tabHeight:3})),sim=fastPreview(plan),index=field(sim);
 for(const p of plan.operations[0].tabs[0].centers)assert(Math.abs(heightAt(index,p.x,p.y)+7)<0.0001);
 for(const diameter of [5.8,6,6.2]){const drilled=fastPreview(planProject(job({mode:'pocket',diameter:6,depth:3},[circle(diameter/2)]))),i=field(drilled);assert.equal(heightAt(i,0,0),-3);assert.equal(heightAt(i,2.99,0),-3);assert.equal(heightAt(i,3.01,0),0);assert(!drilled.cuts.some(c=>c.strip));assert.equal(drilled.passLines.length,0);}
});
test('display mode never changes G-code, stepover or precision and keeps authored curves',()=>{
 const plan=planProject(job({mode:'pocket',diameter:3,stepover:35},[circle(35),circle(12)])),before=JSON.stringify(plan),code=gcode(plan),fast=fastPreview(plan);assert.equal(JSON.stringify(plan),before);assert.equal(gcode(plan),code);assert(fast.stockFaces.flatMap(s=>s.holes).some(h=>h.length>20),'design circle should remain curved');assert(fast.cuts.length<plan.operations[0].strokes.flatMap(s=>s.points).length);
 for(const s of fast.surfaces)for(const p of [s.outer,...s.holes].flat())assert(Math.abs(p.z+3)<1e-5,'masked circular pocket floor must stay planar along its entire boundary');
});
