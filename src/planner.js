import { vc2MedialAxisStrokes, vc2DistPtSeg } from './vcarve.js';
import { machineConfig, MACHINE, stockValid } from './config.js';
import {planTabsForPath,buildTabbedPath} from './tabs.js';
const S=10000, EPS=1e-6;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const area=p=>p.reduce((a,v,i)=>{const q=p[(i+1)%p.length];return a+v.x*q.y-q.x*v.y;},0)/2;
export function inside(p,loops){let hit=false;for(const L of loops)for(let i=0,j=L.length-1;i<L.length;j=i++){
  const a=L[i],b=L[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;
}return hit;}
const ints=loops=>loops.map(L=>L.map(p=>({X:Math.round(p.x*S),Y:Math.round(p.y*S)})));
const floats=loops=>loops.map(L=>L.map(p=>({x:p.X/S,y:p.Y/S})));
export function region(loops){
 const C=globalThis.ClipperLib,c=new C.Clipper(),out=[];
 c.AddPaths(ints(loops),C.PolyType.ptSubject,true);
 c.Execute(C.ClipType.ctUnion,out,C.PolyFillType.pftEvenOdd,C.PolyFillType.pftEvenOdd);
 return floats(out);
}
export function offset(loops,delta){
 if(!loops.length)return [];
 const C=globalThis.ClipperLib,c=new C.ClipperOffset(2,0.01*S),out=[];
 c.AddPaths(ints(loops),C.JoinType.jtRound,C.EndType.etClosedPolygon);c.Execute(out,delta*S);return floats(out);
}
export function nearest(strokes,start={x:0,y:0},preserveOrder=false){
 const todo=strokes.map(s=>({...s,points:s.points.slice()})),out=[];let at=start;
 while(todo.length){let best=Infinity,bi=0,bj=0,rev=false;
  for(let i=0;i<(preserveOrder?1:todo.length);i++){
   const s=todo[i],p=s.points;
   const candidates=s.closed?p.map((_,j)=>j):[0,p.length-1];
   for(const j of candidates){const d=dist(at,p[j]);if(d<best){best=d;bi=i;bj=j;rev=!s.closed&&j>0;}}
  }
  const s=todo.splice(bi,1)[0];if(s.closed)s.points=s.points.slice(bj).concat(s.points.slice(0,bj));else if(rev)s.points.reverse();
  if(s.closed)s.points.push({...s.points[0]});out.push(s);at=s.points.at(-1);
 }return out;
}
// Clip scanlines against the already compensated region. Each disconnected interval retracts.
export function raster(working,step,axis='x'){
 const swap=p=>axis==='y'?{x:p.y,y:p.x}:p,L=working.map(p=>p.map(swap));
 const ys=L.flat().map(p=>p.y);if(!ys.length)return [];
 const min=Math.min(...ys),max=Math.max(...ys),out=[];let row=0;
 const n=Math.max(1,Math.ceil((max-min)/step));
 if(n>20000)throw Error('槽加工掃描線過多，請增加刀徑或步距。');
 for(let k=0;k<n;k++){
  const y=min+(k+0.5)*(max-min)/n,xs=[];
  for(const p of L)for(let i=0,j=p.length-1;i<p.length;j=i++){
   const a=p[j],b=p[i];if((a.y>y)!==(b.y>y))xs.push(a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y));
  }
  xs.sort((a,b)=>a-b);const intervals=[];
  for(let i=0;i+1<xs.length;i+=2)if(xs[i+1]-xs[i]>EPS){let p=[{x:xs[i],y},{x:xs[i+1],y}];if(row%2)p.reverse();intervals.push({points:p.map(swap),closed:false});}
  if(row%2)intervals.reverse();out.push(...intervals);row++;
 }
 return out;
}
export function pocket(loops,cfg){
 const work=offset(loops,-cfg.diameter/2);if(!work.length)return [];
 let rough=[];
 if(cfg.strategy==='offset'){
  let ring=work;const step=cfg.diameter*cfg.stepover/100;
  for(let i=0;ring.length;i++){
   if(i>5000)throw Error('等距刀路過多，請增加步距。');
   rough.push(...ring.map(points=>({points,closed:true})));ring=offset(ring,-step);
  }
 }else{
  // Keep roughing endpoints 2 microns inside walls so on-boundary links have unambiguous clipping.
  const roughArea=offset(work,-0.002),a=raster(roughArea,cfg.diameter*cfg.stepover/100,'x'),b=raster(roughArea,cfg.diameter*cfg.stepover/100,'y');
  rough=a.length<=b.length?a:b;
 }
 // Link roughing and finishing at cutting depth within each connected region.
 return joinClearing([...nearest(rough),...nearest(work.map(points=>({points,closed:true})))],work);
}
// Visibility routing stays inside the compensated domain, including around islands.
// A separate connected region remains a separate stroke and retracts safely.
function joinClearing(strokes,work){
 const out=[],C=globalThis.ClipperLib,clipPaths=ints(offset(work,0.0001)),vertices=work.flat(),cache=new Map();
 const outer=work.filter(p=>area(p)>0).sort((a,b)=>Math.abs(area(a))-Math.abs(area(b))),outerInts=ints(outer),groups=new Map();
 for(const stroke of strokes){const p=stroke.points[0],point={X:Math.round(p.x*S),Y:Math.round(p.y*S)},component=outerInts.findIndex(loop=>C.Clipper.PointInPolygon(point,loop)!==0);if(!groups.has(component))groups.set(component,[]);groups.get(component).push(stroke);}
 function visible(a,b){const length=dist(a,b);if(length<0.0002)return true;
  const clip=new C.Clipper(),tree=new C.PolyTree();clip.AddPath(ints([[a,b]])[0],C.PolyType.ptSubject,false);clip.AddPaths(clipPaths,C.PolyType.ptClip,true);
  clip.Execute(C.ClipType.ctIntersection,tree,C.PolyFillType.pftNonZero,C.PolyFillType.pftNonZero);
  let clipped=0;for(const L of floats(C.Clipper.OpenPathsFromPolyTree(tree)))for(let i=1;i<L.length;i++)clipped+=dist(L[i-1],L[i]);
  return clipped>=length-0.0002;
 }
 function route(a,b){if(visible(a,b))return [b];
  const nodes=[...vertices,a,b],start=nodes.length-2,end=start+1,g=new Float64Array(nodes.length).fill(Infinity),prev=new Int32Array(nodes.length).fill(-1),done=new Uint8Array(nodes.length);g[start]=0;
  for(let k=0;k<nodes.length;k++){
   let best=-1,score=Infinity;for(let i=0;i<nodes.length;i++){const f=g[i]+dist(nodes[i],b);if(!done[i]&&f<score){best=i;score=f;}}
   if(best<0)return null;if(best===end){const result=[];for(let i=end;i!==start;i=prev[i])result.push(nodes[i]);return result.reverse();}done[best]=1;
   for(let j=0;j<nodes.length;j++){if(done[j]||j===best)continue;const next=g[best]+dist(nodes[best],nodes[j]);if(next>=g[j])continue;
    const key=best<j?best+':'+j:j+':'+best,isStatic=best<vertices.length&&j<vertices.length;
    let safe=isStatic?cache.get(key):undefined;if(safe===undefined){safe=visible(nodes[best],nodes[j]);if(isStatic)cache.set(key,safe);}if(safe){g[j]=next;prev[j]=best;}
   }
  }return null;
 }
 for(const group of groups.values())for(const [index,s]of group.entries()){const pts=s.closed&&dist(s.points[0],s.points.at(-1))>EPS?[...s.points,s.points[0]]:s.points,prev=index?out.at(-1):null,link=prev?route(prev.points.at(-1),pts[0]):null;
  if(link){prev.points.push(...link,...pts.slice(1));prev.closed=false;}else out.push({points:pts.slice(),closed:false});
 }
 // Return to the entry inside the cleared region for the next depth layer.
 for(const stroke of out){const back=route(stroke.points.at(-1),stroke.points[0]);if(back){stroke.points.push(...back);stroke.closed=true;}}
 return out;
}
function boundaryDistance(p,loops){let d=Infinity;for(const L of loops)for(let i=0;i<L.length;i++){
 const a=L[i],b=L[(i+1)%L.length];d=Math.min(d,vc2DistPtSeg(p.x,p.y,a.x,a.y,b.x,b.y));
}return d;}
export function vcarve(loops,cfg){
 const tan=Math.tan(cfg.angle*Math.PI/360),reach=Math.min(cfg.diameter/2,cfg.depth*tan),depth=reach/tan;
 const perimeter=loops.reduce((s,L)=>s+L.reduce((n,p,i)=>n+dist(p,L[(i+1)%L.length]),0),0);
 const h=Math.max(cfg.tolerance,0.15,perimeter/18000);
 const raw=vc2MedialAxisStrokes(loops,{h,theta:24*Math.PI/180,zOf:r=>-Math.min(depth,r/tan),pruneLen:0,fair:0,cornerTurn:70*Math.PI/180,sagitta:0,simplifyTol:Math.min(cfg.tolerance/4,0.025)});
 // Recheck the swept cone against original, unsmoothed edges; never infer depth from interpolated radii.
 const strokes=[];for(const path of raw){let run=[];for(let i=0;i<path.length-1;i++){
  const a=path[i],b=path[i+1],n=Math.max(1,Math.ceil(dist(a,b)/Math.max(0.1,cfg.tolerance)));
  for(let k=0;k<=n;k++){const p={x:a.x+(b.x-a.x)*k/n,y:a.y+(b.y-a.y)*k/n};
   if(!inside(p,loops)){if(run.length>1)strokes.push({points:run,closed:false});run=[];continue;}
   p.z=-Math.min(depth,Math.max(0,boundaryDistance(p,loops)-0.005)/tan);run.push(p);
  }
 }if(run.length>1)strokes.push({points:run,closed:false});}
 // Broad regions need clearing at the capped cone depth as well as the medial spine.
 const wide=offset(loops,-reach);
 const clearing=wide.length?pocket(loops,{...cfg,diameter:reach*2,stepover:cfg.stepover}).map(s=>({...s,points:s.points.map(p=>({...p,z:-depth}))})):[];
 return [...clearing,...nearest(strokes)];
}
export function validateStock(stock){if(!stockValid(stock))throw Error('invalidStock');}
function validateConfig(c,stock){
 const limits={diameter:[0.1,100],depth:[0.01,stock.thickness],stepdown:[0.01,100],stepover:[5,90],feed:[1,30000],angle:[10,170],tolerance:[0.03,2]};
 for(const [key,[min,max]] of Object.entries(limits))if(!Number.isFinite(c[key])||c[key]<min||c[key]>max)throw Error(`加工參數 ${key} 必須介於 ${min} 與 ${max}。`);
 if(!['outer','inner','pocket','vcarve','engrave'].includes(c.mode))throw Error('未知加工方式。');
 if(!['raster','offset'].includes(c.strategy))throw Error('未知槽加工策略。');
 if(c.useTabs&&['outer','inner'].includes(c.mode)&&(!Number.isFinite(c.tabWidth)||c.tabWidth<3||c.tabWidth>8||!Number.isFinite(c.tabHeight)||c.tabHeight<2||c.tabHeight>6))throw Error('invalidTabs');
}
export function planProject(project){
 validateStock(project.stock);const operations=[],warnings=[];let totalPoints=0;
 for(const item of project.items.filter(i=>i.enabled!==false)){
  const c=machineConfig(item.config);validateConfig(c,project.stock);const closed=[],open=[];
  for(const shape of item.paths){if(shape.points.length<2)continue;
   for(const p of shape.points){if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>10000||Math.abs(p.y)>10000)throw Error('圖形座標無效。');}
   (shape.closed?closed:open).push(shape.points);
  }
  const loops=region(closed);let strokes=[];
  if(c.mode==='pocket')strokes=pocket(loops,c);
  else if(c.mode==='vcarve')strokes=vcarve(loops,c);
  else if(c.mode==='engrave')strokes=nearest([...loops.map(points=>({points,closed:true})),...open.map(points=>({points,closed:false}))]);
  else{
   const paths=offset(loops,(c.mode==='outer'?1:-1)*c.diameter/2);
   paths.sort((a,b)=>Math.abs(area(a))-Math.abs(area(b)));
   strokes=nearest(paths.map(points=>({points,closed:true})),{x:0,y:0},true);
  }
  const tabs=[];
  if(c.useTabs&&['outer','inner'].includes(c.mode)){
   strokes=strokes.map(s=>{
    // The requested bridge width is the remaining material width. Allow for the cutter's swept diameter.
    const tabPlan=planTabsForPath(s.points,c.tabWidth+c.diameter);
    tabs.push({count:tabPlan.spans.length,length:tabPlan.L,centers:tabPlan.spans.map(sp=>sp.center),warnings:tabPlan.warns});
    if(!tabPlan.spans.length){warnings.push(item.name+'：tabShort');return s;}
    if(tabPlan.warns.length)warnings.push(item.name+'：tabSpacing');
    if(c.tabHeight>=c.depth)warnings.push(item.name+'：tabHigh');
    const built=buildTabbedPath(s.points,tabPlan),top=Math.min(0,-c.depth+c.tabHeight);
    return {...s,points:built.pts.map((p,i)=>({...p,z:built.flags[i]?top:-c.depth}))};
   });
  }
  if(open.length&&c.mode!=='engrave')warnings.push(`${item.name}：開放路徑未用於區域加工，請改用沿線雕刻。`);
  if(!strokes.length)throw Error(`${item.name} 沒有可加工的路徑。請檢查封閉輪廓與刀徑。`);
  if(c.mode==='vcarve'&&c.depth*Math.tan(c.angle*Math.PI/360)>c.diameter/2)warnings.push(`${item.name}：V 刀深度已限制在刀徑與角度可達範圍。`);
  for(const s of strokes)for(const p of s.points){totalPoints++;if(totalPoints>500000)throw Error('路徑超過 50 萬點，請降低匯入精度或增加步距。');
   if(p.x-c.diameter/2<-project.stock.width/2-1e-5||p.y-c.diameter/2<-project.stock.height/2-1e-5||p.x+c.diameter/2>project.stock.width/2+1e-5||p.y+c.diameter/2>project.stock.height/2+1e-5){throw Error(`${item.name} 的刀具掃掠範圍超出板材，請調整位置或板材尺寸。`);}}
  operations.push({id:item.id,name:item.name,config:c,strokes,tabs});
 }
 if(!operations.length)throw Error('請先加入要加工的物件。');
 // Clear/engrave first, internal profiles next, outer release cuts last.
 const rank={pocket:0,vcarve:0,engrave:0,inner:1,outer:2};operations.sort((a,b)=>rank[a.config.mode]-rank[b.config.mode]);
 const moves=[];let at={x:0,y:0,z:MACHINE.safeZ},cutLength=0,rapidLength=0,seconds=0;
 function move(p,rapid,feed,op){const d=Math.hypot(p.x-at.x,p.y-at.y,p.z-at.z);if(d<EPS)return;
  moves.push({from:at,to:p,rapid,feed,op});if(rapid)rapidLength+=d;else cutLength+=d;seconds+=d/(rapid?3000:feed)*60;at=p;}
 for(let oi=0;oi<operations.length;oi++){
  const op=operations[oi],c=op.config;let maxDepth=0;for(const s of op.strokes)for(const p of s.points)maxDepth=Math.max(maxDepth,Math.abs(p.z??-c.depth));maxDepth ||= c.depth;
  const passes=Math.ceil(maxDepth/c.stepdown);if(passes>2000)throw Error('分層次數過多，請增加每層深度。');
  function* jobs(){if(c.mode==='pocket'){for(const s of op.strokes)for(let layer=1;layer<=passes;layer++)yield {s,layer};}else{for(let layer=1;layer<=passes;layer++)for(const s of op.strokes)yield {s,layer};}}
  let previousStroke=null,previousLayer=0;
  for(const {s,layer}of jobs()){
   const level=Math.min(maxDepth,layer*c.stepdown);
    // nearest() already closes paths; raw clearing loops are explicitly closed here.
    const pts=s.closed&&dist(s.points[0],s.points.at(-1))>EPS?[...s.points,s.points[0]]:s.points;
    if(!pts.some(p=>Math.abs(p.z??-c.depth)>Math.max(0,level-c.stepdown)+EPS))continue;
    const first=pts[0],continuous=c.mode==='pocket'&&s===previousStroke&&layer===previousLayer+1&&dist(at,first)<EPS&&at.z<0;
    if(!continuous){move({...at,z:c.safeZ},true,0,oi);move({x:first.x,y:first.y,z:c.safeZ},true,0,oi);}
    move({x:first.x,y:first.y,z:Math.max(first.z??-c.depth,-level)},false,c.plunge,oi);
    for(const p of pts.slice(1)){const z=Math.max(p.z??-c.depth,-level),plunge=Math.hypot(p.x-at.x,p.y-at.y)<EPS&&z<at.z;move({x:p.x,y:p.y,z},false,plunge?MACHINE.plunge:c.feed,oi);}
    previousStroke=s;previousLayer=layer;
  }
  move({...at,z:c.safeZ},true,0,oi);
 }
 return {stock:project.stock,operations,moves,warnings,stats:{cutLength,rapidLength,seconds,points:totalPoints}};
}
export function gcode(plan){
 const f=n=>Number(n.toFixed(4)).toString(),lines=['(GORDIX Studio2 | mm | XY origin stock center | Z0 stock top; cutting Z negative)','G21','G90','G17','G94','M5'];let op=-1,position={x:null,y:null,z:null},feed=null;
 for(const m of plan.moves){if(m.op!==op){const previous=op>=0?plan.operations[op].config:null;op=m.op;const c=plan.operations[op].config;lines.push('M5',`(Operation ${op+1}: ${c.mode}; tool diameter ${f(c.diameter)} mm)`,`G0 Z${f(c.safeZ)}`);
   if(previous&&((previous.toolId&&c.toolId&&previous.toolId!==c.toolId)||previous.diameter!==c.diameter||(previous.mode==='vcarve')!==(c.mode==='vcarve')||(c.mode==='vcarve'&&previous.angle!==c.angle)))lines.push('(Change tool and re-zero Z before resume)','M0');
   lines.push('M3');position={x:null,y:null,z:f(c.safeZ)};feed=null;}
  const words=[];for(const axis of ['x','y','z']){const value=f(m.to[axis]);if(position[axis]!==value){words.push(axis.toUpperCase()+value);position[axis]=value;}}
  if(!words.length)continue;
  if(!m.rapid&&feed!==f(m.feed)){feed=f(m.feed);words.push('F'+feed);}
  lines.push(`${m.rapid?'G0':'G1'} ${words.join(' ')}`);
 }lines.push('M5','M2');return lines.join('\n')+'\n';
}
