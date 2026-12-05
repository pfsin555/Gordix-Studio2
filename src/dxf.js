import {normalize} from './importers.js';
// ASCII DXF group codes follow Autodesk's DXF reference. No scripts or external resources.
const TAU=Math.PI*2,units={1:25.4,2:304.8,3:1609344,4:1,5:10,6:1000,7:1e6,8:0.0000254,9:0.0254,10:914.4,11:1e-7,12:1e-6,13:0.001,14:100,15:10000,16:100000,17:1e12,18:1.495978707e14,19:9.460730472e18,20:3.085677581e19,21:1200000/3937,22:100000/3937,23:3600000/3937,24:6336000000/3937};
const val=(e,c,f=0)=>{const p=e.tags.find(t=>t[0]===c);if(!p)return f;const n=Number(p[1]);if(!Number.isFinite(n))throw Error('invalidDxf');return n;};
const str=(e,c,f='')=>e.tags.find(t=>t[0]===c)?.[1]??f;
const vertices=e=>{const out=[];for(const [c,v]of e.tags){if(c===10)out.push({x:Number(v),y:0,bulge:0});else if(c===20&&out.length)out.at(-1).y=Number(v);else if(c===42&&out.length)out.at(-1).bulge=Number(v);}return out;};
const transform=(p,m)=>({x:m[0]*p.x+m[2]*p.y+m[4],y:m[1]*p.x+m[3]*p.y+m[5]});
const multiply=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
export function dxfPaths(source){
 if(typeof source!=='string'||source.length>25*1024*1024||source.startsWith('AutoCAD Binary DXF')||source.includes('\0'))throw Error('invalidDxf');
 const lines=source.replace(/^\uFEFF/,'').trimEnd().split(/\r\n|\n|\r/);if(lines.length%2)throw Error('invalidDxf');const tags=[];
 for(let i=0;i<lines.length;i+=2){const c=Number(lines[i].trim());if(!/^\d+$/.test(lines[i].trim())||!Number.isInteger(c)||c>1071)throw Error('invalidDxf');tags.push([c,lines[i+1].trim()]);}
 const sections=new Map();let section=null;
 for(let i=0;i<tags.length;i++){const [c,v]=tags[i];if(c===0&&v==='SECTION'){if(tags[i+1]?.[0]!==2)throw Error('invalidDxf');section=tags[++i][1];sections.set(section,[]);}else if(c===0&&v==='ENDSEC')section=null;else if(section)sections.get(section).push([c,v]);}
 if(!sections.has('ENTITIES'))throw Error('invalidDxf');const header=sections.get('HEADER')||[];let factor=null;
 for(let i=0;i<header.length;i++)if(header[i][0]===9&&header[i][1]==='$INSUNITS'){const n=Number(header[i+1]?.[1]);if(n!==0&&!units[n])throw Error('invalidDxfUnits');factor=units[n]??null;}
 const scale=factor||1,tolerance=0.03/scale,records=tags=>{const out=[];for(const [c,v]of tags){if(c===0)out.push({type:v,tags:[]});else if(out.length)out.at(-1).tags.push([c,v]);}return out;};
 const blocks=new Map();let block;
 for(const e of records(sections.get('BLOCKS')||[])){if(e.type==='BLOCK'){block={base:{x:val(e,10),y:val(e,20)},entities:[]};blocks.set(str(e,2),block);}else if(e.type==='ENDBLK')block=null;else block?.entities.push(e);}
 let pointCount=0;const paths=[];
 function curve(fn,start,end,radius,accuracy=tolerance){const step=2*Math.acos(Math.max(-1,1-accuracy/Math.max(radius,accuracy))),n=Math.max(8,Math.ceil(Math.abs(end-start)/Math.min(Math.PI/18,step||Math.PI/18)));if(n>100000)throw Error('dxfTooComplex');return Array.from({length:n+1},(_,i)=>fn(start+(end-start)*i/n));}
 function emit(points,closed,layer,m){if(points.length<2)return;const out=points.map(p=>transform(p,m));if(out.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))throw Error('invalidDxf');pointCount+=out.length;if(pointCount>100000||paths.length>=10000)throw Error('dxfTooComplex');if(closed&&Math.hypot(out[0].x-out.at(-1).x,out[0].y-out.at(-1).y)<1e-7)out.pop();paths.push({points:out,closed,layer});}
 function poly(v,closed,layer,m){const points=[];for(let i=0;i<(closed?v.length:v.length-1);i++){const a=v[i],b=v[(i+1)%v.length],bulge=a.bulge||0;points.push(a);if(bulge){const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);if(length<1e-12)continue;const sweep=4*Math.atan(bulge),cx=(a.x+b.x)/2-dy*(1-bulge*bulge)/(4*bulge),cy=(a.y+b.y)/2+dx*(1-bulge*bulge)/(4*bulge),r=Math.hypot(a.x-cx,a.y-cy),start=Math.atan2(a.y-cy,a.x-cx);points.push(...curve(t=>({x:cx+r*Math.cos(t),y:cy+r*Math.sin(t)}),start,start+sweep,r,.03/Math.max(Math.hypot(m[0],m[1]),Math.hypot(m[2],m[3]))).slice(1,-1));}}if(!closed&&v.length)points.push(v.at(-1));emit(points,closed,layer,m);}
 function walk(entities,m=[scale,0,0,scale,0,0],stack=[],parentLayer='0'){
  const accuracy=.03/Math.max(Math.hypot(m[0],m[1]),Math.hypot(m[2],m[3]));for(let i=0;i<entities.length;i++){const e=entities[i],layer=str(e,8,parentLayer)==='0'?parentLayer:str(e,8);if(val(e,60)||val(e,67))continue;
   if(Math.abs(val(e,210))>1e-9||Math.abs(val(e,220))>1e-9||val(e,230,1)!==1)throw Error('dxfNonPlanar');
   if(e.type==='LINE')emit([{x:val(e,10),y:val(e,20)},{x:val(e,11),y:val(e,21)}],false,layer,m);
   else if(e.type==='LWPOLYLINE')poly(vertices(e),!!(val(e,70)&1),layer,m);
   else if(e.type==='POLYLINE'){if(val(e,70)&(16|64))throw Error('dxfUnsupported');const v=[];while(entities[i+1]?.type==='VERTEX')v.push(...vertices(entities[++i]));if(entities[i+1]?.type==='SEQEND')i++;poly(v,!!(val(e,70)&1),layer,m);}
   else if(e.type==='CIRCLE'||e.type==='ARC'){const cx=val(e,10),cy=val(e,20),r=val(e,40);if(r<=0)throw Error('invalidDxf');const a=e.type==='CIRCLE'?0:val(e,50)*Math.PI/180;let b=e.type==='CIRCLE'?TAU:val(e,51)*Math.PI/180;while(b<=a)b+=TAU;emit(curve(t=>({x:cx+r*Math.cos(t),y:cy+r*Math.sin(t)}),a,b,r,accuracy),e.type==='CIRCLE',layer,m);}
   else if(e.type==='ELLIPSE'){const cx=val(e,10),cy=val(e,20),ax=val(e,11),ay=val(e,21),ratio=val(e,40),a=val(e,41),b=val(e,42,TAU);if(ratio<=0||b<=a)throw Error('invalidDxf');emit(curve(t=>({x:cx+ax*Math.cos(t)-ay*ratio*Math.sin(t),y:cy+ay*Math.cos(t)+ax*ratio*Math.sin(t)}),a,b,Math.hypot(ax,ay),accuracy),Math.abs(b-a-TAU)<1e-7,layer,m);}
   else if(e.type==='SPLINE'){
    const p=vertices(e),degree=val(e,71),knots=e.tags.filter(t=>t[0]===40).map(t=>Number(t[1])),weights=e.tags.filter(t=>t[0]===41).map(t=>Number(t[1]));if(!Number.isInteger(degree)||degree<1||degree>10||p.length<degree+1||knots.length!==p.length+degree+1||knots.some((k,i)=>!Number.isFinite(k)||(i&&k<knots[i-1]))||weights.some(w=>!Number.isFinite(w)||w<=0)||(weights.length&&weights.length!==p.length))throw Error('dxfUnsupported');
    const at=t=>{let k=degree;while(k<p.length-1&&knots[k+1]<=t)k++;const d=Array.from({length:degree+1},(_,j)=>{const index=k-degree+j,w=weights[index]??1;return [p[index].x*w,p[index].y*w,w];});for(let r=1;r<=degree;r++)for(let j=degree;j>=r;j--){const q=k-degree+j,den=knots[q+degree-r+1]-knots[q],a=den?(t-knots[q])/den:0;d[j]=d[j].map((v,n)=>(1-a)*d[j-1][n]+a*v);}return {x:d[degree][0]/d[degree][2],y:d[degree][1]/d[degree][2]};};
    const points=[];function segment(a,b,pa,pb,depth=0){const ts=[.25,.5,.75],samples=ts.map(t=>at(a+(b-a)*t)),error=Math.max(...samples.map((p,i)=>Math.hypot(p.x-pa.x-(pb.x-pa.x)*ts[i],p.y-pa.y-(pb.y-pa.y)*ts[i])));if(depth<18&&error>accuracy){const mid=(a+b)/2;segment(a,mid,pa,samples[1],depth+1);segment(mid,b,samples[1],pb,depth+1);}else points.push(pb);if(points.length>100000)throw Error('dxfTooComplex');}
    for(let j=degree;j<p.length;j++)if(knots[j+1]>knots[j]){const a=knots[j],b=knots[j+1];if(!points.length)points.push(at(a));segment(a,b,at(a),at(b));}emit(points,!!(val(e,70)&1),layer,m);
   }else if(e.type==='INSERT'){
    const name=str(e,2),b=blocks.get(name);if(!b||stack.includes(name)||stack.length>12)throw Error('invalidDxfBlock');const r=val(e,50)*Math.PI/180,c=Math.cos(r),s=Math.sin(r),sx=val(e,41,1),sy=val(e,42,1),cols=val(e,70,1),rows=val(e,71,1);if(!Number.isInteger(cols)||!Number.isInteger(rows)||cols<1||rows<1||cols*rows>1000||!sx||!sy)throw Error('dxfTooComplex');
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const dx=x*val(e,44),dy=y*val(e,45),a=[c*sx,s*sx,-s*sy,c*sy,val(e,10)+c*dx-s*dy,val(e,20)+s*dx+c*dy];a[4]-=a[0]*b.base.x+a[2]*b.base.y;a[5]-=a[1]*b.base.x+a[3]*b.base.y;walk(b.entities,multiply(m,a),[...stack,name],layer);}
   }else if(!['POINT','SEQEND'].includes(e.type))throw Error('dxfUnsupported');
  }
 }
 walk(records(sections.get('ENTITIES')));if(!paths.length)throw Error('dxfEmpty');
 // Join unambiguous endpoint pairs on the same layer, preserving open branches.
 const key=(p,layer)=>layer+'|'+Math.round(p.x*1e5)+','+Math.round(p.y*1e5),ends=new Map();
 for(let i=0;i<paths.length;i++)if(!paths[i].closed)for(const p of [paths[i].points[0],paths[i].points.at(-1)]){const k=key(p,paths[i].layer);if(!ends.has(k))ends.set(k,[]);ends.get(k).push(i);}
 const used=new Set(),joined=[];
 for(let i=0;i<paths.length;i++){if(used.has(i))continue;used.add(i);const path={...paths[i],points:paths[i].points.slice()};if(!path.closed)for(let direction=0;direction<2;direction++){while(true){const tail=path.points.at(-1),links=ends.get(key(tail,path.layer))||[],next=links.length===2?links.find(n=>!used.has(n)):undefined;if(next===undefined)break;used.add(next);const q=paths[next].points,keyTail=key(tail,path.layer),points=key(q[0],path.layer)===keyTail?q:q.slice().reverse();path.points.push(...points.slice(1));}path.points.reverse();}if(!path.closed&&path.points.length>2&&key(path.points[0],path.layer)===key(path.points.at(-1),path.layer)){path.closed=true;path.points.pop();}joined.push(path);}
 const geometry=normalize(joined);return {...geometry,importWidth:factor?geometry.width:100,importHeight:factor?geometry.height:100*geometry.height/geometry.width,unitKnown:factor!==null};
}
