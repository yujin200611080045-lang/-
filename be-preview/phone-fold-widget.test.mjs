import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as desktop from './phone-desktop.mjs';
import {foldFormats,normalizeFoldWidget,foldWidgetMarkup,foldGeometry} from './phone-fold-widget.mjs';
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
 assert.equal(a.angle,90);assert.equal(a.fade,100);assert.equal(a.shadow,0);assert.equal(a.axis,'horizontal');
 const html=foldWidgetMarkup(a);
 assert.equal((html.match(/class="beFoldFace beFoldFace/g)||[]).length,2);
 assert.ok(html.includes(photo1)&&html.includes(photo2));
 assert.match(html,/object-position:12% 91%/);assert.match(html,/object-position:80% 10%/);
 assert.doesNotMatch(foldWidgetMarkup({first:{photo:'x" onerror="evil()'}}),/onerror/);
});
test('front ridge is shared; both faces recede in opposite directions and fade only toward their far edges',()=>{
 const css=readFileSync(new URL('./phone-fold-widget.css',import.meta.url),'utf8');
 assert.match(css,/bottom:50%;transform-origin:50% 100%;transform:perspective\(var\(--fold-perspective\)\) rotateX\(var\(--fold-top-angle\)\)/);
 assert.match(css,/top:50%;transform-origin:50% 0%;transform:perspective\(var\(--fold-perspective\)\) rotateX\(var\(--fold-front-negative\)\)/);
 assert.match(css,/right:50%;transform-origin:100% 50%;transform:perspective\(var\(--fold-perspective\)\) rotateY\(var\(--fold-top-negative\)\)/);
 assert.match(css,/left:50%;transform-origin:0% 50%;transform:perspective\(var\(--fold-perspective\)\) rotateY\(var\(--fold-front-angle\)\)/);
 for(const dir of ['top','bottom','left','right'])assert.ok(css.includes('linear-gradient(to '+dir+',#000 var(--fold-fade-start),rgba(0,0,0,var(--fold-far-opacity)) 100%)'));
 assert.equal(normalizeFoldWidget({angle:45}).angle,90);
 assert.equal(normalizeFoldWidget({angle:15},'v').angle,90);
 const g=foldGeometry({});
 assert.equal(g.topAngle,45);assert.equal(g.frontAngle,45);
 assert.equal(g.ridge,50);assert.equal(g.topDepth,g.frontDepth);assert.equal(g.topReach,g.frontReach);
 assert.ok(g.farScale>.7&&g.farScale<.85);
 assert.match(foldWidgetMarkup({angle:45}),/--fold-top-angle:45deg;--fold-top-negative:-45deg;--fold-front-angle:45deg;--fold-front-negative:-45deg/);
 assert.match(foldWidgetMarkup({perspective:2}),/--fold-perspective-h:200cqh;--fold-perspective-v:200cqw/);
 for(const perspective of [1.05,1.55,8])for(const depth of [15,72,100]){
  const q=foldGeometry({viewTilt:20,perspective,depth}),rad=Math.PI/180;
  assert.equal(q.topAngle+q.frontAngle,90);
  const dot=-Math.cos(q.topAngle*rad)*Math.cos(q.frontAngle*rad)+Math.sin(q.topAngle*rad)*Math.sin(q.frontAngle*rad);
  assert.ok(Math.abs(dot)<1e-10);
  assert.ok(q.ridge/100-q.topReach>=-1e-8);
  assert.ok(q.ridge/100+q.frontReach<=1+1e-8);
  assert.equal(q.ridge,50);assert.equal(q.frontReach,q.topReach);assert.equal(q.topDepth,q.frontDepth);
  assert.ok(q.topDepth<=3+1e-8);
  // Both convex faces share a near ridge; equal-depth outer edges are parallel,
  // identically tapered, and project to the requested symmetric visible width.
  const z=-q.topDepth*Math.sin(Math.PI/4);
  const scale=1/(1-z/q.perspective);
  assert.ok(Math.abs(q.topDepth*Math.cos(Math.PI/4)*scale-q.topReach)<1e-10);
  assert.equal(q.farScale,scale);
 }
 assert.ok(foldGeometry({perspective:8}).farScale>foldGeometry({perspective:1.05}).farScale);
 assert.ok(foldGeometry({depth:15}).topReach<foldGeometry({depth:100}).topReach);
 assert.equal(normalizeFoldWidget({viewTilt:12}).viewTilt,45);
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
 const html=readPhoneSource();
 assert.match(html,/Object.keys\(foldAPI.foldFormats\)/);assert.match(html,/Object.entries\(state.foldWidgets\)/);
 assert.match(html,/photo\('first','第一面/);assert.match(html,/photo\('second','第二面/);
 assert.match(html,/a\[picking\]\.photo=await readMomentPhoto/);assert.match(html,/api.renameWidgetAngle\(latest.widgetAngles,id,nextId\)/);
 assert.match(html,/beFoldWidgetTile.*beFoldWidgetEditor/);
 assert.match(html,/phone-fold-widget.css\?v=4/);assert.match(html,/折面夹角固定为 90°/);assert.doesNotMatch(html,/折面倾斜角度/);assert.match(html,/透视距离/);assert.match(html,/折线始终位于正中央/);
});
