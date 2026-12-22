import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {furnitureCatalog,furnitureCategories} from './furniture-catalog.mjs';
import {expansionAssets} from './furniture-expansion-assets.mjs';
import {outdoorCatalog} from './outdoor-catalog.mjs';
import {readFurniture,craftFurniture} from './furniture-state.mjs';
import {lampSettings,fixtureLight,duskIntensity,rankLights,roomComponents} from './light-budget.mjs';
test('actual imported binary GLB geometry and valid catalog sizes',()=>{
 assert.equal(Object.keys(expansionAssets).length,38);
 for(const [id,asset] of Object.entries(expansionAssets)){
  const b=fs.readFileSync(new URL('./assets/furniture/'+id+'.glb',import.meta.url)),len=b.readUInt32LE(12);
  assert.equal(b.toString('ascii',0,4),'glTF');const j=JSON.parse(b.subarray(20,20+len).toString());
  assert.ok(j.meshes.length&&asset.triangles>0);assert.ok(j.buffers[0].byteLength>0);
  assert.ok(fs.existsSync(new URL('./assets/furniture/'+id+'.webp',import.meta.url)));
  const spec=furnitureCatalog[id]??outdoorCatalog[id];assert.ok(spec,id);
  assert.ok(furnitureCatalog[id]?spec.width>0&&spec.height>0&&spec.depth>0:spec.size.every(n=>n>0));
 }
 assert.ok(furnitureCategories.includes('照明'));
});
test('new lamps save settings and retain legacy switch state',()=>{
 const legacy=readFurniture({version:1,items:[{id:'old',modelId:'table-lamp',interaction:{on:true}},{id:'new',modelId:'shade-lamp',interaction:{on:true,brightness:1.7,kelvin:3400,color:'#ffaa55'}}]});
 assert.equal(legacy.items[0].interaction.on,true);assert.equal(legacy.items[0].interaction.brightness,1);
 assert.deepEqual(legacy.items[1].interaction,{on:true,brightness:1.7,kelvin:3400,color:'#ffaa55'});
 assert.equal(lampSettings(null).brightness,1);
 assert.ok(fixtureLight(furnitureCatalog['pendant-light']).strength>fixtureLight(furnitureCatalog['shade-lamp']).strength);
});
test('dusk ramps and bounded real lighting prioritizes nearby lamps',()=>{
 assert.equal(duskIntensity(1),0);assert.equal(duskIntensity(0),1);
 const lights=Array.from({length:9},(_,i)=>({id:String(i),x:i,y:1,z:0,strength:30,range:10}));
 assert.deepEqual(rankLights(lights,{x:0,z:0,feet:0}).map(l=>l.id),['0','1','2']);
 const rooms=roomComponents({'0,0':1,'1,0':1,'2,0':1},new Map([['v:2,0',{type:'wall'}]]));
 assert.equal(rooms.get('0,0'),rooms.get('1,0'));assert.notEqual(rooms.get('1,0'),rooms.get('2,0'));
});
