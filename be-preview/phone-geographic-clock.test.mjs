import test from 'node:test';
import assert from 'node:assert/strict';
import {roleGeographicClock,geographicClockZone} from './phone-offline.mjs';
const a='2026-12-20T09:00:00Z',b='2026-12-20T10:00:00Z',opts={homeZone:'Europe/Paris',deviceZone:'Asia/Shanghai'};
const row=(role,content,time=a)=>({role,content,time});
const clock=(history,cutoff=Infinity)=>roleGeographicClock({},history,cutoff,opts);
test('geographic clock distinguishes role arrival, user arrival, return and third city',()=>{assert.equal(clock([]).zone,'Europe/Paris');assert.equal(clock([row('assistant','我到了你家')]).zone,'Asia/Shanghai');assert.equal(clock([row('user','我到了你家')]).zone,'Europe/Paris');assert.equal(clock([row('assistant','我到了你家'),row('assistant','我回到自己家了',b)]).zone,'Europe/Paris');assert.equal(clock([row('assistant','我到了东京')]).zone,'Asia/Tokyo');assert.equal(clock([row('assistant','我到了你家'),row('assistant','我到了东京',b)],Date.parse(a)).zone,'Asia/Shanghai')});
test('plans, transit, questions, temporary movements do not reset clock',()=>{for(const text of ['我明天到东京','我正在去东京','我到了东京吗？','我到了楼下','我在查东京的天气','我还在飞机上'])assert.equal(clock([row('assistant','我到了你家'),row('assistant',text,b)]).zone,'Asia/Shanghai');assert.equal(geographicClockZone('巴黎或东京'),'')});
