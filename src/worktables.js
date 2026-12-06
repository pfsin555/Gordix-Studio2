export const TABLE_STORAGE='gordix-worktables-v1';
export function defaultWorktables(){return {1:{E:1460,S:2560,W:1460,N:2560,D:2947,X:1,Y:1},2:{E:1460,S:1340,W:1460,N:1340,D:1982,X:1,Y:1},3:{E:1440,S:1320,W:1440,N:1320,D:1953,X:1,Y:1},4:{E:840,S:1320,W:840,N:1320,D:1565,X:1,Y:1},5:{E:840,S:720,W:840,N:720,D:1106,X:1,Y:1}};}
export function validateWorktables(input){const out={};for(let id=1;id<=5;id++){const d=input?.[id];if(!d)throw Error('invalidWorktable');out[id]={};for(const key of ['N','S','E','W','D','X','Y']){const v=d[key];if(!Number.isFinite(v)||v<(['N','S','E','W'].includes(key)?600:0)||v>(key==='D'?2990:['N','S','E','W'].includes(key)?2600:10000))throw Error('invalidWorktable');out[id][key]=v;}}return out;}
// Identical usable-range calculation to the original table_conf.html draw().
export function workArea(d){const tan15=Math.tan(Math.PI/12);return {width:2*Math.round(Math.min(100+d.S/2-(d.W-240)/2*tan15,d.S/2-140)),height:2*Math.round(Math.min(100+d.W/2-(d.S-240)/2*tan15,d.W/2-140))};}
export function worktableModel(d,stock){const width=(d.N+d.S)/2-120,height=(d.E+d.W)/2-240;return {width,height,thickness:25,top:-stock.thickness,bottom:-stock.thickness-25,area:workArea(d),pins:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sy])=>({sx,sy,x:sx*(width/2+60),y:sy*(height/2+120)}))};}

export function cornerGeometry(d,p){const x=d.width/2,y=d.height/2;return {outline:[{x:p.sx*(x-60),y:p.sy*y},{x:p.x,y:p.y},{x:p.sx*x,y:p.sy*(y-60)}],holes:[]};}
