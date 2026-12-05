const radians=a=>a*Math.PI/180;
const rotate=(p,a)=>({x:p.x*Math.cos(a)-p.y*Math.sin(a),y:p.x*Math.sin(a)+p.y*Math.cos(a)});
const HANDLES={nw:[-1,1],n:[0,1],ne:[1,1],e:[1,0],se:[1,-1],s:[0,-1],sw:[-1,-1],w:[-1,0]};
export function startTransform(item,p,handle='move'){
 const source={x:item.x,y:item.y,width:item.width,height:item.height,rotation:item.rotation};
 const signs=HANDLES[handle];let anchor=null;
 if(signs){const v=rotate({x:-signs[0]*item.width/2,y:-signs[1]*item.height/2},radians(item.rotation));anchor={x:item.x+v.x,y:item.y+v.y};}
 return {source,start:p,handle,signs,anchor,angle:Math.atan2(p.y-item.y,p.x-item.x)};
}
export function resizeDimensions(item,key,value,locked=true){
 const result={width:item.width,height:item.height};result[key]=value;
 if(locked){const other=key==='width'?'height':'width';result[other]=item[other]*value/item[key];}
 if(Object.values(result).some(v=>!Number.isFinite(v)||v<=0||v>2440))throw Error('invalidDimensions');
 return result;
}
export function transformAt(drag,p,preserveAspect=false){
 const s=drag.source;
 if(drag.handle==='move')return {...s,x:s.x+p.x-drag.start.x,y:s.y+p.y-drag.start.y};
 if(drag.handle==='rotate'){
  let delta=Math.atan2(p.y-s.y,p.x-s.x)-drag.angle;delta=Math.atan2(Math.sin(delta),Math.cos(delta));
  let rotation=s.rotation+delta*180/Math.PI;if(preserveAspect)rotation=Math.round(rotation/15)*15;
  return {...s,rotation};
 }
 const [sx,sy]=drag.signs,local=rotate({x:p.x-drag.anchor.x,y:p.y-drag.anchor.y},-radians(s.rotation));
 let width=sx?Math.max(0.1,Math.min(2440,sx*local.x)):s.width,height=sy?Math.max(0.1,Math.min(2440,sy*local.y)):s.height;
 if(preserveAspect){let ratio=!sx?height/s.height:!sy?width/s.width:Math.abs(width/s.width-1)>Math.abs(height/s.height-1)?width/s.width:height/s.height;ratio=Math.min(ratio,2440/Math.max(s.width,s.height));ratio=Math.max(ratio,0.1/Math.min(s.width,s.height));width=s.width*ratio;height=s.height*ratio;}
 const center=rotate({x:sx*width/2,y:sy*height/2},radians(s.rotation));
 return {...s,x:drag.anchor.x+center.x,y:drag.anchor.y+center.y,width,height};
}
export function shapeGeometry(type,sides=6){
 let points;
 if(type==='rect')points=[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}];
 else if(type==='circle')points=Array.from({length:128},(_,i)=>({x:0.5+0.5*Math.cos(i*Math.PI/64),y:0.5+0.5*Math.sin(i*Math.PI/64)}));
 else if(type==='polygon'){
  if(!Number.isInteger(sides)||sides<3||sides>32)throw Error('invalidSides');
  points=Array.from({length:sides},(_,i)=>({x:0.5+0.5*Math.cos(Math.PI/2+i*Math.PI*2/sides),y:0.5+0.5*Math.sin(Math.PI/2+i*Math.PI*2/sides)}));
 }else throw Error('invalidShape');
 return {width:1,height:1,paths:[{points,closed:true}]};
}
