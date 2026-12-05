import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
globalThis.ClipperLib=createRequire(import.meta.url)('../vendor/clipper.cjs');
const {region,offset,pocket,vcarve,inside,planProject,gcode}=await import('../src/planner.js');
const {simulate}=await import('../src/simulation.js');
const {flattenSVGPath}=await import('../src/svg-path.js');
const {tracePixels}=await import('../src/importers.js');
const rect=(x,y,w,h)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
const cfg={mode:'pocket',diameter:4,depth:3,stepdown:1,stepover:35,feed:900,plunge:200,safeZ:5,spindle:12000,angle:90,tolerance:0.2,strategy:'raster'};
const stock={width:120,height:100,thickness:12};
const project=(loops,c=cfg)=>({stock,items:[{id:'test',name:'test',config:c,paths:loops.map(points=>({points:points.map(p=>({x:p.x-stock.width/2,y:p.y-stock.height/2})),closed:true}))}]});
test('even-odd region retains holes and nested islands regardless of winding',()=>{
 const r=region([rect(10,10,80,70),rect(30,30,30,30),rect(40,40,10,10).reverse()]);
 assert(inside({x:20,y:20},r));assert(!inside({x:35,y:35},r));assert(inside({x:45,y:45},r));
 const inset=offset(r,-2);assert(!inside({x:29,y:40},inset));assert(inside({x:25,y:40},inset));
});
test('pocket scanlines and finishing paths never cross retained island',()=>{
 const loops=region([rect(10,10,90,70),rect(40,30,30,25)]),paths=pocket(loops,cfg);
 assert(paths.reduce((n,s)=>n+s.points.length,0)>20);for(const s of paths)for(let i=1;i<s.points.length;i++){
  const a=s.points[i-1],b=s.points[i];for(let k=0;k<=20;k++){
   const p={x:a.x+(b.x-a.x)*k/20,y:a.y+(b.y-a.y)*k/20},dx=Math.max(40-p.x,0,p.x-70),dy=Math.max(30-p.y,0,p.y-55);assert(Math.hypot(dx,dy)>=1.985,'cutter center entered expanded island');
  }
 }
});
test('both pocket strategies cover a broad rectangular floor',()=>{
 for(const strategy of ['raster','offset']){
  const p=planProject(project([rect(10,10,90,70)],{...cfg,strategy})),s=simulate(p,120);
  for(const [x,y] of [[20,20],[45,45],[80,60]]){const h=s.heights[Math.round(y/s.dy)*(s.nx+1)+Math.round(x/s.dx)];assert(Math.abs(h+3)<0.001,`${strategy}: floor at ${x},${y} = ${h}`);}
 }
});
test('wide V-carve clears graphics much wider than bit diameter with adjustable offset',()=>{
 const loops=region([rect(10,10,90,70)]),c={...cfg,mode:'vcarve',diameter:6,depth:2,stepover:20,strategy:'offset'};
 const fine=vcarve(loops,c),coarse=vcarve(loops,{...c,stepover:60});
 assert(fine.reduce((n,s)=>n+s.points.length,0)>coarse.reduce((n,s)=>n+s.points.length,0));assert(fine.flatMap(s=>s.points).length>100);
 const p=planProject(project([rect(10,10,90,70)],c)),s=simulate(p,150);
 for(const [x,y] of [[20,20],[35,35],[80,60]]){const z=s.heights[Math.round(y/s.dy)*(s.nx+1)+Math.round(x/s.dx)];assert(z<-1.25,`wide-region material remained at ${x},${y}: ${z}`);}
 for(const stroke of fine)for(const pt of stroke.points){assert(pt.z>=-2.00001);assert(pt.z<=0);assert(inside(pt,loops));}
});
test('V-carve cone samples respect hole boundaries and maximum cutting width',()=>{
 const loops=region([rect(10,10,70,60),rect(35,30,20,20)]),c={...cfg,mode:'vcarve',diameter:6,depth:6,angle:60,strategy:'raster'};
 const strokes=vcarve(loops,c);assert(strokes.length);
 const tan=Math.tan(c.angle*Math.PI/360);
 for(const s of strokes)for(const p of s.points){assert(-p.z<=3/tan+1e-6);const radius=-p.z*tan;
  for(let a=0;a<12;a++){const q={x:p.x+Math.cos(a*Math.PI/6)*Math.max(0,radius-0.02),y:p.y+Math.sin(a*Math.PI/6)*Math.max(0,radius-0.02)};assert(inside(q,loops),'V cone gouged the design boundary');}
 }
});
test('postprocessor matches simulated moves, retracts before all XY rapids, and limits depth per layer',()=>{
 const p=planProject(project([rect(10,10,80,60)]));
 for(const m of p.moves){if(m.rapid&&(m.from.x!==m.to.x||m.from.y!==m.to.y))assert(m.from.z===2&&m.to.z===2);if(!m.rapid&&m.from.x===m.to.x&&m.from.y===m.to.y&&m.to.z<m.from.z)assert.equal(m.feed,250);}
 const z=p.moves.filter(m=>!m.rapid&&m.from.x===m.to.x&&m.from.y===m.to.y&&m.to.z<m.from.z).map(m=>m.to.z);assert(z.includes(-1)&&z.includes(-2)&&z.includes(-3));
 const code=gcode(p);assert(code.includes('G21\nG90\nG17\nG94'));assert(!/NaN|Infinity/.test(code));assert(code.endsWith('M5\nM2\n'));
 // Decode modal coordinates and feed, rather than assuming every line repeats XYZF.
 const at={x:0,y:0,z:2},decoded=[];let feed=null;
 for(const line of code.split('\n')){if(!/^G[01] /.test(line))continue;const from={...at};for(const match of line.matchAll(/([XYZF])(-?[\d.]+)/g)){if(match[1]==='F')feed=Number(match[2]);else at[match[1].toLowerCase()]=Number(match[2]);}if(Math.hypot(at.x-from.x,at.y-from.y,at.z-from.z)>1e-6)decoded.push({to:{...at},rapid:line.startsWith('G0'),feed});}
 assert.equal(decoded.length,p.moves.length);for(const [i,m]of p.moves.entries()){for(const axis of ['x','y','z'])assert(Math.abs(m.to[axis]-decoded[i].to[axis])<=0.000051);assert.equal(decoded[i].rapid,m.rapid);if(!m.rapid)assert.equal(decoded[i].feed,m.feed);}
 assert(code.split('\n').filter(l=>/ F/.test(l)).length<p.moves.length/4);
});
test('GORDIX machine constants override legacy input and omit spindle speed commands',()=>{
 const p=planProject(project([rect(10,10,80,60)],{...cfg,safeZ:99,plunge:9999,spindle:24000}));
 assert(p.operations.every(op=>op.config.safeZ===2&&op.config.plunge===250&&!('spindle' in op.config)));
 assert(p.moves.filter(m=>!m.rapid&&m.to.z<m.from.z&&m.from.x===m.to.x&&m.from.y===m.to.y).every(m=>m.feed===250));
 const code=gcode(p);assert(!/\bS\d/.test(code));assert(code.includes('M3\n'));assert(code.includes('G0 Z2\n'));
});
test('area machining precedes profile release and holes precede enclosing profiles',()=>{
 const p=project([rect(10,10,90,70),rect(30,30,20,20)],{...cfg,mode:'outer'});p.items.unshift({...p.items[0],id:'pocket',config:{...cfg,mode:'pocket'}});
 const out=planProject(p);assert.equal(out.operations[0].config.mode,'pocket');const s=out.operations[1].strokes;assert(s[0].points.every(p=>p.x<=0&&p.y<=0));
});
test('invalid parameters, off-stock cutter sweep, excessive depth, empty jobs fail closed',()=>{
 assert.throws(()=>planProject({stock,items:[]}),/物件/);assert.throws(()=>planProject(project([rect(10,10,50,40)],{...cfg,stepover:0})),/stepover/);
 assert.throws(()=>planProject(project([rect(0,0,50,40)],{...cfg,mode:'outer'})),/超出板材/);
 assert.throws(()=>planProject(project([rect(10,10,50,40)],{...cfg,depth:13})),/depth/);
 assert.throws(()=>planProject(project([rect(10,10,1,1)])),/沒有可加工/);
});
test('SVG relative curves, compact arc flags, multiple subpaths and closure are preserved',()=>{
 const p=flattenSVGPath('M0 0h10v10h-10z M20 0 a5 5 0 0110 0 l0 10 z',0.2);assert.equal(p.length,2);assert.deepEqual(p[0][0],p[0].at(-1));assert(p[1].length>10);for(const s of p)for(const v of s)assert(Number.isFinite(v.x)&&Number.isFinite(v.y));
});
test('bitmap tracing retains a white hole in a black shape',()=>{
 const w=20,h=20,data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,black=x>1&&x<18&&y>1&&y<18&&!(x>=7&&x<=12&&y>=7&&y<=12);data[i]=data[i+1]=data[i+2]=black?0:255;data[i+3]=255;}
 const result=tracePixels(data,w,h,160,0.1);assert.equal(result.paths.length,2);assert(!inside({x:0.5,y:0.5},result.paths.map(p=>p.points)));assert(inside({x:0.15,y:0.15},result.paths.map(p=>p.points)));
});
test('short compensated clearing links reduce retractions without crossing an island',()=>{
 const paths=pocket(region([rect(10,10,80,60)]),cfg);assert(paths.length<10,'rectangular raster should form continuous clearing runs');
 const plan=planProject(project([rect(10,10,80,60)]));assert(plan.moves.filter(m=>m.rapid&&m.from.z<0).length<20);
});
test('small circular V-carve produces finite nonempty drill-like detail',()=>{
 const circle=Array.from({length:96},(_,i)=>({x:30+Math.cos(i*Math.PI/48),y:30+Math.sin(i*Math.PI/48)}));
 const s=vcarve(region([circle]),{...cfg,mode:'vcarve',diameter:6});assert(s.length>0);assert(s.some(s=>s.points.some(p=>p.z<-0.5)));assert(s.every(s=>s.points.every(p=>Number.isFinite(p.z))));
});
test('mixed flat/V tools get a manual tool change stop in the exported program',()=>{
 const p=project([rect(10,10,50,40)]);p.items.push({id:'v',name:'V',config:{...cfg,mode:'vcarve',diameter:6},paths:[{points:rect(70,20,20,25).map(p=>({x:p.x-stock.width/2,y:p.y-stock.height/2})),closed:true}]});
 const code=gcode(planProject(p));assert(code.includes('M0\n'));assert(code.includes('re-zero Z'));
});
test('simulation ignores rapid moves and preserves uncut stock',()=>{
 const s=simulate({stock,operations:[{config:cfg}],moves:[{from:{x:20,y:20,z:-3},to:{x:60,y:20,z:-3},rapid:true,op:0}]},100);assert(s.heights.every(z=>z===0));
});
