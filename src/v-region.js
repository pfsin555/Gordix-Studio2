const SCALE=10000;
export function inLoop(p,loop){let hit=false;for(let i=0,j=loop.length-1;i<loop.length;j=i++){const a=loop[i],b=loop[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;}return hit;}
const ints=loops=>loops.map(L=>L.map(p=>({X:Math.round(p.x*SCALE),Y:Math.round(p.y*SCALE)})));
const floats=loops=>loops.map(L=>L.map(p=>({x:p.X/SCALE,y:p.Y/SCALE})));
export function vRegion(loops,polarity='concave',stock){
 if(!loops.length)return {loops:[],fallback:false,area:0,large:false};
 const C=globalThis.ClipperLib,c=new C.Clipper(),filled=[];c.AddPaths(ints(loops),C.PolyType.ptSubject,true);c.Execute(C.ClipType.ctUnion,filled,C.PolyFillType.pftEvenOdd,C.PolyFillType.pftEvenOdd);
 let fallback=false,result=filled;
 if(polarity==='convex'){
  const roots=loops.filter(L=>!loops.some(other=>other!==L&&inLoop(L[0],other))),framed=roots.length&&roots.every(root=>loops.some(child=>child!==root&&inLoop(child[0],root)));
  fallback=!framed;const boundary=framed?roots:[[{x:-stock.width/2,y:-stock.height/2},{x:stock.width/2,y:-stock.height/2},{x:stock.width/2,y:stock.height/2},{x:-stock.width/2,y:stock.height/2}]];
  const diff=new C.Clipper();result=[];diff.AddPaths(ints(boundary),C.PolyType.ptSubject,true);diff.AddPaths(filled,C.PolyType.ptClip,true);diff.Execute(C.ClipType.ctDifference,result,C.PolyFillType.pftEvenOdd,C.PolyFillType.pftEvenOdd);
 }
 const area=Math.abs(result.reduce((sum,L)=>sum+C.Clipper.Area(L),0))/(SCALE*SCALE);
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(const L of result)for(const p of L){minX=Math.min(minX,p.X);minY=Math.min(minY,p.Y);maxX=Math.max(maxX,p.X);maxY=Math.max(maxY,p.Y);}const bounds=(maxX-minX)*(maxY-minY)/(SCALE*SCALE);
 return {loops:floats(result),fallback,area,large:fallback||area>stock.width*stock.height*0.5||(area>=2500&&area>bounds*.5)};
}
