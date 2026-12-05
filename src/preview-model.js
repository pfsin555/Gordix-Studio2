import {materialFromCuts} from './material.js';
const EPS=1e-7;
// Display geometry is built from final-depth operation contours, not execution moves.
// Preserve offset passes and Z discontinuities while removing sub-display detail.
function displayPolyline(points,tolerance){
 if(points.length<3)return points;
 const keep=new Set([0,points.length-1]);
 for(let i=1;i<points.length-1;i++){const a=points[i-1],b=points[i],c=points[i+1],u=Math.hypot(b.x-a.x,b.y-a.y),v=Math.hypot(c.x-b.x,c.y-b.y);
  if(u<EPS||v<EPS||Math.abs(Math.atan2((b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x),(b.x-a.x)*(c.x-b.x)+(b.y-a.y)*(c.y-b.y)))>Math.PI/9)keep.add(i);
 }
 const anchors=[...keep].sort((a,b)=>a-b),stack=anchors.slice(1).map((b,i)=>[anchors[i],b]);
 while(stack.length){const [a,b]=stack.pop();if(b-a<2)continue;const p=points[a],q=points[b],dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z,den=dx*dx+dy*dy+dz*dz;let best=tolerance*tolerance,index=-1;
  for(let j=a+1;j<b;j++){const r=points[j],t=den?Math.max(0,Math.min(1,((r.x-p.x)*dx+(r.y-p.y)*dy+(r.z-p.z)*dz)/den)):0,d=(r.x-p.x-t*dx)**2+(r.y-p.y-t*dy)**2+(r.z-p.z-t*dz)**2;if(d>best){best=d;index=j;}}
  if(index>=0){keep.add(index);stack.push([a,index],[index,b]);}
 }return [...keep].sort((a,b)=>a-b).map(i=>points[i]);
}
export function fastPreview(plan){
 const cuts=[],masks=[],passLines=[];
 for(const op of plan.operations){if(op.config.mode==='laser')continue;const c=op.config,kind=c.toolType==='ball'?'ball':c.mode==='vcarve'?'v':'flat',r=c.diameter/2,tan=Math.tan(c.angle*Math.PI/360),maskId=masks.length;
  masks.push(op.previewRegion?.length?{loops:op.previewRegion,outside:c.mode==='outer'}:null);
  for(const stroke of op.strokes){
   let points=stroke.points.map(p=>({x:p.x,y:p.y,z:Math.max(-plan.stock.thickness,p.z??-c.depth)}));
   if(stroke.closed&&points.length>1&&Math.hypot(points[0].x-points.at(-1).x,points[0].y-points.at(-1).y)>EPS)points.push({...points[0]});
   points=displayPolyline(points,Math.min(0.02,r/100,c.diameter*c.stepover/2000));
   if(points.length===1){const a=points[0];cuts.push({a,b:a,mode:c.mode,kind,r,tan,maskId:-1,strip:false});continue;}
   const showPasses=['pocket','vcarve'].includes(c.mode)&&points.every(p=>Math.abs(p.z-points[0].z)<EPS);
   for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(Math.hypot(a.x-b.x,a.y-b.y)<EPS)continue;cuts.push({a,b,mode:c.mode,kind,r,tan,maskId,strip:true});
    if(showPasses&&a.z<0&&a.z>-plan.stock.thickness+EPS)passLines.push(a.x,a.y,a.z+0.008,b.x,b.y,b.z+0.008);
   }
  }
 }
 return {...materialFromCuts(plan.stock,cuts,masks),mode:'fast',passLines};
}
