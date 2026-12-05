import '../vendor/clipper.js';
import { planProject } from './planner.js';
import { simulate } from './simulation.js';
import {fastPreview} from './preview-model.js';
self.onmessage=({data})=>{try{const plan=data.plan||planProject(data.project);if(data.progress)self.postMessage({id:data.id,phase:'preview'});const simulation=data.previewMode==='actual'?{...simulate(plan),mode:'actual'}:fastPreview(plan);self.postMessage({id:data.id,plan,simulation});}catch(error){self.postMessage({id:data.id,error:error.message});}};
