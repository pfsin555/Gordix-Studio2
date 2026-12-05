export const PATH_COLORS=Object.freeze({rapid:0xef4444,cutting:0x22c55e});
export function pathSegments(moves){const rapid=[],cutting=[];for(const m of linearMoves(moves))(m.rapid?rapid:cutting).push(m.from.x,m.from.y,m.from.z,m.to.x,m.to.y,m.to.z);return {rapid,cutting};}
import {linearMoves} from './arcs.js';
