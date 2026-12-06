import {rebuildPrimitives} from './transforms.js';
import {normalize,worldPaths} from './importers.js';
function primitiveAt(item,p=item.geometry?.primitive){return p?{...copy(p),vertices:worldPaths({...item,geometry:{paths:[{closed:true,points:p.vertices}]}})[0].points}:undefined;}
function primitiveLocal(p,f){return p?{...copy(p),vertices:local([{closed:true,points:p.vertices}],f)[0].points}:undefined;}
function assetAt(item,asset=item.raster){return asset?{...asset,frame:worldPaths({...item,geometry:{paths:[{closed:false,points:asset.frame}]}})[0].points}:undefined;}
function assetLocal(asset,f){return asset?{...asset,frame:local([{closed:false,points:asset.frame}],f)[0].points}:undefined;}
const copy=x=>JSON.parse(JSON.stringify(x));
function frame(paths){const geometry=normalize(paths);let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(const s of paths)for(const p of s.points){minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y);}return {geometry,x:(minX+maxX)/2,y:(minY+maxY)/2,width:geometry.width,height:geometry.height,rotation:0};}
function local(paths,f){return paths.map(s=>({...s,points:s.points.map(p=>({x:(p.x-f.x)/f.width+0.5,y:(p.y-f.y)/f.height+0.5}))}));}
export function selectionFrame(items){if(items.length===1)return items[0];return {...frame(items.flatMap(worldPaths)),id:'selection',lockAspect:true};}
export function groupItems(items,id,name){
 const leaves=items.flatMap(item=>item.members?.map(m=>({...copy(m),primitive:primitiveAt(item,m.primitive),raster:assetAt(item,m.raster),paths:worldPaths({...item,geometry:{paths:m.paths}})}))||[{primitive:primitiveAt(item),raster:assetAt(item),id:item.id,name:item.name,nameKey:item.nameKey,suggestion:item.suggestion,config:copy(item.config),enabled:item.enabled!==false,paths:worldPaths(item)}]);
 if(leaves.reduce((n,m)=>n+m.paths.reduce((sum,p)=>sum+p.points.length,0),0)>100000)throw Error('groupTooComplex');
 const f=frame(leaves.flatMap(m=>m.paths));return {...f,id,name,enabled:true,lockAspect:true,config:copy(items[0].config),members:leaves.map(m=>({...m,primitive:primitiveLocal(m.primitive,f),raster:assetLocal(m.raster,f),paths:local(m.paths,f)}))};
}
export function ungroupItem(item){return (item.members||[]).map(m=>{const f=frame(worldPaths({...item,geometry:{paths:m.paths}}));return {...f,geometry:{...f.geometry,...(m.primitive?{primitive:primitiveLocal(primitiveAt(item,m.primitive),f)}:{})},raster:assetLocal(assetAt(item,m.raster),frame(worldPaths({...item,geometry:{paths:m.paths}}))),id:m.id,name:m.name,nameKey:m.nameKey,suggestion:m.suggestion,enabled:m.enabled!==false,lockAspect:item.lockAspect!==false,config:copy(m.config)};});}
export function memberDisplay(group,member){
 let config=member.customConfig?member.config:group.config;
 if(!member.customConfig&&['outer','inner'].includes(config.mode)){const path=member.paths.find(p=>p.closed),depth=path?group.members.flatMap(m=>m.paths).filter(other=>other!==path&&other.closed&&path.points.every(p=>contains(p,other.points))).length:0;if(depth%2)config={...config,mode:config.mode==='outer'?'inner':'outer'};}
 return {...frame(worldPaths({...group,geometry:{paths:member.paths}})),id:member.id,name:member.name,nameKey:member.nameKey,enabled:member.enabled!==false,config};
}
export function removeMember(group,id){
 group.members=group.members.filter(m=>m.id!==id);if(!group.members.length)return false;
 const paths=group.members.flatMap(m=>m.paths),f=frame(paths),dx=(f.x-0.5)*group.width,dy=(f.y-0.5)*group.height,r=group.rotation*Math.PI/180;
 for(const m of group.members){m.paths=local(m.paths,f);m.primitive=primitiveLocal(m.primitive,f);m.raster=assetLocal(m.raster,f);}group.x+=dx*Math.cos(r)-dy*Math.sin(r);group.y+=dx*Math.sin(r)+dy*Math.cos(r);group.width*=f.width;group.height*=f.height;group.geometry=normalize(paths);return true;
}
// Group area machining retains nested boundaries as masks, even when a hole
// also has its own independent profile operation. Independent outer components
// are removed from the inherited area, preventing double clearing.
export function machiningItems(items,nameOf=i=>i.name){
 const out=[];
 for(const item of items){if(!item.members){out.push({raster:assetAt(item),id:item.id,name:nameOf(item),enabled:item.enabled,paths:worldPaths(item),config:copy(item.config)});continue;}if(item.enabled===false)continue;
  if(item.importProfile){const records=item.members.flatMap(m=>m.paths.map(path=>({member:m,path}))),closed=records.filter(r=>r.path.closed),encloses=(a,b)=>a!==b&&b.path.points.every(p=>contains(p,a.path.points));
   for(const m of item.members){if(m.enabled===false||m.boundaryOnly)continue;const config=memberDisplay(item,m).config,paths=m.paths.slice();if(config.mode==='pocket')for(const r of closed)if(r.member!==m&&m.paths.some(p=>p.closed&&r.path.points.every(point=>contains(point,p.points)))&&!closed.some(other=>other.member!==m&&other!==r&&encloses(other,r)&&m.paths.some(p=>p.closed&&other.path.points.every(point=>contains(point,p.points)))))paths.push(r.path);out.push({id:m.id,name:nameOf(item)+' / '+nameOf(m),paths:worldPaths({...item,geometry:{paths}}),config:copy(config)});
   }continue;
  }
  const imageMembers=item.members.filter(m=>m.raster&&m.enabled!==false&&(m.customConfig?m.config:item.config).mode==='laser');for(const m of imageMembers)out.push({id:m.id,name:nameOf(item)+' / '+nameOf(m),paths:worldPaths({...item,geometry:{paths:m.paths}}),raster:assetAt(item,m.raster),config:copy(m.customConfig?m.config:item.config)});
  const records=item.members.filter(m=>!imageMembers.includes(m)).flatMap(m=>m.paths.map(path=>({member:m,path}))),closed=records.filter(r=>r.path.closed),encloses=(a,b)=>a!==b&&b.path.points.every(p=>contains(p,a.path.points));
  for(const r of closed)r.depth=closed.filter(other=>encloses(other,r)).length;
  const blocked=closed.filter(r=>r.depth%2===0&&(r.member.customConfig||r.member.enabled===false));
  const inherited=records.filter(r=>!r.member.customConfig&&r.member.enabled!==false&&!blocked.some(b=>b===r||encloses(b,r))).map(r=>r.path);
  if(['pocket','vcarve'].includes(item.config.mode))for(const r of closed)if(r.depth%2===1&&(r.member.customConfig||r.member.enabled===false)&&!blocked.some(b=>encloses(b,r)))inherited.push(r.path);
  if(inherited.length)out.push({id:item.id,name:nameOf(item),paths:worldPaths({...item,geometry:{paths:inherited}}),config:copy(item.config)});
  for(const m of item.members){if(!m.customConfig||m.enabled===false||m.boundaryOnly||imageMembers.includes(m))continue;const paths=m.paths.slice();if(['pocket','vcarve'].includes(m.config.mode))for(const r of closed)if(r.member!==m&&m.paths.some(p=>p.closed&&r.path.points.every(point=>contains(point,p.points)))&&(!m.directHoles||!closed.some(other=>other.member!==m&&other!==r&&encloses(other,r)&&m.paths.some(p=>p.closed&&other.path.points.every(point=>contains(point,p.points))))))paths.push(r.path);
   out.push({id:m.id,name:nameOf(item)+' / '+nameOf(m),paths:worldPaths({...item,geometry:{paths}}),config:copy(m.config)});
  }
 }return out;
}
export function transformSelection(items,source,target){
 const angle=(target.rotation-source.rotation)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),old=-source.rotation*Math.PI/180,oc=Math.cos(old),os=Math.sin(old);
 const map=paths=>paths.map(shape=>({...shape,points:shape.points.map(p=>{const dx=p.x-source.x,dy=p.y-source.y,x=(dx*oc-dy*os)*target.width/source.width,y=(dx*os+dy*oc)*target.height/source.height;const r=target.rotation*Math.PI/180;return {x:target.x+x*Math.cos(r)-y*Math.sin(r),y:target.y+x*Math.sin(r)+y*Math.cos(r)};})}));
 return items.map(item=>{
  // Uniform scaling retains the object's orientation and exact editable geometry.
  const sx=target.width/source.width,sy=target.height/source.height;
  if(Math.abs(sx-sy)<1e-9){const dx=(item.x-source.x)*sx,dy=(item.y-source.y)*sy;return rebuildPrimitives({...copy(item),x:target.x+dx*c-dy*s,y:target.y+dx*s+dy*c,width:item.width*sx,height:item.height*sy,rotation:item.rotation+target.rotation-source.rotation});}
  const f=frame(map(worldPaths(item))),mapped=p=>p?primitiveLocal({...copy(p),vertices:map([{closed:true,points:primitiveAt(item,p).vertices}])[0].points},f):undefined,members=item.members?.map(m=>({...copy(m),primitive:mapped(m.primitive),paths:local(map(worldPaths({...item,geometry:{paths:m.paths}})),f)}));return rebuildPrimitives({...copy(item),...f,geometry:{...f.geometry,...(item.geometry.primitive?{primitive:mapped(item.geometry.primitive)}:{})},...(members?{members}:{})});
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
