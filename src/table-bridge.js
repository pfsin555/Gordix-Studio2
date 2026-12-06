import {TABLE_STORAGE,validateWorktables,workArea,worktableModel,cornerGeometry} from './worktables.js';
const embedded=window.parent!==window,qa=new URLSearchParams(location.search).get('qa')==='1'||(embedded&&new URLSearchParams(parent.location.search).get('qa')==='1');
let initialized=!embedded;if(embedded)document.body.inert=true;
function publish(){if(!initialized)return;let tables;try{tables=validateWorktables(allTables);}catch{return;}if(!qa)try{localStorage.setItem(TABLE_STORAGE,JSON.stringify(tables));}catch{}if(embedded)parent.postMessage({type:'gordix-worktables',tables,ranges:Object.fromEntries(Object.entries(tables).map(([id,d])=>[id,workArea(d)]))},'*');}
if(!qa)try{const saved=localStorage.getItem(TABLE_STORAGE);if(saved)allTables=validateWorktables(JSON.parse(saved));}catch{}
const originalDraw=draw;draw=function(...args){originalDraw(...args);publish();};
window.addEventListener('message',e=>{if(e.source!==parent||e.data?.type!=='gordix-init-tables')return;try{allTables=validateWorktables(e.data.tables);initialized=true;document.body.inert=false;document.documentElement.dataset.ready='1';currentLang=e.data.language||currentLang;currentTheme=e.data.theme||currentTheme;updateUI();GordixLang.paint(currentLang);switchTable(currentTableId);}catch{}});
window.addEventListener('load',()=>{if(embedded){const back=document.querySelector('button[title="Go Back / 返回上一頁 / 前のページに戻る"]');if(back)back.onclick=()=>parent.postMessage({type:'gordix-close-tables'},'*');parent.postMessage({type:'gordix-table-ready'},'*');}});

globalThis.gordixTableModel=d=>worktableModel(d,{thickness:25});
globalThis.gordixDrawSeats=(ctx,model,scale,cx,cy)=>{for(const p of model.pins){const seat=cornerGeometry(model,p),point=q=>({x:cx+q.x*scale,y:cy-q.y*scale});ctx.save();ctx.fillStyle='#17191c';ctx.strokeStyle='#090a0b';ctx.lineWidth=1;ctx.beginPath();for(const [i,q]of seat.outline.entries()){const a=point(q);i?ctx.lineTo(a.x,a.y):ctx.moveTo(a.x,a.y);}ctx.closePath();ctx.fill();ctx.stroke();const pin=point(p);ctx.fillStyle='#a1a6ad';ctx.beginPath();ctx.arc(pin.x,pin.y,Math.max(1.5,3*scale),0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();}};

const originalDownload=downloadAll;downloadAll=function(...args){originalDownload(...args);switchTable(currentTableId);};

function publishPreferences(){if(!initialized)return;if(embedded)parent.postMessage({type:'gordix-table-preferences',language:currentLang,theme:currentTheme},'*');else if(!qa)try{const previous=JSON.parse(localStorage.getItem('gordix-preferences')||'{}');localStorage.setItem('gordix-preferences',JSON.stringify({...previous,language:currentLang,theme:currentTheme}));}catch{}}
const originalTheme=applyTheme;applyTheme=function(theme){originalTheme(theme);publishPreferences();};const originalSetLang=setLang;setLang=function(language){originalSetLang(language);publishPreferences();};
