import test from 'node:test';
import assert from 'node:assert/strict';
import {petVideoActions,petVideoPrompt,needsSleepingReference} from './phone-pet-video-prompts.mjs';
import {isPetSleeping,setPetSleeping,petRestClip,petActionAvailable,petSleepAfter,sleepFrameTime,extractSleepFrame} from './phone-pet-sleep.mjs';
import {petVideoGate} from './phone-pet-video-ui.mjs';
const pet={name:'连木',species:'边牧',features:'黑白毛色，右眼蓝色'};
test('sleep idle and wake call start from sleeping input, name call is a separate reaction',()=>{
 for(const age of [0,1,2]){
  assert.equal(needsSleepingReference('sleep_idle'),true);assert.equal(needsSleepingReference('wake_call'),true);assert.equal(needsSleepingReference('name_call'),false);
  const sleep=petVideoPrompt(pet,age,'sleep_idle','奶油客厅'),wake=petVideoPrompt(pet,age,'wake_call','奶油客厅'),name=petVideoPrompt(pet,age,'name_call','奶油客厅');
  assert.match(sleep,/全程不睁眼/);assert.match(sleep,/无缝循环/);
  assert.match(wake,/第一帧已经在窝里睡着/);assert.match(wake,/先自然察觉/);assert.match(wake,/实际名字是「连木」/);assert.doesNotMatch(wake,/初始尽量正面/);
  assert.match(name,/实际名字是「连木」/);assert.match(name,/保持原地/);
  assert.equal(petVideoActions(age,pet).find(a=>a.id==='sleep_idle').loop,true);
  assert.equal(petVideoActions(age,pet).find(a=>a.id==='wake_call').loop,false);
 }
});
test('sleep state remains scoped to exact pet and scene, only wake call returns to awake',()=>{
 const key='pair/pet/0/room1',other='pair/pet/0/room2';setPetSleeping(key,true);
 assert.equal(isPetSleeping(key),true);assert.equal(isPetSleeping(other),false);
 assert.deepEqual(petRestClip(true,id=>id==='sleep'),{action:'sleep',freeze:true});
 assert.deepEqual(petRestClip(true,id=>['sleep','sleep_idle'].includes(id)),{action:'sleep_idle',freeze:false});
 assert.deepEqual(petRestClip(true,()=>false),{action:'idle',freeze:false});
 assert.equal(petActionAvailable('name_call',true),false);assert.equal(petActionAvailable('wake_call',true),true);
 assert.equal(petActionAvailable('name_call',false),true);assert.equal(petActionAvailable('wake_call',false),false);
 assert.equal(petSleepAfter('sleep',false),true);assert.equal(petSleepAfter('wake_call',true),false);assert.equal(petSleepAfter('sleep_idle',true),true);
 setPetSleeping(key,false);assert.equal(isPetSleeping(key),false);
});
test('sleep reference gate preserves pending paid job precedence',()=>{
 const base={ref:'photo',readiness:{ready:true},sleepRequired:true,hasSleep:false};
 assert.equal(petVideoGate(base).kind,'sleep-reference');assert.equal(petVideoGate({...base,hasSleep:true}).kind,'generate');
 assert.equal(petVideoGate({...base,job:{status:'completed'}}).kind,'save');
 assert.equal(petVideoGate({...base,job:{status:'queued',id:'123'}}).kind,'pending');
 assert.equal(petVideoGate({...base,sleepRequired:false}).kind,'generate');
});
test('local sleeping frame extraction seeks near last frame and releases object URL',async()=>{
 assert.equal(sleepFrameTime(5),4.88);assert.equal(sleepFrameTime(.1),.07500000000000001);assert.throws(()=>sleepFrameTime(Infinity));
 const documentBefore=globalThis.document;let sought,drawn,cleaned=false,loaded=false;
 class FakeVideo extends EventTarget{
  duration=5;videoWidth=1920;videoHeight=1080;#time=0;
  get currentTime(){return this.#time}
  set currentTime(v){sought=v;this.#time=v;queueMicrotask(()=>this.dispatchEvent(new Event('seeked')))}
  load(){if(this.src&&!loaded){loaded=true;queueMicrotask(()=>this.dispatchEvent(new Event('loadeddata')))}}
  pause(){} removeAttribute(){this.src='';cleaned=true}
 }
 globalThis.document={createElement(tag){return tag==='video'?new FakeVideo():{getContext:()=>({drawImage(v){drawn=v.currentTime}}),toDataURL:()=> 'data:image/jpeg;base64,YQ=='}}};
 try{assert.equal(await extractSleepFrame(new Blob(['video'],{type:'video/mp4'})),'data:image/jpeg;base64,YQ==');assert.equal(sought,4.88);assert.equal(drawn,4.88);assert.equal(cleaned,true)}finally{globalThis.document=documentBefore}
});
