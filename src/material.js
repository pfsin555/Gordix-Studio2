// Continuous cutter envelopes and vector waterline sections. No stock-sized raster grid.
import {linearMoves} from './arcs.js';
const SCALE=10000,EPS=1e-6;
const radiusAt=(c,d)=>d<=0?0:c.kind==='v'?Math.min(c.r,d*c.tan):c.kind==='ball'?(d>=c.r?c.r:Math.sqrt(Math.max(0,2*c.r*d-d*d))):c.r;
export function prepareCuts(plan){
 const cuts=[],seen=new Map();
 for(const m of linearMoves(plan.moves)){if(m.rapid||Math.min(m.from.z,m.to.z)>=-EPS)continue;
  const cfg=plan.operations[m.op].config,kind=cfg.toolType==='ball'?'ball':cfg.mode==='vcarve'?'v':'flat';
  let a={...m.from},b={...m.to};if(Math.hypot(a.x-b.x,a.y-b.y)<EPS){a.z=b.z=Math.min(a.z,b.z);}
  if(a.x>b.x||(a.x===b.x&&a.y>b.y)){const t=a;a=b;b=t;}
  const key=[cfg.mode,kind,cfg.diameter,cfg.angle,a.x,a.y,b.x,b.y].map(v=>typeof v==='number'?Math.round(v*10000):v).join('/');
  const old=seen.get(key);if(old&&old.a.z<=a.z+EPS&&old.b.z<=b.z+EPS)continue;
  if(old&&a.z<=old.a.z+EPS&&b.z<=old.b.z+EPS){old.a=a;old.b=b;continue;}
  const c={a,b,mode:cfg.mode,kind,r:cfg.diameter/2,tan:Math.tan(cfg.angle*Math.PI/360)};cuts.push(c);seen.set(key,c);
 }return cuts;
}
function inMask(x,y,mask){let hit=false;for(const loop of mask.loops)for(let i=0,j=loop.length-1;i<loop.length;j=i++){
 const a=loop[i],b=loop[j],dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy;
 // Boolean section vertices are quantized; both sides include their shared edge.
 // Otherwise alternating edge classification lifts half a planar floor to Z0.
 if(l2&&x>=Math.min(a.x,b.x)-0.00015&&x<=Math.max(a.x,b.x)+0.00015&&y>=Math.min(a.y,b.y)-0.00015&&y<=Math.max(a.y,b.y)+0.00015){const t=((x-a.x)*dx+(y-a.y)*dy)/l2,cross=(x-a.x)*dy-(y-a.y)*dx;if(t>=0&&t<=1&&cross*cross<=0.00015**2*l2)return true;}
 if((a.y>y)!==(b.y>y)&&x<dx*(y-a.y)/dy+a.x)hit=!hit;
}return mask.outside?!hit:hit;}
export function envelopeIndex(cuts,masks=[]){
 const cells=new Map();let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,minR=Infinity;
 for(const c of cuts){const pad=c.r*(c.strip?Math.SQRT2:1);minX=Math.min(minX,c.a.x-pad,c.b.x-pad);minY=Math.min(minY,c.a.y-pad,c.b.y-pad);maxX=Math.max(maxX,c.a.x+pad,c.b.x+pad);maxY=Math.max(maxY,c.a.y+pad,c.b.y+pad);minR=Math.min(minR,c.r);}
 const cell=Math.max(1,Math.min(64,Math.max(minR*4,Math.sqrt(Math.max(1,(maxX-minX)*(maxY-minY))/Math.max(1,cuts.length)))));
 let count=0;for(const c of cuts){const pad=c.r*(c.strip?Math.SQRT2:1),x0=Math.floor((Math.min(c.a.x,c.b.x)-pad)/cell),x1=Math.floor((Math.max(c.a.x,c.b.x)+pad)/cell),y0=Math.floor((Math.min(c.a.y,c.b.y)-pad)/cell),y1=Math.floor((Math.max(c.a.y,c.b.y)+pad)/cell);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){if(++count>5000000)throw Error('previewTooComplex');const key=x+','+y;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(c);}
 }return {cells,cell,masks};
}
export function heightAt(index,x,y,bottom=-Infinity){
 let height=0;const maskHits=new Map();for(const c of index.cells.get(Math.floor(x/index.cell)+','+Math.floor(y/index.cell))||[]){
  const mask=index.masks?.[c.maskId];if(mask){if(!maskHits.has(c.maskId))maskHits.set(c.maskId,inMask(x,y,mask));if(!maskHits.get(c.maskId))continue;}
  const vx=c.b.x-c.a.x,vy=c.b.y-c.a.y,l2=vx*vx+vy*vy,wx=x-c.a.x,wy=y-c.a.y,t0=l2?Math.max(0,Math.min(1,(wx*vx+wy*vy)/l2)):0;
  if(c.strip&&l2){const length=Math.sqrt(l2),projection=(wx*vx+wy*vy)/length,d=Math.max(Math.abs(wx*vy-wy*vx)/length,-projection,projection-length);if(d>c.r)continue;
   const z=c.a.z+(c.b.z-c.a.z)*t0,h=z+(c.kind==='v'?d/c.tan:c.kind==='ball'?c.r-Math.sqrt(Math.max(0,c.r*c.r-d*d)):0);height=Math.min(height,h);if(height<=bottom)return bottom;continue;
  }
  // Polygon vertices are rounded to 1/SCALE mm; keep the analytic boundary inclusive.
  const d0=Math.hypot(wx-vx*t0,wy-vy*t0);if(d0>c.r+0.00015)continue;
  let lo=0,hi=1;if(l2){const center=(wx*vx+wy*vy)/l2,perp=Math.max(0,wx*wx+wy*wy-center*center*l2),half=Math.sqrt(Math.max(0,c.r*c.r-perp)/l2);lo=Math.max(0,center-half);hi=Math.min(1,center+half);}
  const value=t=>{const d=Math.min(c.r,Math.hypot(wx-vx*t,wy-vy*t)),z=c.a.z+(c.b.z-c.a.z)*t;return z+(c.kind==='v'?d/c.tan:c.kind==='ball'?c.r-Math.sqrt(Math.max(0,c.r*c.r-d*d)):0);};
  let h;if(c.kind==='flat')h=Math.min(value(lo),value(hi));else if(Math.abs(c.a.z-c.b.z)<EPS)h=value(t0);else{
   let a=lo,b=hi;for(let k=0;k<18;k++){const p=a+(b-a)*0.381966,q=a+(b-a)*0.618034;if(value(p)<value(q))b=q;else a=p;}h=Math.min(value(lo),value(hi),value((a+b)/2));
  }height=Math.min(height,h);if(height<=bottom)return bottom;
 }return Math.max(bottom,height);
}
function hull(points){
 points.sort((a,b)=>a.X-b.X||a.Y-b.Y);const p=points.filter((v,i)=>!i||v.X!==points[i-1].X||v.Y!==points[i-1].Y);if(p.length<3)return [];
 const cross=(a,b,c)=>(b.X-a.X)*(c.Y-a.Y)-(b.Y-a.Y)*(c.X-a.X),lo=[],hi=[];
 for(const v of p){while(lo.length>1&&cross(lo.at(-2),lo.at(-1),v)<=0)lo.pop();lo.push(v);}for(const v of p.slice().reverse()){while(hi.length>1&&cross(hi.at(-2),hi.at(-1),v)<=0)hi.pop();hi.push(v);}lo.pop();hi.pop();return lo.concat(hi);
}
function capsule(a,b,ra,rb,tolerance){
 const r=Math.max(ra,rb);if(r<1e-7)return [];const n=Math.min(96,Math.max(16,Math.ceil(Math.PI/Math.acos(Math.max(-1,1-tolerance/Math.max(r,tolerance))))));
 const points=[];for(const [p,radius]of [[a,ra],[b,rb]])for(let k=0;k<n;k++){const angle=k*2*Math.PI/n;points.push({X:Math.round((p.x+radius*Math.cos(angle))*SCALE),Y:Math.round((p.y+radius*Math.sin(angle))*SCALE)});}return hull(points);
}
function ribbon(a,b,ra,rb){const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);if(length<EPS)return [];const ux=dx/length,uy=dy/length,points=[];
 for(const [p,r,sign]of [[a,ra,-1],[b,rb,1]])for(const side of [-1,1])points.push({X:Math.round((p.x+sign*ux*r-side*uy*r)*SCALE),Y:Math.round((p.y+sign*uy*r+side*ux*r)*SCALE)});return hull(points);
}
function rawSection(cuts,depth,tolerance){
 const out=[],constant=new Map();
 for(const c of cuts){let lo=0,hi=1;const da=-c.a.z-depth,db=-c.b.z-depth;if(Math.max(da,db)<=EPS)continue;
  if(da<=0)lo=Math.max(0,Math.min(1,-da/(db-da)));if(db<=0)hi=Math.max(0,Math.min(1,da/(da-db)));
  const at=t=>({x:c.a.x+(c.b.x-c.a.x)*t,y:c.a.y+(c.b.y-c.a.y)*t}),r=t=>radiusAt(c,-c.a.z-(c.b.z-c.a.z)*t-depth);
  if(Math.abs(c.a.z-c.b.z)<EPS){const radius=r(0);if(radius>EPS){const key=Math.round(radius*SCALE)+'/'+!!c.strip;if(!constant.has(key))constant.set(key,{radius,edges:[],strip:c.strip});constant.get(key).edges.push([c.a,c.b]);}continue;}
  function piece(a,b,level=0){const pa=at(a),pb=at(b),ra=r(a),rb=r(b),mid=(a+b)/2;
   if(c.kind==='ball'&&level<8&&r(mid)-(ra+rb)/2>tolerance){piece(a,mid,level+1);piece(mid,b,level+1);return;}
   const p=c.strip?ribbon(pa,pb,ra,rb):capsule(pa,pb,ra,rb,tolerance);if(p.length>=3)out.push(p);
  }piece(lo,hi);
 }
 // Offset continuous constant-depth centerlines in one batch. This avoids building
 // and unioning two endpoint circles for every tiny curve segment on every level.
 const C=globalThis.ClipperLib,key=p=>Math.round(p.x*SCALE)+','+Math.round(p.y*SCALE);
 for(const {radius,edges,strip}of constant.values()){
  const nodes=new Map(),used=new Set();for(let i=0;i<edges.length;i++)for(const p of edges[i]){const k=key(p);if(!nodes.has(k))nodes.set(k,[]);nodes.get(k).push(i);}
  const paths=[];
  function walk(index,entry){const path=[entry];let at=entry;
   while(!used.has(index)){used.add(index);const edge=edges[index],next=key(edge[0])===key(at)?edge[1]:edge[0];path.push(next);at=next;const adjacent=nodes.get(key(at));if(adjacent.length!==2)break;const todo=adjacent.find(id=>!used.has(id));if(todo===undefined)break;index=todo;}
   paths.push(path);
  }
  for(const [k,adjacent]of nodes)if(adjacent.length!==2)for(const id of adjacent)if(!used.has(id))walk(id,edges[id].find(p=>key(p)===k));
  for(let i=0;i<edges.length;i++)if(!used.has(i))walk(i,edges[i][0]);
  const offset=new C.ClipperOffset(2,tolerance*SCALE),expanded=[];
  for(const path of paths){const closed=path.length>3&&key(path[0])===key(path.at(-1)),points=(closed?path.slice(0,-1):path).map(p=>({X:Math.round(p.x*SCALE),Y:Math.round(p.y*SCALE)}));offset.AddPath(points,strip?C.JoinType.jtSquare:C.JoinType.jtRound,closed?C.EndType.etClosedLine:strip?C.EndType.etOpenSquare:C.EndType.etOpenRound);}
  offset.Execute(expanded,radius*SCALE);out.push(...expanded);
 }
 return out;
}
function boolean(subject,clip,type,tree=false){
 const C=globalThis.ClipperLib,c=new C.Clipper(),result=tree?new C.PolyTree():[];
 if(subject.length)c.AddPaths(subject,C.PolyType.ptSubject,true);if(clip.length)c.AddPaths(clip,C.PolyType.ptClip,true);
 c.Execute(type,result,C.PolyFillType.pftNonZero,C.PolyFillType.pftNonZero);return result;
}
const union=paths=>paths.length?boolean(paths,[],globalThis.ClipperLib.ClipType.ctUnion):[];
function shapes(tree){const out=[];function visit(node){for(const child of node.Childs()){
  if(!child.IsHole()){const conv=L=>L.map(p=>({x:p.X/SCALE,y:p.Y/SCALE}));out.push({outer:conv(child.Contour()),holes:child.Childs().filter(n=>n.IsHole()).map(n=>conv(n.Contour()))});}visit(child);
 }}visit(tree);return out;
}
export function materialSections(plan,onProgress=()=>{}){
 onProgress(0);return materialFromCuts(plan.stock,prepareCuts(plan),[],onProgress);
}
export function materialFromCuts(stock,cuts,masks=[],onProgress=()=>{}){
 onProgress(0.05);
 const C=globalThis.ClipperLib,index=envelopeIndex(cuts,masks),bottom=-stock.thickness;
 const vertical=cuts.filter(c=>c.kind==='flat'||c.kind==='ball').map(c=>c.kind==='ball'?{...c,kind:'flat',a:{...c.a,z:c.a.z+c.r},b:{...c.b,z:c.b.z+c.r}}:c).filter(c=>Math.min(c.a.z,c.b.z)<0),vIndex=envelopeIndex(vertical,masks);
 const curved=cuts.some(c=>c.kind!=='flat'),maxDepth=Math.min(stock.thickness,cuts.reduce((d,c)=>Math.max(d,-c.a.z,-c.b.z),0)),tolerance=cuts.reduce((v,c)=>Math.min(v,c.r/35),0.04);
 const levels=[0,maxDepth];for(const c of vertical)for(const z of [c.a.z,c.b.z])if(z<0&&-z<maxDepth)levels.push(-z);
 if(curved){const n=Math.min(48,Math.max(16,Math.ceil(maxDepth/0.12)));for(let k=1;k<n;k++)levels.push(maxDepth*k/n);}
 levels.sort((a,b)=>a-b);const depths=levels.filter((v,i)=>!i||v-levels[i-1]>1e-5);
 const {width:w,height:h}=stock,stockPath=[[{X:Math.round(-w/2*SCALE),Y:Math.round(-h/2*SCALE)},{X:Math.round(w/2*SCALE),Y:Math.round(-h/2*SCALE)},{X:Math.round(w/2*SCALE),Y:Math.round(h/2*SCALE)},{X:Math.round(-w/2*SCALE),Y:Math.round(h/2*SCALE)}]];
 const groups=new Map();for(const c of cuts){const id=c.maskId??-1;if(!groups.has(id))groups.set(id,[]);groups.get(id).push(c);}
 function section(d){const all=[];for(const [id,group]of groups){const raw=rawSection(group,d,tolerance),mask=masks[id];if(!mask)all.push(...raw);else all.push(...boolean(raw,mask.loops.map(loop=>loop.map(p=>({X:Math.round(p.x*SCALE),Y:Math.round(p.y*SCALE)}))),mask.outside?C.ClipType.ctDifference:C.ClipType.ctIntersection));}return union(all);}
 const sections=depths.map((d,i)=>{const result=section(d);onProgress(0.1+0.45*(i+1)/depths.length);return result;}),surfaces=[],walls=[],wallKeys=new Set();let points=0;
 const key=p=>Math.round(p.x*SCALE)+','+Math.round(p.y*SCALE),setOf=loops=>new Set(loops.flat().map(p=>p.X+','+p.Y));
 const stockFaces=shapes(boolean(stockPath,sections[0]||[],C.ClipType.ctDifference,true));
 for(let i=1;i<depths.length;i++){
  onProgress(0.55+0.2*i/depths.length);const prev=sections[i-1],next=sections[i],lo=depths[i-1],hi=depths[i],prevSet=setOf(prev),nextSet=setOf(next);
  for(const shape of shapes(boolean(prev,next,C.ClipType.ctDifference,true))){
   const height=p=>{let z=Math.max(-hi,Math.min(-lo,heightAt(index,p.x,p.y,bottom))),v=heightAt(vIndex,p.x,p.y,bottom);if(v>=-lo-0.001&&prevSet.has(key(p)))z=-lo;else if(v>=-hi-0.001&&nextSet.has(key(p)))z=-hi;return {...p,z};};
   const outer=shape.outer.map(height),holes=shape.holes.map(L=>L.map(height));points+=outer.length+holes.reduce((s,L)=>s+L.length,0);if(points>350000)throw Error('previewTooComplex');surfaces.push({outer,holes,lo,hi});
  }
 }
 // Only genuine vertical cutter discontinuities create walls. Curved tool surfaces remain smooth.
 const e=Math.max(0.006,tolerance*2.5);
 let completedSections=0;for(const section of sections){onProgress(0.75+0.2*completedSections++/sections.length);for(const loop of section)for(let i=0;i<loop.length;i++){
  const a={x:loop[i].X/SCALE,y:loop[i].Y/SCALE},b={x:loop[(i+1)%loop.length].X/SCALE,y:loop[(i+1)%loop.length].Y/SCALE},length=Math.hypot(b.x-a.x,b.y-a.y);if(length<1e-7)continue;
  const nx=-(b.y-a.y)/length,ny=(b.x-a.x)/length,mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
  const vi=heightAt(vIndex,mx+nx*e,my+ny*e,bottom),vo=heightAt(vIndex,mx-nx*e,my-ny*e,bottom);if(vi>=vo-0.01)continue;
  const at=p=>({top:heightAt(index,p.x-nx*e,p.y-ny*e,bottom),bottom:heightAt(vIndex,p.x+nx*e,p.y+ny*e,bottom)}),za=at(a),zb=at(b);
  if(Math.max(za.top-za.bottom,zb.top-zb.bottom)<0.01)continue;
  const k=[key(a),key(b),za.top.toFixed(3),za.bottom.toFixed(3),zb.top.toFixed(3),zb.bottom.toFixed(3)].join('/');if(wallKeys.has(k))continue;wallKeys.add(k);walls.push({a,b,za,zb});
 }
 }
 const deepest=section(Math.max(0,stock.thickness-1e-5)),bottomFaces=shapes(boolean(stockPath,deepest,C.ClipType.ctDifference,true));
 onProgress(1);return {kind:'contours',surfaces,walls,stockFaces,bottomFaces,topCuts:sections[0]||[],bottomCuts:deepest,curved,cuts,masks,cell:tolerance,stock};
}

// Components have disjoint cutter envelopes; combine only their stock faces.
export function combineMaterial(stock,parts){
 const C=globalThis.ClipperLib,{width:w,height:h}=stock,outline=[[{X:-w/2*SCALE,Y:-h/2*SCALE},{X:w/2*SCALE,Y:-h/2*SCALE},{X:w/2*SCALE,Y:h/2*SCALE},{X:-w/2*SCALE,Y:h/2*SCALE}]];
 for(const p of outline[0]){p.X=Math.round(p.X);p.Y=Math.round(p.Y);}const stockFaces=shapes(boolean(outline,union(parts.flatMap(p=>p.topCuts)),C.ClipType.ctDifference,true)),bottomFaces=shapes(boolean(outline,union(parts.flatMap(p=>p.bottomCuts)),C.ClipType.ctDifference,true));
 return {kind:'contours',mode:'actual',stock,stockFaces,bottomFaces,parts:parts.map(({stockFaces,bottomFaces,topCuts,bottomCuts,...part})=>part),surfaces:parts.flatMap(p=>p.surfaces),walls:parts.flatMap(p=>p.walls),cuts:parts.flatMap(p=>p.cuts),masks:[],curved:parts.some(p=>p.curved),cell:Math.min(.04,...parts.map(p=>p.cell))};
}
