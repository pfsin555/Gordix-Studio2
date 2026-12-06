import {containsPoint} from './laser-fill.js';
import {splitImport} from './importers.js';
import {groupItems} from './groups.js';
import {machineConfig,toolForMode,applyTool} from './config.js';
export function importModes(modes){const selected=[...new Set(modes)];if((selected.includes('inner')&&selected.includes('pocket'))||!selected.length||selected.some(m=>!['outer','inner','pocket','vcarve','laser'].includes(m))||(selected.length>1&&selected.some(m=>['vcarve','laser'].includes(m))))throw Error('invalidImportModes');return selected;}
export function importedObjects(geometry,name,modes,tools,id,asGroup=false,vPolarity='concave'){
 const selected=importModes(modes),parts=splitImport(geometry),out=[];
 if(selected.every(m=>['outer','inner','pocket'].includes(m))){
  const objects=parts.map((part,index)=>({id:id(),name:name+' · '+(index+1),geometry:part.geometry,width:part.width,height:part.height,x:part.x,y:part.y,rotation:0,layer:part.layer,lockAspect:true,enabled:true,config:applyTool(machineConfig({mode:'outer'}),toolForMode(tools,'outer'))}));
  const group=groupItems(objects,id(),name),records=group.members.map(m=>({m,path:m.paths.find(p=>p.closed)}));
  for(const r of records){const parents=r.path?records.filter(other=>other!==r&&other.path&&containsPoint(r.path.points[0],other.path.points)):[],depth=parents.length,mode=!r.path?'engrave':depth===0?(selected.includes('outer')?'outer':selected[0]):selected.includes('pocket')?'pocket':'inner';r.m.customConfig=true;r.m.directHoles=mode==='pocket';r.m.boundaryOnly=(depth>0&&!selected.includes('inner')&&!selected.includes('pocket'))||(mode==='pocket'&&(depth-(selected.includes('outer')?1:0))%2===1);r.m.config=applyTool(machineConfig({mode}),toolForMode(tools,mode));}
  group.importProfile=true;group.config=applyTool(machineConfig({mode:selected.includes('outer')?'outer':selected[0]}),toolForMode(tools,selected.includes('outer')?'outer':selected[0]));if(group.members.length>200)throw Error('objectLimit');return [group];
 }
 for(const mode of selected){const config=applyTool(machineConfig({mode,vPolarity,...(mode==='laser'?{laserFormat:'outline'}:{})}),toolForMode(tools,mode)),objects=parts.map((part,index)=>({id:id(),name:name+' · '+(index+1),geometry:part.geometry,width:part.width,height:part.height,x:part.x,y:part.y,rotation:0,layer:part.layer,lockAspect:true,enabled:true,config:{...config}}));
  if(mode==='laser'){out.push({id:id(),name,geometry,width:geometry.importWidth||100,height:geometry.importHeight||100*geometry.height/geometry.width,x:0,y:0,rotation:0,lockAspect:true,enabled:true,config});}
  else if(asGroup||['pocket','vcarve'].includes(mode)){const group=groupItems(objects,id(),name);group.config=config;out.push(group);}else out.push(...objects);
 }if(out.length>200||out.some(i=>i.members?.length>200))throw Error('objectLimit');return out;
}
