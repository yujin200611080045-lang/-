import test from 'node:test';import assert from 'node:assert/strict';import {trialTime,trialFormation,pairTrials,soloTrials} from './rehearsal.mjs';import {photoPoses} from './pair-catalog.mjs';
test('rehearsal has all canonical pair actions, playback and pause do not mutate real position',()=>{assert.ok(photoPoses.every(x=>pairTrials.includes(x)));assert.deepEqual(soloTrials,['肩并肩比耶','双人拼心','单手托脸','双手捧脸']);const origin={x:2,z:3,feet:4,yaw:1};const c={pose:'面对面拥抱',speed:.5,loop:false,spacing:1};const p=trialFormation(origin,[1.063,1.063],c,1.5);assert.equal(p[0].feet,4);assert.equal(p[1].yaw-p[0].yaw,Math.PI);assert.deepEqual(origin,{x:2,z:3,feet:4,yaw:1});assert.equal(trialTime(1,.5,c),1.25);assert.equal(trialTime(1,2,{...c,paused:true}),1);assert.equal(trialTime(3.9,.4,{...c,speed:1,loop:true}).toFixed(1),'0.3')});

test('photo library has exactly seven short labels and solo subset; embrace approaches and releases',async()=>{
 const {actionLabel,pairSpec}=await import('./pair-catalog.mjs');
 assert.deepEqual(pairTrials.map(actionLabel),['比耶','比心','拥抱','背抱','单手托头','双手托头','摸头']);
 assert.deepEqual(soloTrials.map(actionLabel),['比耶','比心','单手托头','双手托头']);
 for(const pose of ['面对面拥抱','背后拥抱']){
  const c={pose,heading:0,spacing:1},origin={x:0,z:0,feet:0,yaw:0};
  const gap=t=>{const [a,b]=trialFormation(origin,[1.063,1.063],c,t);return Math.abs(a.z-b.z)};
  assert.ok(gap(0)>gap(1.5)+.10);assert.ok(gap(pairSpec(pose).duration+.8)>gap(1.5)+.10);
 }
});

test('head pat faces both participants and triggers a progressive reaction; only embrace permits cheek contact',async()=>{
 const {headContactLimit,patReaction}=await import('./pair-pose.mjs');
 const [a,b]=trialFormation({x:2,z:3,feet:4,yaw:.6},[1.063,1.063],{pose:'摸头',heading:.6,spacing:1},1.5);
 assert.equal(a.feet,b.feet);
 assert.ok(Math.abs(a.yaw-b.yaw)>1.7);
 assert.equal(patReaction(0),0);assert.ok(patReaction(.85)>0&&patReaction(.85)<1);assert.equal(patReaction(1.2),1);
 assert.equal(headContactLimit('hug'),.022);assert.equal(headContactLimit('rear-hug'),.022);assert.equal(headContactLimit('pat'),.006);
});

test('settled arm routes are solved once, reused even when imperfect, and invalidated by partner or formation changes',async()=>{
 const {cachedRoute}=await import('./pair-pose.mjs');
 const {Vector3,Quaternion}=await import('../park-vendor/three.module.js');
 const cache={},formation=(peer=1,x=.39,y=0,angle=0)=>({peer,local:new Vector3(x,y,0),heading:new Quaternion().setFromAxisAngle(new Vector3(0,1,0),angle)});
 let scans=0;const fallback=[0],best=[1],search=()=>{scans++;return [fallback,best]};
 const route=(f=formation(),settled=true)=>cachedRoute(cache,'pat',f,settled,fallback,search);
 assert.deepEqual([...route(formation(),false).candidates],[fallback]);assert.equal(scans,0);
 const initial=route();assert.equal(scans,1);initial.save(best);
 for(let frame=0;frame<120;frame++)assert.deepEqual([...route(formation(1,.39,.005)).candidates],[best]);
 assert.equal(scans,1);
 for(const f of [formation(2),formation(1,.39,.04),formation(1,.39,0,.2)]){
  const next=route(f);assert.deepEqual([...next.candidates],[fallback,best]);
 }
 assert.equal(scans,4);
});

test('rear embrace is diagonally behind the shoulder at any heading',()=>{
 for(const heading of [0,Math.PI/2,-.7]){
  const [front,back]=trialFormation({x:0,z:0,feet:0,yaw:heading},[1.063,1.063],{pose:'背后拥抱',heading,spacing:1},1.5);
  const dx=back.x-front.x,dz=back.z-front.z;
  // Local +X of the front, and local -Z (behind the front actor).
  const lateral=dx*Math.cos(front.yaw)-dz*Math.sin(front.yaw),longitudinal=dx*Math.sin(front.yaw)+dz*Math.cos(front.yaw);
  assert.ok(lateral>.12&&lateral<.15);assert.ok(longitudinal<-.12&&longitudinal>-.15);assert.equal(front.yaw,back.yaw);
 }
});
