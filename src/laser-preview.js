// Surface marks use final strokes and their power, without simulating material removal.
export function laserMarks(plan){
 const positions=[],colors=[];
 for(const op of plan.operations||[]){if(op.config.mode!=='laser')continue;
  for(const stroke of op.strokes){const points=stroke.closed?[...stroke.points,stroke.points[0]]:stroke.points;
   for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],power=b.power||0;if(!power)continue;const length=Math.hypot(b.x-a.x,b.y-a.y);if(length<1e-7)continue;
    const band=stroke.band||{x:-(b.y-a.y)/length*0.1,y:(b.x-a.x)/length*0.1},vertices=[{x:a.x-band.x,y:a.y-band.y},{x:b.x-band.x,y:b.y-band.y},{x:b.x+band.x,y:b.y+band.y},{x:a.x-band.x,y:a.y-band.y},{x:b.x+band.x,y:b.y+band.y},{x:a.x+band.x,y:a.y+band.y}],shade=power/255;
    for(const p of vertices){positions.push(p.x,p.y,0.015);colors.push((216-160*shade)/255,(195-160*shade)/255,(161-140*shade)/255);}
   }
  }
 }return {positions,colors};
}
