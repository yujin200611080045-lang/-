import test from 'node:test';
import assert from 'node:assert/strict';
import {parseX,xPrompt} from './phone-x.mjs';
test('X comments and author answers remain nested',()=>{
 const c={name:'路人',text:'为什么',answer:'因为'};
 const raw=JSON.stringify({action:'post',text:'烦',comments:[c,c,null]});
 assert.deepEqual(parseX(raw).comments,[c]);
 assert.equal(parseX(raw,[{text:'烦'}]),null);
 assert.equal(parseX('{"action":"wait"}'),null);
 assert.match(xPrompt(false,false,true),/只能看见帖文/);
});
test('X response types and adult setting',()=>{
 const raw='{"action":"reply","text":"嗯","sensitive":true}';
 assert.throws(()=>parseX(raw,[],true));
 assert.throws(()=>parseX(raw,[],false,true));
 assert.equal(parseX(raw,[],true,true).text,'嗯');
});