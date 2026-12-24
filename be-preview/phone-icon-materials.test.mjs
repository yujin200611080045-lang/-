import {readPhoneSource} from './phone-core-source-fixture.mjs';
import {readLegacyStyles} from './phone-static-style-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {apps,styles,normalizeDesktop,editDesktopPreset,restoreDesktopPreset,captureDesktopPreset,desktopPresetDirty,tablerSvg} from './phone-desktop.mjs';

const collection=[
 ['obsidian','黑曜石陶瓷'],['paperfold','折面纸雕'],['negativefilm','黑白负片'],
 ['silverthread','浮空银丝'],['darkengraved','暗纹凹雕'],['moonfade','月光溶边']
];
const original=['paper','outline','stamp','smoked','vellum','whitefog','milkygel'];
const html=readPhoneSource();
const stylesSource=readLegacyStyles(html);
const materialCss=stylesSource.slice(stylesSource.indexOf('/* Monochrome collection.'),stylesSource.indexOf('#shell:has(.beBeautify){padding-inline:',stylesSource.indexOf('/* Monochrome collection.')));
test('six independent monochrome materials are registered without changing existing choices or fallback',()=>{
 assert.deepEqual(styles.map(({id})=>id),[...original,...collection.map(([id])=>id)]);
 assert.equal(new Set(styles.map(s=>s.id)).size,styles.length);
 for(const [id,name] of collection){
  assert.equal(styles.find(s=>s.id===id)?.name,name);
  assert.equal(normalizeDesktop({style:id}).style,id);
 }
 for(const id of original)assert.equal(normalizeDesktop({style:id}).style,id);
 assert.equal(normalizeDesktop({style:'unknown'}).style,'smoked');
});
test('each new material saves, restores, and switches without changing layout, widget or dock data',()=>{
 const desktop=normalizeDesktop({
  style:'outline',pages:[['weather','photo-h-one','homestead','social'],['music','settings']],dock:['social','settings'],
  grid:[{id:'photo-h-one',page:0,row:0,col:0,cols:2,rows:1}],photos:{'photo-h-one':{photo:'data:image/png;base64,YWJj',radius:5}},
  floatingProfiles:{'floatingprofile-one':{style:'double',color:'#ffffff',opacity:1}},
  widgetAngles:{'photo-h-one':20},mountainColors:{far:'#121212'}
 });
 let presets;
 for(const [id] of collection){
  const changed=normalizeDesktop({...desktop,style:id});
  assert.deepEqual({...changed,style:desktop.style},desktop);
  const reloaded=normalizeDesktop(JSON.parse(JSON.stringify(changed)));
  assert.equal(reloaded.style,id);
  presets=editDesktopPreset(presets,'create',{id,name:id,desktop:changed,wallpaper:'data:image/png;base64,YWJj'});
  assert.equal(captureDesktopPreset(changed,'').desktop.style,id);
  assert.equal(desktopPresetDirty(presets,reloaded,'data:image/png;base64,YWJj'),false);
 }
 for(const [id] of collection){
  const restored=restoreDesktopPreset(presets,id,desktop).desktop;
  assert.equal(restored.style,id);
  assert.deepEqual({...restored,style:desktop.style},desktop);
 }
});
test('all apps keep their original glyph geometry, and negative film paint follows the full shared viewBox',()=>{
 const seen=new Set();
 for(const [id] of apps){
  const plain=tablerSvg(id);
  assert.match(plain,/<svg .*stroke="currentColor"/);assert.match(plain,/<(?:path|circle|rect|ellipse)\b/);
  for(const [style] of collection.filter(([key])=>key!=='negativefilm'))assert.equal(tablerSvg(id,style),plain);
  for(let i=0;i<2;i++){
   const negative=tablerSvg(id,'negativefilm');
   const paint=negative.match(/stroke="url\(#(beIconNegative-\d+)\)"/)?.[1];
   assert.ok(paint);assert.ok(!seen.has(paint));seen.add(paint);
   assert.ok(negative.includes('id="'+paint+'" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="24" y2="0"'));
   assert.match(negative,/<stop offset="50%" stop-color="#f5f5f5"\/><stop offset="50%" stop-color="#181818"\/>/);
   assert.equal(negative.replace(/<defs>.*?<\/defs>/,'').replace('url(#'+paint+')','currentColor'),plain);
  }
 }
});
test('production previews, desktop, and dock use the same paints and preserve original badge hit areas',()=>{
 assert.ok(materialCss.length>1000);
 for(const [id] of collection){
  assert.ok(materialCss.includes('.beDesktop[data-icon-style="'+id+'"] .beApp .beTile,#shell .beBeautify .beStyleSample[data-style="'+id+'"]'));
 }
 assert.match(materialCss,/\.beApp \.beTile::before,/);
 assert.match(materialCss,/pointer-events:none;z-index:0/);
 assert.match(materialCss,/\.beApp \.beTile>\.beCoupleUnread\{z-index:2\}/);
 assert.match(materialCss,/overflow:visible;clip-path:none!important/);
 assert.doesNotMatch(materialCss,/backdrop-filter:blur|@keyframes|animation:/);
 assert.doesNotMatch(materialCss,/\.beWidget\b/);
 assert.match(html,/tablerSvg\(key,s\.id\)/);
 assert.match(html,/tablerSvg\(key,state\.style\)/);
 assert.match(html,/state\.dock\.map\(key=>appTile\(key,/);
 assert.match(html,/latest\.style=button\.dataset\.iconChoice/);
});
