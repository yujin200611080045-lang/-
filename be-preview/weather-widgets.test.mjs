import {readPhoneSource} from './phone-core-source-fixture.mjs';
import {readLegacyStyles} from './phone-static-style-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {widgetFontFamily} from './phone-widget-fonts.mjs';
const html=readPhoneSource();
const css=readLegacyStyles(html);
const declaration=html.slice(html.indexOf('function beWeatherParticles('),html.indexOf('function beWeatherArtEditor('));
const context=vm.createContext({window:{__beDesktop:{normalizeWeatherEffect:a=>a,widgetFontFamily}},esc:s=>s});
vm.runInContext(declaration,context);
const a={opacity:.6,color:'#fff',speed:1,density:.5,font:'serif'};
test('both weather tiles expose a real night preview; live tiles keep provider-driven state',()=>{
 for(const id of ['weatherorb','atmosphere']){
   const preview=context.beWeatherArt(id,a,true,'night');
   assert.match(preview,/data-weather-effect="night"/);
   assert.match(preview,/大致晴朗/);
   assert.match(preview,/0°/);
   const live=context.beWeatherArt(id,a);
   assert.match(live,/data-weather-temp/);
   assert.doesNotMatch(live,/data-weather-effect="night"/);
 }
});
test('night icon is a bounded crescent and never used as a wallpaper-scale ring',()=>{
 assert.match(css,/\.beWeatherArtButton\[data-weather-effect=night\] \.beWeatherSun\{[^}]*width:min\(34%,46px\)[^}]*data:image\/svg\+xml/);
 assert.match(css,/\.beWeatherOrb \.beWeatherArtButton\[data-weather-effect=night\] \.beWeatherSun\{[^}]*top:12%;width:min\(17%,24px\)/);
 assert.match(css,/\.beDesktop\[data-weather-effect=night\]>\.beWeatherWallpaperFx \.beWeatherSun\{background:radial-gradient\(ellipse[^}]*transparent 100%\)/);
 assert.doesNotMatch(css,/transparent 18%,#e5effcaa/);
});
test('other weather conditions still keep their particle and cloud effects',()=>{
 for(const [effect,summary] of [['snow','小雪'],['rain','小雨'],['sun','晴朗'],['cloud','多云'],['fog','薄雾']]){
   assert.ok(context.beWeatherArt('weatherorb',a,true,effect).includes(summary));
 }
 assert.match(css,/data-weather-effect=snow[^}]+beWeatherParticles i/);
});

test('atmosphere cloud can extend under weather copy without an artificial middle clipping edge',()=>{
 const preview=context.beWeatherArt('atmosphere',a,true,'snow');
 assert.match(preview,/beWeatherArtVisual[^>]*>[\s\S]+beWeatherCloud[\s\S]+beWeatherArtCopy/);
 assert.match(css,/\.beWeatherAtmosphere \.beWeatherArtVisual\{inset:0;z-index:0;overflow:visible\}/);
 assert.doesNotMatch(css,/\.beWeatherAtmosphere \.beWeatherArtVisual\{[^}]*right:\s*44%/);
 assert.match(css,/#shell \.beWeatherAtmosphere \.beWeatherArtButton,\.beWeatherArtEditorPreview \.beWeatherAtmosphere \.beWeatherArtButton\{overflow:visible\}/);
 assert.match(css,/\.beWeatherArtCopy\{position:relative;z-index:1/);
 assert.match(css,/\.beWeatherAtmosphere \.beWeatherArtCopy\{margin-left:47%\}/);
});
test('full-width cloud layer does not move the atmosphere sun, moon or precipitation into the copy',()=>{
 assert.match(css,/\.beWeatherAtmosphere \.beWeatherArtButton\[data-weather-effect=sun\] \.beWeatherSun\{left:11\.2%;right:55\.2%\}/);
 assert.match(css,/\.beWeatherAtmosphere \.beWeatherArtButton\[data-weather-effect=night\] \.beWeatherSun\{left:28%;width:min\(19\.04%,46px\)\}/);
 assert.match(css,/\.beWeatherAtmosphere \.beWeatherParticles\{right:44%\}/);
 assert.match(css,/\.beWeatherAtmosphere \[data-weather-effect=fog\] \.beWeatherCloud\{background:radial-gradient/);
 assert.match(css,/\.beWeatherOrb \.beWeatherArtVisual\{mask-image:radial-gradient\(circle,#000 47%,transparent 72%\)\}/);
});

test('atmosphere cloud and fog reach zero alpha before all four widget edges throughout drift',()=>{
 const normal=css.match(/\.beWeatherAtmosphere :is\([^}]+\) \.beWeatherCloud\{([^}]+)\}/)?.[1];
 const fog=css.match(/\.beWeatherAtmosphere \[data-weather-effect=fog\] \.beWeatherCloud\{([^}]+)\}/)?.[1];
 assert.ok(normal&&fog);
 assert.match(normal,/inset:0;filter:none;background:/);
 assert.match(normal,/animation:beWxAtmosphereCloud /);
 const drift=css.match(/@keyframes beWxAtmosphereCloud\{from\{transform:translateX\((-?\d+)%\)\}to\{transform:translateX\((-?\d+)%\)\}\}/);
 assert.ok(drift);
 const [left,right]=drift.slice(1).map(Number);
 // An ellipse whose entire support lies inside the canvas is fully transparent
 // at its boundary at every interpolated translation, regardless of aspect ratio.
 for(const [style,count] of [[normal,3],[fog,2]]){
  const ellipses=[...style.matchAll(/radial-gradient\(ellipse (\d+)% (\d+)% at (\d+)% (\d+)%,([^)]*),transparent 100%\)/g)];
  assert.equal(ellipses.length,count);
  for(const [,rx,ry,cx,cy] of ellipses){
   const x=Number(cx),y=Number(cy),a=Number(rx),b=Number(ry);
   assert.ok(x-a+Math.min(left,right)>0,'left edge must already be transparent');
   assert.ok(x+a+Math.max(left,right)<100,'right edge must already be transparent');
   assert.ok(y-b>0,'top edge must already be transparent');
   assert.ok(y+b<100,'bottom edge must already be transparent');
  }
 }
});
