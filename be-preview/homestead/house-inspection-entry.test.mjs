import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('house inspection is reachable from normal home menu and returns to a fresh normal session',()=>{
 assert.ok(read('./home-hud.mjs').includes("button('建筑检查',()=>{close();openInspection()})"));
 assert.ok(read('./app.mjs').includes('openInspection:inspecting?null:'));
 assert.ok(read('./app.mjs').includes('close.onclick=()=>exitInspection()'));
 assert.ok(read('../phone-core-legacy.js').includes("openInspection:()=>{controller.abort();beHomesteadPage(null,true,'house-inspection')},exitInspection:()=>{controller.abort();beHomesteadPage(null,true)}"));
});
