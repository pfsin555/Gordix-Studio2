export const PATH_COLORS=Object.freeze({rapid:0xef4444,cutting:0x22c55e});
export const DESIGN_COLOR=0x3b82f6;
// Source artwork is drawn before cutter compensation, always on the stock top.
export function designSegments(paths){const segments=[];
 for(const path of paths){const points=path.points;if(points.length<2)continue;
  const count=points.length-1+(path.closed?1:0);for(let i=0;i<count;i++){const a=points[i],b=points[(i+1)%points.length];if(Math.hypot(a.x-b.x,a.y-b.y)<1e-9)continue;segments.push(a.x,a.y,0,b.x,b.y,0);}
 }return segments;
}
export function pathSegments(moves){const rapid=[],cutting=[];for(const m of linearMoves(moves))(m.rapid?rapid:cutting).push(m.from.x,m.from.y,m.from.z,m.to.x,m.to.y,m.to.z);return {rapid,cutting};}
import {linearMoves} from './arcs.js';
