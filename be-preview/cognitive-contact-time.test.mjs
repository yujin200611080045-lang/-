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
