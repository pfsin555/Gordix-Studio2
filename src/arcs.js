// Fit the compensated XY toolpath, never the untransformed source artwork.
// I/J centers are incremental. Fit against original samples, including the
// two-decimal center/end-point quantization, with total deviation below 0.1 mm.
const EPS=1e-7,TAU=2*Math.PI,fitSamples=new WeakMap();
const round=n=>Number(n.toFixed(2));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function circle(a,b,c){
 const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y,d=2*(bx*cy-by*cx);
 if(Math.abs(d)<1e-10)return null;
 const u=bx*bx+by*by,v=cx*cx+cy*cy,center={x:a.x+(cy*u-by*v)/d,y:a.y+(bx*v-cx*u)/d};
 return {...center,r:distance(center,a)};
}
export function circularContour(points){
 const p=points.length>1&&distance(points[0],points.at(-1))<EPS?points.slice(0,-1):points;
 if(p.length<8)return null;
 const c=circle(p[0],p[Math.floor(p.length/3)],p[Math.floor(p.length*2/3)]);
 if(!c||p.some(q=>Math.abs(distance(q,c)-c.r)>0.001))return null;
 let sum=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],angle=Math.atan2((a.x-c.x)*(b.y-c.y)-(a.y-c.y)*(b.x-c.x),(a.x-c.x)*(b.x-c.x)+(a.y-c.y)*(b.y-c.y));if(Math.abs(angle)>Math.PI/3)return null;sum+=angle;}
 return Math.abs(Math.abs(sum)-2*Math.PI)<1e-4?c:null;
}
function candidate(points,sign){
 const closed=distance(points[0],points.at(-1))<EPS;
 const c=closed?circle(points[0],points[Math.floor(points.length/3)],points[Math.floor(points.length*2/3)]):circle(points[0],points[Math.floor(points.length/2)],points.at(-1));
 if(!c||!Number.isFinite(c.r)||c.r<0.05||c.r>100000)return null;
 let sweep=0,error=0,sagitta=0;
 for(let i=0;i<points.length;i++){
  error=Math.max(error,Math.abs(distance(points[i],c)-c.r));if(error>0.085)return null;
  if(!i)continue;
  const a=points[i-1],b=points[i],cross=(a.x-c.x)*(b.y-c.y)-(a.y-c.y)*(b.x-c.x),dot=(a.x-c.x)*(b.x-c.x)+(a.y-c.y)*(b.y-c.y),angle=Math.atan2(cross,dot)*sign;
  if(angle<=0||angle>Math.PI/6)return null;sweep+=angle;
  sagitta=Math.max(sagitta,c.r*(1-Math.cos(angle/2)));
 }
 if(sweep<0.05||sweep>TAU+1e-6)return null;
 // Polygonal approximations of exact circles may have long chords (large SVGs).
 // Reconstruct these circles; other curves must also stay within the chord tolerance.
 const exactCircle=points.length>=49&&error<=0.00015;
 if(!exactCircle&&error+sagitta>0.085)return null;
 const start={x:round(points[0].x),y:round(points[0].y)},end={x:round(points.at(-1).x),y:round(points.at(-1).y)};
 if(!closed&&distance(start,end)<EPS)return null;
 let best=null;
 for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
  const center={x:start.x+round(round(c.x-start.x)+di*0.01),y:start.y+round(round(c.y-start.y)+dj*0.01)},r=distance(start,center),mismatch=Math.abs(r-distance(end,center));
  // Avoid controller radius errors after reducing I/J and endpoints to 0.01 mm.
  if(mismatch>0.0005)continue;
  let deviation=0;for(const p of points)deviation=Math.max(deviation,Math.abs(distance(p,center)-r));
  const maxError=deviation+(exactCircle?0:sagitta)+0.0071;
  if(maxError>=0.1)continue;
  if(!best||maxError<best.maxError)best={center,clockwise:sign<0,sweep:sweep*sign,maxError};
 }
 return best;
}
export function fitArcs(moves){
 const out=[];
 for(let i=0;i<moves.length;){
  const first=moves[i];let end=i+1,sign=0,points=[first.from,first.to];
  if(!first.laser&&!first.rapid&&!first.arc&&Math.abs(first.to.z-first.from.z)<EPS&&distance(first.from,first.to)>EPS){
   for(;end<Math.min(moves.length,i+2048);end++){
    const m=moves[end],a=points.at(-2),b=points.at(-1),c=m.to;
    if(m.laser||m.rapid||m.arc||m.op!==first.op||m.feed!==first.feed||distance(b,m.from)>EPS||Math.abs(m.from.z-first.from.z)>EPS||Math.abs(c.z-first.from.z)>EPS||distance(b,c)<EPS)break;
    const ux=b.x-a.x,uy=b.y-a.y,vx=c.x-b.x,vy=c.y-b.y,turn=Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy);
    if(Math.abs(turn)<1e-6||Math.abs(turn)>Math.PI/9||(sign&&Math.sign(turn)!==sign))break;
    sign=Math.sign(turn);points.push(c);
   }
  }
  let best=null,count=0;
  if(points.length>=5&&sign){
   const sizes=[];for(let n=5;n<points.length;n=2*n-1)sizes.push(n);sizes.push(points.length);
   for(const n of sizes){const arc=candidate(points.slice(0,n),sign);if(arc){best=arc;count=n-1;}}
   // Extend the best prefix while keeping turns, depth, feed and error intact.
   if(best){let lo=count+1,hi=points.length-1;while(lo<=hi){const mid=(lo+hi)>>1,arc=candidate(points.slice(0,mid+1),sign);if(arc){best=arc;count=mid;lo=mid+1;}else hi=mid-1;}}
  }
  if(best){fitSamples.set(best,points.slice(0,count+1));out.push({...first,to:moves[i+count-1].to,arc:best});i+=count;}else{out.push(first);i++;}
 }
 const merged=[];for(const m of out){const prev=merged.at(-1),a=prev?.arc,b=m.arc;
  if(a&&b&&prev.op===m.op&&prev.feed===m.feed&&Math.abs(prev.to.z-m.to.z)<EPS&&a.clockwise===b.clockwise&&Math.abs(a.sweep+b.sweep)<=TAU+1e-6&&fitSamples.has(a)&&fitSamples.has(b)){
   const points=[...fitSamples.get(a),...fitSamples.get(b).slice(1)],arc=candidate(points,a.clockwise?-1:1);
   if(arc){fitSamples.set(arc,points);merged[merged.length-1]={...prev,to:m.to,arc};continue;}
  }merged.push(m);
 }return merged;
}
export function moveLength(m){return m.arc?distance(m.from,m.arc.center)*Math.abs(m.arc.sweep):Math.hypot(m.to.x-m.from.x,m.to.y-m.from.y,m.to.z-m.from.z);}
export function linearMoves(moves,tolerance=0.005){
 const out=[];for(const m of moves){if(!m.arc){out.push(m);continue;}
  const c=m.arc.center,r=distance(m.from,c),start=Math.atan2(m.from.y-c.y,m.from.x-c.x),step=2*Math.acos(Math.max(-1,1-tolerance/r)),n=Math.max(2,Math.ceil(Math.abs(m.arc.sweep)/Math.min(Math.PI/18,step||Math.PI/18)));let from=m.from;
  for(let k=1;k<=n;k++){const angle=start+m.arc.sweep*k/n,to=k===n?m.to:{x:c.x+r*Math.cos(angle),y:c.y+r*Math.sin(angle),z:m.to.z};out.push({...m,arc:undefined,from,to});from=to;}
 }return out;
}
