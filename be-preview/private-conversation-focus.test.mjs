import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveCore as Core,personalDisclosureCue,voiceHabitCue,reciprocalConversationCue,conversationFocus,dialogueEvidence,associativeRecall,prioritizeRecallDate} from './cognitive-core.mjs';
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
 const persona='【热恋期】\n听见琴声就要拥抱对方\n【排练时】\n习惯先检查乐谱';
 const occurred='2026-12-31T08:00:00Z';
 const now='2026-12-31T08:15:00Z';
 const event={id:'rehearsal',source:'chat',time:occurred,observed:[{actor:'role',text:'我正在排练'}],lifeUpdate:{activity:{action:'start',name:'排练'}}};
 const branch={
  history:[{eventId:event.id,applied:true}],events:[event],
  state:{personalLife:{activity:{id:'rehearsal:activity',name:'排练',status:'active',updatedAt:occurred,expectedEnd:'2026-12-31T09:00:00Z'}}},
 };
 const read=(state,query='今天弹钢琴')=>conversationFocus(state,query,persona,{},now,{includeUnverified:true}).prompt;
 assert.match(read(branch),/排练时.*检查乐谱/);
 assert.doesNotMatch(read(branch),/拥抱|possiblePersonaContext/);
 assert.doesNotMatch(read({history:[],events:[]}),/检查乐谱|拥抱|possiblePersonaContext/);
 assert.doesNotMatch(read(branch,'排练已经结束，今天弹钢琴了吗'),/检查乐谱/);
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

test('private chat can share a recent perspective without replaying narration',()=>{
 const perception='这次排练弹错了三回，我倒有点喜欢第二次错出来的和弦';
 const event={id:'p',time:'2026-12-30',source:'offstage',offstage:{perception,perceptionVersion:1,summary:'第三人称日程复述'},observed:[{actor:'role',kind:'offstage-perception',text:perception}]};
 const branch={history:[{eventId:'p',applied:true}],events:[event]};
 const run=(query,messages=[{role:'user',content:query}],when='2026-12-31')=>personalDisclosureCue(branch,messages,query,when);
 assert.match(run('最近排练和弦还顺利吗'),/喜欢第二次/);
 assert.match(run('最近有什么趣事'),/喜欢第二次/);
 assert.doesNotMatch(run('最近有什么趣事'),/第三人称日程复述/);
 assert.equal(run('我买了蛋糕'),'');
 assert.equal(run('别提排练和弦了'),'');
 assert.equal(run('晚安'),'');
 assert.equal(run('最近有什么趣事',[{role:'assistant',content:perception},{role:'user',content:'最近有什么趣事'}]),'');
 assert.equal(run('最近有什么趣事',[],'2026-12-29'),'');
 assert.equal(run('最近有什么趣事',[],'2027-01-08'),'');
 const scope={roleId:'r',maskId:'m',branchId:'dialogue'};
 const hub=Core.enable({},scope,true);
 const key=JSON.stringify(['r','m','dialogue']);
 Object.assign(hub.branches[key],branch);
 const messages=[{role:'user',content:'最近有什么趣事'}];
 const prepared=Core.prepare(hub,scope,messages[0].content,'2026-12-31',undefined,{persona:'音乐学生',liveReply:true});
 for(const layout of ['single-v1','layered-v1']){
  const coverage={layout,baseVariant:'N2-cn-v1'};
  assert.match(Core.replyPrompt(prepared,coverage,messages,messages[0].content).stateBlock,/喜欢第二次/);
  assert.doesNotMatch(Core.replyPrompt(prepared,{...coverage,sharingEnabled:false},messages,messages[0].content).stateBlock,/自己经历里的一个细节/);
 }
 branch.history[0].invalidated=true;
 assert.equal(run('最近有什么趣事'),'');
});
