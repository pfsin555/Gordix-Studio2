export class Preview {
 constructor(container){
  const T=window.THREE;if(!T)throw Error('3D 函式庫未載入。');this.T=T;this.container=container;
  this.scene=new T.Scene();this.scene.background=new T.Color('#111a25');
  this.camera=new T.PerspectiveCamera(40,1,0.1,15000);this.camera.up.set(0,0,1);
  this.renderer=new T.WebGLRenderer({antialias:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));container.append(this.renderer.domElement);
  this.controls=new T.OrbitControls(this.camera,this.renderer.domElement);this.controls.addEventListener('change',()=>this.render());
  this.scene.add(new T.HemisphereLight(0xeaf4ff,0x4b3a25,1.1));const light=new T.DirectionalLight(0xffffff,0.8);light.position.set(80,-100,250);this.scene.add(light);
  this.group=new T.Group();this.scene.add(this.group);new ResizeObserver(()=>this.resize()).observe(container);this.resize();
 }
 clear(){for(const o of [...this.group.children]){this.group.remove(o);o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();}this.paths=null;}
 setTheme(theme){this.scene.background.set(theme==='dark'?'#111a25':'#e5ebf1');this.render();}
 show(plan,sim){
  this.clear();const T=this.T,{width:w,height:h,thickness:t}=plan.stock,{nx,ny,dx,dy,heights:z}=sim;
  const vertices=[],colors=[],indices=[],bottom=-t;
  for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
   const height=z[y*(nx+1)+x];vertices.push(x*dx,y*dy,height);const a=Math.min(1,-height/Math.max(t,0.001));colors.push(0.71-a*0.12,0.52-a*0.17,0.32-a*0.12);
  }
  const topCount=vertices.length/3;
  for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){vertices.push(x*dx,y*dy,bottom);colors.push(0.36,0.25,0.15);}
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
   const a=y*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1;
   if(z[a]>bottom+0.001||z[b]>bottom+0.001||z[d]>bottom+0.001){indices.push(a,b,d,a+topCount,d+topCount,b+topCount);}
   if(z[a]>bottom+0.001||z[d]>bottom+0.001||z[c]>bottom+0.001){indices.push(a,d,c,a+topCount,c+topCount,d+topCount);}
  }
  const wall=(a,b)=>indices.push(a,a+topCount,b,b,a+topCount,b+topCount);
  for(let x=0;x<nx;x++){wall(x+1,x);wall(ny*(nx+1)+x,ny*(nx+1)+x+1);}
  for(let y=0;y<ny;y++){wall(y*(nx+1),(y+1)*(nx+1));wall((y+1)*(nx+1)+nx,y*(nx+1)+nx);}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:0.88,side:T.DoubleSide}));this.group.add(mesh);
  const cut=[],rapid=[];for(const m of plan.moves){const out=m.rapid?rapid:cut;out.push(m.from.x,m.from.y,m.from.z+0.06,m.to.x,m.to.y,m.to.z+0.06);}
  this.paths=new T.Group();for(const [p,color,opacity] of [[cut,0x65e1cb,0.85],[rapid,0xeeb66e,0.24]]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));this.paths.add(new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:true,opacity})));}this.group.add(this.paths);
  this.paths.visible=document.querySelector('#showPaths').checked;
  this.stock=plan.stock;this.home();
 }
 blank(stock){this.show({stock,moves:[],operations:[]},{nx:1,ny:1,dx:stock.width,dy:stock.height,heights:new Float32Array(4)});}
 home(){if(!this.stock)return;const {width:w,height:h}=this.stock,d=Math.max(w,h);this.controls.target.set(w/2,h/2,-this.stock.thickness/3);this.camera.position.set(w/2+d*0.9,h/2-d*1.1,d*1.2);this.controls.update();this.render();}
 resize(){const w=Math.max(1,this.container.clientWidth),h=Math.max(1,this.container.clientHeight);this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.render();}
 render(){this.renderer.render(this.scene,this.camera);}
}
