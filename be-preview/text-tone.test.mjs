import assert from 'node:assert/strict';
import {acknowledgementCue as cue,sharingInvitation,finalizeReplyLayout} from './cognitive-core.mjs';
const rows=(...parts)=>[{role:'system',content:'规则'},{role:'assistant',content:'我也喜欢那本书'},...parts.map(content=>({role:'user',content}))];
for(const m of [rows('对哈哈哈哈哈'),rows('对','哈哈哈哈'),rows('嗯嗯'),rows('哈哈哈😂'),rows('【引用消息】旧话【回复】对哈哈哈')]){
 assert.ok(cue(m));
 assert.equal(sharingInvitation(m),false);
 for(const layout of ['single-v1','layered-v1']){
 const result=JSON.stringify(finalizeReplyLayout(m,{layout,baseVariant:'N2-cn-v1'}));
 assert.match(result,/单凭这些无法看见表情/);
 assert.match(result,/可以只回一句/);
 assert.doesNotMatch(result,/开启一件毫不相关|也可以从自己一直感兴趣/);
 }
}
for(const m of [rows('哈哈哈你叫什么'),rows('我很难受','哈哈哈'),rows('哈哈哈？'),rows('你觉得书的结尾怎么样','对哈哈哈')])assert.equal(cue(m),'');
assert.ok(sharingInvitation(rows('换个话题吧')));
assert.ok(cue(rows('换个话题吧')));
assert.equal(cue(rows('换个话题吧'),null,false),'');
