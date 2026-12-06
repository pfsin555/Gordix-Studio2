import '../vendor/clipper.js';
import {planProject} from './planner.js';
import {createPreviewCache,incrementalSimulation} from './preview-cache.js';
const operations=new Map(),previewCache=createPreviewCache();
self.onmessage=({data})=>{try{
 let last=-1;const report=(phase,value)=>{const progress=Math.min(96,Math.floor(value));if(data.progress&&progress>last){last=progress;self.postMessage({id:data.id,phase,progress});}};
 report('planning',0);const plan=data.plan||planProject(data.project,p=>report('planning',p*60),operations);
 report('preview',60);const simulation=incrementalSimulation(plan,previewCache,p=>report('preview',60+p*36));
 self.postMessage({id:data.id,plan,simulation});
}catch(error){self.postMessage({id:data.id,error:error.message});}};
