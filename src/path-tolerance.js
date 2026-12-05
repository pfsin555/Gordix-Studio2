// Bounded XY simplification. Keep arcs, Z/feed transitions and sharp corners exact.
// A geometric gate prevents shortcuts through retained material or pocket islands.
export function containmentGate(loops,outside=false){
 const edges=[];let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(const loop of loops)for(let i=0;i<loop.length;i++){const a=loop[i],b=loop[(i+1)%loop.length];edges.push({a,b});minX=Math.min(minX,a.x);minY=Math.min(minY,a.y);maxX=Math.max(maxX,a.x);maxY=Math.max(maxY,a.y);}
 const cell=Math.max(0.1,Math.sqrt(Math.max(1,(maxX-minX)*(maxY-minY))/Math.max(1,edges.length))*2),grid=new Map();
 for(let i=0;i<edges.length;i++){const {a,b}=edges[i];for(let x=Math.floor(Math.min(a.x,b.x)/cell);x<=Math.floor(Math.max(a.x,b.x)/cell);x++)for(let y=Math.floor(Math.min(a.y,b.y)/cell);y<=Math.floor(Math.max(a.y,b.y)/cell);y++){const k=x+','+y;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(i);}}
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 return (a,b)=>{
  const seen=new Set();for(let x=Math.floor(Math.min(a.x,b.x)/cell);x<=Math.floor(Math.max(a.x,b.x)/cell);x++)for(let y=Math.floor(Math.min(a.y,b.y)/cell);y<=Math.floor(Math.max(a.y,b.y)/cell);y++)for(const i of grid.get(x+','+y)||[]){if(seen.has(i))continue;seen.add(i);const {a:c,b:d}=edges[i];if(Math.max(a.x,b.x)<Math.min(c.x,d.x)||Math.max(c.x,d.x)<Math.min(a.x,b.x)||Math.max(a.y,b.y)<Math.min(c.y,d.y)||Math.max(c.y,d.y)<Math.min(a.y,b.y))continue;if(cross(a,b,c)*cross(a,b,d)<=1e-16&&cross(c,d,a)*cross(c,d,b)<=1e-16)return false;}
  const p={x:(a.x+b.x)/2,y:(a.y+b.y)/2};let hit=false;for(const {a:c,b:d}of edges)if((c.y>p.y)!==(d.y>p.y)&&p.x<(d.x-c.x)*(p.y-c.y)/(d.y-c.y)+c.x)hit=!hit;
  return outside?!hit:hit;
 };
}
export function simplifyMoves(moves,operations,permitted){
 const result=[];
 for(let i=0;i<moves.length;){
  const first=moves[i];if(first.laser||first.rapid||first.arc||Math.abs(first.from.z-first.to.z)>1e-7){result.push(first);i++;continue;}
  let end=i+1;const points=[first.from,first.to];
  while(end<moves.length&&end-i<2048){
   const m=moves[end],a=points.at(-2),b=points.at(-1),c=m.to;
   if(m.laser||m.rapid||m.arc||m.op!==first.op||m.feed!==first.feed||Math.abs(c.z-first.to.z)>1e-7||Math.abs(m.from.z-first.to.z)>1e-7)break;
   const turn=Math.atan2((b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x),(b.x-a.x)*(c.x-b.x)+(b.y-a.y)*(c.y-b.y));
   if(Math.abs(turn)>Math.PI/6)break;points.push(c);end++;
  }
  const tolerance=operations[first.op].config.tolerance,keep=new Set([0,points.length-1]),stack=[[0,points.length-1]];
  while(stack.length){const [a,b]=stack.pop();if(b-a<2)continue;const p=points[a],q=points[b],dx=q.x-p.x,dy=q.y-p.y,den=dx*dx+dy*dy;let max=-1,index=a+1;
   for(let j=a+1;j<b;j++){const r=points[j],t=den?Math.max(0,Math.min(1,((r.x-p.x)*dx+(r.y-p.y)*dy)/den)):0,d=Math.hypot(r.x-p.x-t*dx,r.y-p.y-t*dy);if(d>max){max=d;index=j;}}
   if(max<=tolerance&&den>1e-12&&permitted(first.op,p,q))continue;
   if(max<=tolerance)index=(a+b)>>1;keep.add(index);stack.push([a,index],[index,b]);
  }
  const indices=[...keep].sort((a,b)=>a-b);for(let j=1;j<indices.length;j++)result.push({...first,from:points[indices[j-1]],to:points[indices[j]]});i=end;
 }return result;
}
