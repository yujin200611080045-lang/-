import {readPhoneSource} from './phone-core-source-fixture.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeTerrarium,terrariumId,terrariumGrowth,terrariumMarkup,terrariumThemes} from './phone-terrarium.mjs';
import {normalizeDesktop,desktopSpan,gridFirst,captureDesktopPreset,editDesktopPreset,restoreDesktopPreset} from './phone-desktop.mjs';
test('independent terrarium settings bounded and safe, six themes',()=>{
 assert.equal(Object.keys(terrariumThemes).length,6);
 const a=normalizeTerrarium({theme:'<script>',glass:-1,density:9,seed:Infinity,angle:400,motion:false});
 assert.equal(a.theme,'forest');assert.equal(a.glass,0);assert.equal(a.density,1);assert.equal(a.angle,359);assert.equal(a.motion,false);assert.ok(!terrariumMarkup(a).includes('<script>'));
 assert.equal(terrariumGrowth({plantedAt:1},1),.55);assert.equal(terrariumGrowth({plantedAt:1},1+20*86400000),1);
});
test('desktop keeps both grid sizes, older widgets and complete visual snapshot; deletion cleans placement',()=>{
 const a=terrariumId('small','abc'),b=terrariumId('large','def');
 assert.deepEqual(desktopSpan(a),[2,2]);assert.deepEqual(desktopSpan(b),[4,4]);
 assert.deepEqual(gridFirst([],b,4),{id:b,row:0,col:0,cols:4,rows:4});assert.equal(gridFirst([],b,3),null);
 const desktop=normalizeDesktop({pages:[[a,b,'snowflake-ab']],terrariums:{[a]:{theme:'winter'},[b]:{theme:'night'}},snowflakes:{'snowflake-ab':{}},grid:[{id:a,page:0,row:0,col:0}]});
 assert.equal(desktop.terrariums[a].theme,'winter');assert.ok(desktop.pages[0].includes(b));assert.ok(desktop.pages[0].includes('snowflake-ab'));
 assert.deepEqual(captureDesktopPreset(desktop,'').desktop.terrariums,desktop.terrariums);
 let presets=editDesktopPreset(undefined,'create',{id:'old',name:'生态',desktop,wallpaper:''});
 assert.deepEqual(restoreDesktopPreset(presets,'old',{}).desktop.terrariums,desktop.terrariums);
 delete desktop.terrariums[a];const after=normalizeDesktop(desktop);
 assert.ok(!after.pages.flat().includes(a));assert.ok(!after.grid.some(g=>g.id===a));
});
test('boot, component library, editor and desktop all connect to the new widget',()=>{
 const html=readPhoneSource(),boot=readFileSync(new URL('./phone-boot.mjs',import.meta.url),'utf8');
 assert.match(boot,/window\.__beTerrarium=terrarium/);assert.match(html,/function beTerrariumEditor/);assert.match(html,/state\.terrariums/);assert.match(html,/mountTerrarium\(t,state\.terrariums/);assert.match(html,/delete latest\.terrariums\[id\]/);
});
