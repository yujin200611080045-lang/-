import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRoleSchedule,parseRoleSchedule,scheduleDay,scheduleContext,nextScheduleAt} from './role-schedule.mjs';
import {CognitiveCore as core} from './cognitive-core.mjs';
const meta={id:'schedule-test',time:'2026-12-17T06:00:00Z'};
const raw={student:true,profile:'钢琴专业',entries:[{title:'钢琴课',kind:'course',start:'08:00',end:'09:00',days:[1,4],date:null},{title:'练琴',kind:'personal',start:'10:00',end:'12:00',days:[4],date:null},{title:'排练',kind:'appointment',start:'15:00',end:'16:00',days:[],date:'2026-12-17'}]};
test('weekly classes and dated plans project by role-local date, not device time',()=>{
 const plan=parseRoleSchedule(JSON.stringify(raw),meta);
 assert.equal(scheduleDay(plan,'2026-12-17').length,3);
 assert.equal(scheduleDay(plan,'2026-12-18').length,0);
 assert.equal(scheduleDay(plan,'2026-12-21').length,1);
 assert.equal(scheduleContext(plan,'2026-12-17T07:30:00Z','Europe/Paris').today[0].status,'预计时段');
 assert.equal(scheduleContext(plan,'2026-12-17T08:30:00Z','Europe/Paris').today[0].status,'待确认');
 assert.equal(nextScheduleAt(plan,meta.time,'Europe/Paris'),Date.parse('2026-12-17T07:00:00Z'));
});
test('overlap and non-student courses are rejected without mutating schedule',()=>{
 assert.throws(()=>normalizeRoleSchedule({...raw,student:false},meta));
 assert.throws(()=>normalizeRoleSchedule({...raw,entries:[...raw.entries,{...raw.entries[0],title:'冲突'}]},meta));
 assert.throws(()=>normalizeRoleSchedule({...raw,entries:[{...raw.entries[0],start:'25:00'}]},meta));
});
test('schedule is shared in the scoped cognitive hub without asserting lived experiences',()=>{
 const scope={roleId:'r',maskId:'m',branchId:'b'};
 const initial=core.enable(null,scope,true);
 const h=core.setRoleSchedule(initial,scope,raw,meta);
 assert.equal(core.roleSchedule(h,scope).entries.length,3);
 assert.equal(core.roleSchedule(h,{...scope,roleId:'other'}),null);
 assert.deepEqual(core.view(h,scope).state.personalLife,core.view(initial,scope).state.personalLife);
 assert.equal(core.reflectionProgress(h,scope).pending,0);
 assert.equal(core.view(h,scope).version,core.view(initial,scope).version);
});
