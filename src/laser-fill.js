export const LASER_FIELDS=['laserFormat','laserSpacing','laserAngle','laserPower','laserFeed'];
export function laserSettings(c){return Object.fromEntries(LASER_FIELDS.map(k=>[k,c[k]]));}
export function validLaserSettings(c){return ['grayscale','threshold','outline'].includes(c.laserFormat)&&Number.isFinite(c.laserSpacing)&&c.laserSpacing>=.2&&c.laserSpacing<=30&&[0,45,90,135].includes(c.laserAngle)&&Number.isInteger(c.laserPower)&&c.laserPower>=10&&c.laserPower<=255&&Number.isFinite(c.laserFeed)&&c.laserFeed>=100&&c.laserFeed<=3000;}
export function validateLaserRegions(regions){
 if(regions===undefined)return {};if(!regions||typeof regions!=='object'||Array.isArray(regions)||Object.keys(regions).length>500)throw Error('invalidProject');const out={};
 for(const [id,r]of Object.entries(regions)){if(!/^p\d{1,5}$/.test(id)||!r||typeof r!=='object'||(r.enabled!==undefined&&typeof r.enabled!=='boolean')||(r.config!==undefined&&!validLaserSettings(r.config)))throw Error('invalidProject');out[id]={...(r.enabled!==undefined?{enabled:r.enabled}:{}),...(r.config?{config:laserSettings(r.config)}:{})};}return out;
}
export function containsPoint(point,loop){let hit=false;for(let i=0,j=loop.length-1;i<loop.length;j=i++){const a=loop[i],b=loop[j];if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)hit=!hit;}return hit;}
export function containsArea(p,paths){let hit=false;for(const s of paths)if(s.closed&&containsPoint(p,s.points))hit=!hit;return hit;}
export function intersectFillPaths(subject,clip){const C=globalThis.ClipperLib,scale=10000,ints=paths=>paths.filter(s=>s.closed).map(s=>s.points.map(p=>({X:Math.round(p.x*scale),Y:Math.round(p.y*scale)}))),c=new C.Clipper(),out=[];c.AddPaths(ints(subject),C.PolyType.ptSubject,true);c.AddPaths(ints(clip),C.PolyType.ptClip,true);c.Execute(C.ClipType.ctIntersection,out,C.PolyFillType.pftEvenOdd,C.PolyFillType.pftEvenOdd);return out.map(L=>({closed:true,points:L.map(p=>({x:p.X/scale,y:p.Y/scale}))}));}
export function areaFaces(paths,frame=false){
 const closed=paths.map((s,index)=>({...s,index})).filter(s=>s.closed&&s.points.length>2);if(closed.length>500)throw Error('laserRegionsComplex');
 const area=L=>Math.abs(L.reduce((sum,p,i)=>{const q=L[(i+1)%L.length];return sum+p.x*q.y-q.x*p.y;},0));
 const records=closed.map(s=>({...s,size:area(s.points),parent:null,depth:0}));
 for(const s of records){const parents=records.filter(other=>other!==s&&other.size>s.size+1e-10&&containsPoint(s.points[0],other.points)).sort((a,b)=>a.size-b.size);s.parent=parents[0]||null;if(frame&&s.index!==0&&!s.parent)s.parent=records[0];}
 for(const s of records){let p=s.parent;while(p){s.depth++;p=p.parent;if(s.depth>500)throw Error('laserRegionsComplex');}}
 return records.map(s=>({id:'p'+s.index,index:s.index,enabled:frame||s.depth%2===0,paths:[{closed:true,points:s.points},...records.filter(r=>r.parent===s).map(r=>({closed:true,points:r.points}))]}));
}
// Clip rotated scanlines against every boundary with an even/odd fill, retaining holes.
export function fillLines(paths,spacing,angle){
 const r=angle*Math.PI/180,cs=Math.cos(r),sn=Math.sin(r),loops=paths.filter(s=>s.closed).map(s=>s.points.map(p=>({u:p.x*cs+p.y*sn,v:-p.x*sn+p.y*cs})));let lo=Infinity,hi=-Infinity;
 for(const L of loops)for(const p of L){lo=Math.min(lo,p.v);hi=Math.max(hi,p.v);}if(!Number.isFinite(lo)||hi-lo<1e-8)return [];
 const rows=Math.max(1,Math.ceil((hi-lo)/spacing));if(rows>50000)throw Error('laserTooDense');const lines=[],first=hi-lo<=spacing?(lo+hi)/2:lo+spacing/2,map=(u,v)=>({x:u*cs-v*sn,y:u*sn+v*cs,z:0}),edges=[];
 for(const L of loops)for(let i=0,j=L.length-1;i<L.length;j=i++){const a=L[i],b=L[j];if(Math.abs(b.v-a.v)>1e-12)edges.push({lo:Math.min(a.v,b.v),hi:Math.max(a.v,b.v),u:a.u,v:a.v,slope:(b.u-a.u)/(b.v-a.v)});}edges.sort((a,b)=>a.lo-b.lo);let next=0,active=[];
 for(let row=0;row<rows;row++){const v=first+row*spacing;if(v>=hi)break;while(next<edges.length&&edges[next].lo<=v)active.push(edges[next++]);active=active.filter(e=>e.hi>v);const hits=active.map(e=>e.u+(v-e.v)*e.slope).sort((a,b)=>a-b),spans=[];for(let i=0;i+1<hits.length;i+=2)if(hits[i+1]-hits[i]>1e-7)spans.push([hits[i],hits[i+1]]);if(row%2)spans.reverse();for(const [a,b]of spans){lines.push({a:map(row%2?b:a,v),b:map(row%2?a:b,v),band:{x:-sn*.075,y:cs*.075}});if(lines.length>250000)throw Error('laserTooDense');}}
 return lines;
}
