import {setButtonLabel} from './icons.js';
import {selectionRect,itemsInRect} from './selection.js';
import {toolPrograms,programsZip} from './tool-files.js';
import {imageFile,textPaths,worldPaths,splitImport,rasterFile,tracePixels} from './importers.js';
import {selectionFrame,groupItems,ungroupItem,transformSelection,suggestModes,memberDisplay,removeMember,machiningItems} from './groups.js';
import {validateStock} from './planner.js';
import {Preview} from './preview.js';
import {createPathWorker} from './worker-client.js';
import {DEFAULT_CONFIG,defaultTools,validateTool,applyTool,toolForMode,toolCompatible} from './config.js';
import {newProject,readProject} from './project.js';
import {startTransform,transformAt,shapeGeometry,resizeDimensions} from './transforms.js';
import {messages,t,setLanguage,translateDOM,localizeError} from './i18n.js';
const $=s=>document.querySelector(s),NS='http://www.w3.org/2000/svg',copy=o=>JSON.parse(JSON.stringify(o));
const qaMode=new URLSearchParams(location.search).get('qa')==='1';
const editKeys=['depth','stepdown','stepover','feed','tolerance','strategy','tabWidth','tabHeight'];
let prefs={theme:'light',language:'zh',previewMode:'fast'};
try{prefs={...prefs,...JSON.parse(localStorage.getItem('gordix-preferences')||'{}')};}catch{}
if(!['light','dark'].includes(prefs.theme))prefs.theme='light';
if(!['fast','actual'].includes(prefs.previewMode))prefs.previewMode='fast';
if(!['zh','en','ja'].includes(prefs.language))prefs.language='zh';setLanguage(prefs.language);
let library=defaultTools();try{const saved=JSON.parse(localStorage.getItem('gordix-tool-library')||'null');if(saved?.length&&saved.length<=100){const tools=saved.map(validateTool);if(tools.some(t=>t.type==='flat')&&tools.some(t=>t.type==='v'))library=tools;}}catch{}
let state=newProject(library),history=[],future=[],plan=null,worker=null,job=0,preview=null,view='design',saveTimer,drag=null,editingTool=null,toolMessage='',generated=false;
let boxDrag=null,boxSelectMode=false;
let previewTimer=null,previewRequested=false;
let currentStatus={key:'ready',args:{},type:''};
let liveEdit=false,activeField=null,fieldCheckpoint=false;
const selectedIds=()=>new Set((state.selection?.length?state.selection:state.selected?[state.selected]:[]).filter(id=>state.items.some(i=>i.id===id)));
const selectedItems=()=>{const ids=selectedIds();return state.items.filter(i=>ids.has(i.id));};
const memberRef=()=>{const ref=state.memberSelection,group=ref&&state.items.find(i=>i.id===ref.groupId),member=group?.members?.find(m=>m.id===ref.memberId);return member?{group,member}:null;};
const selected=()=>{const ref=memberRef();if(ref)return memberDisplay(ref.group,ref.member);const items=selectedItems();return items.length>1?{...selectionFrame(items),lockAspect:items.every(i=>i.lockAspect!==false),config:items[0].config,name:t('selectionCount',{n:items.length})}:items[0];};
function selectIds(ids){state.memberSelection=null;state.selection=[...new Set(ids)];state.selected=state.selection.at(-1)||null;}
function selectItem(id,toggle=false){const ids=selectedIds();if(toggle){ids.has(id)?ids.delete(id):ids.add(id);selectIds([...ids]);}else selectIds([id]);persist();}
function applySelectionFrame(target){if(memberRef())return;const items=selectedItems();if(items.length===1){Object.assign(items[0],target);return;}const replacements=transformSelection(items,selectionFrame(items),target);state.items=state.items.map(i=>replacements.find(r=>r.id===i.id)||i);}
function configTargets(){const ref=memberRef();if(!ref)return selectedItems();if(!ref.member.customConfig){ref.member.config=copy(memberDisplay(ref.group,ref.member).config);ref.member.customConfig=true;}return [ref.member];}
function selectMember(group,id){selectIds([group.id]);state.memberSelection={groupId:group.id,memberId:id};persist();render();}
function deleteMember(group,id){checkpoint();if(!removeMember(group,id))state.items=state.items.filter(i=>i.id!==group.id);selectIds(state.items.some(i=>i.id===group.id)?[group.id]:[]);dirty();render();}
const itemName=i=>i.nameKey&&messages[i.nameKey]?t(i.nameKey):i.name;
const toolName=tool=>tool.labelKey?t(tool.labelKey):tool.name;
function updateStatus(){const {key,args,type,raw}=currentStatus;$('#status').textContent=raw?localizeError(raw):t(key,args);$('#status').className=type;}
function status(key,args={},type=''){currentStatus={key,args,type};updateStatus();}
function errorStatus(error){currentStatus={raw:typeof error==='string'?error:error.message,type:'error'};updateStatus();}
function persist(){if(qaMode)return;clearTimeout(saveTimer);saveTimer=setTimeout(()=>{try{localStorage.setItem('gordix-studio2',JSON.stringify(state));localStorage.setItem('gordix-tool-library',JSON.stringify(state.tools));}catch{status('storageError',{},'error');}},300);}
function checkpoint(){if(liveEdit){if(fieldCheckpoint)return;fieldCheckpoint=true;}history.push(copy(state));if(history.length>40)history.shift();future=[];}
function dirty({autoPreview=false}={}){clearTimeout(previewTimer);previewTimer=null;plan=null;generated=false;$('#export').disabled=true;$('#generate').disabled=false;$('#previewMode').disabled=false;setButtonLabel($('#generate'),t('generate'));if(worker){worker.terminate();worker=null;job++;}$('#warnings').hidden=true;
 for(const id of ['cutMetric','rapidMetric','timeMetric','resolutionMetric'])$('#'+id).textContent='—';
 if(view==='result'&&!autoPreview)setView('design');status('changed');persist();
 if(autoPreview&&previewRequested&&state.items.some(i=>i.enabled!==false)){status('updatingPreview',{},'busy');previewTimer=setTimeout(()=>{previewTimer=null;generate({automatic:true,showResult:view==='result'});},180);}
}
function node(tag,attrs={},parent){const e=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);parent?.append(e);return e;}
function draw(){
 const g=$('#drawing');g.replaceChildren();const {width:w,height:h}=state.stock;
 node('rect',{x:0,y:0,width:w,height:h,fill:'var(--board)',stroke:'var(--line)','stroke-width':0.4},g);node('rect',{width:w,height:h,fill:'url(#grid)'},g);
 const art=node('g',{transform:'translate('+w/2+' '+h/2+') scale(1 -1)'},g),matrix=$('#editor').getScreenCTM(),pixel=1/(Math.hypot(matrix?.a||1,matrix?.b||0)||1),sw=pixel;
 for(const item of state.items){const group=node('g',{'data-id':item.id,opacity:item.enabled===false?0.25:1,style:'cursor:move'},art);let d='';
  for(const shape of worldPaths(item)){if(!shape.points.length)continue;d+='M'+shape.points.map(p=>p.x+','+p.y).join('L')+(shape.closed?'Z':'');}
  const outline=['outer','inner','engrave'].includes(item.config.mode);
  node('path',{d,fill:outline?'none':selectedIds().has(item.id)&&!memberRef()?'#e9683528':'#84a7c21f','fill-rule':'evenodd',stroke:selectedIds().has(item.id)&&!memberRef()?'#e96835':'var(--object)','stroke-width':sw*1.5,'pointer-events':outline?'stroke':'all'},group);
 }
 const ref=memberRef();if(ref){let d='';for(const shape of worldPaths({...ref.group,geometry:{paths:ref.member.paths}}))d+='M'+shape.points.map(p=>p.x+','+p.y).join('L')+(shape.closed?'Z':'');node('path',{d,fill:'none',stroke:'#e96835','stroke-width':sw*3,'pointer-events':'none'},art);}
 const item=selected();if(item){const overlay=node('g',{transform:'translate('+item.x+' '+item.y+') rotate('+item.rotation+')','data-id':item.id},art);
  node('rect',{x:-item.width/2,y:-item.height/2,width:item.width,height:item.height,fill:'none',stroke:'#e96835','stroke-width':sw,'stroke-dasharray':(sw*5)+' '+(sw*3),'pointer-events':'none'},overlay);
  if(!ref)for(const [handle,sx,sy] of [['nw',-1,1],['n',0,1],['ne',1,1],['e',1,0],['se',1,-1],['s',0,-1],['sw',-1,-1],['w',-1,0]]){
   const x=sx*item.width/2,y=sy*item.height/2;
   node('rect',{x:x-pixel*5,y:y-pixel*5,width:pixel*10,height:pixel*10,class:'transform-handle','data-handle':handle,'data-testid':'resize-'+handle,role:'button','aria-label':t('width')+' / '+t('height'),style:'cursor:'+(sx===0?'ns-resize':sy===0?'ew-resize':sx===sy?'nesw-resize':'nwse-resize')},overlay);
  }
  if(!ref){const ry=item.height/2+pixel*30;node('path',{d:'M0 '+item.height/2+'L0 '+ry,stroke:'#e96835','stroke-width':sw,'pointer-events':'none'},overlay);
  node('circle',{cx:0,cy:ry,r:pixel*7,class:'rotate-handle','data-handle':'rotate','data-testid':'rotate',role:'button','aria-label':t('rotation')},overlay);}
 }
 if(boxDrag?.moved){const r=selectionRect(boxDrag.start,boxDrag.current);node('rect',{x:r.minX,y:r.minY,width:r.maxX-r.minX,height:r.maxY-r.minY,class:'marquee','stroke-width':sw*1.5,'stroke-dasharray':(sw*5)+' '+(sw*3)},art);}
 node('path',{d:'M0 '+h/2+'H'+w+'M'+w/2+' 0V'+h,stroke:'var(--object)','stroke-width':sw*0.6,opacity:0.5,'pointer-events':'none'},g);node('circle',{cx:w/2,cy:h/2,r:sw*4,fill:'#e96835'},g);$('#dimensions').textContent=w+' × '+h+' × '+state.stock.thickness+' mm';
}
function fit(){if(view==='result'){preview?.home();return;}const {width:w,height:h}=state.stock,pad=Math.max(w,h)*0.11;$('#editor').setAttribute('viewBox',[-pad,-pad,w+2*pad,h+2*pad].join(' '));draw();}
function renderWarnings(){const notes=plan?.warnings.map(localizeError)||[];$('#warnings').textContent=notes.join('　');$('#warnings').hidden=!notes.length;$('#timeMetric').title=t('timeHint');}
function render(){
 $('#splitOperations').checked=state.splitOperations===true;
 $('#useArcs').checked=state.useArcs===true;
 $('#toleranceValue').textContent=Number((selected()?.config.tolerance??1).toFixed(1))+' mm';$('#boxSelect').setAttribute('aria-pressed',String(boxSelectMode));$('#groupCanvas').disabled=!!memberRef()||selectedItems().length<2;
 if(liveEdit){draw();for(const row of $('#itemList').children){const obj=state.items.find(i=>i.id===row.dataset.objectId),label=row.querySelector('small');if(obj&&label)label.textContent=t(obj.config.mode)+' · '+obj.width.toFixed(1)+' × '+obj.height.toFixed(1)+' mm';}return;}
 for(const [key,id]of [['width','stockWidth'],['height','stockHeight'],['thickness','stockThickness']])$('#'+id).value=state.stock[key];
 const item=selected();$('#objectSettings').disabled=!item||!!memberRef();$('#cutSettings').disabled=!item;$('#duplicate').disabled=!item||!!memberRef();$('#delete').disabled=!item;
 $('#group').disabled=!!memberRef()||selectedItems().length<2;$('#ungroup').disabled=!!memberRef()||!selectedItems().some(i=>i.members);$('#selectionCount').textContent=t('selectionCount',{n:selectedItems().length});$('#itemName').disabled=selectedItems().length>1;
 $('#count').textContent=state.items.length;$('#undo').disabled=!history.length;$('#redo').disabled=!future.length;
 const list=$('#itemList'),listScroll=list.scrollTop;list.replaceChildren();
 if(!state.items.length){const p=document.createElement('p');p.className='empty-message';p.textContent=t('noObjects');list.append(p);}
 for(const obj of state.items){const row=document.createElement('div');row.dataset.objectId=obj.id;row.className='item'+(selectedIds().has(obj.id)&&!memberRef()?' selected':'')+(obj.enabled===false?' excluded':'');
  const check=document.createElement('input');check.type='checkbox';check.checked=selectedIds().has(obj.id);check.setAttribute('aria-label',t('selectObject',{name:itemName(obj)}));check.onchange=()=>{selectItem(obj.id,true);render();};row.append(check);if(obj.members){const expand=document.createElement('button');expand.className='group-expand';expand.textContent=obj.expanded?'▾':'▸';expand.setAttribute('aria-label',t(obj.expanded?'collapseGroup':'expandGroup',{name:itemName(obj)}));expand.setAttribute('aria-expanded',String(!!obj.expanded));expand.onclick=()=>{obj.expanded=!obj.expanded;persist();render();};row.append(expand);}
  const button=document.createElement('button');button.className='item-info';button.style.cssText='border:0;background:transparent;padding:0;text-align:left;';const title=document.createElement('strong');title.textContent=(obj.members?'▣ ':'')+itemName(obj);const small=document.createElement('small');small.textContent=t(obj.config.mode)+' · '+obj.width.toFixed(1)+' × '+obj.height.toFixed(1)+' mm'+(obj.members?' · '+t('memberCount',{n:obj.members.length}):'');button.append(title,small);button.onclick=e=>{selectItem(obj.id,e.shiftKey||e.ctrlKey||e.metaKey);render();};
  const toggle=document.createElement('button');toggle.className='item-toggle';setButtonLabel(toggle,t(obj.enabled===false?'skip':'enabled'),obj.enabled===false?'eyeOff':'eye');toggle.title=t('toggleEnabled');toggle.setAttribute('aria-label',itemName(obj)+': '+toggle.textContent);toggle.onclick=()=>{checkpoint();obj.enabled=obj.enabled===false;dirty();render();};row.append(button,toggle);list.append(row);
  if(obj.members&&obj.expanded)for(const m of obj.members){const ref=memberRef(),child=document.createElement('div');child.className='item member-item'+(ref?.member.id===m.id?' selected':'')+(m.enabled===false?' excluded':'');child.dataset.memberId=m.id;const info=document.createElement('button');info.className='item-info';info.setAttribute('aria-label',t('editMember',{name:itemName(m)}));const name=document.createElement('strong');name.textContent=itemName(m);const detail=document.createElement('small');detail.textContent=t(memberDisplay(obj,m).config.mode)+' · '+t(m.customConfig?'memberIndependent':'memberInherited');info.append(name,detail);info.onclick=()=>selectMember(obj,m.id);const del=document.createElement('button');del.className='member-delete';del.textContent='×';del.setAttribute('aria-label',t('deleteMember',{name:itemName(m)}));del.onclick=()=>deleteMember(obj,m.id);child.append(info,del);list.append(child);}
 }
 list.scrollTop=listScroll;
 $('#itemName').value=item?itemName(item):'';
 $('#lockAspect').checked=item?.lockAspect!==false;
 for(const [key,id]of [['x','itemX'],['y','itemY'],['width','itemWidth'],['height','itemHeight'],['rotation','itemRotation']])$('#'+id).value=item?Number(item[key].toFixed(3)):'';
 $('#mode').value=item?.config.mode||'outer';
 const options=$('#toolSelect');options.replaceChildren();const compatible=state.tools.filter(tool=>toolCompatible(tool,item?.config.mode||'outer'));
 for(const tool of compatible){const option=document.createElement('option');option.value=tool.id;option.textContent=toolName(tool);options.append(option);}options.value=item?.config.toolId||compatible[0]?.id;
 const tool=state.tools.find(tool=>tool.id===item?.config.toolId);$('#toolSummary').textContent=tool?t('toolSummary',{d:tool.diameter,angle:tool.type==='v'?t('angleSummary',{a:tool.angle}):''}):'';
 const member=memberRef();$('#memberMachining').hidden=!member;$('#inheritGroup').checked=!!member&&!member.member.customConfig;$('#memberContext').textContent=member?t('editingMember',{name:itemName(member.member),group:itemName(member.group)}):'';
 $('#modeSuggestion').textContent=item?.suggestion?t(item.suggestion):'';$('#mode').title=$('#modeSuggestion').textContent;for(const key of editKeys)$('#'+key).value=item?.config[key]??DEFAULT_CONFIG[key];
 $('#tabSettings').hidden=!item||!['outer','inner'].includes(item.config.mode);$('#useTabs').checked=!!item?.config.useTabs;$('#tabDimensions').hidden=!item?.config.useTabs;
 const isV=item?.config.mode==='vcarve';$('#vOptions').hidden=!isV;$('#pocketOptions').hidden=!isV&&item?.config.mode!=='pocket';
 if(isV){const c=item.config,d=Math.min(c.diameter,2*c.depth*Math.tan(c.angle*Math.PI/360)),depth=d/2/Math.tan(c.angle*Math.PI/360);$('#vHint').textContent=t('vHint',{width:d.toFixed(2),depth:depth.toFixed(2)});$('#stepHint').textContent=t('vStepHint',{step:(d*c.stepover/100).toFixed(2)});}else $('#stepHint').textContent=item?t('vStepHint',{step:(item.config.diameter*item.config.stepover/100).toFixed(2)}):'';
 setButtonLabel($('#generate'),t(worker?'generating':generated?'regenerate':'generate'));renderWarnings();draw();
}
function createDesign(geometry,nameKey,name,config={}){
 const ratio=geometry.width/geometry.height,w=Math.min(80,state.stock.width*0.4,state.stock.height*0.4*ratio),h=w/ratio,mode=config.mode||DEFAULT_CONFIG.mode;
 const tool=toolForMode(state.tools,mode,config.toolId),item={id:crypto.randomUUID(),name:name||t(nameKey),nameKey,geometry,x:0,y:0,width:w,height:h,rotation:0,lockAspect:true,enabled:true,config:applyTool({...DEFAULT_CONFIG,...config},tool)};
 return item;
}
function add(geometry,nameKey,name,config={}){if(state.items.length>=200)throw Error('objectLimit');const item=createDesign(geometry,nameKey,name,config);state.items.push(item);selectIds([item.id]);return item;}
function setView(next){view=next;$('#boxSelect').hidden=next!=='design';$('#groupCanvas').hidden=next!=='design';$('#designView').hidden=next!=='design';$('#resultView').hidden=next!=='result';$('#designTab').setAttribute('aria-selected',String(next==='design'));$('#resultTab').setAttribute('aria-selected',String(next==='result'));
 if(next==='result'){try{if(!preview)preview=new Preview($('#three'));if(!plan)preview.blank(state.stock,state.items.flatMap(worldPaths));preview.setTheme(prefs.theme);preview.resize();}catch(e){status('previewError',{error:localizeError(e.message)},'error');}}
}
function preferences(){setLanguage(prefs.language);document.documentElement.dataset.theme=prefs.theme;translateDOM();$('#lightTheme').setAttribute('aria-pressed',String(prefs.theme==='light'));$('#darkTheme').setAttribute('aria-pressed',String(prefs.theme==='dark'));$('#language').value=prefs.language;preview?.setTheme(prefs.theme);render();renderTools();updateStatus();try{if(!qaMode)localStorage.setItem('gordix-preferences',JSON.stringify(prefs));}catch{}}
$('#lightTheme').onclick=()=>{prefs.theme='light';preferences();};$('#darkTheme').onclick=()=>{prefs.theme='dark';preferences();};$('#language').onchange=e=>{prefs.language=e.target.value;preferences();};
function insertGeometry(geometry,name,kind='svg',asGroup=false){
 const parts=splitImport(geometry),recommendations=suggestModes(parts);if(!parts.length||parts.length>200||state.items.length+(asGroup?1:parts.length)>200)throw Error('objectLimit');
 const added=parts.map((part,index)=>{const hint=recommendations[index],obj=createDesign(part.geometry,null,name+' · '+(index+1),{mode:hint.mode});Object.assign(obj,{width:part.width,height:part.height,x:part.x,y:part.y,layer:part.layer,suggestion:hint.reason});return obj;});
 if(asGroup){const group=groupItems(added,crypto.randomUUID(),name);group.config=applyTool({...group.config,mode:'vcarve'},toolForMode(state.tools,'vcarve'));group.suggestion='suggestArtwork';checkpoint();state.items.push(group);selectIds([group.id]);}else{checkpoint();state.items.push(...added);selectIds(added.map(i=>i.id));}dirty();render();return parts.length;
}
let pendingImage=null,uploadQueue=Promise.resolve(),traceTimer;
function renderTraceGeometry(){
 if(!pendingImage)return;const {geometry,size}=pendingImage;if(geometry&&size.lockAspect)size.height=size.width*geometry.height/geometry.width;$('#traceWidth').value=Number(size.width.toFixed(3));$('#traceHeight').value=Number(size.height.toFixed(3));
 const valid=[size.width,size.height].every(n=>Number.isFinite(n)&&n>=0.1&&n<=2440);$('#confirmImageImport').disabled=!geometry||!valid;if(!valid){$('#traceError').textContent=t('invalidImportSize');return;}if(!geometry)return;
 const svg=$('#traceVector'),w=size.width,h=size.height;svg.setAttribute('viewBox',[0,0,w,h].join(' '));svg.replaceChildren();node('path',{d:geometry.paths.map(s=>'M'+s.points.map(p=>p.x*w+','+(1-p.y)*h).join('L')+'Z').join(''),fill:'var(--text)','fill-rule':'evenodd'},svg);$('#traceError').textContent=t('traceContours',{n:geometry.paths.length});
}
function updateTrace(){
 if(!pendingImage)return;const {raster}=pendingImage,threshold=Number($('#traceThreshold').value),canvas=$('#traceBitmap');$('#traceThresholdValue').value=threshold;canvas.width=raster.width;canvas.height=raster.height;const ctx=canvas.getContext('2d'),image=ctx.createImageData(raster.width,raster.height);
 for(let i=0;i<raster.width*raster.height;i++){const k=i*4,a=raster.data[k+3]/255,value=255*(1-a)+(raster.data[k]*0.2126+raster.data[k+1]*0.7152+raster.data[k+2]*0.0722)*a,gray=value<threshold?0:255;image.data[k]=image.data[k+1]=image.data[k+2]=gray;image.data[k+3]=255;}ctx.putImageData(image,0,0);
 try{const geometry=tracePixels(raster.data,raster.width,raster.height,threshold,Number($('#traceSmooth').value));pendingImage.geometry=geometry;renderTraceGeometry();}catch(e){pendingImage.geometry=null;$('#traceVector').replaceChildren();$('#traceError').textContent=localizeError(e.message);$('#confirmImageImport').disabled=true;}
}
function prepareImage(file){return rasterFile(file).then(raster=>new Promise(resolve=>{pendingImage={file,raster,resolve,geometry:null,size:{width:100,height:100*raster.height/raster.width,lockAspect:true}};$('#traceFileName').textContent=file.name;$('#traceThreshold').value=$('#threshold').value;$('#traceSmooth').value='0.6';$('#traceGroup').checked=true;$('#traceLockAspect').checked=true;$('#imageImportDialog').showModal();updateTrace();}));}
function finishImage(confirm){if(!pendingImage)return;const pending=pendingImage;let count=0;if(confirm){try{if(!pending.geometry)return;if(![pending.size.width,pending.size.height].every(n=>Number.isFinite(n)&&n>=0.1&&n<=2440))throw Error('invalidImportSize');pending.geometry.importWidth=pending.size.width;pending.geometry.importHeight=pending.size.height;count=insertGeometry(pending.geometry,pending.file.name,'bitmap',$('#traceGroup').checked);$('#threshold').value=$('#traceThreshold').value;}catch(e){$('#traceError').textContent=localizeError(e.message);return;}}clearTimeout(traceTimer);pendingImage=null;$('#imageImportDialog').close();pending.resolve(count);}
$('#traceThreshold').oninput=()=>{clearTimeout(traceTimer);$('#traceThresholdValue').value=$('#traceThreshold').value;traceTimer=setTimeout(updateTrace,90);};$('#traceThresholdValue').oninput=e=>{const v=Number(e.target.value);if(v>=1&&v<=254){$('#traceThreshold').value=v;clearTimeout(traceTimer);traceTimer=setTimeout(updateTrace,90);}};$('#traceSmooth').onchange=updateTrace;
for(const [id,key]of [['traceWidth','width'],['traceHeight','height']])$('#'+id).onchange=e=>{if(!pendingImage)return;const size=pendingImage.size,value=Number(e.target.value),ratio=pendingImage.geometry?pendingImage.geometry.height/pendingImage.geometry.width:pendingImage.raster.height/pendingImage.raster.width;size[key]=value;if(size.lockAspect){if(key==='height')size.width=value/ratio;else size.height=value*ratio;}renderTraceGeometry();};
$('#traceLockAspect').onchange=e=>{if(pendingImage){pendingImage.size.lockAspect=e.target.checked;renderTraceGeometry();}};
$('#cancelImageImport').onclick=()=>finishImage(false);$('#confirmImageImport').onclick=()=>{clearTimeout(traceTimer);updateTrace();finishImage(true);};$('#imageImportDialog').oncancel=e=>{e.preventDefault();finishImage(false);};
async function upload(files){if(!files.length)return;let success=0,errors=[];for(const file of files){try{status('importing',{name:file.name},'busy');success+=/\.svg$/i.test(file.name)?insertGeometry(await imageFile(file),file.name):await prepareImage(file);}catch(e){errors.push(file.name+': '+localizeError(e.message));}}status('imported',{count:success,errors:errors.length?' · '+errors.join('; '):''},errors.length?'error':'');}
function enqueueUpload(files){uploadQueue=uploadQueue.then(()=>upload(files)).catch(errorStatus);}
$('#upload').onclick=()=>$('#files').click();$('#files').onchange=e=>{enqueueUpload([...e.target.files]);e.target.value='';};$('#stage').ondragover=e=>e.preventDefault();$('#stage').ondrop=e=>{e.preventDefault();enqueueUpload([...e.dataTransfer.files]);};
for(const button of document.querySelectorAll('[data-design-panel]'))button.onclick=()=>{const panel=$('#'+button.dataset.designPanel),open=panel.hidden;for(const other of document.querySelectorAll('[data-design-panel]')){const active=other===button&&open;$('#'+other.dataset.designPanel).hidden=!active;other.setAttribute('aria-expanded',String(active));}};
for(const b of document.querySelectorAll('[data-shape]'))b.onclick=()=>{try{const geometry=shapeGeometry(b.dataset.shape,Number($('#polygonSides').value));checkpoint();add(geometry,b.dataset.shape);dirty();render();}catch(e){errorStatus(e);}};
$('#addText').onclick=async()=>{const button=$('#addText');button.disabled=true;try{status('textBusy',{},'busy');const text=$('#textValue').value,geometry=await textPaths(text,$('#font').value);geometry.importWidth=80;insertGeometry(geometry,t('textName',{text:text.slice(0,24)}),'text',true);}catch(e){errorStatus(e);}finally{button.disabled=false;}};
for(const [key,id]of [['width','stockWidth'],['height','stockHeight'],['thickness','stockThickness']])$('#'+id).onchange=e=>{try{const next={...state.stock,[key]:Number(e.target.value)};validateStock(next);checkpoint();state.stock=next;dirty();fit();render();}catch(err){errorStatus(err);render();}};
for(const [key,id]of [['x','itemX'],['y','itemY'],['width','itemWidth'],['height','itemHeight'],['rotation','itemRotation']])$('#'+id).onchange=e=>{const item=selected(),n=Number(e.target.value);if(!item)return;if(!Number.isFinite(n)||Math.abs(n)>10000||((key==='width'||key==='height')&&(n<=0||n>2440))){errorStatus('invalidDimensions');render();return;}
 try{const size=['width','height'].includes(key)?resizeDimensions(item,key,n,item.lockAspect!==false):null;checkpoint();if(size){applySelectionFrame({...item,...size});$('#'+(key==='width'?'itemHeight':'itemWidth')).value=Number(item[key==='width'?'height':'width'].toFixed(3));}else applySelectionFrame({...item,[key]:n});dirty();render();}catch(err){errorStatus(err);render();}};
$('#lockAspect').onchange=e=>{const item=selected();if(item){checkpoint();for(const obj of selectedItems())obj.lockAspect=e.target.checked;persist();}};
$('#itemName').onchange=e=>{const item=selected();if(item){checkpoint();item.nameKey=null;item.name=e.target.value||t('unnamed');dirty();render();}};
for(const key of editKeys)$('#'+key).onchange=e=>{const item=selected();if(!item)return;checkpoint();for(const obj of configTargets())obj.config[key]=key==='strategy'?e.target.value:Number(e.target.value);dirty({autoPreview:true});render();};
$('#mode').onchange=e=>{const item=selected();if(!item)return;checkpoint();const mode=e.target.value,tool=toolForMode(state.tools,mode,item.config.toolId);for(const obj of configTargets())obj.config=applyTool({...obj.config,mode},tool);dirty({autoPreview:true});render();};
// Commit numeric edits on input as well as blur; keep the active field stable while typing.
for(const id of ['stockWidth','stockHeight','stockThickness','itemX','itemY','itemWidth','itemHeight','itemRotation',...editKeys.filter(k=>k!=='strategy')]){
 const field=$('#'+id),commit=field.onchange;
 field.oninput=e=>{if(selectedItems().length>1&&id.startsWith('item'))return;if(activeField!==field){activeField=field;fieldCheckpoint=false;}liveEdit=true;try{commit(e);}finally{liveEdit=false;}};
 field.onchange=e=>{liveEdit=activeField===field&&fieldCheckpoint;try{commit(e);}finally{liveEdit=false;activeField=null;fieldCheckpoint=false;}render();};
 field.onblur=()=>{activeField=null;fieldCheckpoint=false;};
}
$('#inheritGroup').onchange=e=>{const ref=memberRef();if(!ref)return;checkpoint();if(e.target.checked)ref.member.customConfig=false;else configTargets();dirty({autoPreview:true});render();};
$('#useTabs').onchange=e=>{const item=selected();if(item){checkpoint();for(const obj of configTargets())obj.config.useTabs=e.target.checked;dirty({autoPreview:true});render();}};
$('#toolSelect').onchange=e=>{const item=selected(),tool=state.tools.find(tool=>tool.id===e.target.value);if(item&&tool){checkpoint();for(const obj of configTargets())obj.config=applyTool(obj.config,tool);dirty({autoPreview:true});render();}};
function remove(){const ref=memberRef();if(ref){deleteMember(ref.group,ref.member.id);return;}if(!selected())return;checkpoint();const ids=selectedIds();state.items=state.items.filter(i=>!ids.has(i.id));selectIds([]);dirty();render();}
$('#delete').onclick=remove;$('#duplicate').onclick=()=>{const items=selectedItems();if(!items.length)return;if(state.items.length+items.length>200){errorStatus('objectLimit');return;}checkpoint();const copies=items.map(item=>{const obj=copy(item);obj.id=crypto.randomUUID();for(const m of obj.members||[])m.id=crypto.randomUUID();obj.name=t('copyName',{name:itemName(item)});obj.nameKey=null;obj.x+=10;obj.y-=10;return obj;});state.items.push(...copies);selectIds(copies.map(i=>i.id));dirty();render();};
$('#selectAll').onclick=()=>{selectIds(state.items.map(i=>i.id));render();};$('#selectNone').onclick=()=>{selectIds([]);render();};
function makeGroup(){if(memberRef())return;const items=selectedItems();if(items.length<2)return;try{const group=groupItems(items,crypto.randomUUID(),t('groupName'));if(group.members.length>200)throw Error('objectLimit');checkpoint();const ids=selectedIds();state.items=state.items.filter(i=>!ids.has(i.id));state.items.push(group);selectIds([group.id]);dirty();render();}catch(e){errorStatus(e);}}
function breakGroup(){if(memberRef())return;const items=selectedItems();if(!items.some(i=>i.members))return;const replacements=items.flatMap(i=>i.members?ungroupItem(i):[i]);if(state.items.length-items.length+replacements.length>200){errorStatus('objectLimit');return;}checkpoint();const ids=selectedIds();state.items=state.items.filter(i=>!ids.has(i.id));state.items.push(...replacements);selectIds(replacements.map(i=>i.id));dirty();render();}
$('#groupCanvas').onclick=makeGroup;$('#boxSelect').onclick=()=>{boxSelectMode=!boxSelectMode;if(boxSelectMode)status('boxSelectHint');render();};
$('#group').onclick=makeGroup;$('#ungroup').onclick=breakGroup;
function undo(){if(!history.length)return;future.push(copy(state));state=history.pop();dirty({autoPreview:true});fit();render();}function redo(){if(!future.length)return;history.push(copy(state));state=future.pop();dirty({autoPreview:true});fit();render();}
$('#undo').onclick=undo;$('#redo').onclick=redo;$('#fit').onclick=fit;
window.addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||$('#toolsDialog').open||$('#confirmDialog').open||$('#helpDialog').open||$('#imageImportDialog').open)return;if(e.key==='Escape'&&(boxDrag||boxSelectMode)){boxDrag=null;boxSelectMode=false;render();return;}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){e.preventDefault();$('#selectAll').click();}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='g'){e.preventDefault();e.shiftKey?breakGroup():makeGroup();}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();}else if(e.key==='Delete')remove();});
function pointer(e){const p=new DOMPoint(e.clientX,e.clientY).matrixTransform($('#editor').getScreenCTM().inverse());return {x:p.x-state.stock.width/2,y:state.stock.height/2-p.y};}
$('#editor').onpointerdown=e=>{if(e.button!==0)return;const group=e.target.closest('[data-id]');if(boxSelectMode||!group){boxDrag={start:pointer(e),current:pointer(e),base:[...selectedIds()],additive:e.shiftKey||e.ctrlKey||e.metaKey,moved:false};$('#editor').setPointerCapture(e.pointerId);e.preventDefault();draw();return;}const id=group.dataset.id;if(memberRef()){selectItem(memberRef().group.id);render();return;}if(id!=='selection'){if(!e.target.dataset.handle&&(e.shiftKey||e.ctrlKey||e.metaKey)){selectItem(id,true);render();return;}if(!selectedIds().has(id))selectItem(id);}const item=selected();if(!item)return;const p=pointer(e);drag={...startTransform(item,p,e.target.dataset.handle||'move'),sources:copy(selectedItems()),frame:copy(item),moved:false};$('#editor').setPointerCapture(e.pointerId);e.preventDefault();render();};
$('#editor').onpointermove=e=>{if(boxDrag){boxDrag.current=pointer(e);const m=$('#editor').getScreenCTM();if(Math.hypot(boxDrag.current.x-boxDrag.start.x,boxDrag.current.y-boxDrag.start.y)*Math.hypot(m.a,m.b)>=3)boxDrag.moved=true;draw();return;}if(!drag)return;const p=pointer(e),m=$('#editor').getScreenCTM();if(!drag.moved&&Math.hypot(p.x-drag.start.x,p.y-drag.start.y)*Math.hypot(m.a,m.b)<2)return;
 if(!drag.moved){checkpoint();drag.moved=true;}const target=transformAt(drag,p,drag.handle==='rotate'?e.shiftKey:drag.frame.lockAspect!==false||e.shiftKey);
 if(drag.sources.length===1)Object.assign(state.items.find(i=>i.id===drag.sources[0].id),target);else{const replacements=transformSelection(drag.sources,drag.frame,target);state.items=state.items.map(i=>replacements.find(r=>r.id===i.id)||i);}dirty();draw();for(const [key,id]of [['x','itemX'],['y','itemY'],['width','itemWidth'],['height','itemHeight'],['rotation','itemRotation']])$('#'+id).value=target[key].toFixed(2);
};
function endDrag(e){if(boxDrag){const box=boxDrag;boxDrag=null;if(e?.type!=='pointercancel'){const hits=box.moved?itemsInRect(state.items,selectionRect(box.start,box.current)):[];selectIds(box.additive?[...box.base,...hits]:hits);persist();}boxSelectMode=false;}drag=null;render();}$('#editor').onpointerup=endDrag;$('#editor').onpointercancel=endDrag;$('#editor').onlostpointercapture=()=>{if(drag||boxDrag)endDrag({type:'pointercancel'});};
$('#editor').addEventListener('wheel',e=>{e.preventDefault();const svg=$('#editor'),p=pointer(e),v=svg.viewBox.baseVal,f=e.deltaY>0?1.12:0.89,w=Math.max(5,Math.min(6000,v.width*f)),ratio=w/v.width,h=v.height*ratio,py=state.stock.height/2-p.y,px=p.x+state.stock.width/2;svg.setAttribute('viewBox',[px+(v.x-px)*ratio,py+(v.y-py)*ratio,w,h].join(' '));draw();},{passive:false});
new ResizeObserver(()=>draw()).observe($('#editor'));
$('#designTab').onclick=()=>setView('design');$('#resultTab').onclick=()=>{setView('result');if(!plan&&state.items.some(i=>i.enabled!==false))generate({automatic:true});};$('#showDesign').onchange=$('#showPaths').onchange=$('#showModel').onchange=()=>preview?.setVisibility($('#showModel').checked,$('#showPaths').checked,$('#showDesign').checked);
function generate({reusePlan=false,automatic=false,showResult=true}={}){
 clearTimeout(previewTimer);previewTimer=null;previewRequested=true;
 const designPaths=state.items.flatMap(worldPaths);
 const previous=reusePlan?plan:null;if(worker)worker.terminate();plan=null;const id=++job;try{worker=createPathWorker();}catch(e){status('workerError',{error:e.message},'error');return;}$('#generate').disabled=true;$('#previewMode').disabled=true;setButtonLabel($('#generate'),t('generating'));$('#export').disabled=true;status(previous?'buildingPreview':'planning',{},'busy');
 worker.onmessage=({data})=>{if(data.id!==job)return;if(data.phase){status('buildingPreview',{},'busy');return;}worker?.terminate();worker=null;$('#generate').disabled=false;$('#previewMode').disabled=false;if(data.error){plan=null;setButtonLabel($('#generate'),t('generate'));errorStatus(data.error);return;}
  plan=data.plan;generated=true;if(showResult&&(!automatic||view==='result'))setView('result');try{preview?.show(plan,data.simulation,{preserveCamera:automatic,designPaths});}catch(e){status('previewError',{error:localizeError(e.message)},'error');return;}
  setButtonLabel($('#generate'),t('regenerate'));$('#export').disabled=false;$('#cutMetric').textContent=(plan.stats.cutLength/1000).toFixed(2)+' m';$('#rapidMetric').textContent=(plan.stats.rapidLength/1000).toFixed(2)+' m';$('#timeMetric').textContent=(plan.stats.seconds/60).toFixed(1)+' min';$('#resolutionMetric').textContent=data.simulation.cell.toFixed(2)+' mm';$('#warnings').hidden=false;renderWarnings();status('complete',{ops:plan.operations.length,points:plan.stats.points.toLocaleString()});
 };
 worker.onerror=e=>{worker?.terminate();worker=null;$('#generate').disabled=false;$('#previewMode').disabled=false;setButtonLabel($('#generate'),t('generate'));status('workerError',{error:e.message},'error');};
 worker.postMessage({id,progress:true,previewMode:prefs.previewMode,...(previous?{plan:previous}:{project:{stock:copy(state.stock),splitOperations:state.splitOperations===true,useArcs:state.useArcs===true,items:machiningItems(state.items,itemName)}})});
}
$('#generate').onclick=()=>generate();
$('#previewMode').value=prefs.previewMode;
$('#previewMode').onchange=e=>{prefs.previewMode=e.target.value;preferences();if(plan)generate({reusePlan:true,automatic:true,showResult:view==='result'});};
$('#splitOperations').onchange=e=>{checkpoint();state.splitOperations=e.target.checked;dirty({autoPreview:true});render();};
$('#useArcs').onchange=e=>{checkpoint();state.useArcs=e.target.checked;dirty({autoPreview:true});render();};
function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.hidden=true;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
$('#export').onclick=()=>{if(!plan)return;const files=toolPrograms(plan);if(files.length===1){download(files[0].name,files[0].content,'text/plain');status('exported');return;}const list=$('#programList');list.replaceChildren();for(const file of files){const row=document.createElement('div');row.className='program-row';const text=document.createElement('span');text.textContent=file.name+' · '+(state.tools.find(tool=>tool.id===file.toolId)?toolName(state.tools.find(tool=>tool.id===file.toolId)):file.type+' '+file.diameter+' mm')+' · '+t('operationCount',{n:file.operations});const button=document.createElement('button');setButtonLabel(button,t('download'),'download');button.onclick=()=>download(file.name,file.content,'text/plain');row.append(text,button);list.append(row);}$('#programDialog').showModal();};
$('#closePrograms').onclick=()=>$('#programDialog').close();$('#downloadPrograms').onclick=()=>{if(plan){download('gordix-tool-programs.zip',programsZip(toolPrograms(plan)),'application/zip');status('exported');}};
$('#saveProject').onclick=()=>download('design.gx',JSON.stringify(state,null,2),'application/json');$('#loadProject').onclick=()=>$('#projectFile').click();
$('#projectFile').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>20*1024*1024)throw Error('projectLarge');const p=readProject(JSON.parse(await file.text()));
 const tools=p.tools.slice();for(const existing of state.tools){const match=tools.find(t=>t.id===existing.id);if(!match)tools.push(copy(existing));else if(match.diameter!==existing.diameter||match.type!==existing.type||match.angle!==existing.angle)tools.push({...existing,id:crypto.randomUUID()});}if(tools.length>100)throw Error('toolLimit');p.tools=tools;
 checkpoint();state=p;dirty();fit();render();status('opened');}catch(err){errorStatus(err instanceof SyntaxError?'invalidProject':err);}finally{e.target.value='';}};
$('#newProject').onclick=()=>$('#confirmDialog').showModal();$('#cancelNew').onclick=()=>$('#confirmDialog').close();$('#confirmNew').onclick=()=>{checkpoint();state=newProject(state.tools);$('#confirmDialog').close();dirty();fit();render();status('created');};
$('#help').onclick=()=>$('#helpDialog').showModal();$('#closeHelp').onclick=()=>$('#helpDialog').close();
function resetToolForm(){editingTool=null;toolMessage='';$('#toolForm').reset();$('#toolName').value='';$('#toolDiameter').value=3;$('#toolAngle').value=90;$('#toolAngleLabel').hidden=true;renderTools();}
function renderTools(){
 const list=$('#toolList');list.replaceChildren();for(const tool of state.tools){const row=document.createElement('div');row.className='tool-row'+(tool.id===editingTool?' editing':'');const info=document.createElement('div');info.className='tool-info';const strong=document.createElement('strong');strong.textContent=toolName(tool);const small=document.createElement('small');small.textContent=t(tool.type)+' · '+tool.diameter+' mm'+(tool.type==='v'?' · '+tool.angle+'°':'');info.append(strong,small);
 const edit=document.createElement('button');setButtonLabel(edit,t('edit'),'edit');edit.onclick=()=>{editingTool=tool.id;toolMessage='';$('#toolName').value=toolName(tool);$('#toolType').value=tool.type;$('#toolDiameter').value=tool.diameter;$('#toolAngle').value=tool.angle;$('#toolAngleLabel').hidden=tool.type!=='v';renderTools();};
 const del=document.createElement('button');setButtonLabel(del,t('delete'),'trash');del.onclick=()=>{if(state.items.some(i=>i.config.toolId===tool.id||i.members?.some(m=>m.config.toolId===tool.id))){toolMessage='toolInUse';renderTools();return;}if(tool.type!=='ball'&&state.tools.filter(t=>t.type===tool.type).length<=1){toolMessage='lastTool';renderTools();return;}checkpoint();state.tools=state.tools.filter(t=>t.id!==tool.id);dirty();render();resetToolForm();status('toolDeleted');};row.append(info,edit,del);list.append(row);
 }$('#toolFormTitle').textContent=t(editingTool?'edit':'addTool');$('#toolError').textContent=toolMessage?t(toolMessage):'';
}
function openTools(){resetToolForm();$('#toolsDialog').showModal();}$('#toolLibrary').onclick=openTools;$('#manageTools').onclick=openTools;$('#closeTools').onclick=()=>$('#toolsDialog').close();$('#newTool').onclick=resetToolForm;$('#toolType').onchange=e=>$('#toolAngleLabel').hidden=e.target.value!=='v';
$('#toolForm').onsubmit=e=>{e.preventDefault();try{
 const existing=state.tools.find(t=>t.id===editingTool);if(!existing&&state.tools.length>=100)throw Error('toolLimit');const type=$('#toolType').value;
 if(existing&&type!==existing.type){if(state.items.some(i=>i.config.toolId===existing.id||i.members?.some(m=>m.config.toolId===existing.id)))throw Error('toolInUse');if(existing.type!=='ball'&&state.tools.filter(t=>t.type===existing.type).length<=1)throw Error('lastTool');}
 const candidate={id:editingTool||crypto.randomUUID(),name:$('#toolName').value,type,diameter:Number($('#toolDiameter').value),angle:type==='v'?Number($('#toolAngle').value):90};
 if(existing&&candidate.name===toolName(existing)&&candidate.type===existing.type&&candidate.diameter===existing.diameter&&candidate.angle===existing.angle)candidate.labelKey=existing.labelKey;
 const tool=validateTool(candidate);checkpoint();if(existing)state.tools=state.tools.map(t=>t.id===tool.id?tool:t);else state.tools.push(tool);for(const item of state.items.flatMap(i=>[i,...(i.members||[])]))if(item.config.toolId===tool.id)item.config=applyTool(item.config,tool);
 dirty({autoPreview:true});render();resetToolForm();if(!previewTimer)status('toolSaved');}catch(err){toolMessage=err.message;renderTools();}};
try{const saved=qaMode?null:localStorage.getItem('gordix-studio2');if(saved){const raw=JSON.parse(saved),starter=raw.version<4&&raw.items?.length===3&&raw.items.every(i=>['demoPocket','demoV','demoOuter'].includes(i.nameKey));state=starter?newProject(library):readProject(raw);for(const tool of library)if(!state.tools.some(t=>t.id===tool.id)&&state.tools.length<100)state.tools.push(tool);status(starter?'ready':'restored');if(starter)persist();}}catch{state=newProject(library);status('ready');}
preferences();fit();
