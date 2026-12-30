import test from 'node:test';
import assert from 'node:assert/strict';
import {offlineQualityCheck,offlineQualityRepairMessages,offlineApplyQualityRepair} from './phone-offline.mjs';
const chapter={content:'他在门边问：“再叫一声老公，命都给你。”',outOfRange:false};
test('first occurrence enters local review, with original sentences outside patch preserved',()=>{
 const check=offlineQualityCheck(chapter,[]);
 assert.equal(check.repair.length,1);
 assert.equal(check.repair[0].quote,'再叫一声老公，命都给你');
 assert.match(offlineQualityRepairMessages([],chapter,check).at(-1).content,/原有情绪强度/);
 const patch={patches:[{index:0,replacement:'再叫一声老公。我还想听'}],sceneState:{current:'两个人在门边'}};
 assert.equal(offlineApplyQualityRepair(chapter,check,JSON.stringify(patch),{min:1,max:50}).content,'他在门边问：“再叫一声老公。我还想听。”');
});
test('protect explicit player material, truncated output and ordinary imagery',()=>{
 for(const text of ['他看着琴弦松了。','他不是生气，而是担心。'])assert.deepEqual(offlineQualityCheck({content:text},[]).repair,[]);
 assert.equal(offlineQualityCheck({...chapter,truncated:true},[]).repair.length,0);
 assert.equal(offlineQualityCheck(chapter,[{role:'user',content:'请保留「命都给你」'}]).repair.length,0);
 assert.equal(offlineQualityCheck(chapter,[],{styleEvidence:['常说命都给你']}).repair.length,0);
 assert.equal(offlineQualityCheck(chapter,[{role:'assistant',content:chapter.content}],{evidence:[chapter.content]}).repair.length,1);
 assert.equal(offlineQualityCheck({content:'把她揉进骨血。理智的那根弦断了。命都给你。'},[]).repair.length,2);
});
