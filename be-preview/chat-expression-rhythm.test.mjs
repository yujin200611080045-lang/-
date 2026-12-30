import test from 'node:test';
import assert from 'node:assert/strict';
import {finalizeReplyLayout,roleIdentityMaterial,splitNaturalBubbles} from './cognitive-core.mjs';

for(const layout of ['single-v1','layered-v1']){
 for(const traitPriority of ['','情绪浓度强化','温柔引导型 Daddy、情绪浓度强化']){
  test('自然表达与单轮节奏 '+layout+' '+(traitPriority||'无专项'),()=>{
   const persona='平时温柔，和熟人聊音乐会连发很多条。';
   const identity=roleIdentityMaterial({persona,worldBefore:'人设前',worldAfter:'人设后',purpose:'online-chat'});
   const input=[{role:'system',content:identity},{role:'user',content:'你成功勾引到我了👅'}];
   const out=finalizeReplyLayout(input,{layout,baseVariant:'N2-cn-v1',traitPriority});
   const system=out.filter(m=>m.role==='system').map(m=>m.content).join('\n');
   assert.ok(system.includes(identity)&&identity.includes(persona));
   assert.doesNotMatch(system,/句式与例句必须共同生效/);
   assert.equal(system.split('【性格与本轮表达】').length,2);
   assert.equal(system.split('【这一轮】').length,2);
   assert.equal(system.includes('【已启用专项人格规则'),!!traitPriority);
   assert.match(system,/重复、说个痛快[\s\S]*【最终聊天正文格式】/);
   assert.deepEqual(out.filter(m=>m.role==='user'),input.slice(1));
  });
 }
}
test('短回应与兴奋时连发均保留',()=>{
 for(const lines of [['？'],Array(12).fill('哈哈')])assert.deepEqual(splitNaturalBubbles(lines.join('\n')),lines);
});

import {acknowledgementCue,replyState} from './cognitive-core.mjs';
import {generateSingleChatReply,turnExpressionSignals} from './chat-repeat-guard.mjs';
const past={role:'assistant',content:'我现在好想飞过去抱你。。'};
const cue=(...parts)=>acknowledgementCue([past,...parts.map(content=>({role:'user',content}))],{});
test('confirmation plus availability, merged or separate, quoted or conditional',()=>{
 assert.match(cue('可以啊','我没课'),/时间条件/);
 assert.match(cue('【引用消息】周树生：我现在好想飞过去抱你。。\n【回复】可以啊\n我没课'),/时间条件/);
 for(const t of ['可以啊\n但我没空','可以啊？','可以啊\n我没课才行','可以啊\n我没课\n先别来'])assert.doesNotMatch(cue(t),/时间条件/);
});
test('one event retains distinct experiences without duplicating identical phrases',()=>{
 const row={pastInnerVoice:'好期待',finalAppraisal:'好期待',pastUnspokenWords:'晚点再说'};
 const copy=replyState({recentSituations:[row]}).recentSituations[0];
 assert.equal(copy.finalAppraisalRef,'pastInnerVoice');
 assert.equal(copy.finalAppraisal,undefined);
 assert.equal(row.finalAppraisal,'好期待');
 assert.equal(copy.pastUnspokenWords,row.pastUnspokenWords);
});
test('repeated requests for reassurance, excitement and deliberate repetition',async()=>{
 const first='卧槽……？？？\n那这次到底给多少分！\n是不是满分！\n不及格评委现在立刻给我改成绩单！';
 const second='卧槽？？？？？\n你认真的假的？？？\n你别逗我啊！\n我现在过去真的可以吗？？\n你宿舍还是你在外面住啊！\n你快给我句准话！！';
 assert.equal(turnExpressionSignals(first).scores,3);
 assert.equal(turnExpressionSignals(second).confirmations,4);
 assert.equal(turnExpressionSignals('啊啊啊啊！！！\n太好了！\n你等我\n在哪见？').confirmations,0);
 const metrics={},reply=JSON.stringify({reply:second});
 let calls=0;
 const result=await generateSingleChatReply({metrics,latest:'可以啊\n我没课',history:[past],generate:async()=>{calls++;return {reply}}});
 assert.equal(calls,1);assert.equal(result.reply,reply);assert.equal(metrics.repeatGuard.status,'possible-repeated-intent');
 for(const latest of ['我认真的','重复一遍']){
  await generateSingleChatReply({latest,history:[first,second].map(content=>({role:'assistant',content})),generate:async hint=>{
   if(latest==='我认真的')assert.match(hint,/追问过.*相同起手式/);else assert.equal(hint,'');
   return {reply:'好的'};
  }});
 }
});
