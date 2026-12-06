import {createRequire} from 'node:module';
globalThis.ClipperLib=createRequire(import.meta.url)('../vendor/clipper.cjs');
import {planProject} from '../src/planner.js';
import {createPreviewCache,incrementalSimulation} from '../src/preview-cache.js';
const rect=(x,y,w,h)=>({closed:true,points:[{x:x-w/2,y:y-h/2},{x:x+w/2,y:y-h/2},{x:x+w/2,y:y+h/2},{x:x-w/2,y:y+h/2}]});
const p={stock:{width:1220,height:800,thickness:18},items:[{id:'p1',name:'Pocket 1',paths:[rect(-290,180,450,250),rect(-290,180,160,80)],config:{mode:'pocket',diameter:6,depth:6}},{id:'p2',name:'Pocket 2',paths:[rect(290,180,450,250)],config:{mode:'pocket',diameter:6,depth:6}},{id:'v1',name:'V 1',paths:[rect(-290,-200,450,180)],config:{mode:'vcarve',diameter:6,angle:90,depth:2}},{id:'v2',name:'V 2',paths:[rect(290,-200,450,180)],config:{mode:'vcarve',diameter:6,angle:90,depth:2}}]};
const ops=new Map(),cache=createPreviewCache();function run(label){const start=performance.now(),plan=planProject(p,()=>{},ops),planned=performance.now(),sim=incrementalSimulation(plan,cache);console.log(JSON.stringify({label,planningMs:+(planned-start).toFixed(1),simulationMs:+(performance.now()-planned).toFixed(1),...sim.cacheStats}));}run('initial 1220x800');p.items[0].config.stepover=50;run('edit one pocket');p.items[2].config.depth=1.5;run('edit one V-carve');run('unchanged');
