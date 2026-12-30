import test from 'node:test';
import assert from 'node:assert/strict';
import {offlineExpressionContext,offlineQualityCheck,offlinePrompt,offlineBuiltinPresets} from './phone-offline.mjs';
const prior=content=>({role:'assistant',content});
const patterns=(...parts)=>offlineExpressionContext(parts.map(prior)).patterns??[];
test('variation, short expressions, recurrence in one chapter and across chapters',()=>{
 const p=patterns('他不是生气，而是害怕。命都给你。命都给你。','她并非难过，而是后悔。把她揉进骨血。脑海里那根弦断了。');
 assert.deepEqual(p.map(x=>[x.hits,x.chapters]),[[2,2],[1,1],[1,1],[2,1]]);
 assert.equal(patterns('呼吸一滞。喉结滚了滚。指节泛白。')[0].hits,3);
 assert.deepEqual(patterns('命都给你。','甲','乙','丙','丁','戊'),[]);
});
test('figurative echoes are hints only; keep literal strings, private prose and dialogue',()=>{
 assert.deepEqual(patterns('他把琴弦松了松。k脑袋里的一根弦松了，无声的八音盒转起来。'),[]);
 const message=prior('滚落下来的不是犀牛角，也不是脑袋，而是某一部分被厌弃的自己。');
 const prompt=offlinePrompt({messages:[message,{role:'user',content:'继续'}]});
 assert.equal(prompt.at(-2).content,message.content);
 assert.match(prompt[0].content,/单次命中不代表错误/);
 assert.ok(!JSON.stringify(offlineExpressionContext([{role:'user',content:'命都给你'}, {...prior('命都给你'),truncated:true}])).includes('命都给你'));
 for(const preset of offlineBuiltinPresets())assert.match(offlinePrompt({preset})[0].content,/【线下行文】/);
});
test('only reuse an existing repair with verified prior prose and matching pattern',()=>{
 const basis='他不是生气，而是担心',quote='她并非害怕，而是生气';
 const issue={kind:'repetition',severity:'clear',quote,basis};
 const other={...issue,kind:'knowledge',quote:'她从出生起就住在海边'};
 const check=(issues,role='assistant')=>offlineQualityCheck({content:quote+'。'+other.quote,qualityReview:{issues}},[{role,content:basis}]).repair.map(x=>x.kind);
 assert.deepEqual(check([issue]),[]);
 assert.deepEqual(check([issue,other]),['knowledge','repetition']);
 assert.deepEqual(check([issue,other],'user'),['knowledge']);
 assert.deepEqual(check([{...issue,severity:'possible'},other]),['knowledge']);
});
