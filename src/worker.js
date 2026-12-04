import '../vendor/clipper.js';
import { planProject } from './planner.js';
import { simulate } from './simulation.js';
self.onmessage=({data})=>{try{const plan=planProject(data.project),simulation=simulate(plan);self.postMessage({id:data.id,plan,simulation});}catch(error){self.postMessage({id:data.id,error:error.message});}};
