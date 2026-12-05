import {gcode,toolKey} from './planner.js';
export function toolPrograms(plan){
 const runs=[];for(let i=0;i<plan.operations.length;i++){const op=plan.operations[i],last=runs.at(-1);if(!plan.splitOperations&&last?.key===toolKey(op.config))last.indices.push(i);else runs.push({key:toolKey(op.config),indices:[i],config:op.config});}
 return runs.map((run,index)=>{const remap=new Map(run.indices.map((old,i)=>[old,i])),moves=plan.moves.filter(m=>remap.has(m.op)).map(m=>({...m,op:remap.get(m.op)})),c=run.config;
  if(moves.length)moves.unshift({from:{x:0,y:0,z:2},to:{x:moves[0].from.x,y:moves[0].from.y,z:2},rapid:true,feed:0,op:0});
  const type=c.mode==='laser'?'laser-pen':c.toolType==='v'||c.mode==='vcarve'?'V'+c.angle:c.toolType==='ball'?'ball':'flat',name=String(index+1).padStart(2,'0')+'_'+(plan.splitOperations?c.mode+'_':'')+type+(c.mode==='laser'?'':'_'+c.diameter+'mm')+'.nc';
  const content=gcode({...plan,operations:run.indices.map(i=>plan.operations[i]),moves});return {name,content,toolId:c.toolId,diameter:c.diameter,type,operations:run.indices.length};
 });
}
// Store-only ZIP: all generated machine files, no external runtime dependency.
export function programsZip(files){
 const encoder=new TextEncoder(),parts=[],directory=[];let offset=0;
 const table=Uint32Array.from({length:256},(_,n)=>{for(let j=0;j<8;j++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
 const crc=data=>{let n=0xffffffff;for(const byte of data)n=table[(n^byte)&255]^(n>>>8);return (n^0xffffffff)>>>0;};
 for(const file of files){const name=encoder.encode(file.name),data=encoder.encode(file.content),sum=crc(data),local=new Uint8Array(30+name.length),l=new DataView(local.buffer);l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint16(12,0x21,true);l.setUint32(14,sum,true);l.setUint32(18,data.length,true);l.setUint32(22,data.length,true);l.setUint16(26,name.length,true);local.set(name,30);parts.push(local,data);
  const central=new Uint8Array(46+name.length),v=new DataView(central.buffer);v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x800,true);v.setUint16(14,0x21,true);v.setUint32(16,sum,true);v.setUint32(20,data.length,true);v.setUint32(24,data.length,true);v.setUint16(28,name.length,true);v.setUint32(42,offset,true);central.set(name,46);directory.push(central);offset+=local.length+data.length;
 }
 const size=directory.reduce((n,a)=>n+a.length,0),end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);parts.push(...directory,end);const result=new Uint8Array(offset+size+22);let at=0;for(const part of parts){result.set(part,at);at+=part.length;}return result;
}
