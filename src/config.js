export const MACHINE=Object.freeze({safeZ:2,plunge:250,rapid:3000,rapidZ:250});
export const rapidFeed=(from,to)=>Math.hypot(to.x-from.x,to.y-from.y)>1e-6?MACHINE.rapid:MACHINE.rapidZ;
export const STOCK_LIMITS=Object.freeze({width:2440,height:1220,thickness:25});
export const DEFAULT_CONFIG=Object.freeze({mode:'outer',vPolarity:'concave',toolId:'flat-3',toolType:'flat',diameter:3,angle:90,depth:3,stepdown:3,stepover:35,feed:1200,laserPower:255,laserFeed:1500,laserFormat:'grayscale',laserSpacing:2,laserAngle:0,laserRegions:{},tolerance:1,strategy:'offset',useTabs:false,tabWidth:5,tabHeight:3,...MACHINE});
export function stockValid(stock){return stock&&Object.keys(STOCK_LIMITS).every(k=>Number.isFinite(stock[k])&&stock[k]>0&&stock[k]<=STOCK_LIMITS[k]);}
export function machineConfig(config={}){
 const {spindle,...rest}=config;
 return {...DEFAULT_CONFIG,...rest,laserRegions:{...(rest.laserRegions||{})},...(rest.mode==='laser'?{toolId:'laser-pen',toolType:'laser',diameter:0}:{}),strategy:'offset',...MACHINE};
}
export const BUILTIN_TOOLS=Object.freeze([
 {id:'flat-3',name:'3 mm 平銑刀',labelKey:'flat3',type:'flat',diameter:3,angle:90},
 {id:'flat-6',name:'6 mm 平銑刀',labelKey:'flat6',type:'flat',diameter:6,angle:90},
 {id:'v-6-90',name:'6 mm 90° V 刀',labelKey:'v690',type:'v',diameter:6,angle:90}
]);
export const defaultTools=()=>BUILTIN_TOOLS.map(t=>({...t}));
export function validateTool(tool){
 if(!tool||typeof tool.id!=='string'||!tool.id||typeof tool.name!=='string'||!tool.name.trim()||tool.name.length>80||!['flat','v','ball'].includes(tool.type)||!Number.isFinite(tool.diameter)||tool.diameter<0.1||tool.diameter>100||!Number.isFinite(tool.angle)||tool.angle<10||tool.angle>170)throw Error('invalidTool');
 return {id:tool.id,name:tool.name.trim(),labelKey:['flat3','flat6','v690'].includes(tool.labelKey)?tool.labelKey:undefined,type:tool.type,diameter:tool.diameter,angle:tool.type==='v'?tool.angle:90};
}
export function applyTool(config,tool){return machineConfig({...config,toolId:tool.id,toolType:tool.type,diameter:tool.diameter,angle:tool.angle});}
export function toolCompatible(tool,mode){return mode==='laser'?tool.type==='laser':mode==='vcarve'?tool.type==='v':['flat','ball'].includes(tool.type);}
export function toolForMode(tools,mode,preferred){
 if(mode==='laser')return {id:'laser-pen',type:'laser',diameter:0,angle:90};return tools.find(t=>t.id===preferred&&toolCompatible(t,mode))||tools.find(t=>toolCompatible(t,mode));
}

// Profile defaults follow stock until depth is edited explicitly.
export function defaultCutDepth(config,thickness){return machineConfig({...config,...(['inner','outer'].includes(config.mode)?{depth:thickness,depthFromStock:true}:{depthFromStock:false})});}
export function updateStockDepth(items,thickness){for(const item of items){if(item.config?.depthFromStock&&['inner','outer'].includes(item.config.mode))item.config.depth=thickness;if(item.members)updateStockDepth(item.members,thickness);}}
