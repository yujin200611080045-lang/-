import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createSharedAvatar} from './shared-avatar.mjs';
import {snapshotFrame,captureFrame} from './photo-budget.mjs';
const bare={mochiHairFront:'none',mochiHairMiddle:'none',mochiHairBack:'none'};
test('guest saved sailor is fitted before the appearance is confirmed; saved parts/color are used',async()=>{
 const calls=[],local={undress(){calls.push('undress')},async wearSailor(file,parts,color){calls.push([file,parts.hat,color]);return true},customizeAppearance(){calls.push('customize')},setHairParts(){},setSailorParts(){},setSailorColor(){},setMufflerLook(){}};
 const file={name:'sailor.glb'},avatar=createSharedAvatar(local,{},()=>calls.push('confirmed'),{prepare:async()=>true,loadSelectedOutfit:async(_,key)=>key==='sailor'?file:null});
 assert.equal(await avatar.apply({...bare,mochiOutfit:'sailor',mochiSailorColor:'pink',mochiSailorParts:{hat:false}}),true);
 assert.deepEqual(calls.slice(0,3),['undress',[file,false,'pink'],'customize']);assert.equal(avatar.snapshot().outfit,'sailor');assert.equal(avatar.snapshot().error,'');
});
test('missing guest outfit never reports synchronized and can retry after resource becomes available',async()=>{
 let available=false,undressed=0;
 const local={undress(){undressed++},wear:async()=>true,customizeAppearance(){},setHairParts(){},setMufflerLook(){}};
 const avatar=createSharedAvatar(local,{},()=>{}, {prepare:async()=>true,loadSelectedOutfit:async(_,key)=>key==='pig'&&available?{}:null});const look={...bare,mochiOutfit:'pig'};
 await assert.rejects(avatar.apply(look),/服装/);assert.equal(undressed,0);assert.equal(avatar.snapshot().requested,'pig');assert.notEqual(avatar.snapshot().error,'');
 available=true;assert.equal(await avatar.apply(look),true);assert.equal(avatar.snapshot().outfit,'pig');
});
test('bounded snapshot is independent of live canvas and encoder may finish later',async()=>{
 const source={width:2000,height:1000},draw=[],copy={getContext:()=>({drawImage(...args){draw.push(args)},fillRect(){}}),toBlob(cb){this.done=cb}};
 const still=snapshotFrame(source,{mobile:true,pressure:true,makeCanvas:()=>copy});assert.ok(still.width*still.height<=260000);assert.equal(draw[0][0],source);assert.notEqual(still,source);
 const result=captureFrame(still,'image/jpeg',.88);assert.equal(typeof copy.done,'function');copy.done(new Blob(['jpeg']));assert.equal((await result).size,4);
});
test('guest registration waits for clothing and photo finally frees pose; pagehide does not destroy renderer',()=>{
 const scene=fs.readFileSync(new URL('./scene.mjs',import.meta.url),'utf8'),hud=fs.readFileSync(new URL('./home-hud.mjs',import.meta.url),'utf8');
 assert.match(scene,/await actor.setLook\(look,\{strict:true\}\)[^\n]*actor.enable\(true,pos\)/);
 assert.match(hud,/finally\{stage.classList.remove\('bePhotoCapturing'\)[^\n]*await toggleTravel\(\)/);
 assert.match(scene,/page-hide[^\n]*walk.stop\(\);stop\(\)/);
 assert.doesNotMatch(scene,/event.persisted\)stop\(\);\s*else dispose/);
});

test('photo controls explicitly release pair, reset manual drive and resume; desktop exit uses small position journal',()=>{const scene=fs.readFileSync(new URL('./scene.mjs',import.meta.url),'utf8'),hud=fs.readFileSync(new URL('./home-hud.mjs',import.meta.url),'utf8'),app=fs.readFileSync(new URL('./app.mjs',import.meta.url),'utf8');assert.match(scene,/releasePhotoMovement\(\)\{pair.cancel\(\);[^\n]*walk.stop\(\);[^\n]*character.endDrive\(\);[^\n]*resume\(\)/);assert.match(hud,/chooseView\('third'\);world\(\).releasePhotoMovement\(\)/);const back=app.slice(app.indexOf('back.onclick=()=>'),app.indexOf('signal.addEventListener',app.indexOf('back.onclick=()=>')));assert.match(back,/closeEntry\(\)/);assert.match(back,/journalAnimals\(\)/);assert.doesNotMatch(back,/saveAnimalPositions\(true\)/);assert.match(back,/exit\(\)/)});
