import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {normalize,worldPaths} from '../src/importers.js';
import {groupItems,ungroupItem,memberDisplay,removeMember,machiningItems} from '../src/groups.js';
import {newProject,readProject} from '../src/project.js';
import {DEFAULT_CONFIG} from '../src/config.js';
globalThis.ClipperLib=createRequire(import.meta.url)('../vendor/clipper.cjs');
const {planProject}=await import('../src/planner.js');
const {materialSections}=await import('../src/material.js');
const rect=(x,y,w,h)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const item=(id,points)=>{const geometry=normalize([{points,closed:true}]),xs=points.map(p=>p.x),ys=points.map(p=>p.y);return {id,name:id,geometry,width:geometry.width,height:geometry.height,x:(Math.min(...xs)+Math.max(...xs))/2,y:(Math.min(...ys)+Math.max(...ys))/2,rotation:0,enabled:true,config:{...DEFAULT_CONFIG}};};
const group=()=>groupItems([item('outer',rect(-40,-30,80,60)),item('hole',rect(-12,-10,24,20))],'group','group');
const project=g=>({stock:{width:120,height:100,thickness:12},items:machiningItems([g])});
test('member settings inherit group changes until explicitly overridden; hole profile compensation is inward',()=>{
 const g=group(),hole=g.members[1];assert.equal(memberDisplay(g,hole).config.mode,'inner');g.config.mode='pocket';g.config.feed=1500;assert.equal(memberDisplay(g,hole).config.feed,1500);hole.customConfig=true;hole.config={...DEFAULT_CONFIG,mode:'inner',depth:1,feed:700};g.config.feed=2000;assert.equal(memberDisplay(g,hole).config.feed,700);
 const plan=planProject(project(g));assert.deepEqual(plan.operations.map(o=>o.config.mode),['pocket','inner']);assert.equal(plan.operations[1].config.depth,1);assert.equal(plan.operations[1].config.feed,700);assert.equal(plan.operations[0].config.feed,2000);hole.customConfig=false;assert.equal(machiningItems([g]).length,1);
});
test('an independent hole remains a protected mask for group pocketing',()=>{
 const g=group();g.config.mode='pocket';g.members[1].customConfig=true;g.members[1].config={...DEFAULT_CONFIG,mode:'inner',depth:1};const jobs=machiningItems([g]);assert.equal(jobs[0].paths.length,2);
 const plan=planProject(project(g));for(const m of plan.moves.filter(m=>m.op===0&&!m.rapid&&m.to.z<0&&m.from.z<0))for(let k=0;k<=12;k++){const x=m.from.x+(m.to.x-m.from.x)*k/12,y=m.from.y+(m.to.y-m.from.y)*k/12;assert(Math.hypot(Math.max(-12-x,0,x-12),Math.max(-10-y,0,y-10))>=1.485);}
});
test('independent outer component is not cleared twice and does not turn its inherited hole into a pocket',()=>{
 const g=group();g.config.mode='pocket';g.members[0].customConfig=true;g.members[0].config={...DEFAULT_CONFIG,mode:'outer'};const jobs=machiningItems([g]);assert.equal(jobs.length,1);assert.equal(jobs[0].config.mode,'outer');assert.equal(jobs[0].id,'outer');
});
test('deleting a member rebuilds group contours and bounds without moving surviving transformed members',()=>{
 const g=group();g.rotation=27;g.width*=1.4;g.height*=0.8;g.x=6;g.y=-4;const before=ungroupItem(g)[1],expected=worldPaths(before)[0].points;assert(removeMember(g,'outer'));assert.equal(g.members.length,1);assert.equal(g.geometry.paths.length,1);const actual=worldPaths(g)[0].points;for(let i=0;i<expected.length;i++){assert(Math.abs(expected[i].x-actual[i].x)<1e-7);assert(Math.abs(expected[i].y-actual[i].y)<1e-7);}assert.equal(removeMember(g,'hole'),false);
});
test('expanded group, member selection and independent settings persist through gx',()=>{
 const p=newProject(),g=group();g.expanded=true;g.members[1].customConfig=true;g.members[1].config={...DEFAULT_CONFIG,mode:'engrave'};p.items=[g];p.selected=g.id;p.selection=[g.id];p.memberSelection={groupId:g.id,memberId:'hole'};const out=readProject(JSON.parse(JSON.stringify(p)));assert(out.items[0].expanded);assert(out.items[0].members[1].customConfig);assert.deepEqual(out.memberSelection,p.memberSelection);assert.equal(memberDisplay(out.items[0],out.items[0].members[1]).config.mode,'engrave');
});
test('dense curved pocket calculates and previews without an all-pairs visibility graph',()=>{
 const circle=(r,n)=>Array.from({length:n},(_,i)=>({x:r*Math.cos(i*2*Math.PI/n),y:r*Math.sin(i*2*Math.PI/n)})),g=groupItems([item('outer',circle(45,512)),item('hole',circle(18,512))],'g','g');g.config.mode='pocket';const start=performance.now(),plan=planProject(project(g)),elapsed=performance.now()-start;assert(elapsed<4000,`planning took ${elapsed} ms`);assert.equal(plan.operations[0].strokes.length,1);for(const s of plan.operations[0].strokes)for(const p of s.points){assert(Math.hypot(p.x,p.y)>=19.48);assert(Math.hypot(p.x,p.y)<=43.52);}const simulation=materialSections(plan);assert(simulation.surfaces.length>0);assert(simulation.walls.length>0);
});
