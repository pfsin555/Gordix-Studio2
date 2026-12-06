import {worktableModel,cornerGeometry} from './worktables.js';
export function worktableGroup(T,record,stock){
 const d=worktableModel(record,stock),group=new T.Group();group.name='worktable';group.userData.dimensions=d;
 const gray=new T.MeshStandardMaterial({color:0xd2d5da,roughness:.85}),black=new T.MeshStandardMaterial({color:0x17191c,roughness:.7});
 const desk=new T.Mesh(new T.BoxGeometry(d.width,d.height,25),gray);desk.name='tabletop';desk.position.z=d.top-12.5;group.add(desk);
 for(const p of d.pins){const shape=new T.Shape(),seat=cornerGeometry(d,p);shape.moveTo(seat.outline[0].x,seat.outline[0].y);for(const point of seat.outline.slice(1))shape.lineTo(point.x,point.y);shape.closePath();
  const plate=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:3,bevelEnabled:false,curveSegments:10}),black);plate.name='corner-seat';plate.position.z=d.top;group.add(plate);
  const pin=new T.Mesh(new T.CylinderGeometry(2,2,20,12),black);pin.name='anchor-pin';pin.rotation.x=Math.PI/2;pin.position.set(p.x,p.y,d.top+13);group.add(pin);
 }
 const plane=new T.Mesh(new T.PlaneGeometry(d.area.width,d.area.height),new T.MeshBasicMaterial({color:0xa8ddb0,transparent:true,opacity:.4,depthWrite:false,side:T.DoubleSide}));plane.name='work-area';plane.position.z=d.top+.15;plane.renderOrder=1;group.add(plane);
 const points=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([x,y])=>new T.Vector3(x*d.area.width/2,y*d.area.height/2,d.top+.3)),line=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0x7dbc8b,transparent:true,opacity:.8,depthTest:false}));line.name='work-area-border';line.renderOrder=3;group.add(line);return group;
}
