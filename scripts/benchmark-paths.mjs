import {createRequire} from 'node:module';
globalThis.ClipperLib=createRequire(import.meta.url)('../vendor/clipper.cjs');
import {planProject} from '../src/planner.js';
import {materialSections} from '../src/material.js';
import {fastPreview} from '../src/preview-model.js';
const circle=(r,n)=>Array.from({length:n},(_,i)=>({x:r*Math.cos(i*2*Math.PI/n),y:r*Math.sin(i*2*Math.PI/n)}));
const fixtures=[
 {name:'512-point annulus / pocket',mode:'pocket',diameter:3,loops:[circle(45,512),circle(18,512)]},
 {name:'wide V clearing',mode:'vcarve',diameter:6,loops:[[{x:-45,y:-30},{x:45,y:-30},{x:45,y:30},{x:-45,y:30}]]}
];
for(const fixture of fixtures){
 const input={useArcs:true,stock:{width:120,height:100,thickness:12},items:[{id:'a',name:'a',paths:fixture.loops.map(points=>({closed:true,points})),config:{mode:fixture.mode,diameter:fixture.diameter,depth:3,stepdown:3,stepover:35,tolerance:1,strategy:'offset'}}]},runs=[];
 for(let i=0;i<3;i++){const start=performance.now(),plan=planProject(input),planned=performance.now();materialSections(plan);const simulated=performance.now(),fast=fastPreview(plan);runs.push({planningMs:Math.round(planned-start),previewMs:Math.round(simulated-planned),fastPreviewMs:Math.round(performance.now()-simulated),displaySegments:fast.cuts.length,cutMm:Math.round(plan.stats.cutLength),moves:plan.moves.length,arcs:plan.moves.filter(m=>m.arc).length});}
 console.log(JSON.stringify({fixture:fixture.name,runs}));
}
