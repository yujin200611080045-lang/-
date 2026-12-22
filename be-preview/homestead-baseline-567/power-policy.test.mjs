import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {powerProfile,createCadence,poseChanged} from './power-policy.mjs';
import {createFrameLoop} from './frame-loop.mjs';
import {readIsland,qualityProfiles} from './state.mjs';
test('mobile power saving caps idle, interactive, and shadow work but preserves chosen quality',()=>{
 const high=qualityProfiles.high,normal=powerProfile(high,{mobile:true,saving:true}),photo=powerProfile(high,{mobile:true,saving:true,fixedPhoto:true});
 assert.equal(normal.idleFps,12);assert.equal(normal.activeFps,30);assert.equal(normal.shadow,0);assert.ok(normal.dprPixels<=600000);assert.equal(normal.density,high.density);
 assert.equal(photo.activeFps,20);assert.equal(photo.shadow,512);assert.ok(photo.dprPixels<=480000);
 assert.equal(powerProfile(high,{mobile:true,saving:false}).activeFps,60);assert.equal(high.shadow,1024);
 assert.deepEqual(powerProfile(high,{mobile:false,saving:true}),high);
 assert.equal(readIsland({island:{version:1,quality:'high'}},'low').powerSaving,true);
 assert.equal(readIsland({island:{version:1,quality:'high',powerSaving:false}},'low').powerSaving,false);
});
test('cadence accumulates elapsed time instead of slowing wildlife simulation',()=>{
 const step=createCadence();assert.equal(step(.03,.1),null);assert.equal(step(.04,.1),null);assert.ok(Math.abs(step(.04,.1)-.11)<1e-8);assert.equal(step(.02,.1,true),.02);
 assert.equal(poseChanged({x:0,z:0,feet:1,yaw:Math.PI},{x:0,z:0,feet:1,yaw:-Math.PI}),false);
 assert.equal(poseChanged(null,null),false);assert.ok(poseChanged({x:1,z:0,feet:0},null));
});
test('idle frame loop sleeps, wakes for input, and cancels all work when hidden',()=>{
 let now=0,seq=0,rate=12,frames=0;const rafs=new Map(),timers=new Map(),clock={now:()=>now,raf:f=>{rafs.set(++seq,f);return seq},cancelRaf:id=>rafs.delete(id),timer:(f,ms)=>{timers.set(++seq,{f,at:now+ms});return seq},cancelTimer:id=>timers.delete(id)};
 const runFrame=t=>{now=t;const [id,f]=rafs.entries().next().value;rafs.delete(id);f(t)};
 const loop=createFrameLoop(()=>frames++,()=>rate,clock);assert.equal(loop.start(),true);runFrame(0);assert.equal(frames,1);assert.equal(rafs.size,0);assert.equal(timers.size,1);
 rate=30;loop.wake();assert.equal(timers.size,0);assert.equal(rafs.size,1);runFrame(16);assert.equal(frames,2);loop.stop();assert.equal(rafs.size+timers.size,0);
 rate=12;loop.start();runFrame(32);assert.equal(timers.size,1);loop.stop();assert.equal(timers.size,0);
});
test('idle classified separately from movement and fullscreen wardrobes pause island',()=>{
 const read=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8'),scene=read('./scene.mjs'),character=read('./character-3d.mjs'),app=read('./app.mjs');
 assert.doesNotMatch(character,/Boolean\(local\|\|before\|\|moving\)/);
 assert.match(character,/interactive&&\(player\|\|range<14/);
 assert.match(scene,/activeWindow&&!photo/);
 assert.match(scene,/loop\.wake\(\)/);
 assert.match(app,/overlayObserver\.observe\(document.body,\{childList:true\}\)/);
 assert.match(app,/world\.setPaused\(open\|\|dialog\.open\)/);
});
