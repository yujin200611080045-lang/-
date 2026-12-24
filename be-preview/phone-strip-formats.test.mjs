import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as desktop from './phone-desktop.mjs';
const formats={'strip-legacy':[4,1],'strip-h3-a':[3,1],'strip-h2-d':[2,1],'strip-v3-b':[1,3],'strip-s1-c':[1,1]};
test('strip dimensions, legacy compatibility, and short-screen placement',()=>{
 for(const [id,span] of Object.entries(formats)){
  assert.deepEqual(desktop.desktopSpan(id),span);
  assert.deepEqual(desktop.gridFirst([],id,span[1]),{id,row:0,col:0,cols:span[0],rows:span[1]});
 }
 const tall=desktop.gridFirst([],'strip-v3-b',3),wide=desktop.gridFirst([tall],'strip-h3-a',3);
 assert.equal(wide.col,1);
 const two=desktop.gridFirst([],'strip-h2-d',1);
 assert.deepEqual(two,{id:'strip-h2-d',row:0,col:0,cols:2,rows:1});
 assert.equal(desktop.gridFirst([two],'strip-h2-e',1).col,2);
 const metrics=desktop.desktopGridMetrics(390,180,['strip-v3-b']);
 assert.ok(metrics.rows>=3);
 assert.ok(metrics.cell*3+metrics.gap*2<=180+1e-6);
});
test('all strip IDs and appearances survive desktop normalization and presets',()=>{
 const keys=Object.keys(formats);
 const state=desktop.normalizeDesktop({pages:[keys],strips:Object.fromEntries(keys.map(id=>[id,{text:id,fade:'both',photo:'data:image/png;base64,YWJj'}]))});
 for(const id of keys){assert.ok(state.pages.flat().includes(id));assert.equal(state.strips[id].text,id)}
 const saved=desktop.editDesktopPreset(undefined,'create',{id:'strips',name:'影像切片',desktop:state,wallpaper:''});
 const restored=desktop.restoreDesktopPreset(saved,'strips',state).desktop;
 for(const id of keys)assert.equal(restored.strips[id].photo,'data:image/png;base64,YWJj');
});
test('vertical mask and limited-width formats use the actual renderer',()=>{
 const html=readPhoneSource();
 const source=html.slice(html.indexOf('function beStripMarkup('),html.indexOf('function bePhotoTileMarkup('));
 const context=vm.createContext({window:{__beDesktop:desktop},esc:v=>v});
 vm.runInContext(source,context);
 const a={fade:'left',width:'full'};
 assert.match(context.beStripMarkup(a,false,'v3'),/linear-gradient\(to bottom/);
 assert.match(context.beStripMarkup(a,false,'v3'),/data-format="v3" data-width="grid"/);
 assert.match(context.beStripMarkup(a,false,'h3'),/linear-gradient\(to right/);
 assert.match(context.beStripMarkup(a,false,'wide'),/data-width="full"/);
 assert.match(html,/Object\.entries\(window\.__beDesktop\.stripFormats\)/);
});
