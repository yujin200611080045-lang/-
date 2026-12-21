import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
const take=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
test('chat generates translation in the same response and stores it by source',()=>{
 const voice=Function(take('function chatVoiceInstructions(','function parsePlainChatVoice(')+'\nreturn chatVoiceInstructions;')();
 assert.match(voice(),/zhTranslations/);assert.match(voice(),/innerVoiceZh/);assert.match(voice(),/unspokenWordsZh/);
 const attach=Function('chatMessageParts',take('function beAttachGeneratedTranslations(','function beVoiceTranslationMarkup(')+'\nreturn beAttachGeneratedTranslations;')(e=>e.content.split('\n'));
 const row={content:'起きてるよ\n寝てない',zhTranslations:[{source:'old',text:'旧'}]};
 attach(row,{zhTranslations:[{source:'寝てない',text:'还没睡'},{source:'起きてるよ',text:'醒着呢'},{source:'unmatched',text:'错误'}],innerVoiceZh:'想她了',unspokenWordsZh:'好想见你'});
 assert.deepEqual(row.zhTranslations,[{source:'起きてるよ',text:'醒着呢'},{source:'寝てない',text:'还没睡'}]);
 assert.equal(row.innerVoiceZh,'想她了');assert.equal(row.unspokenWordsZh,'好想见你');
 attach(row,{});assert.deepEqual(row.zhTranslations,[]);assert.equal(row.innerVoiceZh,'');
 assert.doesNotMatch(html,/beQueueAutoTranslation/);
 assert.match(html,/beAttachGeneratedTranslations\(message,envelope\)/);assert.match(html,/beAttachGeneratedTranslations\(replacement,envelope\)/);
});
