import {orderMachiningOperations} from './operation-travel.js';
import {validLaserSettings,validateLaserRegions} from './laser-fill.js';
import {vRegion} from './v-region.js';
import {laserStrokes} from './laser.js';
import {pocketRouter} from './pocket-routing.js';
import { vc2MedialAxisStrokes, vc2DistPtSeg } from './vcarve.js';
import { machineConfig, MACHINE, stockValid, rapidFeed } from './config.js';
import {planTabsForPath,buildTabbedPath} from './tabs.js';
import {fitArcs,moveLength,circularContour} from './arcs.js';
import {simplifyMoves,containmentGate} from './path-tolerance.js';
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
export function nearest(strokes,start={x:0,y:0},preserveOrder=false,snapCircles=false){
 const todo=strokes.map(s=>({...s,points:s.points.slice(),circleEntry:snapCircles&&s.closed&&!!circularContour(s.points)})),pending=new Set(strokes.map(s=>s.orderId)),out=[];let at=start;
 while(todo.length){let best=Infinity,bi=0,bj=0,bt=0,rev=false;
  for(let i=0;i<(preserveOrder?1:todo.length);i++){
   const s=todo[i],p=s.points;
   if(s.parents?.some(id=>pending.has(id)))continue;
   for(let j=0;j<p.length;j++){
    if(!s.closed&&j!==0&&j!==p.length-1)continue;
    const a=p[j],b=s.closed?p[(j+1)%p.length]:a,dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy,t=den&&!s.circleEntry?Math.max(0,Math.min(1,((at.x-a.x)*dx+(at.y-a.y)*dy)/den)):0;
    const d=Math.hypot(at.x-a.x-t*dx,at.y-a.y-t*dy);if(d<best){best=d;bi=i;bj=j;bt=t;rev=!s.closed&&j>0;}
   }
  }
  const s=todo.splice(bi,1)[0];pending.delete(s.orderId);if(s.closed){
   const a=s.points[bj],b=s.points[(bj+1)%s.points.length];
   if(bt>EPS&&bt<1-EPS){const entry={x:a.x+(b.x-a.x)*bt,y:a.y+(b.y-a.y)*bt};if(a.z!==undefined&&b.z!==undefined)entry.z=a.z+(b.z-a.z)*bt;s.points=[entry,...s.points.slice(bj+1),...s.points.slice(0,bj+1)];}
   else {if(bt>=1-EPS)bj=(bj+1)%s.points.length;s.points=s.points.slice(bj).concat(s.points.slice(0,bj));}
  }else if(rev)s.points.reverse();
  if(s.closed)s.points.push({...s.points[0]});delete s.circleEntry;out.push(s);at=s.points.at(-1);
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
 const rough=[];let previous=[];
  let ring=work;const step=cfg.diameter*cfg.stepover/100;
  for(let i=0;ring.length;i++){
   if(i>5000)throw Error('等距刀路過多，請增加步距。');
   // M3 conventional pocketing: outer walls CW, retained islands CCW.
   // Keep successive offsets outside-in; choose the closest entry on each level.
   const level=ring.map((points,k)=>({points:points.slice().reverse(),closed:true,orderId:rough.length+k,parents:previous.filter(p=>Math.sign(area(p.points))===-Math.sign(area(points))&&(area(points)>0?inside(points[0],[p.points]):inside(p.points[0],[points]))).map(p=>p.orderId)}));
   rough.push(...level);previous=level;
   // Offset the original compensated boundary, avoiding accumulated rounding,
   // redundant micro-edges and repeated Boolean intersections on later rings.
   ring=offset(work,-(i+1)*step);
  }
 // Link roughing and finishing at cutting depth within each connected region.
 // The first offset already machines the finished wall; avoid repeating it.
 return joinClearing(nearest(rough,{x:0,y:0},false,cfg.useArcs),work);
}
// Visibility routing stays inside the compensated domain, including around islands.
// A separate connected region remains a separate stroke and retracts safely.
function joinClearing(strokes,work){
 const out=[],C=globalThis.ClipperLib,outer=work.filter(p=>area(p)>0).sort((a,b)=>Math.abs(area(a))-Math.abs(area(b))),outerInts=ints(outer),groups=new Map();
 const componentOf=p=>outerInts.findIndex(loop=>C.Clipper.PointInPolygon({X:Math.round(p.x*S),Y:Math.round(p.y*S)},loop)!==0);
 for(const stroke of strokes){const component=componentOf(stroke.points[0]);if(!groups.has(component))groups.set(component,[]);groups.get(component).push(stroke);}
 for(const [component,group]of groups){const domain=work.filter(loop=>componentOf(loop[0])===component),route=pocketRouter(domain,ints(offset(domain,0.0001))),runs=[];
  for(const s of group){const pts=s.closed&&dist(s.points[0],s.points.at(-1))>EPS?[...s.points,s.points[0]]:s.points,prev=runs.at(-1),link=prev?route(prev.points.at(-1),pts[0]):null;
   if(link){for(const p of link)prev.points.push(p);for(let i=1;i<pts.length;i++)prev.points.push(pts[i]);}else runs.push({points:pts.slice(),closed:false});
  }
  for(const stroke of runs){const back=route(stroke.points.at(-1),stroke.points[0]);if(back){for(const p of back)stroke.points.push(p);stroke.closed=true;}out.push(stroke);}
 }return out;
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
 if(c.mode==='laser'){try{validateLaserRegions(c.laserRegions);}catch{throw Error('invalidLaser');}if(!validLaserSettings(c)||!Number.isInteger(c.laserPower)||c.laserPower<10||c.laserPower>255||!Number.isFinite(c.laserFeed)||c.laserFeed<100||c.laserFeed>3000||!Number.isFinite(c.tolerance)||c.tolerance<0.1||c.tolerance>20)throw Error('invalidLaser');return;}
 const limits={diameter:[0.1,100],depth:[0.01,stock.thickness],stepdown:[0.01,100],stepover:[5,90],feed:[1,30000],angle:[10,170],tolerance:[0.1,20]};
 for(const [key,[min,max]] of Object.entries(limits))if(!Number.isFinite(c[key])||c[key]<min||c[key]>max)throw Error(`加工參數 ${key} 必須介於 ${min} 與 ${max}。`);
 if(c.mode==='vcarve'&&!['concave','convex'].includes(c.vPolarity))throw Error('invalidVPolarity');
 if(!['outer','inner','pocket','vcarve','engrave'].includes(c.mode))throw Error('未知加工方式。');
 if(!['raster','offset'].includes(c.strategy))throw Error('未知槽加工策略。');
 if(c.useTabs&&['outer','inner'].includes(c.mode)&&(!Number.isFinite(c.tabWidth)||c.tabWidth<3||c.tabWidth>8||!Number.isFinite(c.tabHeight)||c.tabHeight<2||c.tabHeight>6))throw Error('invalidTabs');
}
export function planProject(project,onProgress=()=>{},cache=null){
 validateStock(project.stock);const operations=[],warnings=[];let totalPoints=0;
 let completedItems=0;const activeItems=project.items.filter(i=>i.enabled!==false);onProgress(0);
 for(const item of activeItems){onProgress(0.6*completedItems++/Math.max(1,activeItems.length));
  const c=machineConfig({...item.config,useArcs:project.useArcs===true});validateConfig(c,project.stock);
  const cacheKey=JSON.stringify([project.stock,item,c]),cached=cache?.get(item.id);if(cached?.key===cacheKey){totalPoints+=cached.points;if(totalPoints>500000)throw Error('路徑超過 50 萬點，請降低匯入精度或增加步距。');operations.push(cached.operation);warnings.push(...cached.warnings);continue;}const pointStart=totalPoints,warningStart=warnings.length;const closed=[],open=[];
  for(const shape of item.paths){if(shape.points.length<2)continue;
   for(const p of shape.points){if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>10000||Math.abs(p.y)>10000)throw Error('圖形座標無效。');}
   (shape.closed?closed:open).push(shape.points);
  }
  let loops=region(closed);if(c.mode==='vcarve'){const selected=vRegion(closed,c.vPolarity,project.stock);loops=selected.loops;if(selected.large)warnings.push(item.name+'：vWideWarning');}const previewRegion=['engrave','laser'].includes(c.mode)?[]:loops;const drills=[];
  if(['inner','pocket','vcarve'].includes(c.mode)){
   const candidates=loops.filter(loop=>area(loop)>0).map(loop=>({loop,circle:circularContour(loop)}));
   for(const {loop,circle}of candidates)if(circle&&Math.abs(circle.r*2-c.diameter)<=0.2001&&!loops.some(other=>other!==loop&&inside(other[0],[loop]))){
    drills.push({points:[{x:circle.x,y:circle.y,z:-Math.min(c.depth,c.mode==='vcarve'?c.diameter/2/Math.tan(c.angle*Math.PI/360):c.depth)}],closed:false,drill:true});
    loops=loops.filter(p=>p!==loop);
   }
  }
  let strokes=[];
  if(c.mode==='laser')strokes=laserStrokes(item,c);
  else if(c.mode==='pocket')strokes=pocket(loops,c);
  else if(c.mode==='vcarve')strokes=vcarve(loops,c);
  else if(c.mode==='engrave')strokes=nearest([...loops.map(points=>({points,closed:true})),...open.map(points=>({points,closed:false}))],{x:0,y:0},false,c.useArcs);
  else{
   const paths=offset(loops,(c.mode==='outer'?1:-1)*c.diameter/2);
   paths.sort((a,b)=>Math.abs(area(a))-Math.abs(area(b)));
   strokes=nearest(paths.map(points=>({points,closed:true})),{x:0,y:0},true,c.useArcs);
  }
  strokes.push(...nearest(drills));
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
  if(open.length&&!['engrave','laser'].includes(c.mode))warnings.push(`${item.name}：開放路徑未用於區域加工，請改用沿線雕刻。`);
  if(!strokes.length)throw Error(`${item.name} 沒有可加工的路徑。請檢查封閉輪廓與刀徑。`);
  if(c.mode==='vcarve'&&c.depth*Math.tan(c.angle*Math.PI/360)>c.diameter/2)warnings.push(`${item.name}：V 刀深度已限制在刀徑與角度可達範圍。`);
  for(const s of strokes)for(const p of s.points){totalPoints++;if(totalPoints>500000)throw Error('路徑超過 50 萬點，請降低匯入精度或增加步距。');
   const sweptRadius=c.mode==='vcarve'?Math.min(c.diameter/2,Math.abs(p.z??-c.depth)*Math.tan(c.angle*Math.PI/360)):c.diameter/2;if(p.x-sweptRadius<-project.stock.width/2-1e-5||p.y-sweptRadius<-project.stock.height/2-1e-5||p.x+sweptRadius>project.stock.width/2+1e-5||p.y+sweptRadius>project.stock.height/2+1e-5){throw Error(`${item.name} 的刀具掃掠範圍超出板材，請調整位置或板材尺寸。`);}}
  const centerRegion=['pocket','vcarve','inner'].includes(c.mode)?offset(loops,-c.diameter/2):c.mode==='outer'?offset(loops,c.diameter/2):[];
  const operation={id:item.id,name:item.name,config:c,strokes,tabs,centerRegion,previewRegion,...(cache?{geometryKey:Math.random().toString(36).slice(2)}:{})};operations.push(operation);cache?.set(item.id,{key:cacheKey,operation,points:totalPoints-pointStart,warnings:warnings.slice(warningStart)});
 }
 if(cache){const ids=new Set(activeItems.map(i=>i.id));for(const id of cache.keys())if(!ids.has(id))cache.delete(id);}if(!operations.length)throw Error('請先加入要加工的物件。');
 // V-carve first, line engraving next, then pockets, internal holes and release cuts.
 const rank={laser:-1,vcarve:0,engrave:1,pocket:2,inner:3,outer:4};operations.sort((a,b)=>rank[a.config.mode]-rank[b.config.mode]);if(project.optimizeTravel!==false){const ordered=orderMachiningOperations(operations,toolKey,project.splitOperations===true);operations.splice(0,operations.length,...ordered);}
 onProgress(0.65);const moves=[];let at={x:0,y:0,z:MACHINE.safeZ},cutLength=0,rapidLength=0,seconds=0;
 function move(p,rapid,feed,op,footer=false){const d=Math.hypot(p.x-at.x,p.y-at.y,p.z-at.z);if(d<EPS)return;
  const laser=operations[op].config.mode==='laser',actualFeed=rapid?rapidFeed(at,p):feed;moves.push({from:at,to:p,rapid,feed:actualFeed,op,...(laser?{laser:true,power:rapid?0:p.power||0}:{}),...(footer?{footer:true}:{})});if(rapid)rapidLength+=d;else cutLength+=d;seconds+=d/actualFeed*60;at=p;}
 for(let oi=0;oi<operations.length;oi++){
  onProgress(0.65+0.25*oi/operations.length);const op=operations[oi],c=op.config;let maxDepth=0;for(const s of op.strokes)for(const p of s.points)maxDepth=Math.max(maxDepth,Math.abs(p.z??-c.depth));maxDepth ||= c.depth;
  if(c.mode==='laser'){
   for(const stroke of op.strokes){
    const pts=stroke.closed?[...stroke.points,stroke.points[0]]:stroke.points,first=pts[0];
    // Laser contours and rows link at Z0 with emission off; file/tool changes retract.
    if(Math.abs(at.z)>EPS)move({...at,z:c.safeZ},true,0,oi);
    move({x:first.x,y:first.y,z:at.z},true,0,oi);
    move({x:first.x,y:first.y,z:0,power:0},false,MACHINE.plunge,oi);
    for(const p of pts.slice(1))move({...p,z:0},false,stroke.feed??c.laserFeed,oi);
   }
   const end=project.splitOperations===true||oi===operations.length-1||toolKey(c)!==toolKey(operations[oi+1].config);
   if(end){move({...at,z:c.safeZ},true,0,oi,true);move({x:0,y:0,z:c.safeZ},true,0,oi,true);}continue;
  }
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
  const endProgram=project.splitOperations===true||oi===operations.length-1||toolKey(c)!==toolKey(operations[oi+1].config);
  move({...at,z:c.safeZ},true,0,oi,endProgram);
  if(endProgram)move({x:0,y:0,z:c.safeZ},true,0,oi,true);
 }
 const gates=new Map();
 function permitted(oi,a,b){const op=operations[oi];if(op.config.mode==='engrave')return true;if(op.config.mode==='vcarve')return false;
  if(!gates.has(oi))gates.set(oi,containmentGate(offset(op.centerRegion,op.config.mode==='outer'?-0.0002:0.0002),op.config.mode==='outer'));
  return gates.get(oi)(a,b);
 }
 onProgress(0.92);const optimized=project.useArcs===true?fitArcs(simplifyMoves(fitArcs(moves),operations,permitted)):simplifyMoves(moves,operations,permitted);cutLength=0;rapidLength=0;seconds=0;
 for(const m of optimized){const length=moveLength(m);if(m.rapid)rapidLength+=length;else cutLength+=length;seconds+=length/m.feed*60;}
 onProgress(1);return {stock:project.stock,splitOperations:project.splitOperations===true,useArcs:project.useArcs===true,operations,moves:optimized,warnings,stats:{cutLength,rapidLength,seconds,points:totalPoints}};
}
export const toolKey=c=>c.mode==='laser'?'laser-pen':[c.toolId||'',c.mode==='vcarve'?'v':c.toolType||'flat',c.diameter,c.mode==='vcarve'?c.angle:0].join('|');
export function gcode(plan){
 if(new Set(plan.operations.map(op=>toolKey(op.config))).size>1)throw Error('splitToolPrograms');
 const f=n=>Number(n.toFixed(2)).toString(),lines=['G21','G90'];let power=0;const laser=plan.operations.some(op=>op.config.mode==='laser');if(laser)lines.push('M05');let op=-1,position={x:null,y:null,z:null},feed=null;
 for(const m of plan.moves){if(m.footer)continue;if(m.op!==op){const continuingLaser=laser&&op>=0;op=m.op;const c=plan.operations[op].config;if(power){lines.push('M05');power=0;}lines.push(`(Operation ${op+1}: ${c.mode}; tool diameter ${f(c.diameter)} mm)`);
   if(!continuingLaser){lines.push(`G0 Z${f(c.safeZ)} F${f(MACHINE.rapidZ)}`);position={x:null,y:null,z:f(c.safeZ)};feed=f(MACHINE.rapidZ);}}
  if(!m.rapid&&(position.x===null||position.y===null)){lines.push(`G0 X${f(m.from.x)} Y${f(m.from.y)} F${MACHINE.rapid}`);position.x=f(m.from.x);position.y=f(m.from.y);feed=f(MACHINE.rapid);}
  if(laser){const next=!m.rapid&&m.laser&&Math.abs(m.to.z-m.from.z)<1e-7&&Math.abs(m.to.z)<1e-7?m.power||0:0;if(next!==power){lines.push(next?'M03 S'+Math.round(next):'M05');power=next;}}
  const words=[];for(const axis of ['x','y','z']){const value=f(m.to[axis]);if(position[axis]!==value){words.push(axis.toUpperCase()+value);position[axis]=value;}}
  if(m.arc){words.push('I'+f(m.arc.center.x-Number(f(m.from.x))),'J'+f(m.arc.center.y-Number(f(m.from.y))));}
  if(!words.length)continue;
  const nextFeed=f(m.rapid?(words.some(word=>/^[XY]/.test(word))?MACHINE.rapid:MACHINE.rapidZ):m.feed);if(feed!==nextFeed){feed=nextFeed;words.push('F'+feed);}
  lines.push(`${m.rapid?'G0':m.arc?(m.arc.clockwise?'G2':'G3'):'G1'} ${words.join(' ')}`);
 }if(laser)lines.push('M05');lines.push('G0 Z2 F250','G0 X0 Y0 F3000');return lines.join('\n')+'\n';
}
