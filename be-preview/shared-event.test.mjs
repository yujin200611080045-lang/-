import assert from 'node:assert/strict';
import {memoryRanges,hybridHistory,episodeRule} from './memory-summary.mjs';
import {finalizeReplyLayout} from './cognitive-core.mjs';
const run=(msg,q='那天谁先搭话的？',edited=false)=>{
 const history=[{role:'assistant',content:'我犹豫了才去搭话'},{role:'user',content:msg},{role:'assistant',content:'我记反了'},{role:'user',content:'晚上好'},{role:'assistant',content:'好'}];
 const w=memoryRanges(history,[{start:0,end:3,text:'旧摘要',userEdited:edited}],1);
 return hybridHistory(w,q,{olderRounds:1},{budgetChatHistory:()=>({stats:{retainedGroups:1}})},v=>v,'test',{includeSummaries:false}).older;
};
const correction='是我跟你搭话的呀';
for(const q of ['谁先搭话','我们怎么认识的','第一次见面谁先开口'])assert.equal(run(correction,q)[0].messages[0].content,correction);
assert.equal(run(correction)[0].messages[0].role,'user');
for(const msg of ['是我跟你搭话的吗？','如果是我跟你搭话的呀','【引用消息】是我跟你搭话的呀【回复】哈哈','“是我跟你搭话的呀”'])assert.deepEqual(run(msg),[]);
assert.deepEqual(run(correction,'那天谁买书'),[]);
assert.deepEqual(run(correction,'谁先开口',true),[]);
assert.equal(run('是你替我付钱的','谁买单')[0].messages[0].content,'是你替我付钱的');
assert.match(episodeRule,/逐个动作/);
for(const layout of ['single-v1','layered-v1'])assert.match(JSON.stringify(finalizeReplyLayout([{role:'system',content:'设定'},{role:'user',content:correction}],{layout,baseVariant:'N2-cn-v1'})),/旧误述/);
