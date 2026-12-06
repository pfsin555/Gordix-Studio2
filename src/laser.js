import {areaFaces,fillLines,validateLaserRegions} from './laser-fill.js';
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
export function rasterFramePath(asset){const [o,r,b]=asset.frame;return {closed:true,points:[o,r,{x:r.x+b.x-o.x,y:r.y+b.y-o.y},b]};}
export function laserAreas(item){return areaFaces(item.raster?[rasterFramePath(item.raster),...rasterPaths(item.raster)]:item.paths,!!item.raster);}
export function laserStrokes(item,c){
 const asset=item.raster,format=c.laserFormat??asset?.format??'outline',overrides=validateLaserRegions(c.laserRegions),custom=Object.keys(overrides).length>0;
 const source=asset?rasterPaths:null,basePaths=asset?[rasterFramePath(asset)]:item.paths;
 if(format==='outline'&&!custom)return (asset?source(asset):item.paths).filter(s=>s.points.length>1).map(s=>({...s,feed:c.laserFeed,points:s.points.map(p=>({...p,z:0,power:c.laserPower}))}));
 const scopes=custom?laserAreas(item).map(a=>{const setting=overrides[a.id];return {...a,enabled:setting?.enabled??a.enabled,config:{...c,...setting?.config}};}):[{paths:basePaths,enabled:true,config:{...c,laserFormat:format}}],strokes=[];let samples=0,outputPoints=0;
 if(custom&&!asset&&format==='outline')for(const path of item.paths.filter(s=>!s.closed&&s.points.length>1))strokes.push({...path,feed:c.laserFeed,points:path.points.map(p=>({...p,z:0,power:c.laserPower}))});
 let gray,integral,stride,inverse;
 if(asset){gray=decodeGray(asset);stride=asset.width+1;integral=new Float64Array(stride*(asset.height+1));for(let y=0;y<asset.height;y++){let sum=0;for(let x=0;x<asset.width;x++){sum+=gray[y*asset.width+x];integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+sum;}}
  const [o,r,b]=asset.frame,rx=r.x-o.x,ry=r.y-o.y,bx=b.x-o.x,by=b.y-o.y,det=rx*by-ry*bx;if(Math.abs(det)<1e-12)throw Error('invalidDimensions');inverse=p=>({u:((p.x-o.x)*by-(p.y-o.y)*bx)/det,v:(rx*(p.y-o.y)-ry*(p.x-o.x))/det});
 }
 const cumulative=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y),jx=Math.min(asset.width,ix+1),jy=Math.min(asset.height,iy+1),u=x-ix,v=y-iy;return integral[iy*stride+ix]*(1-u)*(1-v)+integral[iy*stride+jx]*u*(1-v)+integral[jy*stride+ix]*(1-u)*v+integral[jy*stride+jx]*u*v;};
 function sample(p,du,dv){const uv=inverse(p),halfU=Math.max(Math.abs(du)/2,.5/asset.width),halfV=Math.max(Math.abs(dv)/2,.5/asset.height),x0=Math.max(0,Math.min(asset.width,(uv.u-halfU)*asset.width)),x1=Math.max(0,Math.min(asset.width,(uv.u+halfU)*asset.width)),y0=Math.max(0,Math.min(asset.height,(uv.v-halfV)*asset.height)),y1=Math.max(0,Math.min(asset.height,(uv.v+halfV)*asset.height));if(x1-x0<1e-9||y1-y0<1e-9)return 255;return Math.max(0,Math.min(255,(cumulative(x1,y1)-cumulative(x0,y1)-cumulative(x1,y0)+cumulative(x0,y0))/((x1-x0)*(y1-y0))));}
 for(const scope of scopes){if(!scope.enabled)continue;const config=scope.config;
  if(config.laserFormat==='outline'){if(asset&&scope.index===0&&!overrides[scope.id])continue;for(const path of asset&&scope.index>0?scope.paths.slice(0,1):scope.paths)strokes.push({...path,feed:config.laserFeed,points:path.points.map(p=>({...p,z:0,power:config.laserPower}))});continue;}
  for(const line of fillLines(scope.paths,config.laserSpacing??2,config.laserAngle??0)){
   const length=Math.hypot(line.b.x-line.a.x,line.b.y-line.a.y),n=asset?Math.max(1,Math.ceil(length/c.tolerance)):1;if((samples+=n)>3000000)throw Error('laserTooDense');const start=asset?inverse(line.a):null,end=asset?inverse(line.b):null,powers=[];
   for(let k=0;k<n;k++){const t=(k+.5)/n,p={x:line.a.x+(line.b.x-line.a.x)*t,y:line.a.y+(line.b.y-line.a.y)*t},g=asset?sample(p,(end.u-start.u)/n,(end.v-start.v)/n):0;const power=config.laserFormat==='threshold'?(g<(asset?.threshold??160)?config.laserPower:0):(g>254.999?0:Math.max(10,Math.round((255-g)/255*config.laserPower)));powers.push(power);}
   const at=k=>({x:line.a.x+(line.b.x-line.a.x)*k/n,y:line.a.y+(line.b.y-line.a.y)*k/n,z:0}),points=[at(0)];
   for(let k=0;k<n;){const first=k,power=powers[k];while(k<n&&powers[k]===power)k++;if(!power&&first===0)points[0]=at(k);else points.push({...at(k),power});}while(points.length>1&&!points.at(-1).power)points.pop();if(points.length>1){outputPoints+=points.length;if(outputPoints>500000)throw Error('laserTooDense');strokes.push({points,closed:false,band:line.band,feed:config.laserFeed});}
  }
 }return strokes;
}
