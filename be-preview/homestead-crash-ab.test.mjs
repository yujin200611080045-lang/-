import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('historical homestead isolated from production save and module path',()=>{
 const lab=readPhoneSource(),app=read('./homestead-baseline-567/app.mjs'),scene=read('./homestead-baseline-567/scene.mjs');
 assert.ok(lab.includes("diagnosticMode==='legacy-567'?import('./homestead-baseline-567/app.mjs?v=2'):import('./homestead/app.mjs"));
 assert.ok(lab.includes('home:diagnosticMode?structuredClone(home):home'));
 assert.ok(lab.includes('save:diagnosticMode?async()=>{}:'));
 assert.ok(app.includes('setItem:()=>{}'));
 assert.ok(!app.includes('localStorage.setItem'));
 assert.ok(scene.includes("markHome('webgl-context-lost'"));
 for(const p of ['app.mjs','scene.mjs']){const result=spawnSync(process.execPath,['--check',fileURLToPath(new URL('./homestead-baseline-567/'+p,import.meta.url))],{encoding:'utf8'});assert.equal(result.status,0,result.stderr)}
});
