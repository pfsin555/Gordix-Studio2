import '../vendor/clipper.js';
import { planProject } from './planner.js';
import { simulate } from './simulation.js';
self.onmessage=({data})=>{try{const plan=planProject(data.project);if(data.progress)self.postMessage({id:data.id,phase:'preview'});const simulation=simulate(plan);self.postMessage({id:data.id,plan,simulation});}catch(error){self.postMessage({id:data.id,error:error.message});}};
