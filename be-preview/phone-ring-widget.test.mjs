import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as desktop from './phone-desktop.mjs';
import {ringFormats,normalizeRingWidget,ringMesh,ringBounds,ringWidgetMarkup,renderRingWidget} from './phone-ring-widget.mjs';
const photo1='data:image/png;base64,YQ==',photo2='data:image/webp;base64,Yg==';
test('each of four portrait and square formats fits the existing desktop grid',()=>{
 assert.deepEqual(Object.values(ringFormats).map(x=>x.span),[[2,3],[2,4],[2,2],[4,4]]);
 for(const [format,f] of Object.entries(ringFormats)){
  const id='ring-'+format+'-a',metrics=desktop.desktopGridMetrics(330,350,[id]);
  assert.deepEqual(desktop.desktopSpan(id),f.span);assert.ok(metrics.rows>=f.span[1]);assert.ok(desktop.gridFirst([],id,metrics.rows));
 }
});
test('ring images independently preserve transparent PNG and other local image formats',()=>{
 const a=normalizeRingWidget({count:8,bandWidth:-1,spacing:99,rearOpacity:-8,rings:[{photo:photo1,tilt:100,roll:-90,repeat:99,fit:'contain',opacity:.4},{photo:photo2,phase:55,fit:'stretch'},{photo:'https://invalid.test/a.png',fit:'bad'}]});
 assert.equal(a.count,3);assert.equal(a.bandWidth,.12);assert.equal(a.spacing,1.45);assert.equal(a.rearOpacity,0);
 assert.equal(a.rings[0].photo,photo1);assert.equal(a.rings[0].tilt,62);assert.equal(a.rings[0].roll,-65);assert.equal(a.rings[0].repeat,8);assert.equal(a.rings[0].fit,'contain');assert.equal(a.rings[0].opacity,.4);
 assert.equal(a.rings[1].photo,photo2);assert.equal(a.rings[1].phase,55);assert.equal(a.rings[1].fit,'stretch');
 assert.equal(a.rings[2].photo,'');assert.equal(a.rings[2].fit,'cover');
});
test('the mesh wraps a full circumference, is hollow, and sorts far faces before near faces',()=>{
 const mesh=ringMesh({});assert.equal(mesh.length,216);
 assert.ok(mesh.every((f,i)=>!i||mesh[i-1].z<=f.z));
 for(let k=0;k<3;k++){
  const faces=mesh.filter(f=>f.ring===k).sort((a,b)=>a.index-b.index);
  assert.equal(faces.length,72);assert.ok(faces.some(f=>f.front));assert.ok(faces.some(f=>!f.front));
  assert.equal(faces[0].uv[0],0);assert.equal(faces[71].uv[1],1);
  for(const key of ['x','y','z'])assert.ok(Math.abs(faces[0].points[0][key]-faces[71].points[1][key])<1e-10);
 }
 const bounds=ringBounds(mesh);assert.ok(bounds.bottom-bounds.top>bounds.right-bounds.left);
 const one=ringMesh({count:1,rings:[{tilt:30,roll:0,phase:0}]});
 const near=one.at(-1),far=one[0];assert.ok(near.front);assert.ok(!far.front);
 assert.ok(near.points[1].x>near.points[0].x);assert.ok(far.points[1].x<far.points[0].x);
 assert.ok(near.points[0].y>far.points[0].y);
});
test('ring settings, rotation, stacked widget and images survive full desktop presets',()=>{
 const base='ring-v-a',child='ring-s-b';
 const grid=desktop.gridStackAttach([{id:base,page:0,row:0,col:0,cols:2,rows:4},{id:child,page:1,row:0,col:0,cols:2,rows:2}],child,base,1.4,0);
 const state=desktop.normalizeDesktop({pages:[[base,child]],ringWidgets:{[base]:{rings:[{photo:photo1},{photo:photo2}]},[child]:{count:1},invalid:{}},grid,widgetAngles:{[base]:35}});
 assert.equal(Object.keys(state.ringWidgets).length,2);
 const preset=desktop.editDesktopPreset(undefined,'create',{id:'ring',name:'环形浮影',desktop:state,wallpaper:''});
 const restored=desktop.restoreDesktopPreset(preset,'ring',desktop.normalizeDesktop({})).desktop;
 assert.deepEqual(restored.ringWidgets,state.ringWidgets);assert.equal(restored.widgetAngles[base],35);assert.equal(restored.grid.find(q=>q.id===child).stackRow,1.4);
 delete restored.ringWidgets[base];const deleted=desktop.normalizeDesktop(restored);assert.ok(!deleted.pages.flat().includes(base));assert.equal(deleted.widgetAngles[base],undefined);assert.equal(deleted.grid.find(q=>q.id===child).stackOn,undefined);
});
test('production editor, library, tile and transparent render are wired without a recurring draw loop',async()=>{
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8'),css=readFileSync(new URL('./phone-ring-widget.css',import.meta.url),'utf8'),code=readFileSync(new URL('./phone-ring-widget.mjs',import.meta.url),'utf8');
 assert.match(html,/Object.keys\(ringAPI.ringFormats\)/);assert.match(html,/Object.entries\(state.ringWidgets\)/);
 assert.match(html,/api.readRingPhoto/);assert.match(html,/ringWidgetMarkup/);assert.match(html,/beRingWidgetTile.*beRingWidgetEditor/);
 assert.match(css,/beRingWidgetArt/);assert.match(ringWidgetMarkup(),/beRingWidgetRender/);
 assert.doesNotMatch(code,/setInterval\(|requestAnimationFrame\(/);
 await renderRingWidget(null,{});await renderRingWidget({querySelector:()=>({isConnected:false})},{});
});
test('empty rings never render lettering or default images; clearing removes an older raster',async()=>{
 const code=readFileSync(new URL('./phone-ring-widget.mjs',import.meta.url),'utf8');
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 const editor=html.slice(html.indexOf('function beRingWidgetEditor('),html.indexOf('function beFoldPreviewMarkup('));
 assert.doesNotMatch(code,/SLOW DAYS|DREAM IN COLOR|LITTLE MOMENTS|fillText\(/);
 assert.doesNotMatch(editor,/默认文字颜色|恢复示例/);
 assert.match(editor,/清除图片/);
 assert.equal(normalizeRingWidget({rings:[{ink:'#123456'}]}).rings[0].ink,undefined);
 const target={isConnected:true,src:'old-render',removeAttribute(key){delete this[key]}};
 await renderRingWidget({querySelector:()=>target},{count:3});
 assert.equal(target.src,undefined);
});
test('only uploaded rings get raster textures; missing rings do not produce drawing commands',async()=>{
 const oldDocument=globalThis.document,oldImage=globalThis.Image;
 const draws=[];let canvases=0;
 const noop=()=>{};
 globalThis.document={createElement:()=>{canvases++;return {getContext:()=>({save:noop,restore:noop,beginPath:noop,rect:noop,clip:noop,moveTo:noop,lineTo:noop,closePath:noop,transform:noop,drawImage(...args){draws.push(args)}}),toDataURL:()=> 'data:image/png;base64,cg=='}}};
 globalThis.Image=class{constructor(){this.width=80;this.height=80}set src(v){queueMicrotask(()=>this.onload())}};
 try{
  const target={isConnected:true,removeAttribute(key){delete this[key]}};
  const el={querySelector:()=>target};
  await renderRingWidget(el,{count:3,rings:[{photo:photo1,repeat:1}, {}, {}]});
  assert.equal(canvases,2); // one photo texture + one composite, never any default texture
  assert.equal(draws.length,73); // one texture draw + all 72 genuine ring faces
  assert.match(target.src,/^data:image\/png/);
  await renderRingWidget(el,{count:3});
  assert.equal(target.src,undefined);
 }finally{globalThis.document=oldDocument;globalThis.Image=oldImage}
});
