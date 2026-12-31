import test from 'node:test';
import assert from 'node:assert/strict';
import {voiceHabitCue,reciprocalConversationCue,conversationFocus,dialogueEvidence,associativeRecall,prioritizeRecallDate} from './cognitive-core.mjs';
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
test('archived private thoughts stay private and respect closure, edits and time',()=>{
 const branch={events:[],history:[]};
 const add=(id,source,extra={})=>{
  branch.events.push({id,source,time:'2026-01-01',observed:[],...extra});
  branch.history.push({eventId:id,chatIndex:branch.history.length});
 };
 const plan={sourceEventIds:['a'],events:[{id:'a',source:'chat',observed:[{actor:'mask',text:'我喜欢月亮'}],pastInnerVoice:'想知道她为什么喜欢月亮'}]};
 const wonder={eventId:'a',topic:'月亮',actor:'private',kind:'wonder',quote:'想知道她为什么喜欢月亮'};
 const told={eventId:'a',topic:'月亮',actor:'mask',kind:'told',quote:'我喜欢月亮'};
 assert.throws(()=>dialogueEvidence([{...wonder,actor:'mask'}],plan));
 assert.throws(()=>dialogueEvidence([{...told,actor:'role'}],plan));
 assert.throws(()=>dialogueEvidence([{...told,eventId:'x'}],plan));
 add('a','chat');
 add('r','reflection',{dialogueEvidence:dialogueEvidence([wonder,told],plan)});
 for(let i=0;i<250;i++)add(String(i),'chat');
 const read=()=>conversationFocus(branch,'月亮','','','2026-01-18').prompt;
 assert.match(read(),/私人疑问/);
 assert.match(read(),/对方.*我喜欢月亮/);
 add('b','chat');
 add('s','reflection',{dialogueEvidence:[{eventId:'b',topic:'月亮',kind:'resolved'}]});
 assert.doesNotMatch(read(),/私人疑问/);
 branch.history[0].invalidated=true;
 assert.equal(read(),'');
});

test('scene focus preserves conditional sections and limits associative recall',()=>{
 const persona='【热恋期】\n听见琴声就要拥抱对方\n【日常】\n排练时习惯先检查乐谱';
 const result=conversationFocus({history:[],events:[]},'今天弹钢琴',persona,{},'2026-12-31');
 assert.match(result.prompt,/检查乐谱/);
 assert.doesNotMatch(result.prompt,/拥抱/);
 assert.match(associativeRecall('又听到雨声',[],''),/淋雨/);
 assert.equal(associativeRecall('别再提上次下雨',[],''),'');
 assert.equal(associativeRecall('上次答应的呢',[{text:'周末寄明信片'}],''),'周末寄明信片');
 assert.equal(associativeRecall('答应的呢',[{text:'买猫粮'},{text:'去旅行'}],''),'');
});
test('yesterday uses local event dates and preserves direct relevance',()=>{
 const rows=['2026-12-30T18:00Z','2026-12-29T18:00Z'].map(occurredAt=>({occurredAt,primaryScore:3}));
 const yesterday=rows[1];
 prioritizeRecallDate(rows,'昨天排练',{roleLocal:{date:'2026-12-31',zone:'Asia/Shanghai'}});
 assert.equal(rows[0],yesterday);
});

test('private conversation allows curiosity and only flags recurring patterns',()=>{
 const turns=(a,b)=>[{role:'assistant',content:a},{role:'user',content:'嗯'},{role:'assistant',content:b},{role:'user',content:'后来我重新捏了'}];
 const detail=turns('你自己捏的？','眼睛也能换吗？');
 assert.equal(reciprocalConversationCue(detail),'');
 assert.match(reciprocalConversationCue(turns('然后呢？','还有呢？')),/接着问/);
 assert.match(reciprocalConversationCue(turns('几点出门？','几点出门?')),/重复/);
 const repeated=turns('好呀！','嗯嗯啊');
 assert.equal(voiceHabitCue(repeated,{persona:'喜欢音乐'}),'');
 assert.match(voiceHabitCue(repeated,{language:'不要连续用语气词'}),/语气词/);
 assert.equal(voiceHabitCue(detail,{language:'不要连续用语气词'}),'');
});
