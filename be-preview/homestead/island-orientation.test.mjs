import test from 'node:test';
import assert from 'node:assert/strict';
import {orientationLayout,toLogicalPoint} from './island-orientation.mjs';
test('auto adapts to real viewport; locked portrait supports explicit landscape fallback',()=>{
 assert.deepEqual(orientationLayout(390,844,'auto'),{landscape:false,rotated:false});
 assert.deepEqual(orientationLayout(844,390,'auto'),{landscape:true,rotated:false});
 assert.deepEqual(orientationLayout(390,844,'landscape'),{landscape:true,rotated:true});
 assert.deepEqual(orientationLayout(844,390,'landscape'),{landscape:true,rotated:false});
});
test('clockwise rotated canvas maps corners, center, and joystick forward accurately',()=>{
 const r={left:0,top:0,right:390,width:390,height:844};
 assert.deepEqual(toLogicalPoint(r,844,390,390,0,true),[0,0]);
 assert.deepEqual(toLogicalPoint(r,844,390,0,844,true),[844,390]);
 assert.deepEqual(toLogicalPoint(r,844,390,195,422,true),[422,195]);
 const stick={left:30,top:40,right:126,width:96,height:96};
 const center=toLogicalPoint(stick,96,96,78,88,true),forward=toLogicalPoint(stick,96,96,113,88,true);
 assert.deepEqual(center,[48,48]);assert.deepEqual(forward,[48,13]);
 assert.deepEqual(toLogicalPoint({left:0,top:0,right:844,width:844,height:390},844,390,422,195),[422,195]);
});
