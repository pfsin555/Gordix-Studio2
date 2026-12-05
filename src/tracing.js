// Subpixel contour extraction and bounded, corner-preserving cubic smoothing.
// Independently implemented; no Potrace source or dependency is embedded.
function simplify(p,tol){if(p.length<3)return p;const keep=new Set([0,p.length-1]),stack=[[0,p.length-1]];while(stack.length){const [a,b]=stack.pop(),u=p[a],v=p[b],dx=v.x-u.x,dy=v.y-u.y,ll=dx*dx+dy*dy;let best=tol*tol,at=-1;for(let i=a+1;i<b;i++){const q=p[i],t=ll?Math.max(0,Math.min(1,((q.x-u.x)*dx+(q.y-u.y)*dy)/ll)):0,d=(q.x-u.x-t*dx)**2+(q.y-u.y-t*dy)**2;if(d>best){best=d;at=i;}}if(at>=0){keep.add(at);stack.push([a,at],[at,b]);}}return [...keep].sort((a,b)=>a-b).map(i=>p[i]);}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function smoothContour(raw,strength=0.6){
 const closed=[...raw,raw[0]],base=simplify(closed,0.35);base.pop();if(base.length<3||strength<=0)return base.length>=3?base:raw;
 const corners=base.map((p,i)=>{const a=base[(i+base.length-1)%base.length],b=base[(i+1)%base.length],u={x:p.x-a.x,y:p.y-a.y},v={x:b.x-p.x,y:b.y-p.y};return (u.x*v.x+u.y*v.y)/Math.max(1e-12,distance(p,a)*distance(p,b))<Math.cos(55*Math.PI/180);});
 const tangent=i=>{const a=base[(i+base.length-1)%base.length],p=base[i],b=base[(i+1)%base.length],la=distance(a,p),lb=distance(p,b),x=(p.x-a.x)/la+(b.x-p.x)/lb,y=(p.y-a.y)/la+(b.y-p.y)/lb,l=Math.hypot(x,y)||1;return {x:x/l,y:y/l};};
 const out=[];
 function cubic(a,b,c,d,depth=0){const dx=d.x-a.x,dy=d.y-a.y,l=Math.hypot(dx,dy)||1,flat=Math.max(Math.abs(dy*(b.x-a.x)-dx*(b.y-a.y)),Math.abs(dy*(c.x-a.x)-dx*(c.y-a.y)))/l;
  if(flat<0.045||depth>=10){out.push(d);return;}const mid=(p,q)=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2}),ab=mid(a,b),bc=mid(b,c),cd=mid(c,d),abc=mid(ab,bc),bcd=mid(bc,cd),m=mid(abc,bcd);cubic(a,ab,abc,m,depth+1);cubic(m,bcd,cd,d,depth+1);
 }
 for(let i=0;i<base.length;i++){const j=(i+1)%base.length,a=base[i],d=base[j],l=distance(a,d),ux=(d.x-a.x)/l,uy=(d.y-a.y)/l;
  const control=(p,k,sign)=>{const t=corners[k]?{x:ux,y:uy}:tangent(k),blend=strength,tx=ux+(t.x-ux)*blend,ty=uy+(t.y-uy)*blend,normal=Math.abs(ux*ty-uy*tx)*l/3,scale=normal>0.35?0.35/normal:1;
   return {x:p.x+sign*(ux+(tx-ux)*scale)*l/3,y:p.y+sign*(uy+(ty-uy)*scale)*l/3};};
  if(!i)out.push(a);cubic(a,control(a,i,1),control(d,j,-1),d);
 }out.pop();return out;
}
export function traceContours(data,width,height,threshold=160,smoothing=0.6){
 const values=new Float32Array(width*height);for(let i=0;i<values.length;i++){const k=i*4,a=data[k+3]/255;values[i]=255*(1-a)+(data[k]*0.2126+data[k+1]*0.7152+data[k+2]*0.0722)*a;}
 const sample=(x,y)=>x<0||y<0||x>=width||y>=height?255:values[y*width+x],nodes=new Map(),edges=[];
 const tables={1:[[3,0]],2:[[0,1]],3:[[3,1]],4:[[1,2]],6:[[0,2]],7:[[3,2]],8:[[2,3]],9:[[0,2]],11:[[1,2]],12:[[1,3]],13:[[0,1]],14:[[3,0]]};
 function node(key,x1,y1,v1,x2,y2,v2){if(!nodes.has(key)){if(nodes.size>300000)throw Error('圖片輪廓過於複雜，請降低解析度或移除雜點。');const t=Math.max(0,Math.min(1,(threshold-v1)/(v2-v1)));nodes.set(key,{point:{x:x1+0.5+(x2-x1)*t,y:height-(y1+0.5+(y2-y1)*t)},links:[]});}return key;}
 for(let y=-1;y<height;y++)for(let x=-1;x<width;x++){
  const a=sample(x,y),b=sample(x+1,y),c=sample(x+1,y+1),d=sample(x,y+1),code=(a<threshold?1:0)|(b<threshold?2:0)|(c<threshold?4:0)|(d<threshold?8:0);if(!code||code===15)continue;
  const edge=k=>k===0?node('h'+x+','+y,x,y,a,x+1,y,b):k===1?node('v'+(x+1)+','+y,x+1,y,b,x+1,y+1,c):k===2?node('h'+x+','+(y+1),x,y+1,d,x+1,y+1,c):node('v'+x+','+y,x,y,a,x,y+1,d);
  let pairs=tables[code];if(code===5||code===10){const center=(a+b+c+d)/4<threshold;pairs=(code===5?center:!center)?[[0,1],[2,3]]:[[3,0],[1,2]];}
  for(const pair of pairs){const u=edge(pair[0]),v=edge(pair[1]),id=edges.length;edges.push({u,v,used:false});nodes.get(u).links.push(id);nodes.get(v).links.push(id);}
 }
 const paths=[];let count=0;
 for(const edge of edges){if(edge.used)continue;let at=edge.u,first=at,points=[],guard=0;
  do{points.push(nodes.get(at).point);const id=nodes.get(at).links.find(id=>!edges[id].used);if(id===undefined)break;const next=edges[id];next.used=true;at=next.u===at?next.v:next.u;if(++guard>edges.length)throw Error('圖片輪廓無法閉合。');}while(at!==first);
  if(at!==first||points.length<3)continue;points=smoothContour(points,smoothing);if(points.length<3)continue;count+=points.length;if(count>100000)throw Error('圖片輪廓過於複雜，請降低解析度或移除雜點。');paths.push({points,closed:true});
 }return paths;
}
