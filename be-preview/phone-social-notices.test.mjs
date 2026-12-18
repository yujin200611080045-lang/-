import test from 'node:test';
import assert from 'node:assert/strict';
import {startSocialNotices} from './phone-social-notices.mjs';
test('notice polling only runs on the visible desktop and respects opt-out',async()=>{
 const saved={document:global.document,MutationObserver:global.MutationObserver,setTimeout:global.setTimeout,clearTimeout:global.clearTimeout};
 let desktop=false,callback;const events=new Map(),timers=new Map(),calls=[];let seq=0;
 global.setTimeout=(f,ms)=>{timers.set(++seq,{f,ms});return seq};global.clearTimeout=id=>timers.delete(id);
 global.document={hidden:false,createElement:()=>({remove(){}}),head:{append(){}},addEventListener:(n,f)=>events.set(n,f),removeEventListener:n=>events.delete(n)};
 global.MutationObserver=class{constructor(fn){callback=fn}observe(){}disconnect(){}};
 const shell={querySelector:()=>desktop?{}:null,querySelectorAll:()=>[]};
 let notices;
 try{
  notices=startSocialNotices({shell,api:async path=>{calls.push(path);return path.endsWith('preferences')?{enabled:true,allowed:true}:{total:2}}});
  assert.equal(timers.size,0);desktop=true;callback();assert.equal(timers.size,1);
  const [id,job]=[...timers.entries()][0];timers.delete(id);job.f();await Promise.resolve();await Promise.resolve();await Promise.resolve();
  assert.deepEqual(calls,['/social/preferences','/social/inbox']);assert.equal(timers.size,1);
  desktop=false;callback();assert.equal(timers.size,0);
  desktop=true;callback();assert.equal(timers.size,1);
  document.hidden=true;events.get('visibilitychange')();assert.equal(timers.size,0);
  document.hidden=false;events.get('visibilitychange')();assert.equal(timers.size,1);
  notices.setConsent(null);assert.equal(timers.size,0);
 }finally{notices?.stop();Object.assign(global,saved)}
});

test('visiting multiplayer dismisses desktop notification without changing server inbox',()=>{
 const saved={document:global.document,MutationObserver:global.MutationObserver};
 let badge=null;const tile={querySelector:()=>badge,append:b=>{badge=b}};
 global.document={hidden:false,createElement:()=>({remove(){badge=null},setAttribute(){}}),head:{append(){}},addEventListener(){},removeEventListener(){}};
 global.MutationObserver=class{observe(){}disconnect(){}};
 const shell={querySelector:()=>null,querySelectorAll:()=>[tile]};let notices;
 try{notices=startSocialNotices({shell,api:async()=>({})});notices.setConsent({enabled:true,allowed:true});notices.update({total:2});assert.equal(badge.textContent,'2');notices.visit(true);assert.equal(badge,null);notices.visit(false);notices.update({total:2});assert.equal(badge,null);notices.update({total:3});assert.equal(badge.textContent,'3')}finally{notices?.stop();Object.assign(global,saved)}
});
