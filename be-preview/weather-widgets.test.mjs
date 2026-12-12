import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {widgetFontFamily} from './phone-widget-fonts.mjs';
const html=fs.readFileSync(new URL('./lab.html',import.meta.url),'utf8');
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
 assert.match(html,/\.beWeatherArtButton\[data-weather-effect=night\] \.beWeatherSun\{[^}]*width:min\(34%,46px\)[^}]*data:image\/svg\+xml/);
 assert.match(html,/\.beWeatherOrb \.beWeatherArtButton\[data-weather-effect=night\] \.beWeatherSun\{[^}]*top:12%;width:min\(17%,24px\)/);
 assert.match(html,/\.beDesktop\[data-weather-effect=night\]>\.beWeatherWallpaperFx \.beWeatherSun\{background:radial-gradient\(ellipse[^}]*transparent 100%\)/);
 assert.doesNotMatch(html,/transparent 18%,#e5effcaa/);
});
test('other weather conditions still keep their particle and cloud effects',()=>{
 for(const [effect,summary] of [['snow','小雪'],['rain','小雨'],['sun','晴朗'],['cloud','多云'],['fog','薄雾']]){
   assert.ok(context.beWeatherArt('weatherorb',a,true,effect).includes(summary));
 }
 assert.match(html,/data-weather-effect=snow[^}]+beWeatherParticles i/);
});
