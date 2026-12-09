import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalizeLook} from './avatar-look.mjs';
test('old looks keep old outfit values and get independent new parts',()=>{
 const look=normalizeLook({outfit:'long',skin:'#112233',mochiHairFront:'none',mochiMiddleColor:'#aa77cc',mochiOutfit:'pig'});
 assert.equal(look.outfit,'long');assert.equal(look.skin,'#112233');
 assert.equal(look.mochiHairFront,'none');assert.equal(look.mochiHairBack,'platinum');assert.equal(look.mochiMiddleColor,'#aa77cc');assert.equal(look.mochiOutfit,'pig');
 assert.deepEqual(normalizeLook(look),look);
 assert.equal(normalizeLook({mochiHairFront:'invalid',mochiIris:'invalid'}).mochiHairFront,'platinum');
});
test('actual adapted hair has three distinct material primitives and full skeleton',()=>{
 const b=fs.readFileSync(new URL('./wardrobe-assets/platinum-mochi-parts.glb',import.meta.url));
 const doc=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
 assert.equal(doc.skins[0].joints.length,25);
 assert.deepEqual(doc.meshes[0].primitives.map(p=>doc.materials[p.material].name),['Platinum_front','Platinum_middle','Platinum_back']);
 assert.deepEqual(doc.meshes[0].primitives.map(p=>doc.accessors[p.indices].count/3),[277,663,1166]);
});
test('sailor outfit persists five independently selected parts without changing old look',()=>{
 const look=normalizeLook({mochiOutfit:'sailor',mochiSailorParts:{shoes:false,hat:false,invalid:false}});
 assert.equal(look.mochiOutfit,'sailor');assert.deepEqual(look.mochiSailorParts,{top:true,bottom:true,shoes:false,hat:false,accessories:true});
 assert.deepEqual(normalizeLook(look),look);
});
test('sailor colors survive save and older looks retain white',()=>{
 assert.equal(normalizeLook({}).mochiSailorColor,'white');
 for(const color of ['pink','black','white']){
  const look=normalizeLook({mochiOutfit:'sailor',mochiSailorColor:color,mochiSailorParts:{hat:false}});
  assert.equal(look.mochiSailorColor,color);assert.equal(look.mochiSailorParts.hat,false);
  assert.deepEqual(normalizeLook(look),look);
 }
 assert.equal(normalizeLook({mochiSailorColor:'invalid'}).mochiSailorColor,'white');
});
import {recolorPixels,hasSailorPalette} from './homestead/sailor-palette.mjs';
test('local palette retains alpha, leaves unsupported materials unchanged, and generates distinct colors',()=>{
 const name='N00_007_01_Tops_01_CLOTH_01 (Instance)';
 const white=new Uint8ClampedArray([247,247,247,255,153,188,231,128,12,34,56,0]);
 const pink=white.slice(),black=white.slice();
 assert.equal(hasSailorPalette('pink',name),true);
 assert.equal(recolorPixels('pink',name,pink,3,1),true);
 assert.equal(recolorPixels('black',name,black,3,1),true);
 assert.notDeepEqual(pink,black);
 for(const a of [pink,black]){assert.equal(a[3],255);assert.equal(a[7],128);assert.deepEqual(a.slice(8),white.slice(8))}
 const original=white.slice();assert.equal(recolorPixels('pink','accessory',original,3,1),false);assert.deepEqual(original,white);
});
test('usagi can be mixed with platinum and independently save each original palette',()=>{
 const look=normalizeLook({mochiHairFront:'platinum',mochiHairMiddle:'none',mochiHairBack:'usagi',mochiBackPalette:'pink',mochiMiddlePalette:'invalid'});
 assert.equal(look.mochiHairBack,'usagi');assert.equal(look.mochiHairFront,'platinum');assert.equal(look.mochiHairMiddle,'none');assert.equal(look.mochiBackPalette,'pink');assert.equal(look.mochiMiddlePalette,'white');assert.deepEqual(normalizeLook(look),look);
});
test('muffler remains an independent optional accessory when changing outfits',()=>{
 const look=normalizeLook({mochiMuffler:true,mochiMufflerColor:'#f2c8da',mochiMufflerPaw:false,mochiOutfit:'sailor'});
 assert.equal(look.mochiMuffler,true);assert.equal(look.mochiMufflerColor,'#f2c8da');assert.equal(look.mochiMufflerPaw,false);assert.equal(look.mochiMufflerFish,true);assert.equal(normalizeLook({...look,mochiOutfit:'pig'}).mochiMuffler,true);assert.equal(normalizeLook({}).mochiMuffler,false);assert.deepEqual(normalizeLook(look),look);
});
