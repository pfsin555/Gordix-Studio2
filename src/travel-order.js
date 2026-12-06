const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
// Optimize visits with fixed entry/exit points and explicit precedence. Small
// batches use subset DP; larger batches use nearest visits and bounded 2-opt.
export function visitOrder(values,start,entry,end,precedes=()=>false,finish=null){
 if(values.length<2)return values.slice();const n=values.length,parents=values.map((v,i)=>values.flatMap((other,j)=>j!==i&&precedes(other,v)?[j]:[]));
 const valid=order=>{const seen=new Set();for(const i of order){if(parents[i].some(p=>!seen.has(p)))return false;seen.add(i);}return true;};
 const cost=order=>{let at=start,total=0;for(const i of order){total+=dist(at,entry(values[i]));at=end(values[i]);}return total+(finish?dist(at,finish):0);};
 const baseline=values.map((_,i)=>i);let best=baseline,bestCost=valid(baseline)?cost(baseline):Infinity;
 if(n<=10){const size=1<<n,dp=new Float64Array(size*n).fill(Infinity),back=new Int16Array(size*n).fill(-1),masks=parents.map(p=>p.reduce((mask,i)=>mask|(1<<i),0));
  for(let i=0;i<n;i++)if(!masks[i])dp[(1<<i)*n+i]=dist(start,entry(values[i]));
  for(let mask=1;mask<size;mask++)for(let i=0;i<n;i++){const value=dp[mask*n+i];if(!Number.isFinite(value))continue;for(let j=0;j<n;j++){const bit=1<<j;if(mask&bit||(masks[j]&mask)!==masks[j])continue;const next=(mask|bit)*n+j,d=value+dist(end(values[i]),entry(values[j]));if(d<dp[next]-1e-9){dp[next]=d;back[next]=i;}}}
  for(let last=0;last<n;last++){const total=dp[(size-1)*n+last]+(finish?dist(end(values[last]),finish):0);if(total<bestCost-1e-8){let mask=size-1,index=last,order=[];while(index>=0){order.push(index);const previous=back[mask*n+index];mask^=1<<index;index=previous;}best=order.reverse();bestCost=total;}}
 }else{
  const seen=new Set(),order=[];let at=start;while(order.length<n){let next=-1,score=Infinity;for(let i=0;i<n;i++)if(!seen.has(i)&&parents[i].every(p=>seen.has(p))){const d=dist(at,entry(values[i]));if(d<score){score=d;next=i;}}if(next<0)break;order.push(next);seen.add(next);at=end(values[next]);}
  if(order.length===n){let current=order,currentCost=cost(current);if(currentCost<bestCost){best=current;bestCost=currentCost;}if(n<=80)for(let pass=0;pass<2;pass++){let changed=false;for(let a=0;a<n-1;a++)for(let b=a+1;b<n;b++){const candidate=current.slice(0,a).concat(current.slice(a,b+1).reverse(),current.slice(b+1));if(!valid(candidate))continue;const d=cost(candidate);if(d<currentCost-1e-8){current=candidate;currentCost=d;changed=true;}}if(currentCost<bestCost){best=current;bestCost=currentCost;}if(!changed)break;}}
 }
 return best.map(i=>values[i]);
}
export function pathTravel(strokes,start={x:0,y:0},finish=null){let length=0,at=start;for(const s of strokes){if(!s.points.length)continue;length+=dist(at,s.points[0]);at=s.closed?s.points[0]:s.points.at(-1);}return length+(finish?dist(at,finish):0);}
export function reverseLaserStroke(stroke){const p=stroke.points,points=p.slice().reverse().map((v,i)=>({...v,power:i?p[p.length-i].power:0}));return {...stroke,points};}
export function closestOutline(stroke,at){const p=stroke.points.slice();if(p.length<2)return stroke;if(!stroke.closed)return dist(at,p.at(-1))<dist(at,p[0])-1e-8?reverseLaserStroke(stroke):stroke;if(dist(p[0],p.at(-1))<1e-8)p.pop();let best=Infinity,index=0,fraction=0;
 for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy,t=den?Math.max(0,Math.min(1,((at.x-a.x)*dx+(at.y-a.y)*dy)/den)):0,d=Math.hypot(at.x-a.x-dx*t,at.y-a.y-dy*t);if(d<best){best=d;index=i;fraction=t;}}
 if(fraction>1-1e-8){index=(index+1)%p.length;fraction=0;}if(fraction<1e-8)return {...stroke,points:p.slice(index).concat(p.slice(0,index))};const a=p[index],b=p[(index+1)%p.length],entry={...a,x:a.x+(b.x-a.x)*fraction,y:a.y+(b.y-a.y)*fraction};return {...stroke,points:[entry,...p.slice(index+1),...p.slice(0,index+1)]};
}
