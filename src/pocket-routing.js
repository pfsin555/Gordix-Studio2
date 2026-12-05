const S=10000,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
// Sparse boundary navigation: adjacent boundary edges plus a small set of visible
// bridges. It avoids constructing the old quadratic all-vertex visibility graph.
export function pocketRouter(loops,allowed){
 const C=globalThis.ClipperLib,vertices=loops.flat(),starts=[];let cursor=0;for(const loop of loops){starts.push(cursor);cursor+=loop.length;}
 const adjacency=vertices.map(()=>[]);let built=false;
 const connect=(a,b)=>{const length=dist(vertices[a],vertices[b]);adjacency[a].push([b,length]);adjacency[b].push([a,length]);};
 function visible(a,b){const length=dist(a,b);if(length<0.0002)return true;const clip=new C.Clipper(),tree=new C.PolyTree();clip.AddPath([{X:Math.round(a.x*S),Y:Math.round(a.y*S)},{X:Math.round(b.x*S),Y:Math.round(b.y*S)}],C.PolyType.ptSubject,false);clip.AddPaths(allowed,C.PolyType.ptClip,true);clip.Execute(C.ClipType.ctIntersection,tree,C.PolyFillType.pftNonZero,C.PolyFillType.pftNonZero);let sum=0;for(const line of C.Clipper.OpenPathsFromPolyTree(tree))for(let i=1;i<line.length;i++)sum+=Math.hypot(line[i].X-line[i-1].X,line[i].Y-line[i-1].Y)/S;return sum>=length-0.0002;}
 function build(){if(built)return;built=true;for(let k=0;k<loops.length;k++)for(let i=0;i<loops[k].length;i++)connect(starts[k]+i,starts[k]+(i+1)%loops[k].length);
  const candidates=[];for(let i=0;i<loops.length;i++)for(let j=i+1;j<loops.length;j++){
   const best=[];for(let a=0;a<loops[i].length;a++)for(let b=0;b<loops[j].length;b++){const p=loops[i][a],q=loops[j][b],d=(p.x-q.x)**2+(p.y-q.y)**2;if(best.length<8||d<best.at(-1).d){best.push({a:starts[i]+a,b:starts[j]+b,d});best.sort((a,b)=>a.d-b.d);if(best.length>8)best.pop();}}
   if(best.length)candidates.push({i,j,best,d:best[0].d});
  }candidates.sort((a,b)=>a.d-b.d);const parent=loops.map((_,i)=>i),root=i=>{while(parent[i]!==i)i=parent[i];return i;};
  for(const pair of candidates){if(root(pair.i)===root(pair.j))continue;for(const edge of pair.best)if(visible(vertices[edge.a],vertices[edge.b])){connect(edge.a,edge.b);parent[root(pair.i)]=root(pair.j);break;}}
 }
 function anchors(p){const out=[];for(let k=0;k<loops.length;k++){const candidates=loops[k].map((q,i)=>({id:starts[k]+i,d:dist(p,q)})).sort((a,b)=>a.d-b.d);let found=0;for(let i=0;i<Math.min(candidates.length,48);i++){const c=candidates[i];if(visible(p,vertices[c.id])){out.push([c.id,c.d]);if(++found===2)break;}}}return out;}
 return function route(a,b){if(visible(a,b))return [b];build();const start=vertices.length,end=start+1,n=end+1,source=anchors(a),target=new Map(anchors(b));if(!source.length||!target.size)return null;
  const cost=new Float64Array(n).fill(Infinity),prev=new Int32Array(n).fill(-1),heap=[];
  function push(id,d){const entry={id,d};let i=heap.length;heap.push(entry);while(i){const p=(i-1)>>1;if(heap[p].d<=d)break;heap[i]=heap[p];i=p;}heap[i]=entry;}
  function pop(){const top=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let child=i*2+1;if(child+1<heap.length&&heap[child+1].d<heap[child].d)child++;if(heap[child].d>=last.d)break;heap[i]=heap[child];i=child;}heap[i]=last;}return top;}
  cost[start]=0;push(start,0);while(heap.length){const cur=pop();if(cur.d!==cost[cur.id])continue;if(cur.id===end){const result=[b];for(let i=prev[end];i!==start;i=prev[i])result.push(vertices[i]);return result.reverse();}
   const edges=cur.id===start?source:adjacency[cur.id];for(const [id,d]of edges){const next=cur.d+d;if(next<cost[id]){cost[id]=next;prev[id]=cur.id;push(id,next);}}
   if(target.has(cur.id)){const next=cur.d+target.get(cur.id);if(next<cost[end]){cost[end]=next;prev[end]=cur.id;push(end,next);}}
  }return null;
 };
}
