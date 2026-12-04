// Heightfield material removal, driven by the SAME linear moves sent to the postprocessor.
export function simulate(plan,resolution=240){
 const {width,height,thickness}=plan.stock,cell=Math.max(width,height)/resolution;
 const nx=Math.max(2,Math.ceil(width/cell)),ny=Math.max(2,Math.ceil(height/cell)),dx=width/nx,dy=height/ny;
 const heights=new Float32Array((nx+1)*(ny+1));let samples=0;
 for(const move of plan.moves){if(move.rapid||Math.min(move.from.z,move.to.z)>=0)continue;
  const c=plan.operations[move.op].config,r=c.diameter/2,tan=Math.tan(c.angle*Math.PI/360),vbit=c.mode==='vcarve';
  const length=Math.hypot(move.to.x-move.from.x,move.to.y-move.from.y,move.to.z-move.from.z),n=Math.max(1,Math.ceil(length/(Math.min(dx,dy)*0.4)));
  for(let k=0;k<=n;k++){
   if(++samples>3000000)throw Error('3D 模擬計算量過大，請減少道次或降低精度。');
   const t=k/n,x=move.from.x+(move.to.x-move.from.x)*t,y=move.from.y+(move.to.y-move.from.y)*t,z=move.from.z+(move.to.z-move.from.z)*t;
   if(z>=0)continue;const rr=vbit?Math.min(r,-z*tan):r;
   for(let iy=Math.max(0,Math.ceil((y-rr)/dy));iy<=Math.min(ny,Math.floor((y+rr)/dy));iy++)for(let ix=Math.max(0,Math.ceil((x-rr)/dx));ix<=Math.min(nx,Math.floor((x+rr)/dx));ix++){
    const d=Math.hypot(ix*dx-x,iy*dy-y);if(d>rr)continue;const h=Math.max(-thickness,z+(vbit?d/tan:0)),index=iy*(nx+1)+ix;
    if(h<heights[index])heights[index]=h;
   }
  }
 }return {nx,ny,dx,dy,heights,cell:Math.max(dx,dy)};
}
