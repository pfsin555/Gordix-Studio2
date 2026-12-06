import {visitOrder} from './travel-order.js';
import {containsPoint} from './laser-fill.js';
const origin={x:0,y:0},dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function endpoints(op){
 const first=op.strokes[0].points[0];let last=op.strokes.at(-1);
 if(!['laser','pocket'].includes(op.config.mode)){let depth=0;for(const s of op.strokes)for(const p of s.points)depth=Math.max(depth,Math.abs(p.z??-op.config.depth));const threshold=Math.max(0,depth-op.config.stepdown);last=op.strokes.filter(s=>s.points.some(p=>Math.abs(p.z??-op.config.depth)>threshold+1e-6)).at(-1)||last;}
 return {entry:first,end:last.closed?last.points[0]:last.points.at(-1)};
}
export function orderMachiningOperations(operations,toolKey,split=false){
 if(split||operations.length<2)return operations.slice();const ends=new Map(operations.map(o=>[o,endpoints(o)])),boxes=new Map();
 const box=o=>{if(boxes.has(o))return boxes.get(o);let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity;for(const L of o.previewRegion||[])for(const p of L){x=Math.min(x,p.x);y=Math.min(y,p.y);X=Math.max(X,p.x);Y=Math.max(Y,p.y);}const b={x,y,X,Y,area:(X-x)*(Y-y)};boxes.set(o,b);return b;};
 const before=(a,b)=>{if(a.config.mode!=='outer'||b.config.mode!=='outer')return false;const A=box(a),B=box(b);return A.area<B.area-1e-6&&A.x>=B.x&&A.y>=B.y&&A.X<=B.X&&A.Y<=B.Y&&(b.previewRegion||[]).some(L=>(a.previewRegion||[]).some(inner=>inner.length&&containsPoint(inner[0],L)));};
 const cost=list=>{let at=origin,total=0;for(let i=0;i<list.length;i++){const o=list[i],p=ends.get(o);total+=dist(at,p.entry);at=p.end;if(i===list.length-1||toolKey(o.config)!==toolKey(list[i+1].config)){total+=dist(at,origin);at=origin;}}return total;};
 const valid=list=>list.every((a,i)=>list.slice(0,i).every(b=>!before(a,b))),out=[];let at=origin;
 for(let start=0;start<operations.length;){let end=start+1;while(end<operations.length&&operations[end].config.mode===operations[start].config.mode&&toolKey(operations[end].config)===toolKey(operations[start].config))end++;
  const sameNext=end<operations.length&&toolKey(operations[end-1].config)===toolKey(operations[end].config),finish=sameNext?ends.get(operations[end]).entry:origin,ordered=visitOrder(operations.slice(start,end),at,o=>ends.get(o).entry,o=>ends.get(o).end,before,finish);out.push(...ordered);at=sameNext?ends.get(ordered.at(-1)).end:origin;start=end;
 }
 return !valid(operations)||cost(out)<cost(operations)-1e-8?out:operations.slice();
}
