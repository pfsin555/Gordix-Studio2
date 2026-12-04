import {defaultTools,validateTool,machineConfig,applyTool,toolForMode} from './config.js';
export function newProject(tools=defaultTools()){return {version:3,stock:{width:300,height:200,thickness:12},items:[],tools:tools.map(t=>({...t})),selected:null};}
export function readProject(p){
 if(!p||![2,3].includes(p.version)||!Array.isArray(p.items)||p.items.length>200)throw Error('invalidProject');
 if(!p.stock||['width','height','thickness'].some(k=>!Number.isFinite(p.stock[k])||p.stock[k]<=0||p.stock[k]>2000))throw Error('invalidStock');
 const result=newProject(p.tools?.length?p.tools.map(validateTool):defaultTools());
 const ids=new Set();for(const t of result.tools){if(ids.has(t.id))throw Error('invalidTool');ids.add(t.id);}
 if(!result.tools.some(t=>t.type==='flat')||!result.tools.some(t=>t.type==='v')||result.tools.length>100)throw Error('invalidTool');
 result.stock={...p.stock};ids.clear();
 for(const item of p.items){
  if(!item||typeof item.id!=='string'||ids.has(item.id)||typeof item.name!=='string'||!Array.isArray(item.geometry?.paths)||!item.config)throw Error('invalidProject');ids.add(item.id);
  if(['x','y','width','height','rotation'].some(k=>!Number.isFinite(item[k])||Math.abs(item[k])>10000)||item.width<=0||item.height<=0)throw Error('invalidDimensions');
  let count=0;const paths=item.geometry.paths.map(s=>{
   if(!Array.isArray(s.points)||typeof s.closed!=='boolean')throw Error('invalidProject');
   return {closed:s.closed,points:s.points.map(v=>{if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||Math.abs(v.x)>10||Math.abs(v.y)>10||++count>100000)throw Error('invalidProject');return {x:v.x,y:v.y};})};
  });
  let config=machineConfig(item.config),tool=result.tools.find(t=>t.id===config.toolId&&t.type===(config.mode==='vcarve'?'v':'flat'));
  // Legacy projects had independent cutter geometry; retain it as a library tool.
  if(p.version===2){const type=config.mode==='vcarve'?'v':'flat';tool=result.tools.find(t=>t.type===type&&Math.abs(t.diameter-config.diameter)<1e-6&&(type!=='v'||t.angle===config.angle));
   if(!tool){tool=validateTool({id:'legacy-'+item.id,name:`${config.diameter} mm${type==='v'?` ${config.angle}° V`:''}`,type,diameter:config.diameter,angle:config.angle});result.tools.push(tool);}
  }
  tool ||= toolForMode(result.tools,config.mode);config=applyTool(config,tool);
  result.items.push({id:item.id,name:item.name.slice(0,80),nameKey:typeof item.nameKey==='string'?item.nameKey:undefined,geometry:{paths},x:item.x,y:item.y,width:item.width,height:item.height,rotation:item.rotation,enabled:item.enabled!==false,config});
 }
 result.selected=ids.has(p.selected)?p.selected:null;return result;
}
