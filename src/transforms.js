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
export function shapeGeometry(type,sides=6,{radius=0,width=80,height=width}={}){
 let points;
 if(type==='rect')points=[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}];
 else if(type==='circle')points=Array.from({length:128},(_,i)=>({x:0.5+0.5*Math.cos(i*Math.PI/64),y:0.5+0.5*Math.sin(i*Math.PI/64)}));
 else if(type==='polygon'){
  if(!Number.isInteger(sides)||sides<3||sides>32)throw Error('invalidSides');
  points=Array.from({length:sides},(_,i)=>({x:0.5+0.5*Math.cos(Math.PI/2+i*Math.PI*2/sides),y:0.5+0.5*Math.sin(Math.PI/2+i*Math.PI*2/sides)}));
 }else throw Error('invalidShape');
 const primitive=type==='circle'?null:{type,sides:type==='rect'?4:sides,radius,vertices:points.map(p=>({...p}))};
 if(primitive)points=radius===0?points:roundedCorners(points,radius,width,height);
 return {width:1,height:1,paths:[{points,closed:true}],...(primitive?{primitive}:{})};
}
// Fillets are circular in millimetres before normalizing to the editable frame.
function roundedCorners(points,radius,width,height){
 if(!Number.isFinite(radius)||radius<0||![width,height].every(v=>Number.isFinite(v)&&v>0))throw Error('invalidCornerRadius');
 const physical=points.map(p=>({x:p.x*width,y:p.y*height})),corners=physical.map((v,i)=>{
  const p=physical[(i+physical.length-1)%physical.length],q=physical[(i+1)%physical.length],a=Math.hypot(p.x-v.x,p.y-v.y),b=Math.hypot(q.x-v.x,q.y-v.y),u={x:(p.x-v.x)/a,y:(p.y-v.y)/a},w={x:(q.x-v.x)/b,y:(q.y-v.y)/b},half=Math.acos(Math.max(-1,Math.min(1,u.x*w.x+u.y*w.y)))/2;
  return {v,u,w,half,cot:1/Math.tan(half),edge:b};
 });
 const limit=Math.min(...corners.map((c,i)=>c.edge/(c.cot+corners[(i+1)%corners.length].cot)));
 if(radius>limit+1e-8)throw Error('cornerRadiusTooLarge');
 const out=[],step=Math.min(Math.PI/18,2*Math.acos(Math.max(-1,1-.02/radius)));
 for(const c of corners){const tangent=radius*c.cot,n=Math.hypot(c.u.x+c.w.x,c.u.y+c.w.y),distance=radius/Math.sin(c.half),center={x:c.v.x+(c.u.x+c.w.x)/n*distance,y:c.v.y+(c.u.y+c.w.y)/n*distance},a={x:c.v.x+c.u.x*tangent,y:c.v.y+c.u.y*tangent},b={x:c.v.x+c.w.x*tangent,y:c.v.y+c.w.y*tangent},start=Math.atan2(a.y-center.y,a.x-center.x);let sweep=Math.atan2(b.y-center.y,b.x-center.x)-start;while(sweep<=0)sweep+=Math.PI*2;
  const count=Math.max(1,Math.ceil(sweep/step));for(let i=0;i<=count;i++){const angle=start+sweep*i/count,p=i===0?a:i===count?b:{x:center.x+radius*Math.cos(angle),y:center.y+radius*Math.sin(angle)};if(!out.length||Math.hypot(p.x-out.at(-1).x,p.y-out.at(-1).y)>1e-8)out.push(p);}
 }
 if(Math.hypot(out[0].x-out.at(-1).x,out[0].y-out.at(-1).y)<1e-8)out.pop();
 return out.map(p=>({x:p.x/width,y:p.y/height}));
}

export function validatePrimitive(p){
 if(p==null)return undefined;
 if(!['rect','polygon'].includes(p.type)||!Number.isInteger(p.sides)||p.sides<3||p.sides>32||p.type==='rect'&&p.sides!==4||!Number.isFinite(p.radius)||p.radius<0||p.radius>1220||!Array.isArray(p.vertices)||p.vertices.length!==p.sides)throw Error('invalidProject');
 const vertices=p.vertices.map(v=>{if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||Math.abs(v.x)>10||Math.abs(v.y)>10)throw Error('invalidProject');return {x:v.x,y:v.y};});
 for(let i=0;i<vertices.length;i++){const a=vertices[i],b=vertices[(i+1)%vertices.length],c=vertices[(i+2)%vertices.length];if((b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)<=1e-12)throw Error('invalidProject');}
 return {type:p.type,sides:p.sides,radius:p.radius,vertices};
}
export function primitivePaths(p,width,height){return [{closed:true,points:p.radius===0?p.vertices.map(v=>({...v})):roundedCorners(p.vertices,p.radius,width,height)}];}
export function rebuildPrimitives(item,target={}){
 const next={...item,...target};
 if(next.members){const members=next.members.map(m=>m.primitive?{...m,paths:primitivePaths(m.primitive,next.width,next.height)}:m);return {...next,members,geometry:{...next.geometry,paths:members.flatMap(m=>m.paths)}};}
 const p=next.geometry?.primitive;return p?{...next,geometry:{...next.geometry,paths:primitivePaths(p,next.width,next.height)}}:next;
}
// Recognize native shapes saved before primitive parameters were stored.
export function inferPrimitive(item){
 if(item.members||item.raster||item.geometry?.paths?.length!==1||!item.geometry.paths[0].closed)return undefined;
 const points=item.geometry.paths[0].points;if(!points.length)return undefined;const types=['rect','polygon'].includes(item.nameKey)?[item.nameKey]:item.nameKey?[]:['rect','polygon'];
 for(const type of types)for(const n of type==='rect'?[4]:Array.from({length:30},(_,i)=>i+3)){
  const r=type==='rect'?points[0].y:Math.hypot(points[0].x-.5,points[0].y-1)/Math.tan(Math.PI/n);
  if(r<0||!Number.isFinite(r))continue;for(const size of [80,Math.min(item.width,item.height),1])try{const g=shapeGeometry(type,n,{radius:r*size,width:size,height:size});if(g.paths[0].points.length===points.length&&points.every((p,i)=>Math.hypot(p.x-g.paths[0].points[i].x,p.y-g.paths[0].points[i].y)<1e-7))return {...g.primitive,radius:r*Math.min(item.width,item.height)};}catch{}
 }return undefined;
}
