import {test} from 'node:test';import assert from 'node:assert/strict';
import {readHousehold,invite,leave,activityChoices,completedEvent,willingness,enteredHousehold,residenceEvent} from './household.mjs';
test('old saves do not invite automatically, visit expires, residency requires evidence',()=>{
 const t=1000;assert.deepEqual(readHousehold(null,t).members,{});
 assert.equal(invite(null,'card:a','resident',{},t).accept,false);
 const h=invite(null,'card:a','visit',{},t).household;
 assert.ok(h.members['card:a']);assert.ok(readHousehold(h,t+14400001).members['card:a']);assert.deepEqual(enteredHousehold(h,t+1).household.members,{});
 assert.equal(invite(h,'card:b','resident',{together:true},t).accept,false);assert.equal(invite(h,'card:b','resident',{state:{personality:[{text:'愿意共同居住'}]}},t).accept,true);
 assert.deepEqual(leave(h,'card:a',t).members,{});
 assert.equal(willingness({state:{personality:[{text:'不喜欢拥抱'}]}},'visit','拥抱').accept,false);
});
test('pending or aborted interaction cannot become an experienced event',()=>{
 const e={id:'e',action:'共同用餐',participants:['mask:a','card:b'],location:{x:1,z:2,feet:0},started:1000,ended:2000,result:'completed'};
 assert.equal(completedEvent({...e,result:'planned'}),null);assert.equal(completedEvent({...e,ended:1200}),null);assert.equal(completedEvent(e).important,true);
 const choices=activityChoices({phase:'outside',raining:true,traits:'阅读'},null,'',()=>.5);assert.ok(choices.includes('避雨'));assert.ok(!choices.includes('散步'));
});

import {planFromChat} from './household.mjs';
import {CognitiveCore} from '../cognitive-core.mjs';
test('chat plan stays pending until an actual shared experience is committed',()=>{
 const plans=planFromChat('card:a',[{id:'1',role:'user',content:'明天一起散步吧'},{id:'2',role:'assistant',content:'我昨天散步了'}]);
 assert.equal(plans.length,1);assert.equal(plans[0].status,'pending');
 const scope={roleId:'a',maskId:'m',branchId:'pair'};let hub=CognitiveCore.enable(null,scope,true);
 assert.equal(CognitiveCore.view(hub,scope).events.length,0);
 const e=completedEvent({id:'real',action:'共同用餐',participants:['mask:m','card:a'],location:{x:1,z:2,feet:0},started:1000,ended:3000,result:'completed'});
 const input={id:e.id,source:'homestead',time:new Date(e.ended).toISOString(),witnessRoleId:'a',maskId:'m',branchId:'pair',access:'participated',observed:[{actor:'reported',text:'实际共同用餐'}],homeActivity:e};
 hub=CognitiveCore.commit(hub,scope,input,{event_update:{importance:70,closed:true}});
 assert.equal(CognitiveCore.view(hub,scope).events[0].homeActivity.id,'real');
 assert.deepEqual(CognitiveCore.reflectionPlan(hub,scope,true).sourceEventIds,['real']);
 assert.equal(CognitiveCore.view(hub,scope).state.memory.length,0);
});

test('a timed stay survives new entry until the agreed deadline; regular visits do not',()=>{const t=1000;const v=invite(null,'card:a','visit',{},t).household;const h=invite(v,'card:b','stay',{},t,12).household;h.members['card:b'].position={x:1,z:2,feet:3,yaw:1.2};const early=enteredHousehold(h,t+100);assert.deepEqual(Object.keys(early.household.members),['card:b']);assert.equal(early.household.members['card:b'].position.yaw,1.2);assert.equal(early.departed[0].key,'card:a');assert.deepEqual(enteredHousehold(h,t+12*3600000).household.members,{});assert.equal(residenceEvent('card:b','mask:a','leave',t,h.members['card:b'].position).result,'completed')});
