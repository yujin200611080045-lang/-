import test from 'node:test';
import assert from 'node:assert/strict';
import {deduplicateLiveUnderstanding,selectReflectionDevelopment,finalizeLiveCognitionBudget} from './cognitive-core.mjs';

test('only identical active belief projections are removed',()=>{
 const ctx={self:[{originBeliefId:'b',text:'我喜欢画画'},{originBeliefId:'z',text:'我喜欢音乐'},{text:'原始设定'},{originBeliefId:'b',text:'另一种判断'}],beliefs:[{id:'b',status:'active',text:'我喜欢画画'}]};
 deduplicateLiveUnderstanding(ctx);
 assert.deepEqual(ctx.self.map(r=>r.text),['我喜欢音乐','原始设定','另一种判断']);
 ctx.beliefs[0].status='contested';ctx.self.push({originBeliefId:'b',text:'我喜欢画画'});
 deduplicateLiveUnderstanding(ctx);assert.equal(ctx.self.length,4);
});
test('reflection selects relevant old records without deleting the full catalog',()=>{
 const rows=Array.from({length:100},(_,i)=>({id:'r'+i,topic:i===0?'陶瓷雕塑':'编号'+i,current:i===0?'我想学习陶瓷雕塑':'日常',recallCues:[]}));
 const selected=selectReflectionDevelopment(rows,[{observed:[{text:'陶瓷雕塑'}]}]);
 assert.equal(selected.length,16);assert.ok(selected.some(r=>r.id==='r0'));assert.equal(rows.length,100);
 assert.equal(selectReflectionDevelopment(rows.slice(0,3),[]).length,3);
});
test('final budget keeps a derived self record when its canonical belief was trimmed',()=>{
 const ctx={liveReply:true,contextBudget:{targetChars:300},modules:['self','beliefs'],self:[{originBeliefId:'b',text:'独有认识'}],beliefs:[{id:'x',status:'active',text:'a'.repeat(400)},{id:'b',status:'active',text:'独有认识'}]};
 finalizeLiveCognitionBudget(ctx);assert.equal(ctx.self.length,1);
});
test('final budget removes duplicate views but retains unrelated memory',()=>{
 const ctx={liveReply:true,contextBudget:{targetChars:10000},modules:['self','beliefs','memory'],self:[{originBeliefId:'b',text:'相同认识'}],beliefs:[{id:'b',status:'active',text:'相同认识'}],memory:[{id:'m',text:'共同玩笑'}]};
 finalizeLiveCognitionBudget(ctx);assert.equal(ctx.self.length,0);assert.equal(ctx.beliefs.length,1);assert.equal(ctx.memory.length,1);assert.ok(ctx.contextBudget.finalOmitted.some(r=>r.key==='duplicateSelf'));
});
