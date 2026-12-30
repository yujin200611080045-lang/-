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
