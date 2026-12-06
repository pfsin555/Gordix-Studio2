import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_CONFIG,defaultTools,validateTool,applyTool,toolForMode} from '../src/config.js';
import {newProject,readProject} from '../src/project.js';
import {startTransform,transformAt,shapeGeometry} from '../src/transforms.js';
import {setLanguage,t,localizeError,messages} from '../src/i18n.js';
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const rotate=(x,y,deg)=>({x:x*Math.cos(deg*Math.PI/180)-y*Math.sin(deg*Math.PI/180),y:x*Math.sin(deg*Math.PI/180)+y*Math.cos(deg*Math.PI/180)});
test('default library and GORDIX cutting defaults',()=>{
 assert.deepEqual(defaultTools().map(t=>[t.type,t.diameter,t.angle]),[['flat',3,90],['flat',6,90],['v',6,90]]);
 assert.equal(DEFAULT_CONFIG.feed,1200);assert.equal(DEFAULT_CONFIG.stepdown,3);assert.equal(DEFAULT_CONFIG.safeZ,2);assert.equal(DEFAULT_CONFIG.plunge,250);assert(!('spindle' in DEFAULT_CONFIG));
 const tools=defaultTools();assert.equal(toolForMode(tools,'vcarve','flat-3').id,'v-6-90');assert.equal(toolForMode(tools,'pocket','v-6-90').id,'flat-3');
});
test('custom tool selection copies geometry while retaining operation parameters and constants',()=>{
 const tool=validateTool({id:'custom',name:'4 mm',type:'v',diameter:4,angle:60});const c=applyTool({...DEFAULT_CONFIG,feed:1500,depth:1,safeZ:50,plunge:1000,spindle:9999},tool);
 assert.equal(c.toolId,'custom');assert.equal(c.diameter,4);assert.equal(c.angle,60);assert.equal(c.feed,1500);assert.equal(c.safeZ,2);assert.equal(c.plunge,250);assert(!('spindle' in c));
 assert.throws(()=>validateTool({...tool,diameter:0}));assert.throws(()=>validateTool({...tool,angle:180}));
});
test('move translates an object without changing dimensions or rotation',()=>{
 const item={x:30,y:40,width:20,height:10,rotation:37},d=startTransform(item,{x:35,y:43});const out=transformAt(d,{x:42,y:35});
 assert.deepEqual(out,{...item,x:37,y:32});assert.deepEqual(item,{x:30,y:40,width:20,height:10,rotation:37});
});
test('rotated corner resize preserves the opposite corner and allows independent width/height',()=>{
 const s={x:50,y:60,width:20,height:10,rotation:37},r=rotate(10,5,37),start={x:s.x+r.x,y:s.y+r.y};
 const d=startTransform(s,start,'ne'),desired=rotate(32,18,37),out=transformAt(d,{x:d.anchor.x+desired.x,y:d.anchor.y+desired.y});
 close(out.width,32);close(out.height,18);const opposite=rotate(-out.width/2,-out.height/2,37);close(out.x+opposite.x,d.anchor.x);close(out.y+opposite.y,d.anchor.y);
});
test('edge resize keeps its opposite edge fixed; Shift corner resize preserves aspect',()=>{
 const s={x:50,y:60,width:20,height:10,rotation:30},r=rotate(10,0,30),d=startTransform(s,{x:s.x+r.x,y:s.y+r.y},'e'),v=rotate(35,0,30),out=transformAt(d,{x:d.anchor.x+v.x,y:d.anchor.y+v.y});
 close(out.width,35);close(out.height,10);const d2=startTransform(s,{x:0,y:0},'ne'),v2=rotate(35,12,30),out2=transformAt(d2,{x:d2.anchor.x+v2.x,y:d2.anchor.y+v2.y},true);close(out2.width/out2.height,2);
});
test('rotation handles wrap across the angle boundary and support 15 degree snapping',()=>{
 const s={x:0,y:0,width:20,height:10,rotation:10},a=179*Math.PI/180,b=-179*Math.PI/180;
 const d=startTransform(s,{x:Math.cos(a),y:Math.sin(a)},'rotate');close(transformAt(d,{x:Math.cos(b),y:Math.sin(b)}).rotation,12);
 assert.equal(transformAt(d,{x:Math.cos(b),y:Math.sin(b)},true).rotation,15);
});
test('crossing resize anchors never produces negative or unbounded dimensions',()=>{
 const s={x:50,y:60,width:20,height:10,rotation:0},d=startTransform(s,{x:60,y:65},'ne');const a=transformAt(d,{x:-100,y:-100});close(a.width,0.1);close(a.height,0.1);const b=transformAt(d,{x:10000,y:10000});assert(b.width<=2440&&b.height<=2440);
});
test('shape insertion is restricted to circle, rectangle and polygons with 3–32 sides',()=>{
 for(const type of ['circle','rect','polygon'])assert(shapeGeometry(type).paths[0].closed);
 assert.equal(shapeGeometry('polygon',7).paths[0].points.length,7);assert.throws(()=>shapeGeometry('star'));assert.throws(()=>shapeGeometry('line'));assert.throws(()=>shapeGeometry('polygon',2));assert.throws(()=>shapeGeometry('polygon',6.5));
});
test('.gx project round-trip retains custom tool library, transforms and chosen tool',()=>{
 const p=newProject();const tool=validateTool({id:'a',name:'Custom',type:'flat',diameter:4,angle:90});p.tools.push(tool);
 p.items.push({id:'shape',name:'Test',geometry:shapeGeometry('polygon',7),x:50,y:60,width:30,height:20,rotation:37,config:applyTool(DEFAULT_CONFIG,tool)});p.selected='shape';
 const out=readProject(JSON.parse(JSON.stringify(p)));assert.equal(out.version,5);assert.equal(out.tools.length,4);assert.equal(out.items[0].config.toolId,'a');assert.equal(out.items[0].config.diameter,4);assert.equal(out.items[0].rotation,37);assert.equal(out.selected,'shape');assert.equal(out.items[0].geometry.paths[0].points.length,7);
});
test('legacy project migration retains cutter geometry but overrides fixed machine parameters',()=>{
 const p={version:2,stock:{width:100,height:100,thickness:10},items:[{id:'old',name:'Legacy',geometry:shapeGeometry('rect'),x:50,y:50,width:20,height:20,rotation:0,config:{...DEFAULT_CONFIG,diameter:3.175,safeZ:5,plunge:600,spindle:12000}}],selected:'old'};
 const out=readProject(p),item=out.items[0];assert.equal(item.config.diameter,3.175);assert(out.tools.some(t=>t.id===item.config.toolId&&t.diameter===3.175));assert.equal(item.config.safeZ,2);assert.equal(item.config.plunge,250);assert(!('spindle' in item.config));
});
test('project import rejects malformed geometry and duplicate tools',()=>{
 const p=newProject();p.tools.push({...p.tools[0]});assert.throws(()=>readProject(p),/invalidTool/);assert.throws(()=>readProject({version:3,items:[],stock:{width:-1,height:2,thickness:3}}),/invalidStock/);
});
test('all three languages cover interface strings, placeholders and machining failures',()=>{
 for(const language of ['zh','en','ja']){setLanguage(language);for(const [key,values]of Object.entries(messages)){assert.equal(values.length,3);assert(t(key).length>0);}assert(!t('vStepHint',{step:'1.25'}).includes('{step}'));}
 setLanguage('en');assert.equal(t('toolLibrary'),'Tools');assert.equal(t('toolLibraryTitle'),'Tool library');assert.match(localizeError('Part 的刀具掃掠範圍超出板材，請調整位置或板材尺寸。'),/Part:.*outside the stock/);assert.match(localizeError('加工參數 depth 必須介於 0.01 與 10。'),/Maximum depth mm/);
 setLanguage('ja');assert.equal(t('newProject'),'新規');assert.equal(t('newProjectTitle'),'新規プロジェクト');setLanguage('zh');
});

 test('profile default depth follows stock, preserves manual depths and persists through .gx',async()=>{
 const {defaultCutDepth,updateStockDepth}=await import('../src/config.js');
 const p=newProject();p.items=[{id:'a',name:'Profile',geometry:shapeGeometry('rect'),x:0,y:0,width:20,height:20,rotation:0,config:defaultCutDepth({...DEFAULT_CONFIG,mode:'inner'},12)}];
 assert.equal(p.items[0].config.depth,12);const saved=readProject(JSON.parse(JSON.stringify(p)));updateStockDepth(saved.items,25);assert.equal(saved.items[0].config.depth,25);
 saved.items[0].config.depth=4;saved.items[0].config.depthFromStock=false;updateStockDepth(saved.items,10);assert.equal(saved.items[0].config.depth,4);
 const members=[{config:defaultCutDepth({...DEFAULT_CONFIG,mode:'outer'},12)},{config:defaultCutDepth({...DEFAULT_CONFIG,mode:'pocket'},12)}];updateStockDepth([{members}],20);assert.equal(members[0].config.depth,20);assert.equal(members[1].config.depth,3);
 });
