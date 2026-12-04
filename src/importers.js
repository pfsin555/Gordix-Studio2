import { flattenSVGPath } from './svg-path.js';
export function simplify(points,tol=0.08){
 if(points.length<3)return points;
 const keep=new Set([0,points.length-1]),stack=[[0,points.length-1]];
 while(stack.length){const [a,b]=stack.pop(),p=points[a],q=points[b],dx=q.x-p.x,dy=q.y-p.y,l=dx*dx+dy*dy;let best=tol*tol,index=-1;
  for(let i=a+1;i<b;i++){const v=points[i],t=l?Math.max(0,Math.min(1,((v.x-p.x)*dx+(v.y-p.y)*dy)/l)):0,d=(v.x-p.x-dx*t)**2+(v.y-p.y-dy*t)**2;if(d>best){best=d;index=i;}}
  if(index>=0){keep.add(index);stack.push([a,index],[index,b]);}
 }return [...keep].sort((a,b)=>a-b).map(i=>points[i]);
}
export function normalize(paths){
 const p=paths.flatMap(s=>s.points);if(!p.length)throw Error('檔案沒有可用輪廓。');
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(const v of p){minX=Math.min(minX,v.x);minY=Math.min(minY,v.y);maxX=Math.max(maxX,v.x);maxY=Math.max(maxY,v.y);}
 const width=Math.max(maxX-minX,0.1),height=Math.max(maxY-minY,0.1);
 return {width,height,paths:paths.map(s=>({...s,points:s.points.map(v=>({x:(v.x-minX)/width,y:(v.y-minY)/height}))}))};
}
// Cubiio3's SVG allowlist, retained before attaching imported SVG to the DOM.
export function sanitizeSvg(source){
 const doc=new DOMParser().parseFromString(source,'image/svg+xml');
 if(doc.querySelector('parsererror')||doc.doctype||doc.documentElement.localName!=='svg')throw Error('SVG 格式無效。');
 doc.querySelectorAll('script,style,foreignObject,iframe,object,embed,link,animate,animateTransform,animateMotion,set,feImage,image').forEach(n=>n.remove());
 for(const n of [doc.documentElement,...doc.documentElement.querySelectorAll('*')])for(const a of [...n.attributes]){
  const v=a.value.trim();if(/^on/i.test(a.name)||a.name==='xml:base'||/\\|\/\*|@import|expression\s*\(/i.test(v))n.removeAttribute(a.name);
  else if(/^(href|xlink:href|src)$/i.test(a.name)&&!/^#[a-z_][\w:.-]*$/i.test(v))n.removeAttribute(a.name);
  else if(/url\s*\(/i.test(v)&&/url\s*\(/i.test(v.replace(/url\s*\(\s*(['"]?)(#[a-z_][\w:.-]*)\1\s*\)/gi,'')))n.removeAttribute(a.name);
  else if(a.name==='style')n.setAttribute('style',v.split(';').filter(s=>/^\s*(fill|stroke|stroke-width|opacity|fill-opacity|stroke-opacity|fill-rule|display|visibility)\s*:/i.test(s)).join(';'));
 }return doc.documentElement;
}
export function svgPaths(source,tolerance=0.15){
 const svg=sanitizeSvg(source),host=document.createElement('div');host.style.cssText='position:fixed;left:-20000px;top:0;pointer-events:none;width:1000px;height:1000px';document.body.append(host);host.append(svg);
 const paths=[];
 try{
  if(svg.querySelector('use,text'))throw Error('SVG 含有文字或參照物件，請先在原繪圖軟體轉為路徑。');
  const root=svg.getCTM();if(!root)throw Error('無法讀取 SVG 座標。');
  const inv=root.inverse();
  for(const el of svg.querySelectorAll('path,rect,circle,ellipse,line,polygon,polyline')){
   if(el.closest('defs,clipPath,mask,symbol')||getComputedStyle(el).display==='none'||getComputedStyle(el).visibility==='hidden')continue;
   if(el.closest('[clip-path],[mask]'))throw Error('SVG 裁切遮罩需先展開為路徑。');
   const m=inv.multiply(el.getCTM()),apply=p=>({x:m.a*p.x+m.c*p.y+m.e,y:-(m.b*p.x+m.d*p.y+m.f)});
   let subs=[];const type=el.localName;
   if(type==='path')subs=flattenSVGPath(el.getAttribute('d'),Math.max(tolerance,0.05));
   else if(type==='line')subs=[[{x:el.x1.baseVal.value,y:el.y1.baseVal.value},{x:el.x2.baseVal.value,y:el.y2.baseVal.value}]];
   else if(type==='polygon'||type==='polyline'){let p=Array.from({length:el.points.numberOfItems},(_,i)=>el.points.getItem(i));if(type==='polygon'&&p.length)p=[...p,p[0]];subs=[p];}
   else {const length=el.getTotalLength(),n=Math.min(16000,Math.max(32,Math.ceil(length/tolerance)));subs=[Array.from({length:n+1},(_,i)=>el.getPointAtLength(length*i/n))];}
   for(const s of subs){if(s.length<2)continue;const p=s.map(apply),closed=Math.hypot(p[0].x-p.at(-1).x,p[0].y-p.at(-1).y)<1e-5;
    const points=simplify(p,tolerance/3);if(closed)points.pop();if(points.length>=2)paths.push({points,closed});}
  }
 }finally{host.remove();}
 return normalize(paths);
}
export function tracePixels(data,width,height,threshold=160,tolerance=0.8){
 const on=(x,y)=>x>=0&&y>=0&&x<width&&y<height&&data[(y*width+x)*4+3]>100&&(data[(y*width+x)*4]*0.2126+data[(y*width+x)*4+1]*0.7152+data[(y*width+x)*4+2]*0.0722)<threshold;
 const edges=new Map(),key=(x,y)=>y*(width+1)+x;
 function add(x,y,a,b){const k=key(x,y);if(!edges.has(k))edges.set(k,[]);edges.get(k).push(key(a,b));}
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(on(x,y)){
  if(!on(x,y-1))add(x,y,x+1,y);if(!on(x+1,y))add(x+1,y,x+1,y+1);
  if(!on(x,y+1))add(x+1,y+1,x,y+1);if(!on(x-1,y))add(x,y+1,x,y);
 }
 const paths=[];let vertices=0;
 while(edges.size){const first=edges.keys().next().value;let k=first,pts=[],limit=0;
  do {pts.push({x:k%(width+1),y:height-Math.floor(k/(width+1))});const list=edges.get(k);if(!list?.length)break;const next=list.pop();if(!list.length)edges.delete(k);k=next;if(++limit>width*height*4)throw Error('圖片輪廓無法閉合。');}while(k!==first);
  if(pts.length>=4){pts.push(pts[0]);pts=simplify(pts,tolerance);pts.pop();if(pts.length>=3){vertices+=pts.length;if(vertices>100000)throw Error('圖片輪廓過於複雜，請降低解析度或移除雜點。');paths.push({points:pts,closed:true});}}
 }return normalize(paths);
}
export async function imageFile(file,threshold=160){
 if(file.size>25*1024*1024)throw Error('圖片超過 25 MiB。');
 if(/\.svg$/i.test(file.name))return svgPaths(await file.text());
 if(!/\.(png|jpe?g|bmp|webp)$/i.test(file.name))throw Error('請上傳 PNG、JPG、BMP、WebP 或 SVG。');
 const bitmap=await createImageBitmap(file);try{
  const scale=Math.min(1,1000/Math.max(bitmap.width,bitmap.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0,c.width,c.height);return tracePixels(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height,threshold);
 }finally{bitmap.close();}
}
export async function textPaths(text,font='sans-serif'){
 if(!text.trim())throw Error('請先輸入文字。');if(text.length>120)throw Error('每個文字物件最多 120 字。');
 const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true}),size=120;await document.fonts.load(`${size}px ${font}`,text);
 ctx.font=`bold ${size}px ${font}`;const lines=text.split('\n'),width=Math.max(...lines.map(l=>ctx.measureText(l).width));
 if(width>12000||lines.length>20)throw Error('文字過長，請分成多個物件。');c.width=Math.ceil(width)+30;c.height=lines.length*150+30;
 ctx.font=`bold ${size}px ${font}`;ctx.fillStyle='#000';ctx.textBaseline='top';lines.forEach((l,i)=>ctx.fillText(l,15,15+i*150));
 return tracePixels(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height,180,0.6);
}
export function worldPaths(item){const r=item.rotation*Math.PI/180,cs=Math.cos(r),sn=Math.sin(r);return item.geometry.paths.map(s=>({...s,points:s.points.map(p=>{
 const x=(p.x-0.5)*item.width,y=(p.y-0.5)*item.height;return {x:item.x+x*cs-y*sn,y:item.y+x*sn+y*cs};})}));}
