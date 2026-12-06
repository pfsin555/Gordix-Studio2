import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
// Compare decoded runtime: compression bytes can differ between zlib versions.
function unpack(html){const normalized=html.replace(/\r\n/g,'\n'),match=normalized.match(/atob\("([A-Za-z0-9+/=]+)"\)/);assert(match,'Missing embedded runtime');return {markup:normalized.replace(match[1],'PACKED_RUNTIME'),runtime:gunzipSync(Buffer.from(match[1],'base64')).toString('utf8')};}
const committed=unpack(execFileSync('git',['show','HEAD:index.html'],{encoding:'utf8'})),generated=unpack(readFileSync('index.html','utf8'));assert.equal(generated.markup,committed.markup,'Generated interface differs from committed HTML');assert.equal(generated.runtime,committed.runtime,'Generated runtime differs from committed HTML');console.log('Committed standalone interface and decoded runtime match the build.');
