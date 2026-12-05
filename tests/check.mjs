import {readdirSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {messages} from '../src/i18n.js';
for(const file of ['server.mjs','scripts/build.mjs',...readdirSync('src').filter(f=>f.endsWith('.js')).map(f=>'src/'+f)]){
 const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});if(result.status!==0){process.stderr.write(result.stderr);process.exit(1);}
}
const html=readFileSync('src/workspace.html','utf8');
for(const match of html.matchAll(/data-i18n(?:-aria|-placeholder|-title)?="([^"]+)"/g))assert(messages[match[1]],'Missing translation: '+match[1]);
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,'Duplicate HTML ids');
for(const [key,row] of Object.entries(messages)){assert.equal(row.length,3,key);for(const value of row)assert(typeof value==='string'&&value.length,key);}
console.log('All source files parse; all UI translation keys exist in Chinese, English and Japanese.');
