import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as desktop from './phone-desktop.mjs';
const image='data:image/png;base64,YWJj';
test('five photo formats including three new independent sizes, legacy sizes unchanged',()=>{
 const expected={h:[2,1],v:[1,2],w:[4,2],t:[2,3],s:[2,2]};
 for(const [format,span] of Object.entries(expected)){
  const id='photo-'+format+'-abc';
  assert.deepEqual(desktop.desktopSpan(id),span);
  assert.deepEqual(desktop.gridFirst([],id,span[1]),{id,row:0,col:0,cols:span[0],rows:span[1]});
 }
 assert.equal(desktop.normalizePhotoTile(desktop.photoTileDefault('h')).style,'flat');
 for(const format of ['w','t','s']){
  const a=desktop.normalizePhotoTile(desktop.photoTileDefault(format));
  assert.equal(a.radius,0);assert.equal(a.style,'soft');assert.ok(a.opacity>0);
 }
});
test('wide and vertical formats coexist in the grid including short screens, no impossible fit loop',()=>{
 const tall='photo-t-abc',square='photo-s-abc',wide='photo-w-abc';
 const a=desktop.gridFirst([],tall,3),b=desktop.gridFirst([a],square,3);
 assert.equal(b.col,2);assert.equal(desktop.gridFirst([a,b],wide,3),null);
 const m=desktop.desktopGridMetrics(390,180,[tall]);assert.ok(m.rows>=3);assert.ok(m.cell*3+m.gap*2<=180+1e-6);assert.ok(desktop.gridFirst([],tall,m.rows));
 const l=desktop.desktopGridMetrics(390,180,['terrarium-l-a',wide,tall]);assert.ok(l.rows>=4);assert.ok(l.cell*4+l.gap*3<=180+1e-6);
});
test('old images and new formats persist in full desktop presets, deletion preserves other components',()=>{
 const keys=['photo-h-a','photo-v-a','photo-w-a','photo-t-a','photo-s-a'];
 const state=desktop.normalizeDesktop({pages:[keys],photos:Object.fromEntries(keys.map((id,i)=>[id,{photo:image,radius:i*5,style:'close',opacity:.5,blur:12,offset:9}])),grid:keys.map((id,i)=>({id,page:i,row:0,col:0}))});
 assert.equal(Object.keys(state.photos).length,5);assert.equal(state.photos['photo-t-a'].radius,15);
 const snapshot=desktop.editDesktopPreset(undefined,'create',{id:'photo',name:'照片',desktop:state,wallpaper:''});
 delete state.photos['photo-t-a'];const next=desktop.normalizeDesktop(state);
 assert.ok(!next.pages.flat().includes('photo-t-a'));assert.ok(!next.grid.some(q=>q.id==='photo-t-a'));assert.equal(Object.keys(next.photos).length,4);
 const restored=desktop.restoreDesktopPreset(snapshot,'photo',next).desktop;
 assert.equal(restored.photos['photo-t-a'].photo,image);assert.equal(restored.photos['photo-s-a'].radius,20);
});
test('the actual desktop markup is pure photo, independent corner and shadow controls, safe source validation',()=>{
 const html=readPhoneSource();
 const source=html.slice(html.indexOf('function bePhotoTileMarkup('),html.indexOf('function bePhotoTileEditor('));
 const context=vm.createContext({window:{__beDesktop:desktop},esc:v=>v});
 vm.runInContext(source,context);
 const m=context.bePhotoTileMarkup({photo:image,style:'soft',radius:16,opacity:.3,blur:14,offset:8,imageAlpha:.8},'t');
 assert.match(m,/data-orientation="t"/);assert.match(m,/--photo-radius:16px/);assert.match(m,/--photo-shadow:0 8px 14px 2px rgba\(0,0,0,0.3\)/);assert.match(m,/<img /);assert.ok(!m.includes('beStripText'));
 assert.match(context.bePhotoTileMarkup({photo:'javascript:alert(1)',style:'flat'},'w'),/--photo-shadow:none/);
 assert.ok(!context.bePhotoTileMarkup({photo:'javascript:alert(1)'},'w').includes('javascript:'));
 assert.match(html,/for\(const format of \['w','t','s'\]\)/);assert.match(html,/Object\.entries\(photoTileFormats\)/);assert.match(html,/delete latest\.photos\[id\]/);
});
