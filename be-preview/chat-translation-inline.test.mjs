import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readPhoneSource();
const take=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
test('chat generates translation in the same response and stores it by source',()=>{
 const voice=Function(take('function chatVoiceInstructions(','function parsePlainChatVoice(')+'\nreturn chatVoiceInstructions;')();
 assert.match(voice(),/zhTranslations/);assert.match(voice(),/innerVoiceZh/);assert.match(voice(),/unspokenWordsZh/);
 const attach=Function('chatMessageParts',take('function beTranslationSourceKey(','function beVoiceTranslationMarkup(')+'\nreturn beAttachGeneratedTranslations;')(e=>e.content.split('\n'));
 const row={content:'起きてるよ\n寝てない',zhTranslations:[{source:'old',text:'旧'}]};
 attach(row,{zhTranslations:[{source:'寝てない',text:'还没睡'},{source:'起きてるよ',text:'醒着呢'},{source:'unmatched',text:'错误'}],innerVoiceZh:'想她了',unspokenWordsZh:'好想见你'});
 assert.deepEqual(row.zhTranslations,[{source:'起きてるよ',text:'醒着呢'},{source:'寝てない',text:'还没睡'}]);
 assert.equal(row.innerVoiceZh,'想她了');assert.equal(row.unspokenWordsZh,'好想见你');
 attach(row,{});assert.deepEqual(row.zhTranslations,[]);assert.equal(row.innerVoiceZh,'');
 assert.doesNotMatch(html,/beQueueAutoTranslation/);
 assert.match(html,/beAttachGeneratedTranslations\(message,envelope\)/);assert.match(html,/beAttachGeneratedTranslations\(replacement,envelope\)/);
});

test('same-turn translations tolerate punctuation and width differences without guessing unrelated matches',()=>{
 const attach=Function('chatMessageParts',take('function beTranslationSourceKey(','function beVoiceTranslationMarkup(')+'\nreturn beAttachGeneratedTranslations;')(e=>e.content.split('\n'));
 const row={content:'…宝宝…っ\nねえ、お姉ちゃん…？\n捨てないで'};
 attach(row,{zhTranslations:[{source:'…宝宝…っ',text:'……宝宝……'},{source:'ねえ、 お姉ちゃん...?',text:'呐，姐姐……？'},{source:'別の話',text:'错误'}]});
 assert.deepEqual(row.zhTranslations.map(r=>r.text),['……宝宝……','呐，姐姐……？']);
 assert.doesNotMatch(html,/function beTranslateChatPart|beTranslationPending|beTranslationErrors/);
 assert.match(html,/本轮未提供译文/);
 assert.match(html,/每个含外语的气泡/);
});

test('translation expansion is temporary, scoped, and does not transfer to a reroll with the same ID',()=>{
 const [flip,visible]=Function(take('function beTranslationSaved(','function beTranslationMarkup(')+'\nreturn [beFlipTranslation,beTranslationVisible];')();
 const c={id:'c'},m={id:'m'},entry={id:'1',cid:'c',mid:'m'};
 flip(c,m,entry,'Hello');
 assert.equal(visible(c,m,entry,'Hello'),false);
 assert.ok(visible(c,m,entry,'Hey'));
 assert.ok(visible(c,m,{...entry},'Hello'));
 assert.ok(visible(c,{id:'other'},entry,'Hello'));
 assert.ok(visible({id:'other'},m,entry,'Hello'));
 flip(c,m,entry,'Hello');assert.ok(visible(c,m,entry,'Hello'));
 m.chatAutoTranslation={c:false};assert.equal(visible(c,m,entry,'Hello'),false);
 flip(c,m,entry,'Hello');assert.ok(visible(c,m,entry,'Hello'));
});
