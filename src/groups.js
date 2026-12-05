import {normalize,worldPaths} from './importers.js';
const copy=x=>JSON.parse(JSON.stringify(x));
function frame(paths){const geometry=normalize(paths);let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(const s of paths)for(const p of s.points){minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y);}return {geometry,x:(minX+maxX)/2,y:(minY+maxY)/2,width:geometry.width,height:geometry.height,rotation:0};}
function local(paths,f){return paths.map(s=>({...s,points:s.points.map(p=>({x:(p.x-f.x)/f.width+0.5,y:(p.y-f.y)/f.height+0.5}))}));}
export function selectionFrame(items){if(items.length===1)return items[0];return {...frame(items.flatMap(worldPaths)),id:'selection',lockAspect:true};}
export function groupItems(items,id,name){
 const leaves=items.flatMap(item=>item.members?.map(m=>({...copy(m),paths:worldPaths({...item,geometry:{paths:m.paths}})}))||[{id:item.id,name:item.name,nameKey:item.nameKey,suggestion:item.suggestion,config:copy(item.config),enabled:item.enabled!==false,paths:worldPaths(item)}]);
 if(leaves.reduce((n,m)=>n+m.paths.reduce((sum,p)=>sum+p.points.length,0),0)>100000)throw Error('groupTooComplex');
 const f=frame(leaves.flatMap(m=>m.paths));return {...f,id,name,enabled:true,lockAspect:true,config:copy(items[0].config),members:leaves.map(m=>({...m,paths:local(m.paths,f)}))};
}
export function ungroupItem(item){return (item.members||[]).map(m=>({...frame(worldPaths({...item,geometry:{paths:m.paths}})),id:m.id,name:m.name,nameKey:m.nameKey,suggestion:m.suggestion,enabled:m.enabled!==false,lockAspect:item.lockAspect!==false,config:copy(m.config)}));}
export function transformSelection(items,source,target){
 const angle=(target.rotation-source.rotation)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),old=-source.rotation*Math.PI/180,oc=Math.cos(old),os=Math.sin(old);
 const map=paths=>paths.map(shape=>({...shape,points:shape.points.map(p=>{const dx=p.x-source.x,dy=p.y-source.y,x=(dx*oc-dy*os)*target.width/source.width,y=(dx*os+dy*oc)*target.height/source.height;const r=target.rotation*Math.PI/180;return {x:target.x+x*Math.cos(r)-y*Math.sin(r),y:target.y+x*Math.sin(r)+y*Math.cos(r)};})}));
 return items.map(item=>{
  // Uniform scaling retains the object's orientation and exact editable geometry.
  const sx=target.width/source.width,sy=target.height/source.height;
  if(Math.abs(sx-sy)<1e-9){const dx=(item.x-source.x)*sx,dy=(item.y-source.y)*sy;return {...copy(item),x:target.x+dx*c-dy*s,y:target.y+dx*s+dy*c,width:item.width*sx,height:item.height*sy,rotation:item.rotation+target.rotation-source.rotation};}
  const f=frame(map(worldPaths(item))),members=item.members?.map(m=>({...copy(m),paths:local(map(worldPaths({...item,geometry:{paths:m.paths}})),f)}));return {...copy(item),...f,...(members?{members}:{})};
 });
}
function contains(p,loop){let hit=false;for(let i=0,j=loop.length-1;i<loop.length;j=i++){const a=loop[i],b=loop[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;}return hit;}
export function suggestModes(parts){
 const loops=parts.map(p=>worldPaths({...p,rotation:0})[0]);
 return parts.map((part,i)=>{
  const shape=loops[i];if(!shape.closed)return {mode:'engrave',reason:'suggestOpen'};
  const depth=loops.filter((other,j)=>j!==i&&other.closed&&shape.points.every(p=>contains(p,other.points))).length;
  return {mode:depth%2?'inner':'outer',reason:depth%2?'suggestHole':'suggestOutline'};
 });
}
