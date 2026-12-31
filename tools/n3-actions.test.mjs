import test from 'node:test';
import assert from 'node:assert/strict';
import {checkOutput} from '../be-preview/online-n3-output.mjs';
const base={reply:'好呀',innerVoice:'有点期待'};
const check=(actions,extra={})=>checkOutput({...base,actions,...extra},{},'');
test('converts supported actions and consumes the array exactly once',()=>{
 const first=check([{type:'voice_call'},{type:'voice_call'},{type:'selfie',description:'窗边'},{type:'profile_signature',signature:'新签名'},{type:'anonymous_question',question:'喜欢什么颜色？'}]);
 assert.equal(first.reply,'好呀\n[VOICE_CALL]');
 assert.equal(first.selfie,'窗边');
 assert.deepEqual(first.profileUpdate,{signature:'新签名'});
 assert.equal(first.anonymousQuestion,'喜欢什么颜色？');
 assert.equal(first.actions,undefined);
 assert.deepEqual(checkOutput(first,{},''),first);
});
test('legacy fields win conflicts and relationship operations do not stack',()=>{
 const legacy=check([{type:'couple_invite'},{type:'voice_call'},{type:'selfie',description:'另一张'}],{reply:'好呀\n[[COUPLE_DECLINE]]\n[VOICE_CALL]',selfie:'原图'});
 assert.equal(legacy.reply,'好呀\n[[COUPLE_DECLINE]]\n[VOICE_CALL]');
 assert.equal(legacy.selfie,'原图');
 assert.equal(check([{type:'couple_accept'},{type:'couple_cancel'}]).reply,'好呀\n[[COUPLE_ACCEPT]]');
});
test('invalid or unknown actions are ignored and cannot overwrite chat validation',()=>{
 assert.equal(check([{type:'selfie',description:[]},{type:'anonymous_question',question:'字'.repeat(121)},{type:'send_money',amount:100}]).reply,'好呀');
 assert.throws(()=>check([{type:'voice_call'}],{reply:''}),/缺少正文/);
});
test('action fields do not require translation or create extra bubble translations',()=>{
 const out=check([{type:'selfie',description:'portrait'}],{reply:'Sure!',zhTranslations:[{source:'Sure!',text:'当然！'}]});
 assert.deepEqual(out.zhTranslations,[{source:'Sure!',text:'当然！',bubbleIndex:0}]);
});
