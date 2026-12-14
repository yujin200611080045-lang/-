import test from 'node:test';
import assert from 'node:assert/strict';
import {createBackgroundAudio} from './phone-background-audio.mjs';

function fixture(t,{stored,blocked=false,music=false,pending=false}={}){
 t.mock.timers.enable({apis:['setTimeout','setInterval']});
 const old=new Map();
 const set=(key,value)=>{old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,writable:true,value})};
 const window=new EventTarget(),document=new EventTarget(),session=new EventTarget();
 document.hidden=false;document.querySelectorAll=()=>[];
 session.state='active';
 window.__beMusic={getState:()=>({playing:music})};
 const tracks=[],plays=[];
 class FakeAudio extends EventTarget{
  constructor(src){super();this.src=src;this.paused=true;this.ended=false;this.currentTime=0;tracks.push(this)}
  play(){
   plays.push(this);
   if(blocked)return Promise.reject(Object.assign(Error('gesture required'),{name:'NotAllowedError'}));
   if(pending)return new Promise(()=>{});
   this.paused=false;this.dispatchEvent(new Event('playing'));return Promise.resolve();
  }
  pause(){this.paused=true;this.dispatchEvent(new Event('pause'))}
  removeAttribute(){this.src=''}
  load(){}
 }
 set('window',window);set('document',document);set('navigator',{audioSession:session});set('Audio',FakeAudio);
 t.after(()=>{for(const [key,desc] of old)desc?Object.defineProperty(globalThis,key,desc):delete globalThis[key]});
 let saved=stored,changes=0;
 const storage={getItem:()=>saved??null,setItem:(_key,value)=>{saved=value}};
 const lock={take(){},release(){}};
 const factory=()=>createBackgroundAudio(()=>changes++,lock,{storage,preferenceKey:'account:silent-loop',defaultEnabled:true});
 return {factory,window,document,tracks,plays,session,saved:()=>saved,unlock:()=>{blocked=false;pending=false},music:set=>{music=set;window.dispatchEvent(new Event('be-music-playback'))},changes:()=>changes};
}
test('fresh account automatically starts one silent track; repeated restore is idempotent',t=>{
 const f=fixture(t),a=f.factory();
 a.restore();a.restore();
 assert.equal(a.enabled(),true);assert.equal(a.active(),true);assert.equal(f.plays.length,1);assert.equal(f.tracks.length,1);assert.equal(f.tracks[0].loop,true);
});
test('explicit off persists across restart; manual enable saves preference and starts immediately',t=>{
 const f=fixture(t),a=f.factory();a.restore();a.toggle();
 assert.equal(a.active(),false);assert.equal(f.saved(),'0');
 const reopened=f.factory();reopened.restore();assert.equal(reopened.enabled(),false);assert.equal(f.plays.length,1);
 reopened.toggle();assert.equal(f.saved(),'1');assert.equal(reopened.active(),true);
});
test('iOS autoplay rejection retains enabled preference; first normal tap retries',async t=>{
 const f=fixture(t,{blocked:true,stored:'1'}),a=f.factory();a.restore();
 await Promise.resolve();await Promise.resolve();
 assert.equal(a.enabled(),true);assert.equal(a.active(),false);assert.match(a.describe(),/轻触/);
 f.unlock();f.document.dispatchEvent(new Event('touchend'));
 assert.equal(a.active(),true);assert.equal(f.plays.length,2);assert.equal(f.tracks.length,1);
});
test('first tap upgrades an unresolved cold-start attempt without creating another track',t=>{
 const f=fixture(t,{pending:true}),a=f.factory();a.restore();
 assert.equal(a.active(),false);f.unlock();f.document.dispatchEvent(new Event('click'));
 assert.equal(a.active(),true);assert.equal(f.tracks.length,1);assert.equal(f.plays.length,2);
});
test('music remains priority; resumes silence after music stops',t=>{
 const f=fixture(t,{music:true}),a=f.factory();a.restore();assert.equal(f.tracks.length,0);assert.match(a.describe(),/音乐/);
 f.music(false);t.mock.timers.tick(1200);assert.equal(a.active(),true);
 f.music(true);assert.equal(f.tracks[0].paused,true);assert.match(a.describe(),/音乐/);
});
test('hidden startup waits for return; visibility restoration starts automatically',t=>{
 const f=fixture(t),a=f.factory();f.document.hidden=true;a.restore();assert.equal(f.plays.length,0);
 f.document.hidden=false;f.document.dispatchEvent(new Event('visibilitychange'));t.mock.timers.tick(300);
 assert.equal(a.active(),true);assert.equal(f.plays.length,1);
});
test('system audio interruption resumes after session becomes active',t=>{
 const f=fixture(t),a=f.factory();a.restore();
 f.session.state='interrupted';f.session.dispatchEvent(new Event('statechange'));assert.equal(a.active(),false);
 f.session.state='active';f.session.dispatchEvent(new Event('statechange'));t.mock.timers.tick(600);
 assert.equal(a.active(),true);assert.equal(f.tracks.length,1);
});
