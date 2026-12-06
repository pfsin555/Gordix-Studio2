import test from 'node:test';
import assert from 'node:assert/strict';
import {fontRecord,FONT_LIMIT} from '../src/fonts.js';
const header=magic=>{const a=new Uint8Array(16);if(magic)a.set([...magic].map(c=>c.charCodeAt(0)));else a.set([0,1,0,0]);return a.buffer;};
test('font import accepts supported binary containers and uses a safe private CSS family',()=>{for(const [name,magic]of [['A.ttf',null],['B.otf','OTTO'],['C.WOFF','wOFF'],['D.woff2','wOF2']]){const r=fontRecord({name},header(magic),'12-ab_34');assert.equal(r.name,name.replace(/\.(ttf|otf|woff2?)$/i,''));assert.equal(r.family,'gxfont_12ab34');assert.equal(r.data.byteLength,16);}});
test('font import rejects wrong types, corrupt headers, empty and oversized files',()=>{for(const name of ['font.svg','bad.exe','font.ttc'])assert.throws(()=>fontRecord({name},header(null),'x'),/invalidFont/);assert.throws(()=>fontRecord({name:'font.ttf'},header('nope'),'x'),/invalidFont/);assert.throws(()=>fontRecord({name:'font.ttf'},new ArrayBuffer(0),'x'),/invalidFont/);assert.throws(()=>fontRecord({name:'font.ttf'},new ArrayBuffer(FONT_LIMIT+1),'x'),/invalidFont/);});
