import assert from 'node:assert/strict';
import test from 'node:test';
import {roleClock,localRoleTime,validRoleZone,contactRhythm} from './cognitive-core.mjs';
function legacy(history,when,roleZone,deviceZone){
 const now=new Date(when),configured=validRoleZone(roleZone),device=validRoleZone(deviceZone)||'UTC',zone=configured||device;
 const valid=history.filter(r=>['user','assistant'].includes(r.role)&&!r.chatHidden&&r.action!=='silent'&&r.time&&Number.isFinite(Date.parse(r.time))&&Date.parse(r.time)<=now.getTime());
 let tail=valid.length;while(tail>0&&valid[tail-1].role==='user')tail--;
 const queued=valid.slice(tail),prior=valid.slice(0,tail),last=prior.at(-1),lastRole=prior.findLast(r=>r.role==='assistant');
 const point=r=>r?{actor:r.role==='assistant'?'role':'player',instant:new Date(r.time).toISOString(),roleLocal:localRoleTime(r.time,zone),elapsedMinutes:Math.floor((now.getTime()-Date.parse(r.time))/60000)}:null;
 const roleLocal=localRoleTime(now,zone),deviceLocal=localRoleTime(now,device);
 return {policy:1,instant:now.toISOString(),roleLocal,playerDeviceLocal:deviceLocal,roleZoneMode:configured?'fixed':roleZone?'invalid-fallback':'follow-device',differentCalendarDay:roleLocal.date!==deviceLocal.date,historical:false,lastCompletedMessage:point(last),lastRoleReply:point(lastRole),currentInputFirst:point(queued[0]),currentInputLast:point(queued.at(-1)),recentTimeline:valid.slice(-6).map(point),...(contactRhythm(history,now.toISOString())?{contactRhythm:contactRhythm(history,now.toISOString())}:{})};
}
test('backward time scan matches full-history computation for queued, future, invalid and out-of-order messages',()=>{
 const when='2026-03-08T10:02:00Z',roleZone='America/Los_Angeles',deviceZone='Asia/Shanghai';
 const base=Array.from({length:40000},(_,i)=>({role:i%3?'user':'assistant',time:new Date(Date.parse(when)-(40001-i)*60000).toISOString()}));
 const tail=[{role:'assistant',time:'invalid'},{role:'user',time:'2027-01-01'}, {role:'user',time:'2026-03-08T10:01:00Z'}];
 for(const history of [[],tail,base,base.concat(tail),base.slice(-8).reverse(),base.slice(-8).map(r=>({...r,role:'user'})),base.slice(-8).concat({role:'system',time:when},...tail)]){
  assert.deepEqual(roleClock({history,when,roleZone,deviceZone}),legacy(history,when,roleZone,deviceZone))
 }
 assert.equal(localRoleTime('2026-03-08T09:59:00Z',roleZone).time,'01:59');
 assert.equal(localRoleTime('2026-03-08T10:01:00Z',roleZone).time,'03:01');
});

test('non-dialogue events cannot complete pending input or replace the last reply',()=>{
 const when='2026-03-08T10:02:00Z',time='2026-03-08T10:00:00Z';
 const rows=[{role:'assistant',time},{role:'user',time:when}];
 const clock=history=>roleClock({history,when,roleZone:'UTC',deviceZone:'UTC'});
 for(const extra of [{role:'system'},{role:'assistant',chatHidden:true},{role:'assistant',action:'silent'}]){
  assert.deepEqual(clock([...rows,{...extra,time:when}]),clock(rows));
 }
});
