import {prepareCuts,materialFromCuts,combineMaterial} from './material.js';
export function createPreviewCache(){return {cuts:new Map(),components:new Map(),serial:0,prefix:Math.random().toString(36).slice(2)};}
export function incrementalSimulation(plan,cache,onProgress=()=>{}){
 const needed=new Set(),buckets=new Map(),records=[];let reusedObjects=0;
 for(let i=0;i<plan.operations.length;i++){const op=plan.operations[i];if(op.config.mode==='laser')continue;const key=op.geometryKey||JSON.stringify([plan.stock,op.config,op.strokes]);const old=cache.cuts.get(op.id);if(old?.key===key){records.push(old);reusedObjects++;}else{needed.add(i);buckets.set(i,[]);records.push({id:op.id,key,index:i});}}
 for(const move of plan.moves)if(needed.has(move.op))buckets.get(move.op).push({...move,op:0});
 for(const record of records)if(record.index!==undefined){const op=plan.operations[record.index],cuts=prepareCuts({operations:[op],moves:buckets.get(record.index)});let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity;for(const c of cuts){x=Math.min(x,c.a.x-c.r,c.b.x-c.r);y=Math.min(y,c.a.y-c.r,c.b.y-c.r);X=Math.max(X,c.a.x+c.r,c.b.x+c.r);Y=Math.max(Y,c.a.y+c.r,c.b.y+c.r);}Object.assign(record,{cuts,box:{x,y,X,Y}});delete record.index;cache.cuts.set(record.id,record);}
 const active=new Set(records.map(r=>r.id));for(const id of cache.cuts.keys())if(!active.has(id))cache.cuts.delete(id);
 const groups=[];for(const record of records.filter(r=>r.cuts.length)){const touching=[];for(let i=0;i<groups.length;i++)if(groups[i].some(other=>{const a=record.box,b=other.box;return a.x<=b.X+1e-4&&a.X>=b.x-1e-4&&a.y<=b.Y+1e-4&&a.Y>=b.y-1e-4;}))touching.push(i);const group=[record];for(const i of touching.reverse())group.push(...groups.splice(i,1)[0]);groups.push(group);}
 const parts=[],keys=new Set();let reusedComponents=0,computedComponents=0;onProgress(0);
 for(let i=0;i<groups.length;i++){const group=groups[i],key=JSON.stringify([plan.stock,group.map(r=>[r.id,r.key]).sort((a,b)=>a[0].localeCompare(b[0]))]);keys.add(key);let part=cache.components.get(key);if(part)reusedComponents++;else{part={...materialFromCuts(plan.stock,group.flatMap(r=>r.cuts),[],p=>onProgress((i+p)/groups.length)),key:cache.prefix+':'+(++cache.serial)};cache.components.set(key,part);computedComponents++;}parts.push(part);onProgress((i+1)/groups.length);}
 for(const key of cache.components.keys())if(!keys.has(key))cache.components.delete(key);
 onProgress(1);return {...combineMaterial(plan.stock,parts),cacheStats:{reusedObjects,computedObjects:records.length-reusedObjects,reusedComponents,computedComponents}};
}
