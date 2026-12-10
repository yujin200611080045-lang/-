import test from 'node:test';
import assert from 'node:assert/strict';
import {orientationLayout,toLogicalPoint,attachIslandOrientation} from './island-orientation.mjs';
test('auto adapts to real viewport; locked portrait supports explicit landscape fallback',()=>{
 assert.deepEqual(orientationLayout(390,844,'auto'),{landscape:false,rotated:false});
 assert.deepEqual(orientationLayout(844,390,'auto'),{landscape:true,rotated:false});
 assert.deepEqual(orientationLayout(390,844,'landscape'),{landscape:true,rotated:true});
 assert.deepEqual(orientationLayout(844,390,'landscape'),{landscape:true,rotated:false});
 assert.deepEqual(orientationLayout(844,390,'portrait'),{landscape:false,rotated:true});
 assert.deepEqual(orientationLayout(390,844,'portrait'),{landscape:false,rotated:false});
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

test('orientation synchronizes island and body overlay, persists explicit locks and clears on exit',()=>{
 const former={window:global.window,document:global.document,screen:global.screen,localStorage:global.localStorage,innerWidth:global.innerWidth,innerHeight:global.innerHeight};
 const shell={dataset:{}},stage={dataset:{},parentElement:shell},root={dataset:{}};
 const storage=new Map([['be-homestead-screen-v1','landscape']]);
 const win=new EventTarget(),signal=new AbortController();let changes=0;
 win.addEventListener('be-island-orientationchange',()=>changes++);
 Object.assign(global,{window:win,document:{documentElement:root},screen:{orientation:new EventTarget()},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},innerWidth:390,innerHeight:844});
 try{
  const control=attachIslandOrientation(stage,signal.signal);
  assert.equal(control.get(),'auto');assert.equal(root.dataset.beIslandLayout,'portrait');
  global.innerWidth=844;global.innerHeight=390;win.dispatchEvent(new Event('resize'));
  assert.equal(root.dataset.beIslandLayout,'landscape');assert.equal(shell.dataset.islandRotated,'false');
  control.set('portrait');assert.equal(root.dataset.beIslandRotated,'true');assert.equal(stage.dataset.islandLandscape,'false');
  assert.equal(storage.get('be-homestead-screen-v2'),'portrait');
  control.set('landscape');assert.equal(root.dataset.beIslandRotated,'false');
  signal.abort();assert.deepEqual(root.dataset,{});assert.deepEqual(shell.dataset,{});assert.ok(changes>=5);
 }finally{Object.assign(global,former)}
});
