import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createPageTrace,PAGE_TRACE_KEY} from './phone-page-lifecycle.mjs';
import {readFileSync} from 'node:fs';
test('page lifecycle persists bounded non-content reload reasons',()=>{const m=new Map(),s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};let t=createPageTrace(s,()=>123);for(let i=0;i<100;i++)t.mark('boot','reload');t.mark('reload-request','session-invalid-401');assert.equal(t.read().length,79);assert.equal(createPageTrace(s).read().at(-1).detail,'session-invalid-401');assert.ok(JSON.parse(m.get(PAGE_TRACE_KEY)).length<=80);assert.doesNotThrow(()=>createPageTrace({getItem(){throw Error()},setItem(){throw Error()}}).mark('boot'))});
test('home scene defers automatic sync and updates; all boot reload calls use traced helper',()=>{const boot=readFileSync(new URL('./phone-boot.mjs',import.meta.url),'utf8'),lab=readPhoneSource();assert.equal((boot.match(/location\.reload\(\)/g)||[]).length,1);assert.match(boot,/!manual&&!duringUpgrade&&window\.__beHomeSceneActive/);const version=readFileSync(new URL('./phone-version-check.js',import.meta.url),'utf8');assert.match(version,/confirmed-version-update/);assert.match(version,/window\.__beHomeSceneActive\?\.\(\)/);assert.match(boot,/phone-version-check\.js\?v=1/);assert.match(lab,/parsed\.pageLifecycle/);assert.match(lab,/__beHomeSceneActive=\(\)=>/)});

import vm from 'node:vm';
test('head guard runs before module loading and blocks repeated automatic reloads across boots',()=>{
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 const source=html.match(/<script id="beEarlyPageGuard">([\s\S]*?)<\/script>/)[1];
 const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)}};
 const localStorage=storage(),sessionStorage=storage();
 const boot=()=>{const window={addEventListener(){},navigator:{},performance:{getEntriesByType:()=>[]}};const document={title:'be V0.10.1.693',addEventListener(){},hidden:false};vm.runInNewContext(source,{window,document,location:{search:''},localStorage,sessionStorage,URLSearchParams,setInterval(){}});return window};
 let n=0;const action=()=>n++;
 const a=boot();assert.equal(a.__beRequestPageReload('a',action),true);assert.equal(a.__beRequestPageReload('a',action),false);
 assert.equal(boot().__beRequestPageReload('b',action),true);assert.equal(boot().__beRequestPageReload('c',action),false);assert.equal(n,2);
 assert.equal(boot().__beRequestPageReload('manual',action,{manual:true}),true);
 assert.ok(boot().__bePageTrace.read().some(x=>x.stage==='reload-suppressed'&&x.detail==='circuit:c'));
 assert.ok(new Set(boot().__bePageTrace.read().map(x=>x.instance)).size>=3);
});
