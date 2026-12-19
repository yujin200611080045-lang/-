import test from 'node:test';
import assert from 'node:assert/strict';
import {roleClock,roleClockInstruction,contactInterval,CognitiveCore as core} from './cognitive-core.mjs';
const t=(role,time)=>({role,time});
test('contact gap is measured from actual input not generation delay or batch span',()=>{
 const clock=roleClock({when:'2026-12-19T12:15:00Z',roleZone:'Asia/Shanghai',deviceZone:'America/Los_Angeles',history:[
 t('assistant','2026-12-19T08:00:00Z'),t('user','2026-12-19T12:00:00Z'),t('user','2026-12-19T12:05:00Z')]});
 assert.deepEqual(contactInterval(clock),{sinceRoleReplyMinutes:240,inputBatchMinutes:5,sinceLatestInputMinutes:10,crossedRoleCalendarDay:false,meaning:'observed-message-interval-only'});
 assert.match(roleClockInstruction(clock),/消息间隔不是等待时长/);
 assert.match(roleClockInstruction(clock),/此前没有期待回复，就不默认等待/);
});
test('overnight contact gap is distinct from timezone and daylight saving changes',()=>{
 const clock=roleClock({when:'2026-12-19T17:30:00Z',roleZone:'Asia/Shanghai',deviceZone:'America/Los_Angeles',history:[t('assistant','2026-12-19T15:50:00Z'),t('user','2026-12-19T17:20:00Z')]});
 assert.equal(contactInterval(clock).sinceRoleReplyMinutes,90);
 assert.equal(contactInterval(clock).crossedRoleCalendarDay,true);
 const dst=roleClock({when:'2026-03-08T10:02:00Z',roleZone:'America/Los_Angeles',history:[t('assistant','2026-03-08T09:59:00Z'),t('user','2026-03-08T10:01:00Z')]});
 assert.equal(contactInterval(dst).sinceRoleReplyMinutes,2);
});
test('no waiting inference for initial chat, autonomous activity, disabled clock or out-of-order input',()=>{
 const when='2026-12-19T12:00:00Z';
 for(const history of [[],[t('user',when)],[t('assistant',when)],[t('assistant',when),t('user','2026-12-19T11:00:00Z')]])assert.equal(contactInterval(roleClock({when,history})),null);
 assert.equal(contactInterval(null),null);
 assert.equal(roleClockInstruction(null),'');
});
test('live cognition references current time gap and preserves independent goals',()=>{
 const when='2026-12-19T12:00:00Z',scope={roleId:'r',maskId:'m',branchId:'b'},h=core.enable(null,scope,true);
 const clock=roleClock({when,history:[t('assistant','2026-12-19T08:00:00Z'),t('user',when)]});
 const p=core.prepare(h,scope,'早呀',when,undefined,{liveReply:true,clock});
 assert.match(core.replyPrompt(p,{clock}).instruction,/不能将未联系的时间直接等同等待或情绪变化/);
});

test('contact rhythm learns completed intervals across days and excludes current batch',async()=>{
 const {contactRhythm}=await import('./cognitive-core.mjs');
 const history=[];for(let d=1;d<=4;d++)for(let h=8;h<=10;h++){const start=Date.UTC(2026,11,d,h);history.push(t('assistant',new Date(start).toISOString()),t('user',new Date(start+10*60000).toISOString()));}
 history.push(t('assistant','2026-12-04T11:00:00Z'),t('user','2026-12-04T20:00:00Z'));
 const when='2026-12-04T20:01:00Z',rhythm=contactRhythm(history,when);
 assert.equal(rhythm.sampleCount,12);assert.equal(rhythm.medianMinutes,10);assert.equal(rhythm.longGapMinutes,10);assert.equal(rhythm.observedUtcDays,4);
 assert.equal(contactRhythm(history.slice(0,4),when),null);
 assert.deepEqual(roleClock({history,when}).contactRhythm,rhythm);
 assert.match(roleClockInstruction(roleClock({history,when})),/不是回复期限或情绪阈值/);
});

test('interval affect keeps old experience separate from time-only value',async()=>{
 const {intervalAffectTrace}=await import('./cognitive-core.mjs');
 const previous=[{label:'期待',value:80,eventId:'old',reason:'约好见面'}],current=[{label:'期待',value:20}];
 assert.deepEqual(intervalAffectTrace(previous,current,new Map([['old',{}]])),[{label:'期待',before:80,timeOnlyValue:20,basis:'约好见面',sourceEventId:'old',provenance:'time-projection-not-observed-experience'}]);
 assert.equal(previous[0].value,80);
});
test('personal life projection marks elapsed activity and plan timing without completing either',()=>{
 const scope={roleId:'r',maskId:'m',branchId:'b'},time='2026-12-19T08:00:00Z',later='2026-12-19T12:00:00Z';
 let h=core.enable(null,scope,true);
 h=core.commit(h,scope,{id:'life',source:'chat',time,chatIndex:1,replyId:'a',messageIds:['u','a'],observed:[{actor:'mask',text:'早呀',messageId:'u'},{actor:'role',text:'我在吃早餐',messageId:'a'}],audit:{parse:'ok'}},{event_update:{importance:20},life_update:{activity:{action:'start',name:'早餐',expectedMinutes:30},plans:[{action:'create',text:'读书',dueInMinutes:60}]}});
 const clock=roleClock({when:later,history:[t('assistant',time),t('user',later)]});
 const p=core.prepare(h,scope,'下午好',later,undefined,{liveReply:true,clock});
 assert.equal(p.context.personalLife.activity.minutesPastExpectedEnd,210);
 assert.equal(p.context.personalLife.activity.status,'active');
 assert.equal(p.context.personalLife.plans[0].minutesUntilDue,-180);
 assert.equal(p.context.personalLife.plans[0].status,'planned');
});
test('future expectation is tied to observed quotation and reaching time does not resolve event',()=>{
 const scope={roleId:'r',maskId:'m',branchId:'b'},time='2026-12-19T08:00:00Z',later='2026-12-19T12:00:00Z';
 let h=core.enable(null,scope,true);
 const make=(id,quote)=>core.commit(h,scope,{id,source:'chat',time,chatIndex:1,replyId:'a',messageIds:['u','a'],observed:[{actor:'mask',text:'两小时后见',messageId:'u'},{actor:'role',text:'好',messageId:'a'}],audit:{parse:'ok'}},{appraisal:'约好见面',event_update:{importance:70,closed:false,anticipation:{dueInMinutes:120,actor:'mask',quote}}});
 const clock=roleClock({when:later,history:[t('assistant',time),t('user',later)]});
 const p=core.prepare(make('valid','两小时后见'),scope,'你好',later,undefined,{liveReply:true,clock});
 assert.equal(p.context.unresolved[0].anticipation.minutesUntilExpected,-120);
 assert.equal(p.context.unresolved[0].anticipation.timing,'time-reached-outcome-unknown');
 assert.equal(core.prepare(make('invalid','虚构引文'),scope,'你好',later,undefined,{liveReply:true,clock}).context.unresolved[0].anticipation,undefined);
});
