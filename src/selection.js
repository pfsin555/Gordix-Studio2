import {worldPaths} from './importers.js';
export function selectionRect(a,b){return {minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minY:Math.min(a.y,b.y),maxY:Math.max(a.y,b.y)};}
export function itemsInRect(items,rect){
 const inBox=p=>p.x>=rect.minX&&p.x<=rect.maxX&&p.y>=rect.minY&&p.y<=rect.maxY;
 const crosses=(a,b)=>{let lo=0,hi=1;for(const [p,q]of [[-(b.x-a.x),a.x-rect.minX],[b.x-a.x,rect.maxX-a.x],[-(b.y-a.y),a.y-rect.minY],[b.y-a.y,rect.maxY-a.y]]){if(Math.abs(p)<1e-12){if(q<0)return false;}else{const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return false;}}return true;};
 return items.filter(item=>{const paths=worldPaths(item);let contains=false;const p={x:(rect.minX+rect.maxX)/2,y:(rect.minY+rect.maxY)/2};
  for(const path of paths){if(path.points.some(inBox))return true;for(let i=1;i<path.points.length;i++)if(crosses(path.points[i-1],path.points[i]))return true;if(path.closed){if(crosses(path.points.at(-1),path.points[0]))return true;const loop=path.points;for(let i=0,j=loop.length-1;i<loop.length;j=i++){const a=loop[i],b=loop[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)contains=!contains;}}}
  return contains;
 }).map(item=>item.id);
}
