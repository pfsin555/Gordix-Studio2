import fs from 'node:fs';
import path from 'node:path';
import {deflateSync} from 'node:zlib';
// Rasterize the existing GORDIX X paths; no image service or font dependency.
export function makeIcons(root,html){
 const logo=html.match(/<span class="brandmark">([\s\S]*?)<\/span>/)[1],polygons=[];
 for(const [,d] of logo.matchAll(/<path d="([^"]+)"/g)){
  const tokens=d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g);let i=0,command,x=0,y=0,points=[];
  while(i<tokens.length){if(/[a-z]/i.test(tokens[i]))command=tokens[i++];if(/[zZ]/.test(command))break;
   const relative=command===command.toLowerCase(),number=()=>Number(tokens[i++]);
   if(command.toLowerCase()==='m'){x=number();y=number();points.push([x,y]);}
   else if(command.toLowerCase()==='c'){let a=number(),b=number(),c=number(),d=number(),e=number(),f=number();if(relative){a+=x;b+=y;c+=x;d+=y;e+=x;f+=y;}const sx=x,sy=y;for(let step=1;step<=24;step++){const t=step/24,u=1-t;points.push([u*u*u*sx+3*u*u*t*a+3*u*t*t*c+t*t*t*e,u*u*u*sy+3*u*u*t*b+3*u*t*t*d+t*t*t*f]);}x=e;y=f;}
   else throw Error('Unsupported logo command '+command);
  }polygons.push(points.map(([x,y])=>[(x-190)/45*.68+.16,(y-18)/35*.53+.235]));
 }
 const crc=bytes=>{let n=0xffffffff;for(const b of bytes){n^=b;for(let j=0;j<8;j++)n=(n>>>1)^((n&1)?0xedb88320:0);}return (n^0xffffffff)>>>0;};
 const chunk=(type,data)=>{const kind=Buffer.from(type),length=Buffer.alloc(4),sum=Buffer.alloc(4);length.writeUInt32BE(data.length);sum.writeUInt32BE(crc(Buffer.concat([kind,data])));return Buffer.concat([length,kind,data,sum]);};
 const inside=(x,y,p)=>{let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;}return hit;};
 fs.mkdirSync(path.join(root,'icons'),{recursive:true});
 for(const size of [192,512]){const pixels=Buffer.alloc(size*(1+size*4));for(let y=0;y<size;y++)for(let x=0;x<size;x++){let white=0;for(const dy of [.25,.75])for(const dx of [.25,.75])if(polygons.some(p=>inside((x+dx)/size,(y+dy)/size,p)))white++;const at=y*(1+size*4)+1+x*4;for(let c=0;c<3;c++)pixels[at+c]=Math.round([237,109,58][c]+(255-[237,109,58][c])*white/4);pixels[at+3]=255;}const header=Buffer.alloc(13);header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=6;fs.writeFileSync(path.join(root,'icons',`icon-${size}.png`),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]));}
}
