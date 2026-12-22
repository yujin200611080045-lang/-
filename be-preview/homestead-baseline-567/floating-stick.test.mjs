import test from 'node:test';
import assert from 'node:assert/strict';
import {inStickZone,floatingStickAxes} from './walk.mjs';
import {toLogicalPoint} from './island-orientation.mjs';

test('floating joystick can start anywhere in its zone without moving on touch-down',()=>{
 for(const start of [[0,0],[60,40],[240,120]]){
  assert.ok(inStickZone(...start,240,120));assert.deepEqual(floatingStickAxes(...start,start,30),[0,0]);
  assert.ok(floatingStickAxes(start[0]+30,start[1],start,30)[0]>.99);
  assert.ok(floatingStickAxes(start[0],start[1]-30,start,30)[1]>.99);
 }
 assert.equal(inStickZone(-1,20,240,120),false);
 assert.equal(inStickZone(241,20,240,120),false);
 assert.equal(inStickZone(0,0,0,0),false);
});
test('movement deadzone and diagonal clamp prevent drift and excessive speed',()=>{
 const [x,y]=floatingStickAxes(51,50,[50,50],30);assert.equal(Math.abs(x),0);assert.equal(Math.abs(y),0);
 const diagonal=floatingStickAxes(150,150,[50,50],30);assert.ok(Math.abs(Math.hypot(...diagonal)-1)<1e-9);
});
test('forced landscape movement retains logical left, right and forward directions',()=>{
 const rect={left:20,top:40,right:140,bottom:280,width:120,height:240};
 const start=toLogicalPoint(rect,240,120,80,100,true),end=toLogicalPoint(rect,240,120,110,100,true);
 assert.ok(floatingStickAxes(...end,start,30)[1]>.99);
});
