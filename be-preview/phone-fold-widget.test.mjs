import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as desktop from './phone-desktop.mjs';
import {foldFormats,normalizeFoldWidget,foldWidgetMarkup} from './phone-fold-widget.mjs';
const photo1='data:image/jpeg;base64,YQ==',photo2='data:image/webp;base64,Yg==';
test('five requested spans fit the four-column desktop and use the appropriate default ridge',()=>{
 assert.deepEqual(Object.values(foldFormats).map(f=>f.span),[[4,2],[4,1],[2,4],[1,4],[2,2]]);
 for(const [key,f] of Object.entries(foldFormats)){
  assert.deepEqual(desktop.desktopSpan('fold-'+key+'-a'),f.span);
  assert.equal(normalizeFoldWidget({},key).axis,f.axis);
  const metrics=desktop.desktopGridMetrics(330,350,['fold-'+key+'-a']);
  assert.ok(metrics.rows>=f.span[1]);assert.ok(desktop.gridFirst([],'fold-'+key+'-a',metrics.rows));
 }
});
test('each face preserves its own image, crop, scale and opacity; rendering rejects injected URLs and unbounded settings',()=>{
 const a=normalizeFoldWidget({first:{photo:photo1,x:12,y:91,zoom:2.2,opacity:.6},second:{photo:photo2,x:80,y:10,zoom:1.4,opacity:.9},angle:200,fade:150,shadow:-5,axis:'bad'});
 assert.deepEqual(a.first,{photo:photo1,x:12,y:91,zoom:2.2,opacity:.6});
 assert.deepEqual(a.second,{photo:photo2,x:80,y:10,zoom:1.4,opacity:.9});
 assert.equal(a.angle,45);assert.equal(a.fade,100);assert.equal(a.shadow,0);assert.equal(a.axis,'horizontal');
 const html=foldWidgetMarkup(a);
 assert.equal((html.match(/class="beFoldFace beFoldFace/g)||[]).length,2);
 assert.ok(html.includes(photo1)&&html.includes(photo2));
 assert.match(html,/object-position:12% 91%/);assert.match(html,/object-position:80% 10%/);
 assert.doesNotMatch(foldWidgetMarkup({first:{photo:'x" onerror="evil()'}}),/onerror/);
});
test('front ridge is shared; both faces recede in opposite directions and fade only toward their far edges',()=>{
 const css=readFileSync(new URL('./phone-fold-widget.css',import.meta.url),'utf8');
 assert.match(css,/perspective-origin:50% 50%/);
 assert.match(css,/bottom:50%;transform-origin:50% 100%;transform:rotateX\(var\(--fold-angle\)\)/);
 assert.match(css,/top:50%;transform-origin:50% 0%;transform:rotateX\(var\(--fold-negative-angle\)\)/);
 assert.match(css,/right:50%;transform-origin:100% 50%;transform:rotateY\(var\(--fold-negative-angle\)\)/);
 assert.match(css,/left:50%;transform-origin:0% 50%;transform:rotateY\(var\(--fold-angle\)\)/);
 for(const dir of ['top','bottom','left','right'])assert.ok(css.includes('linear-gradient(to '+dir+',#000 var(--fold-fade-start),rgba(0,0,0,var(--fold-far-opacity)) 100%)'));
 // Projected distance: both far vertices have a negative z coordinate, so the far ends narrow.
 const angle=normalizeFoldWidget({}).angle*Math.PI/180;
 assert.equal(normalizeFoldWidget({angle:90}).angle,45);
 assert.equal(normalizeFoldWidget({angle:15},'v').angle,45);
 assert.ok(Math.abs(Math.cos(2*angle))<1e-10,'the two plane vectors must be orthogonal');
 assert.match(foldWidgetMarkup({angle:90}),/--fold-angle:45deg;--fold-negative-angle:-45deg/);
 const z=-80*Math.sin(angle),perspective=180;
 assert.ok(perspective/(perspective-z)<1);
 assert.match(foldWidgetMarkup({fade:100}),/--fold-far-opacity:0/);
 assert.match(foldWidgetMarkup({fade:0}),/--fold-far-opacity:1/);
});
test('multiple formats and independent pictures persist with rotation, stacking and full desktop presets',()=>{
 const base='fold-w-a',child='fold-h-b',other='fold-v-c';
 const state=desktop.normalizeDesktop({pages:[[base,child],[other]],foldWidgets:{[base]:{first:{photo:photo1},second:{photo:photo2}},[child]:{fade:70},[other]:{},invalid:{}},widgetAngles:{[base]:18}});
 assert.equal(Object.keys(state.foldWidgets).length,3);
 assert.equal(state.foldWidgets[other].axis,'vertical');
 const grid=desktop.gridStackAttach([{id:base,page:0,row:0,col:0,cols:4,rows:2},{id:child,page:1,row:0,col:0,cols:4,rows:1}],child,base,.4,0);
 const withGrid=desktop.normalizeDesktop({...state,grid});
 assert.equal(withGrid.grid.find(q=>q.id===child).stackRow,.4);
 const preset=desktop.editDesktopPreset(undefined,'create',{id:'fold',name:'双影',desktop:withGrid,wallpaper:''});
 const restored=desktop.restoreDesktopPreset(preset,'fold',desktop.normalizeDesktop({})).desktop;
 assert.deepEqual(restored.foldWidgets,state.foldWidgets);
 assert.equal(restored.widgetAngles[base],18);
 assert.equal(restored.grid.find(q=>q.id===child).stackOn,base);
 delete restored.foldWidgets[base];const deleted=desktop.normalizeDesktop(restored);
 assert.ok(!deleted.pages.flat().includes(base));assert.equal(deleted.widgetAngles[base],undefined);
 assert.equal(deleted.grid.find(q=>q.id===child).stackOn,undefined);
});
test('production library and editor wire both local photos, size changes and original desktop interactions',()=>{
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 assert.match(html,/Object.keys\(foldAPI.foldFormats\)/);assert.match(html,/Object.entries\(state.foldWidgets\)/);
 assert.match(html,/photo\('first','第一面/);assert.match(html,/photo\('second','第二面/);
 assert.match(html,/a\[picking\]\.photo=await readMomentPhoto/);assert.match(html,/api.renameWidgetAngle\(latest.widgetAngles,id,nextId\)/);
 assert.match(html,/beFoldWidgetTile.*beFoldWidgetEditor/);
 assert.match(html,/phone-fold-widget.css\?v=1/);assert.match(html,/折面夹角固定为 90°/);assert.doesNotMatch(html,/折面倾斜角度/);
});
