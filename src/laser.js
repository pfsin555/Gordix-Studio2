import {traceContours} from './tracing.js';
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export const imageFrame=()=>[{x:0,y:1},{x:1,y:1},{x:0,y:0}];
export function encodeGray(bytes){let out='';for(let i=0;i<bytes.length;i+=3){const n=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);out+=alphabet[n>>>18]+alphabet[(n>>>12)&63]+(i+1<bytes.length?alphabet[(n>>>6)&63]:'=')+(i+2<bytes.length?alphabet[n&63]:'=');}return out;}
export function decodeGray(asset){const out=new Uint8Array(asset.width*asset.height);let k=0;for(let i=0;i<asset.data.length;i+=4){const n=(alphabet.indexOf(asset.data[i])<<18)|(alphabet.indexOf(asset.data[i+1])<<12)|(Math.max(0,alphabet.indexOf(asset.data[i+2]))<<6)|Math.max(0,alphabet.indexOf(asset.data[i+3]));for(const shift of [16,8,0])if(k<out.length)out[k++]=(n>>>shift)&255;}return out;}
export function validateRaster(asset){
 if(!asset)return undefined;const {width,height,data,format,threshold,smoothing}=asset;
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>1600||height>1600||width*height>2560000||typeof data!=='string'||data.length!==4*Math.ceil(width*height/3)||!/^[A-Za-z0-9+/]*={0,2}$/.test(data)||!['grayscale','threshold','outline'].includes(format)||!Number.isFinite(threshold)||threshold<1||threshold>254||![0,0.6,1].includes(smoothing))throw Error('invalidProject');
 const frame=asset.frame||imageFrame();if(!Array.isArray(frame)||frame.length!==3||frame.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>10||Math.abs(p.y)>10))throw Error('invalidProject');
 return {width,height,data,format,threshold,smoothing,frame:frame.map(p=>({...p}))};
}
export function adjustedGray(raster,brightness=0,contrast=0,gamma=1){
 const values=new Uint8Array(raster.width*raster.height),factor=Math.pow(2,contrast/50);
 for(let i=0;i<values.length;i++){const k=i*4,a=raster.data[k+3]/255,l=(raster.data[k]*0.2126+raster.data[k+1]*0.7152+raster.data[k+2]*0.0722)*a+255*(1-a),v=Math.max(0,Math.min(1,((l/255-0.5)*factor+0.5)+brightness/100));values[i]=Math.round(255*Math.pow(v,1/gamma));}return values;
}
export function grayRGBA(values){const rgba=new Uint8ClampedArray(values.length*4);for(let i=0;i<values.length;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=values[i];rgba[i*4+3]=255;}return rgba;}
export function rasterContours(asset){return traceContours(grayRGBA(decodeGray(asset)),asset.width,asset.height,asset.threshold,asset.smoothing).map(s=>({...s,points:s.points.map(p=>({x:Math.max(0,Math.min(1,p.x/asset.width)),y:Math.max(0,Math.min(1,p.y/asset.height))}))}));}
export function rasterPaths(asset){const [o,r,b]=asset.frame;return rasterContours(asset).map(s=>({...s,points:s.points.map(p=>({x:o.x+(r.x-o.x)*p.x+(b.x-o.x)*(1-p.y),y:o.y+(r.y-o.y)*p.x+(b.y-o.y)*(1-p.y)}))}));}
export function laserStrokes(item,c){
 if(!item.raster)return item.paths.filter(s=>s.points.length>1).map(s=>({...s,points:s.points.map(p=>({...p,z:0,power:c.laserPower}))}));
 const asset=item.raster,frame=asset.frame,[o,right,bottom]=frame,map=(u,v)=>({x:o.x+(right.x-o.x)*u+(bottom.x-o.x)*v,y:o.y+(right.y-o.y)*u+(bottom.y-o.y)*v,z:0});
 if(asset.format==='outline')return rasterContours(asset).map(s=>({...s,points:s.points.map(p=>({...map(p.x,1-p.y),power:c.laserPower}))}));
 const width=Math.hypot(right.x-o.x,right.y-o.y),height=Math.hypot(bottom.x-o.x,bottom.y-o.y),cols=Math.max(1,Math.ceil(width/c.tolerance)),rows=Math.max(1,Math.ceil(height/c.tolerance));
 if(cols*rows>500000)throw Error('laserTooDense');
 const gray=decodeGray(asset),strokes=[],band={x:(bottom.x-o.x)/rows/2,y:(bottom.y-o.y)/rows/2};
 // Area-average source pixels to avoid aliasing or losing fine marks when reducing resolution.
 const stride=asset.width+1,integral=new Float64Array(stride*(asset.height+1));
 for(let y=0;y<asset.height;y++){let sum=0;for(let x=0;x<asset.width;x++){sum+=gray[y*asset.width+x];integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+sum;}}
 const cumulative=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y),jx=Math.min(asset.width,ix+1),jy=Math.min(asset.height,iy+1),u=x-ix,v=y-iy;return integral[iy*stride+ix]*(1-u)*(1-v)+integral[iy*stride+jx]*u*(1-v)+integral[jy*stride+ix]*(1-u)*v+integral[jy*stride+jx]*u*v;};
 for(let y=0;y<rows;y++){const powers=[];for(let x=0;x<cols;x++){const x0=x/cols*asset.width,x1=(x+1)/cols*asset.width,y0=y/rows*asset.height,y1=(y+1)/rows*asset.height,g=Math.max(0,Math.min(255,(cumulative(x1,y1)-cumulative(x0,y1)-cumulative(x1,y0)+cumulative(x0,y0))/((x1-x0)*(y1-y0))));powers.push(asset.format==='threshold'?(g<asset.threshold?c.laserPower:0):(g>254.999?0:Math.max(10,Math.round((255-g)/255*c.laserPower))));}
  const reverse=y%2===1;if(reverse)powers.reverse();const edge=x=>reverse?1-x/cols:x/cols,v=(y+0.5)/rows,points=[map(edge(0),v)];
  for(let x=0;x<cols;){const start=x,power=powers[x];while(x<cols&&powers[x]===power)x++;if(!power&&start===0)points[0]=map(edge(x),v);else points.push({...map(edge(x),v),power});}
  while(points.length>1&&!points.at(-1).power)points.pop();if(points.length>1)strokes.push({points,closed:false,band});
 }return strokes;
}
