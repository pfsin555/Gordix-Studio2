import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
globalThis.ClipperLib=createRequire(import.meta.url)('../vendor/clipper.cjs');
import {planProject,gcode} from '../src/planner.js';
import {toolPrograms} from '../src/tool-files.js';
import {newProject,readProject} from '../src/project.js';
import {DEFAULT_CONFIG} from '../src/config.js';
const stock={width:200,height:150,thickness:12};
const rect=(x,y,w=20,h=20)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const circle=(x,r)=>Array.from({length:96},(_,i)=>({x:x+r*Math.cos(i*Math.PI/48),y:r*Math.sin(i*Math.PI/48)}));
function item(id,mode,points,tool='flat-3',diameter=3){return {id,name:id,paths:[{points,closed:true}],config:{...DEFAULT_CONFIG,mode,toolId:tool,diameter,toolType:mode==='vcarve'?'v':'flat',depth:2}};}
const items=()=>[
 item('outside','outer',rect(45,-10)),item('drill','inner',circle(25,1.5)),
 item('pocket','pocket',rect(-25,-10)),item('v','vcarve',rect(-70,-10),'v-6-90',6)
];
function checkFile(file){
 const lines=file.content.trim().split('\n');assert.deepEqual(lines.slice(0,2),['G21','G90']);assert.deepEqual(lines.slice(-2),['G0 Z2 F250','G0 X0 Y0 F3000']);assert(!/^M/m.test(file.content));
 let z=2;for(const line of lines){if(!/^G[0123] /.test(line))continue;const next=/\bZ(-?[\d.]+)/.exec(line);if(/^G0 /.test(line)&&/\b[XY]/.test(line))assert.equal(z,2,'XY rapid must be at safe Z');if(next)z=Number(next[1]);}
}
test('V, pocket, inside drilling, outside order is independent of object insertion order',()=>{
 const p=planProject({stock,items:items()});assert.deepEqual(p.operations.map(op=>op.config.mode),['vcarve','pocket','inner','outer']);assert(p.operations[2].strokes[0].drill);
 const files=toolPrograms(p);assert.deepEqual(files.map(f=>f.toolId),['v-6-90','flat-3']);assert.deepEqual(files.map(f=>f.operations),[1,3]);
 assert(files[1].content.indexOf(': pocket;')<files[1].content.indexOf(': inner;'));assert(files[1].content.indexOf(': inner;')<files[1].content.indexOf(': outer;'));files.forEach(checkFile);
 const homes=p.moves.filter(m=>m.footer&&m.to.x===0&&m.to.y===0&&m.to.z===2);assert.equal(homes.length,2);
});
test('separate every operation yields four independent safe files with the same order and cutting geometry',()=>{
 const merged=planProject({stock,items:items()}),separate=planProject({stock,items:items(),splitOperations:true}),files=toolPrograms(separate);
 assert.equal(files.length,4);assert(files.every(f=>f.operations===1));assert.deepEqual(files.map(f=>f.name.split('_')[1]),['vcarve','pocket','inner','outer']);files.forEach(checkFile);
 const cuts=p=>p.moves.filter(m=>!m.rapid).map(({from,to,op,feed,arc})=>({from,to,op,feed,arc}));assert.deepEqual(cuts(separate),cuts(merged));assert(separate.stats.rapidLength>merged.stats.rapidLength);
 assert.equal(separate.moves.filter(m=>m.footer&&m.to.x===0&&m.to.y===0&&m.to.z===2).length,4);
});
test('same-stage A/B/A tool sequence remains three files without unsafe cross-tool merging',()=>{
 const p=planProject({stock,items:[item('a','pocket',rect(-75,-10)),item('b','pocket',rect(-20,-10),'flat-6',6),item('c','pocket',rect(35,-10))]}),files=toolPrograms(p);
 assert.deepEqual(files.map(f=>f.toolId),['flat-3','flat-6','flat-3']);files.forEach(checkFile);assert.throws(()=>gcode(p),/splitToolPrograms/);
});
test('single-tool combined and separate files safely initialize even a drill at the origin',()=>{
 for(const splitOperations of [false,true]){const p=planProject({stock,splitOperations,items:[item('outside','outer',rect(35,-10)),item('drill','inner',circle(0,1.5))]}),files=toolPrograms(p);assert.equal(files.length,splitOperations?2:1);files.forEach(checkFile);assert(files[0].content.indexOf('G0 X0 Y0')<files[0].content.indexOf('G1 Z-2'),'locate XY before plunging');}
});
test('gx round trip retains split preference; legacy projects default to merged files',()=>{
 const p=newProject();assert.equal(p.splitOperations,false);p.splitOperations=true;assert.equal(readProject(JSON.parse(JSON.stringify(p))).splitOperations,true);delete p.splitOperations;assert.equal(readProject(p).splitOperations,false);assert.throws(()=>readProject({...p,splitOperations:'yes'}),/invalidProject/);
});
