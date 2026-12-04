export const MACHINE=Object.freeze({safeZ:2,plunge:250});
export const DEFAULT_CONFIG=Object.freeze({mode:'pocket',toolId:'flat-3',toolType:'flat',diameter:3,angle:90,depth:3,stepdown:3,stepover:35,feed:1200,tolerance:0.15,strategy:'raster',...MACHINE});
export function machineConfig(config={}){
 const {spindle,...rest}=config;
 return {...DEFAULT_CONFIG,...rest,...MACHINE};
}
export const BUILTIN_TOOLS=Object.freeze([
 {id:'flat-3',name:'3 mm 平銑刀',labelKey:'flat3',type:'flat',diameter:3,angle:90},
 {id:'flat-6',name:'6 mm 平銑刀',labelKey:'flat6',type:'flat',diameter:6,angle:90},
 {id:'v-6-90',name:'6 mm 90° V 刀',labelKey:'v690',type:'v',diameter:6,angle:90}
]);
export const defaultTools=()=>BUILTIN_TOOLS.map(t=>({...t}));
export function validateTool(tool){
 if(!tool||typeof tool.id!=='string'||!tool.id||typeof tool.name!=='string'||!tool.name.trim()||tool.name.length>80||!['flat','v'].includes(tool.type)||!Number.isFinite(tool.diameter)||tool.diameter<0.1||tool.diameter>100||!Number.isFinite(tool.angle)||tool.angle<10||tool.angle>170)throw Error('invalidTool');
 return {id:tool.id,name:tool.name.trim(),labelKey:['flat3','flat6','v690'].includes(tool.labelKey)?tool.labelKey:undefined,type:tool.type,diameter:tool.diameter,angle:tool.type==='v'?tool.angle:90};
}
export function applyTool(config,tool){return machineConfig({...config,toolId:tool.id,toolType:tool.type,diameter:tool.diameter,angle:tool.angle});}
export function toolForMode(tools,mode,preferred){
 const type=mode==='vcarve'?'v':'flat';return tools.find(t=>t.id===preferred&&t.type===type)||tools.find(t=>t.type===type);
}
