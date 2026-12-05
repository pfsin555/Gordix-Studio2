import {splitImport} from './importers.js';
import {groupItems} from './groups.js';
import {machineConfig,toolForMode,applyTool} from './config.js';
export function importModes(modes){const selected=[...new Set(modes)];if(!selected.length||selected.some(m=>!['outer','inner','pocket','vcarve','laser'].includes(m))||(selected.length>1&&selected.some(m=>['vcarve','laser'].includes(m))))throw Error('invalidImportModes');return selected;}
export function importedObjects(geometry,name,modes,tools,id,asGroup=false,vPolarity='concave'){
 const selected=importModes(modes),parts=splitImport(geometry),out=[];
 for(const mode of selected){const config=applyTool(machineConfig({mode,vPolarity}),toolForMode(tools,mode)),objects=parts.map((part,index)=>({id:id(),name:name+' · '+(index+1),geometry:part.geometry,width:part.width,height:part.height,x:part.x,y:part.y,rotation:0,layer:part.layer,lockAspect:true,enabled:true,config:{...config}}));
  if(mode==='laser'){out.push({id:id(),name,geometry,width:geometry.importWidth||100,height:geometry.importHeight||100*geometry.height/geometry.width,x:0,y:0,rotation:0,lockAspect:true,enabled:true,config});}
  else if(asGroup||['pocket','vcarve'].includes(mode)){const group=groupItems(objects,id(),name);group.config=config;out.push(group);}else out.push(...objects);
 }if(out.length>200||out.some(i=>i.members?.length>200))throw Error('objectLimit');return out;
}
