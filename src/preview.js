import {worktableGroup} from './worktable-model.js';
import {envelopeIndex,heightAt} from './material.js';
import {laserMarks} from './laser-preview.js';
import {pathSegments,PATH_COLORS,designSegments,DESIGN_COLOR} from './path-display.js';
export class Preview{
 constructor(container){const T=window.THREE;if(!T)throw Error('3D 函式庫未載入。');this.T=T;this.container=container;
  this.scene=new T.Scene();this.scene.background=new T.Color('#111a25');this.camera=new T.PerspectiveCamera(40,1,0.1,20000);this.camera.up.set(0,0,1);
  this.renderer=new T.WebGLRenderer({antialias:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));container.append(this.renderer.domElement);
  this.controls=new T.OrbitControls(this.camera,this.renderer.domElement);this.controls.addEventListener('change',()=>this.render());
  this.scene.add(new T.HemisphereLight(0xffffff,0x5c4631,0.9));const light=new T.DirectionalLight(0xffffff,0.65);light.position.set(100,-200,500);this.scene.add(light);
  this.group=new T.Group();this.scene.add(this.group);new ResizeObserver(()=>this.resize()).observe(container);this.resize();
  this.renderer.domElement.addEventListener('pointerup',e=>{if(!this.regionPicking||!this.onRegionPick)return;const rect=this.renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),this.camera);const hit=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),0),new T.Vector3());if(hit)this.onRegionPick({x:hit.x,y:hit.y});});
 }
 setRegionPicking(active,handler){this.regionPicking=!!active;this.onRegionPick=handler;if(this.controls)this.controls.enabled=!active;}
 setLaserSelection(paths){
  if(this.selectionOverlay){this.group.remove(this.selectionOverlay);this.selectionOverlay.geometry.dispose();this.selectionOverlay.material.dispose();this.selectionOverlay=null;}
  if(paths.length){const T=this.T,loops=paths.map(s=>s.points),all=loops.flat(),outer=loops[0].map(p=>new T.Vector2(p.x,p.y)),holes=loops.slice(1).map(L=>L.map(p=>new T.Vector2(p.x,p.y))),positions=[];
   for(const face of T.ShapeUtils.triangulateShape(outer,holes))for(const i of face)positions.push(all[i].x,all[i].y,.025);const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));this.selectionOverlay=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0xf59e0b,transparent:true,opacity:.35,side:T.DoubleSide,depthTest:false,depthWrite:false}));this.selectionOverlay.renderOrder=14;this.group.add(this.selectionOverlay);
  }this.render();
 }
 clear(){this.group.traverse(o=>{o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();});this.group.clear();this.selectionOverlay=null;this.paths=null;this.model=null;this.design=null;this.designPaths=[];}
 setTheme(theme){this.scene.background.set(theme==='dark'?'#111a25':'#e5ebf1');this.render();}
 setVisibility(model,paths,design=false){if(this.tableGroup)this.tableGroup.visible=model;if(this.model)this.model.visible=model;if(this.paths)this.paths.visible=paths;
  if(design&&!this.design){const T=this.T,positions=designSegments(this.designPaths||[]);this.design=new T.Group();
   if(positions.length){const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));const lines=new T.LineSegments(geometry,new T.LineBasicMaterial({color:DESIGN_COLOR,depthTest:false,depthWrite:false,transparent:true,opacity:0.95}));lines.renderOrder=12;this.design.add(lines);}this.group.add(this.design);
  }
  if(this.design)this.design.visible=design;this.render();
 }
 show(plan,simulation,{preserveCamera=false,designPaths=[]}={}){
  const wanted=new Set((simulation.parts||[]).map(p=>p.key));this.partCache ||= new Map();
  for(const [key,mesh]of this.partCache){mesh.parent?.remove(mesh);if(!wanted.has(key)){mesh.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});this.partCache.delete(key);}}
  this.clear();const T=this.T;this.model=new T.Group();this.group.add(this.model);
  if(simulation.parts){this.model.add(this.materialMesh(plan,{...simulation,surfaces:[],walls:[],cuts:[],curved:false}));for(const part of simulation.parts){let mesh=this.partCache.get(part.key);if(!mesh){mesh=this.materialMesh(plan,part,false);this.partCache.set(part.key,mesh);}this.model.add(mesh);}}
  else this.model.add(this.materialMesh(plan,simulation));
  const marks=laserMarks(plan);if(marks.positions.length){const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(marks.positions,3));geometry.setAttribute('color',new T.Float32BufferAttribute(marks.colors,3));this.model.add(new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));}
  this.paths=new T.Group();const segments=pathSegments(plan.moves);for(const kind of ['cutting','rapid']){if(!segments[kind].length)continue;const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(segments[kind],3));const lines=new T.LineSegments(geometry,new T.LineBasicMaterial({color:PATH_COLORS[kind],depthTest:false,transparent:true,opacity:0.9}));lines.renderOrder=kind==='rapid'?11:10;this.paths.add(lines);}this.group.add(this.paths);
  this.stock=plan.stock;this.designPaths=designPaths;this.setVisibility(document.querySelector('#showModel')?.checked!==false,!!document.querySelector('#showPaths')?.checked,!!document.querySelector('#showDesign')?.checked);if(!preserveCamera)this.home();
 }
 materialMesh(plan,sim,stockShell=true){const T=this.T,{width:w,height:h,thickness:t}=plan.stock,beige=[],brown=[],walls=[],vRed=[],vWalls=[],pBlue=[],pWalls=[],bottom=-t;
  const tri=(out,a,b,c)=>out.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
  function faces(shape,callback){const points=[shape.outer,...shape.holes].flat(),outer=shape.outer.map(p=>new T.Vector2(p.x,p.y)),holes=shape.holes.map(L=>L.map(p=>new T.Vector2(p.x,p.y)));
   for(const face of T.ShapeUtils.triangulateShape(outer,holes))callback(points[face[0]],points[face[1]],points[face[2]]);
  }
  for(const shape of (stockShell?sim.stockFaces:[]))faces(shape,(a,b,c)=>tri(beige,{...a,z:0},{...b,z:0},{...c,z:0}));
  const index=envelopeIndex(sim.cuts||[],sim.masks||[]),vCuts=(sim.cuts||[]).filter(c=>c.kind==='v'),vIndex=envelopeIndex(vCuts,sim.masks||[]);let triangles=0;
  const pCuts=(sim.cuts||[]).filter(c=>c.mode==='pocket'),pIndex=envelopeIndex(pCuts,sim.masks||[]);
  const colorAt=(x,y)=>{const z=heightAt(index,x,y,bottom);if(z>=-.0001)return 0;if(pCuts.length&&Math.abs(heightAt(pIndex,x,y,bottom)-z)<.03)return 2;if(vCuts.length&&Math.abs(heightAt(vIndex,x,y,bottom)-z)<.03)return 1;return 0;};
  for(const surface of sim.surfaces){
   function refine(a,b,c,depth=0){if([a,b,c].every(p=>p.z<=bottom+1e-6))return;
    const p={x:(a.x+b.x+c.x)/3,y:(a.y+b.y+c.y)/3},z=Math.max(-surface.hi,Math.min(-surface.lo,heightAt(index,p.x,p.y,bottom)));
    if(sim.curved&&depth<5&&triangles<180000&&Math.abs(z-(a.z+b.z+c.z)/3)>0.02){p.z=z;refine(a,b,p,depth+1);refine(b,c,p,depth+1);refine(c,a,p,depth+1);return;}
    const color=colorAt(p.x,p.y);tri(color===2?pBlue:color===1?vRed:brown,a,b,c);triangles++;
   }faces(surface,refine);
  }
  for(const wall of sim.walls){const {a,b,za,zb}=wall,A={...a,z:Math.min(0,za.top)},B={...b,z:Math.min(0,zb.top)},C={...b,z:zb.bottom},D={...a,z:za.bottom},color=colorAt((a.x+b.x)/2,(a.y+b.y)/2),out=color===2?pWalls:color===1?vWalls:walls;tri(out,A,B,C);tri(out,A,C,D);}
  for(const shape of (stockShell?sim.bottomFaces:[]))faces(shape,(a,b,c)=>tri(beige,{...c,z:bottom},{...b,z:bottom},{...a,z:bottom}));
  const corners=[{x:-w/2,y:-h/2},{x:w/2,y:-h/2},{x:w/2,y:h/2},{x:-w/2,y:h/2}];for(let i=0;stockShell&&i<4;i++){const a=corners[i],b=corners[(i+1)%4];tri(beige,{...a,z:0},{...a,z:bottom},{...b,z:bottom});tri(beige,{...a,z:0},{...b,z:bottom},{...b,z:0});}
  const model=new T.Group();
  const mesh=(positions,color,smooth=false)=>{if(!positions.length)return;const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();
   if(smooth){const normals=geometry.attributes.normal.array,map=new Map();for(let i=0;i<positions.length;i+=3){const key=positions.slice(i,i+3).map(v=>Math.round(v*10000)).join(',');let n=map.get(key);if(!n){n=[0,0,0,[]];map.set(key,n);}n[0]+=normals[i];n[1]+=normals[i+1];n[2]+=normals[i+2];n[3].push(i);}for(const n of map.values()){const length=Math.hypot(n[0],n[1],n[2])||1;for(const i of n[3]){normals[i]=n[0]/length;normals[i+1]=n[1]/length;normals[i+2]=n[2]/length;}}}
   const material=new T.MeshStandardMaterial({color,roughness:0.85,side:T.DoubleSide});if((positions===brown||positions===vRed||positions===pBlue)&&sim.passLines?.length){material.polygonOffset=true;material.polygonOffsetFactor=1;material.polygonOffsetUnits=1;}model.add(new T.Mesh(geometry,material));
  };mesh(beige,0xd8c3a1);mesh(brown,0x67452c,sim.curved);mesh(walls,0x67452c);mesh(vRed,0xef4444,sim.curved);mesh(vWalls,0xef4444);mesh(pBlue,0x3b82f6,sim.curved);mesh(pWalls,0x3b82f6);
  if(sim.passLines?.length){const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(sim.passLines,3));const lines=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xb58b67,transparent:true,opacity:0.32,depthTest:true,depthWrite:false}));lines.renderOrder=2;model.add(lines);}
  return model;
 }
 blank(stock,designPaths=[]){const {width:w,height:h}=stock,outer=[{x:-w/2,y:-h/2},{x:w/2,y:-h/2},{x:w/2,y:h/2},{x:-w/2,y:h/2}],shape={outer,holes:[]};this.show({stock,moves:[]},{stockFaces:[shape],bottomFaces:[shape],surfaces:[],walls:[],cuts:[],curved:false},{designPaths});}
 setWorktable(record,stock,fit=false){const first=!this.tableGroup,key=JSON.stringify([record,stock.thickness]);if(key!==this.tableKey){if(this.tableGroup){this.scene.remove(this.tableGroup);this.tableGroup.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}this.tableGroup=worktableGroup(this.T,record,stock);this.scene.add(this.tableGroup);this.tableKey=key;this.tableGroup.visible=document.querySelector('#showModel')?.checked!==false;}if(fit||first)this.home();else this.render();}
 home(){if(!this.stock)return;const table=this.tableGroup?.userData.dimensions,d=Math.max(this.stock.width,this.stock.height,this.stock.thickness*2,table?table.width+120:0,table?table.height+240:0);this.controls.target.set(0,0,-this.stock.thickness/3);this.camera.position.set(d*0.9,-d*1.1,d*1.2);this.controls.update();this.render();}
 resize(){const w=Math.max(1,this.container.clientWidth),h=Math.max(1,this.container.clientHeight);this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.render();}
 render(){this.renderer.render(this.scene,this.camera);}
}
