import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as api from './phone-desktop.mjs';
const large='photo-w-a',small='photo-s-a',other='photo-t-a';
const photos={[large]:{},[small]:{},[other]:{}};
test('full circle wraps smoothly with tenth-degree precision and invalid values reset',()=>{
 assert.equal(api.normalizeWidgetAngle(-15.25),344.8);
 assert.equal(api.normalizeWidgetAngle(725.16),5.2);
 assert.equal(api.normalizeWidgetAngle(360),0);
 for(const value of [NaN,Infinity,'90',null,undefined])assert.equal(api.normalizeWidgetAngle(value),0);
});
test('every installed widget can store its own rotation; unknown and app ids are ignored',()=>{
 const state=api.normalizeDesktop({pages:[[large,small,other,'todo']],photos,widgetAngles:{[large]:25.7,[small]:-32,[other]:0,todo:95,social:90,unknown:3}});
 assert.deepEqual(state.widgetAngles,{todo:95,[large]:25.7,[small]:328});
 assert.deepEqual(api.normalizeDesktop({}).widgetAngles,{});
 assert.deepEqual(api.setWidgetAngle(state.widgetAngles,small,0),{todo:95,[large]:25.7});
 assert.equal(state.widgetAngles[small],328);
});
test('rotation persists in presets, resizing preserves angle and deleted widgets lose stale state',()=>{
 const state=api.normalizeDesktop({pages:[[large,small]],photos,widgetAngles:{[large]:35,[small]:326.2}});
 const preset=api.editDesktopPreset(undefined,'create',{id:'rotation',name:'拼贴',desktop:state,wallpaper:''});
 assert.deepEqual(api.restoreDesktopPreset(preset,'rotation',api.normalizeDesktop({})).desktop.widgetAngles,state.widgetAngles);
 const renamed=api.renameWidgetAngle(state.widgetAngles,large,'photo-t-b');
 assert.deepEqual(renamed,{[small]:326.2,'photo-t-b':35});
 delete state.photos[small];
 assert.deepEqual(api.normalizeDesktop(state).widgetAngles,{[large]:35});
});
test('rotated AABB recovers the original grid rectangle for drag hit calculation',()=>{
 const tile={offsetWidth:200,offsetHeight:100,getBoundingClientRect:()=>({left:50,top:0,width:100,height:200})};
 assert.deepEqual(api.widgetGridRect(tile),{left:0,top:50,width:200,height:100});
});
test('stacking and moving work without inheriting or mutating angles',()=>{
 const state=api.normalizeDesktop({pages:[[large],[small]],photos,widgetAngles:{[large]:20,[small]:340}});
 const grid=[{id:large,page:0,row:0,col:0,rows:2,cols:4},{id:small,page:1,row:0,col:0,rows:2,cols:2}];
 const stacked=api.gridStackAttach(grid,small,large,0,1);
 assert.deepEqual(api.normalizeDesktop({...state,grid:stacked}).widgetAngles,state.widgetAngles);
 const moved=api.gridStackMove(stacked,large,1,0,0,6);
 assert.equal(moved.find(q=>q.id===small).page,1);
 assert.deepEqual(api.normalizeDesktop({...state,grid:moved}).widgetAngles,state.widgetAngles);
});
test('desktop implementation includes stationary hold, continuous dial, independent rotation, save/reset/cancel and preset hint',()=>{
 const js=readFileSync(new URL('./phone-desktop.mjs',import.meta.url),'utf8'),html=readPhoneSource();
 assert.match(js,/drop&&!a\.everMoved/);assert.match(js,/Math\.atan2\(dx,-dy\)/);assert.match(js,/tile\.style\.rotate/);assert.match(js,/await onRotate\(id,value\)/);assert.match(js,/widgetGridRect\(member\)/);assert.match(js,/if\(restore\)preview\(original\)/);
 assert.match(html,/angles:state\.widgetAngles/);assert.match(html,/renameWidgetAngle\(latest\.widgetAngles,id,nextId\)/);assert.match(html,/长按组件不移动/);
});
