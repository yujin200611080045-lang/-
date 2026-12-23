import test from 'node:test';
import assert from 'node:assert/strict';
import {recentSubjectiveExperiences,mergeRecentSubjectiveExperiences,finalizeReplyLayout,selectiveExpressionRule,subjectiveContinuityRule} from './cognitive-core.mjs';

const t=n=>new Date(Date.UTC(2026,0,1,0,n)).toISOString();
const reply=(id,n,extra={})=>({id,role:'assistant',time:t(n),content:'sent '+id,innerVoice:'voice '+id,unspokenWords:'unsent '+id,...extra});

test('recent attention uses only three eligible completed replies in supplied history',()=>{
 const history=[reply('old',1),reply('a',2),reply('b',3),reply('c',4),reply('hidden',5,{chatHidden:true}),reply('future',9)];
 const records=recentSubjectiveExperiences(history,t(6));
 assert.deepEqual(records.map(r=>r.replyId),['a','b','c']);
 assert.equal(records[2].pastUnspokenWords,'unsent c');
 assert.deepEqual(records.map(r=>r.elapsedMinutes),[4,3,2]);
 assert.equal(records[2].sent,'sent c');
 assert.ok(!records[2].sent.includes(records[2].pastUnspokenWords));
 assert.deepEqual(recentSubjectiveExperiences([reply('other',1)],t(6)).map(r=>r.replyId),['other']);
 assert.equal(recentSubjectiveExperiences(history,t(6),['c']).length,2);
});
test('unsent private words are bounded and are not required every turn',()=>{
 const rows=recentSubjectiveExperiences([reply('a',1,{unspokenWords:'甲'.repeat(1000)}),reply('b',2,{unspokenWords:''}),reply('c',3,{innerVoice:'',action:'silent'})],t(4));
 assert.ok(rows[0].pastUnspokenWords.length<=240);
 assert.equal(rows[1].pastUnspokenWords,undefined);
 assert.equal(rows[2].sent,'');
 assert.equal(rows[2].pastUnspokenWords,'unsent c');
 assert.match(subjectiveContinuityRule,/不是对方知道的内容或待办/);
});
test('matching situation reuses one private thought without duplicating the historical voice',()=>{
 const prior=recentSubjectiveExperiences([reply('a',1),reply('b',2)],t(3));
 const context={recentSituations:[{replyId:'a',time:t(1),pastInnerVoice:'voice a'},{replyId:'b',time:t(0),pastInnerVoice:'different older voice'}]};
 mergeRecentSubjectiveExperiences(context,prior);
 assert.equal(context.recentSituations[0].pastUnspokenWords,'unsent a');
 assert.equal(context.recentSituations[1].pastUnspokenWords,undefined);
 assert.deepEqual(context.recentSubjectiveExperiences.map(r=>r.replyId),['b']);
 mergeRecentSubjectiveExperiences(context,prior.slice(0,1));
 assert.equal(context.recentSubjectiveExperiences,undefined);
});
test('both formal N2 layouts apply one expression rule, preserve identity, actual history and output protocol',()=>{
 const base=[{role:'system',content:'original persona and worldbook'},{role:'user',content:'actual latest message'}];
 for(const layout of ['single-v1','layered-v1']){
  const out=finalizeReplyLayout(base,{layout,baseVariant:'N2-cn-v1',live:'current state'});
  assert.deepEqual(out.filter(r=>r.role==='user'),base.filter(r=>r.role==='user'));
  assert.equal(out.filter(r=>r.role==='assistant').length,0);
  const system=out.filter(r=>r.role==='system').map(r=>r.content).join('\n');
  assert.equal(system.split(selectiveExpressionRule).length,2);
  assert.ok(system.includes(base[0].content));
  assert.match(system,/最终聊天正文格式/);
  assert.match(system,/专属人设与语言要求优先/);
  assert.match(system,/认知摘要与后天倾向不能无证据替换人格/);
  assert.match(system,/不得把人物原有的不满、私心、情绪强度或不成熟的表达润色成通用的体贴话术/);
  assert.match(system,/不为证明个性添加负面情绪/);
  assert.match(system,/检查当前情境是否触及原始人设中的具体反应条件/);
  assert.match(system,/心声遵循正式聊天的心声规则/);
  assert.match(system,/心声、认知数据及手机操作字段仍遵循各自的输出协议/);
 }
 assert.deepEqual(finalizeReplyLayout(base,{}),base);
});

 test('historical voice interval is elapsed time, not a generated intervening experience',()=>{
 const old=reply('old',1), now=t(1441);
 const [record]=recentSubjectiveExperiences([old],now);
 assert.equal(record.elapsedMinutes,1440);
 assert.equal(record.pastInnerVoice,old.innerVoice);
 assert.match(subjectiveContinuityRule,/不证明本人一直在想同一件事/);
 assert.equal(old.elapsedMinutes,undefined);
 });
