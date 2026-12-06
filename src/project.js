import {validatePrimitive,inferPrimitive} from './transforms.js';
import {defaultWorktables,validateWorktables} from './worktables.js';
import {defaultTools,validateTool,machineConfig,applyTool,toolForMode,toolCompatible,stockValid} from './config.js';
import {validateLaserRegions} from './laser-fill.js';
import {validateRaster} from './laser.js';
export function newProject(tools=defaultTools(),worktables=defaultWorktables()){return {tableId:1,worktables:validateWorktables(worktables),version:5,origin:'center',splitOperations:false,useArcs:false,stock:{width:300,height:200,thickness:12},items:[],tools:tools.map(t=>({...t})),selected:null,selection:[]};}
export function readProject(p){
 if(!p||![2,3,4,5].includes(p.version)||!Array.isArray(p.items)||p.items.length>200)throw Error('invalidProject');
 if(!stockValid(p.stock))throw Error('invalidStock');
 const result=newProject(p.tools?.length?p.tools.map(validateTool):defaultTools());
 if(p.splitOperations!==undefined&&typeof p.splitOperations!=='boolean')throw Error('invalidProject');result.splitOperations=p.splitOperations===true;
 if(p.useArcs!==undefined&&typeof p.useArcs!=='boolean')throw Error('invalidProject');result.useArcs=p.useArcs===true;
 if(p.tableId!==undefined&&(!Number.isInteger(p.tableId)||p.tableId<1||p.tableId>5))throw Error('invalidWorktable');result.tableId=p.tableId||1;if(p.worktables)result.worktables=validateWorktables(p.worktables);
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
  let config=machineConfig({...item.config,laserRegions:validateLaserRegions(item.config.laserRegions),...(item.config.mode==='laser'&&!item.config.laserFormat?{laserFormat:item.raster?.format||'outline'}:{})});if(Number.isFinite(config.tolerance))config.tolerance=Math.round(Math.max(0.1,Math.min(20,config.tolerance))*10)/10;let tool=result.tools.find(t=>t.id===config.toolId&&toolCompatible(t,config.mode));
  // Legacy projects had independent cutter geometry; retain it as a library tool.
  if(p.version===2){const type=config.mode==='vcarve'?'v':'flat';tool=result.tools.find(t=>t.type===type&&Math.abs(t.diameter-config.diameter)<1e-6&&(type!=='v'||t.angle===config.angle));
   if(!tool){tool=validateTool({id:'legacy-'+item.id,name:`${config.diameter} mm${type==='v'?` ${config.angle}° V`:''}`,type,diameter:config.diameter,angle:config.angle});result.tools.push(tool);}
  }
  tool ||= toolForMode(result.tools,config.mode);config=applyTool(config,tool);
  const legacy=p.version<4&&p.origin!=='center';
  let members;
  if(item.members){if(!Array.isArray(item.members)||!item.members.length||item.members.length>200)throw Error('invalidProject');members=item.members.map(m=>{if(!m||typeof m.id!=='string'||ids.has(m.id)||typeof m.name!=='string'||!Array.isArray(m.paths)||!m.config)throw Error('invalidProject');ids.add(m.id);const paths=m.paths.map(s=>{if(typeof s.closed!=='boolean'||!Array.isArray(s.points))throw Error('invalidProject');return {closed:s.closed,points:s.points.map(v=>{if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||Math.abs(v.x)>10||Math.abs(v.y)>10||++count>200000)throw Error('invalidProject');return {x:v.x,y:v.y};})};});const tool=toolForMode(result.tools,m.config.mode,m.config.toolId);return {primitive:validatePrimitive(m.primitive),raster:validateRaster(m.raster),id:m.id,name:m.name.slice(0,80),nameKey:typeof m.nameKey==='string'?m.nameKey:undefined,suggestion:['suggestOpen','suggestHole','suggestOutline','suggestArtwork'].includes(m.suggestion)?m.suggestion:undefined,paths,directHoles:m.directHoles===true,boundaryOnly:m.boundaryOnly===true,customConfig:m.customConfig===true,enabled:m.enabled!==false,config:applyTool({...m.config,laserRegions:validateLaserRegions(m.config.laserRegions),tolerance:Number.isFinite(m.config.tolerance)?Math.round(Math.max(0.1,Math.min(20,m.config.tolerance))*10)/10:1},tool)};});}
  result.items.push({raster:validateRaster(item.raster),id:item.id,name:item.name.slice(0,80),nameKey:typeof item.nameKey==='string'?item.nameKey:undefined,layer:typeof item.layer==='string'?item.layer.slice(0,80):undefined,suggestion:['suggestOpen','suggestHole','suggestOutline','suggestArtwork'].includes(item.suggestion)?item.suggestion:undefined,geometry:{paths,primitive:validatePrimitive(item.geometry.primitive)||inferPrimitive(item)},x:item.x-(legacy?p.stock.width/2:0),y:item.y-(legacy?p.stock.height/2:0),width:item.width,height:item.height,rotation:item.rotation,lockAspect:item.lockAspect!==false,enabled:item.enabled!==false,importProfile:item.importProfile===true,...(members?{members,expanded:item.expanded===true}:{}),config});
 }
 const topIds=new Set(result.items.map(i=>i.id));result.selected=topIds.has(p.selected)?p.selected:null;result.selection=Array.isArray(p.selection)?[...new Set(p.selection.filter(id=>topIds.has(id)))]:result.selected?[result.selected]:[];const memberGroup=p.memberSelection&&result.items.find(i=>i.id===p.memberSelection.groupId);result.memberSelection=memberGroup?.members?.some(m=>m.id===p.memberSelection.memberId)?{groupId:memberGroup.id,memberId:p.memberSelection.memberId}:null;return result;
}
