import test from 'node:test';
import assert from 'node:assert/strict';
import {conversationFocus} from './cognitive-core.mjs';
test('private focus respects speakers, time, edits and topic boundaries',()=>{
 const history=[],events=[];
 const add=(actor,text,voice='',time='2026-01-01')=>{
  const id=String(events.length);
  history.push({eventId:id,chatIndex:events.length});
  events.push({id,source:'chat',time,observed:[{actor,text}],audit:{innerVoice:voice}});
 };
 const read=(query='生日蛋糕')=>conversationFocus({events,history},query,'平时喜欢亲手做蛋糕',{goals:['练习生日蛋糕']},'2026-01-03');
 assert.equal(read('晚安').prompt,'');
 add('role','我叫小林','一直想问她为什么不喜欢生日');
 add('mask','我叫阿云');
 add('mask','我叫未来','','2026-02-01');
 assert.match(read().prompt,/对方曾对我说.*阿云/);
 assert.match(read().prompt,/我曾对对方说.*小林/);
 assert.doesNotMatch(read().prompt,/未来/);
 assert.match(read().prompt,/私人疑问/);
 assert.equal(read().recall,'练习生日蛋糕');
 assert.doesNotMatch(read('别问生日').prompt,/私人疑问|亲手/);
 history[1].invalidated=true;
 assert.doesNotMatch(read().prompt,/阿云/);
 add('mask','别再问了');
 assert.doesNotMatch(read().prompt,/私人疑问/);
 for(const actor of ['role','mask','role','mask'])add(actor,'蛋糕大王');
 assert.match(read().prompt,/双方曾反复用过/);
});