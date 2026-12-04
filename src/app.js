import { imageFile,textPaths,worldPaths } from './importers.js';
import { gcode,validateStock } from './planner.js';
import { Preview } from './preview.js';
const $=s=>document.querySelector(s),NS='http://www.w3.org/2000/svg';
const defaults={mode:'pocket',diameter:3.175,depth:2,stepdown:1,stepover:35,feed:900,plunge:250,safeZ:5,spindle:12000,angle:90,tolerance:0.15,strategy:'raster'};
const names={outer:'外框切割',inner:'內框切割',pocket:'槽加工',vcarve:'V 雕刻',engrave:'沿線雕刻'};
let state={version:2,stock:{width:300,height:200,thickness:12},items:[],selected:null},history=[],future=[],plan=null,worker=null,job=0,preview=null,view='design',saveTimer,drag=null;
const copy=o=>JSON.parse(JSON.stringify(o));
const selected=()=>state.items.find(i=>i.id===state.selected);
function status(message,type=''){$('#status').textContent=message;$('#status').className=type;}
function checkpoint(){history.push(copy(state));if(history.length>40)history.shift();future=[];}
function dirty(){plan=null;$('#export').disabled=true;$('#generate').disabled=false;$('#generate').textContent='產生刀路與 3D 結果';if(worker){worker.terminate();worker=null;job++;}$('#warnings').hidden=true;
 for(const id of ['cutMetric','rapidMetric','timeMetric','resolutionMetric'])$('#'+id).textContent='—';
 if(view==='result'){setView('design');}status('設計已變更，請重新產生刀路。');clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem('gordix-studio2',JSON.stringify(state));}catch{status('自動儲存空間不足，請使用「儲存專案」下載。','error');}},400);
}
function node(tag,attrs={},parent){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent?.append(e);return e;}
function draw(){
 const g=$('#drawing');g.replaceChildren();const {width:w,height:h}=state.stock;
 node('rect',{x:0,y:0,width:w,height:h,fill:'#fff','stroke':'#b5c2cf','stroke-width':0.4},g);node('rect',{width:w,height:h,fill:'url(#grid)'},g);
 const art=node('g',{transform:`translate(0 ${h}) scale(1 -1)`},g),scale=Number($('#editor').getAttribute('viewBox')?.split(' ')[2])||w,sw=scale/800;
 for(const item of state.items){const group=node('g',{'data-id':item.id,opacity:item.enabled===false?0.25:1},art),paths=worldPaths(item);let d='';
  for(const shape of paths){if(!shape.points.length)continue;d+='M'+shape.points.map(p=>`${p.x},${p.y}`).join('L')+(shape.closed?'Z':'');}
  node('path',{d,fill:item.config.mode==='engrave'?'none':item.id===state.selected?'#f6b79355':'#b4c7d333','fill-rule':'evenodd',stroke:item.id===state.selected?'#e96835':'#526d80','stroke-width':sw*1.5,'pointer-events':'all'},group);
  if(item.id===state.selected){const angle=-item.rotation,r=node('g',{transform:`translate(${item.x} ${item.y}) rotate(${-angle})`,'pointer-events':'none'},art);
   node('rect',{x:-item.width/2,y:-item.height/2,width:item.width,height:item.height,fill:'none',stroke:'#e96835','stroke-width':sw,'stroke-dasharray':`${sw*5} ${sw*3}`},r);
   for(const x of [-item.width/2,item.width/2])for(const y of [-item.height/2,item.height/2])node('rect',{x:x-sw*2,y:y-sw*2,width:sw*4,height:sw*4,fill:'#fff',stroke:'#e96835','stroke-width':sw},r);
  }
 }
 node('circle',{cx:0,cy:h,r:sw*4,fill:'#e96835'},g);
 $('#dimensions').textContent=`${w} × ${h} × ${state.stock.thickness} mm`;
}
function fit(){if(view==='result'){preview?.home();return;}const {width:w,height:h}=state.stock,pad=Math.max(w,h)*0.08;$('#editor').setAttribute('viewBox',`${-pad} ${-pad} ${w+2*pad} ${h+2*pad}`);draw();}
function render(){
 for(const [key,id] of [['width','stockWidth'],['height','stockHeight'],['thickness','stockThickness']])$('#'+id).value=state.stock[key];
 const item=selected();$('#objectSettings').disabled=!item;$('#cutSettings').disabled=!item;$('#duplicate').disabled=!item;$('#delete').disabled=!item;
 $('#count').textContent=state.items.length;$('#undo').disabled=!history.length;$('#redo').disabled=!future.length;
 const list=$('#itemList');list.replaceChildren();
 for(const obj of state.items){const row=document.createElement('div');row.className='item'+(obj.id===state.selected?' selected':'')+(obj.enabled===false?' excluded':'');
  const select=document.createElement('button');select.className='item-info';select.style.cssText='border:0;background:transparent;padding:0;text-align:left;';const title=document.createElement('strong');title.textContent=obj.name;const small=document.createElement('small');small.textContent=`${names[obj.config.mode]} · ${obj.width.toFixed(1)} × ${obj.height.toFixed(1)} mm`;select.append(title,small);select.onclick=()=>{state.selected=obj.id;render();};
  const toggle=document.createElement('button');toggle.className='item-toggle';toggle.textContent=obj.enabled===false?'略過':'加工';toggle.title='切換是否加工';toggle.setAttribute('aria-label',`${obj.name}：${obj.enabled===false?'略過':'加工'}`);toggle.onclick=()=>{checkpoint();obj.enabled=obj.enabled===false;dirty();render();};row.append(select,toggle);list.append(row);
 }
 $('#itemName').value=item?.name||'';
 for(const [key,id] of [['x','itemX'],['y','itemY'],['width','itemWidth'],['height','itemHeight'],['rotation','itemRotation']])$('#'+id).value=item?Number(item[key].toFixed(3)):'';
 for(const key of Object.keys(defaults))$('#'+key).value=item?.config[key]??defaults[key];
 $('#modeTag').textContent=item?names[item.config.mode]:'—';
 const isV=item?.config.mode==='vcarve';$('#vOptions').hidden=!isV;$('#pocketOptions').hidden=!isV&&item?.config.mode!=='pocket';
 if(isV){const c=item.config,d=Math.min(c.diameter,2*c.depth*Math.tan(c.angle*Math.PI/360)),depth=d/2/Math.tan(c.angle*Math.PI/360);$('#vHint').textContent=`有效切削寬 ${d.toFixed(2)} mm，深度上限 ${depth.toFixed(2)} mm。寬於刀徑的區域自動多道清除。`;$('#stepHint').textContent=`以有效切削寬計算：每道 offset ${(d*c.stepover/100).toFixed(2)} mm。V 刀清底會保留細微刀紋，可降低百分比改善。`;}else $('#stepHint').textContent='相鄰刀路間距占刀徑的百分比。數值越小，道次越密。';
 draw();
}
function add(geometry,name,config={}){
 const ratio=geometry.width/geometry.height,w=Math.min(80,state.stock.width*0.4,state.stock.height*0.4*ratio),h=w/ratio;
 const item={id:crypto.randomUUID(),name,geometry,x:state.stock.width/2,y:state.stock.height/2,width:w,height:h,rotation:0,enabled:true,config:{...defaults,...config}};
 state.items.push(item);state.selected=item.id;return item;
}
function shapeGeometry(type){
 let points,closed=true;
 if(type==='rect')points=[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}];
 else if(type==='circle')points=Array.from({length:128},(_,i)=>({x:0.5+0.5*Math.cos(i*Math.PI/64),y:0.5+0.5*Math.sin(i*Math.PI/64)}));
 else if(type==='star')points=Array.from({length:10},(_,i)=>({x:0.5+(i%2?0.21:0.5)*Math.cos(Math.PI/2+i*Math.PI/5),y:0.5+(i%2?0.21:0.5)*Math.sin(Math.PI/2+i*Math.PI/5)}));
 else {points=[{x:0,y:0},{x:1,y:1}];closed=false;}
 return {width:1,height:1,paths:[{points,closed}]};
}
function demo(){
 checkpoint();state={version:2,stock:{width:300,height:200,thickness:12},items:[],selected:null};
 const pocket=shapeGeometry('rect');pocket.paths.push({closed:true,points:Array.from({length:96},(_,i)=>({x:0.5+0.18*Math.cos(i*Math.PI/48),y:0.5+0.22*Math.sin(i*Math.PI/48)}))});
 const a=add(pocket,'槽加工 · 保留中央島',{mode:'pocket',depth:3});Object.assign(a,{x:78,y:113,width:100,height:100});
 const b=add(shapeGeometry('star'),'寬區 V 雕刻 · 90 mm',{mode:'vcarve',diameter:6,depth:2.5,stepover:25,strategy:'offset'});Object.assign(b,{x:220,y:113,width:90,height:100});
 const c=add(shapeGeometry('rect'),'外框切割',{mode:'outer',diameter:3.175,depth:4});Object.assign(c,{x:150,y:100,width:268,height:168});state.selected=b.id;dirty();setView('design');fit();render();status('範例已載入：含島嶼槽加工、寬於刀徑的 V 雕刻與外框。');
}
function setView(next){view=next;$('#designView').hidden=next!=='design';$('#resultView').hidden=next!=='result';$('#designTab').setAttribute('aria-selected',String(next==='design'));$('#resultTab').setAttribute('aria-selected',String(next==='result'));
 if(next==='result'){try{if(!preview)preview=new Preview($('#three'));if(!plan)preview.blank(state.stock);preview.resize();}catch(e){status(`3D 預覽無法啟動：${e.message}`,'error');}}
}
async function upload(files){if(!files.length)return;checkpoint();let success=0,errors=[];
 for(const file of files){try{status(`正在匯入 ${file.name}…`,'busy');const geometry=await imageFile(file,Number($('#threshold').value));const obj=add(geometry,file.name);obj.width=Math.min(80,state.stock.width*0.35);obj.height=obj.width*geometry.height/geometry.width;const maxH=state.stock.height*0.65;if(obj.height>maxH){obj.width*=maxH/obj.height;obj.height=maxH;}obj.x=Math.min(state.stock.width-obj.width/2-5,Math.max(obj.width/2+5,state.stock.width/2+success*8));success++;}catch(e){errors.push(`${file.name}：${e.message}`);}}
 dirty();render();status(`已匯入 ${success} 個物件${errors.length?'；'+errors.join('；'):''}`,errors.length?'error':'');
}
$('#upload').onclick=()=>$('#files').click();$('#files').onchange=e=>{upload([...e.target.files]);e.target.value='';};
$('#stage').ondragover=e=>{e.preventDefault();};$('#stage').ondrop=e=>{e.preventDefault();upload([...e.dataTransfer.files]);};
document.querySelectorAll('[data-shape]').forEach(b=>b.onclick=()=>{checkpoint();const type=b.dataset.shape;add(shapeGeometry(type),{rect:'矩形',circle:'圓形',star:'星形',line:'直線'}[type],type==='line'?{mode:'engrave'}:{});dirty();render();});
$('#addText').onclick=async()=>{const button=$('#addText');button.disabled=true;try{status('文字輪廓轉換中…','busy');const geometry=await textPaths($('#textValue').value,$('#font').value);checkpoint();add(geometry,'文字 · '+$('#textValue').value.slice(0,24),{mode:'vcarve',diameter:6,depth:2});dirty();render();}catch(e){status(e.message,'error');}finally{button.disabled=false;}};
for(const [key,id] of [['width','stockWidth'],['height','stockHeight'],['thickness','stockThickness']])$('#'+id).onchange=e=>{try{const next={...state.stock,[key]:Number(e.target.value)};validateStock(next);checkpoint();state.stock=next;dirty();fit();render();}catch(err){status(err.message,'error');render();}};
for(const [key,id] of [['x','itemX'],['y','itemY'],['width','itemWidth'],['height','itemHeight'],['rotation','itemRotation']])$('#'+id).onchange=e=>{const item=selected(),n=Number(e.target.value);if(!item)return;if(!Number.isFinite(n)||(key==='width'||key==='height')&&(n<=0||n>2000)){status('請輸入有效尺寸（0–2000 mm）。','error');render();return;}checkpoint();item[key]=n;dirty();render();};
$('#itemName').onchange=e=>{const item=selected();if(item){checkpoint();item.name=e.target.value||'未命名物件';dirty();render();}};
for(const key of Object.keys(defaults))$('#'+key).onchange=e=>{const item=selected();if(!item)return;const v=['mode','strategy'].includes(key)?e.target.value:Number(e.target.value);checkpoint();item.config[key]=v;dirty();render();};
function remove(){if(!selected())return;checkpoint();state.items=state.items.filter(i=>i.id!==state.selected);state.selected=state.items.at(-1)?.id??null;dirty();render();}
$('#delete').onclick=remove;$('#duplicate').onclick=()=>{const item=selected();if(!item)return;checkpoint();const obj=copy(item);obj.id=crypto.randomUUID();obj.name+=' 副本';obj.x+=10;obj.y-=10;state.items.push(obj);state.selected=obj.id;dirty();render();};
function undo(){if(!history.length)return;future.push(copy(state));state=history.pop();dirty();fit();render();}function redo(){if(!future.length)return;history.push(copy(state));state=future.pop();dirty();fit();render();}
$('#undo').onclick=undo;$('#redo').onclick=redo;$('#fit').onclick=fit;$('#demo').onclick=demo;
window.addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();}else if(e.key==='Delete')remove();});
function pointer(e){const p=new DOMPoint(e.clientX,e.clientY).matrixTransform($('#editor').getScreenCTM().inverse());return {x:p.x,y:state.stock.height-p.y};}
$('#editor').onpointerdown=e=>{if(e.button!==0)return;const group=e.target.closest('[data-id]');if(!group){state.selected=null;render();return;}state.selected=group.dataset.id;const item=selected();checkpoint();const p=pointer(e);drag={id:item.id,x:item.x,y:item.y,start:p,moved:false};$('#editor').setPointerCapture(e.pointerId);render();};
$('#editor').onpointermove=e=>{if(!drag)return;const p=pointer(e),item=state.items.find(i=>i.id===drag.id);if(!item)return;item.x=drag.x+p.x-drag.start.x;item.y=drag.y+p.y-drag.start.y;drag.moved=true;dirty();draw();$('#itemX').value=item.x.toFixed(2);$('#itemY').value=item.y.toFixed(2);};
function endDrag(){if(drag&&!drag.moved)history.pop();drag=null;render();}$('#editor').onpointerup=endDrag;$('#editor').onpointercancel=endDrag;$('#editor').onlostpointercapture=()=>{if(drag)endDrag();};
$('#editor').addEventListener('wheel',e=>{e.preventDefault();const svg=$('#editor'),p=pointer(e),v=svg.viewBox.baseVal,f=e.deltaY>0?1.12:0.89,w=Math.max(5,Math.min(6000,v.width*f)),ratio=w/v.width,h=v.height*ratio,py=state.stock.height-p.y;svg.setAttribute('viewBox',`${p.x+(v.x-p.x)*ratio} ${py+(v.y-py)*ratio} ${w} ${h}`);draw();},{passive:false});
$('#designTab').onclick=()=>setView('design');$('#resultTab').onclick=()=>setView('result');$('#showPaths').onchange=()=>{if(preview?.paths){preview.paths.visible=$('#showPaths').checked;preview.render();}};
$('#generate').onclick=()=>{
 if(worker)worker.terminate();plan=null;const id=++job;worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});$('#generate').disabled=true;$('#generate').textContent='正在計算加工路徑…';$('#export').disabled=true;status('規劃刀路與模擬材質移除中…','busy');
 worker.onmessage=({data})=>{if(data.id!==job)return;worker?.terminate();worker=null;$('#generate').disabled=false;$('#generate').textContent='重新產生刀路與 3D 結果';
  if(data.error){plan=null;status(data.error,'error');return;}plan=data.plan;setView('result');
  try{preview?.show(plan,data.simulation);}catch(e){status(`刀路已產生，3D 顯示失敗：${e.message}`,'error');return;}
  $('#export').disabled=false;$('#cutMetric').textContent=(plan.stats.cutLength/1000).toFixed(2)+' m';$('#rapidMetric').textContent=(plan.stats.rapidLength/1000).toFixed(2)+' m';$('#timeMetric').textContent=(plan.stats.seconds/60).toFixed(1)+' min';$('#resolutionMetric').textContent=data.simulation.cell.toFixed(2)+' mm';
  const warnings=[...plan.warnings,'時間為理想進給估算，未包含加減速與換刀。'];$('#warnings').hidden=false;$('#warnings').textContent=warnings.join('　');status(`刀路完成：${plan.operations.length} 工序 / ${plan.stats.points.toLocaleString()} 路徑點。`);
 };
 worker.onerror=e=>{worker?.terminate();worker=null;$('#generate').disabled=false;$('#generate').textContent='重新產生刀路與 3D 結果';status(`路徑引擎無法啟動：${e.message}。請透過本機伺服器開啟。`,'error');};
 worker.postMessage({id,project:{stock:copy(state.stock),items:state.items.map(i=>({id:i.id,name:i.name,enabled:i.enabled,paths:worldPaths(i),config:copy(i.config)}))}});
};
function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
$('#export').onclick=()=>{if(!plan)return;download('gordix-studio2.nc',gcode(plan),'text/plain');status('已匯出 G-code；座標為 mm，左下原點、板材表面 Z0。');};
$('#saveProject').onclick=()=>download('design.gordix',JSON.stringify(state,null,2),'application/json');$('#loadProject').onclick=()=>$('#projectFile').click();
function validateProject(p){
 if(p.version!==2||!Array.isArray(p.items)||p.items.length>200)throw Error('專案格式無效或超過 200 物件。');validateStock(p.stock);const ids=new Set();
 for(const item of p.items){if(typeof item.id!=='string'||ids.has(item.id)||typeof item.name!=='string'||!item.geometry||!Array.isArray(item.geometry.paths)||!item.config)throw Error('物件格式無效。');ids.add(item.id);
  for(const k of ['x','y','width','height','rotation'])if(!Number.isFinite(item[k])||Math.abs(item[k])>10000)throw Error('物件尺寸無效。');if(item.width<=0||item.height<=0)throw Error('物件尺寸無效。');
  let count=0;for(const s of item.geometry.paths){if(!Array.isArray(s.points)||typeof s.closed!=='boolean')throw Error('輪廓格式無效。');for(const v of s.points){if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||Math.abs(v.x)>10||Math.abs(v.y)>10)throw Error('輪廓座標無效。');if(++count>100000)throw Error('輪廓點數過多。');}}
  item.config={...defaults,...item.config};
 }return p;
}
$('#projectFile').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>20*1024*1024)throw Error('專案超過 20 MiB。');const p=validateProject(JSON.parse(await file.text()));checkpoint();state=p;dirty();fit();render();status('專案已開啟。');}catch(err){status(err.message,'error');}finally{e.target.value='';}};
$('#newProject').onclick=()=>$('#confirmDialog').showModal();$('#cancelNew').onclick=()=>$('#confirmDialog').close();$('#confirmNew').onclick=()=>{checkpoint();state={version:2,stock:{width:300,height:200,thickness:12},items:[],selected:null};$('#confirmDialog').close();dirty();fit();render();status('新專案已建立。');};
try{const saved=localStorage.getItem('gordix-studio2');if(saved){state=validateProject(JSON.parse(saved));fit();render();status('已還原上次的專案。');}else{demo();history=[];render();}}catch{demo();history=[];render();}
if(location.protocol==='file:')status('請執行 npm start，透過 http://127.0.0.1:4173 開啟。','error');
