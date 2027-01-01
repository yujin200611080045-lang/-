import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPersonaIndex} from '../be-preview/cognitive-persona-index.mjs';
import {conversationFocus} from '../be-preview/cognitive-core.mjs';

test('source spans preserve original content, language, context and conflicting traits',()=>{
 const persona='# 性格\r\n平时不爱热闹。\r\n# 确立关系后\r\n## 兴趣\r\n和对方在广场跳舞。\r\n# 当前状态\r\n正在发烧。\r\n# 示例\r\n我们出去跳舞吧。\r\n';
 const language='“Keep the light on.”';
 const books=[{title:'住处',body:'房间朝北。'}];
 const index=buildPersonaIndex({persona,language,books});
 assert.equal(index.sources[0].text,persona);
 assert.equal(index.sources[1].text,language);
 assert.deepEqual(index.entries.map(row=>row.kind),['stable','conditional','temporary','example','example','description']);
 assert.deepEqual(index.entries[1].headings,['确立关系后','兴趣']);
 assert.ok(index.entries[1].conditions.includes('# 确立关系后'));
 for(const row of index.entries){
  const source=index.sources.find(source=>source.id===row.sourceId);
  assert.equal(source.text.slice(row.start,row.end).trim(),row.text);
 }
});

test('standalone and trailing conditions remain attached to original lines',()=>{
 const index=buildPersonaIndex({persona:'和熟人相处时\n话多，偶尔抢话。\n\n很少主动打电话。\n\n主动打电话。\n仅限看到约好的信号。'});
 const find=text=>index.entries.find(row=>row.text===text);
 assert.equal(find('话多，偶尔抢话。').kind,'conditional');
 assert.ok(find('话多，偶尔抢话。').conditions.includes('和熟人相处时'));
 assert.equal(find('很少主动打电话。').kind,'description');
 assert.equal(find('主动打电话。').kind,'conditional');
 assert.ok(find('主动打电话。').conditions.includes('仅限看到约好的信号。'));
});

test('chat recall uses an eligible original instead of promoting a temporary or conditional statement',()=>{
 const persona='# 兴趣\n我喜欢学琴，常弹古典钢琴。\n# 当前状态\n我正在练钢琴。\n# 确立关系后\n## 兴趣\n我常为伴侣用钢琴弹情歌。';
 const result=conversationFocus({events:[],history:[]},'你喜欢钢琴吗',persona,{},'2026-12-31T10:00:00Z');
 assert.match(result.prompt,/我喜欢学琴/);
 assert.doesNotMatch(result.prompt,/伴侣|正在练/);
});
