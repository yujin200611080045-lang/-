import assert from 'node:assert/strict';
import fs from 'node:fs';
import {acknowledgementCue,finalizeReplyLayout,splitNaturalBubbles} from './cognitive-core.mjs';
const s=fs.readFileSync(new URL('./phone-core-legacy.js',import.meta.url),'utf8');
const [parse,apply]=Function(s.slice(s.indexOf('function beReactionSticker'),s.indexOf('function buildChatInput'))+';return [parsePlainChatVoice,beApplyReaction]')();
const rows=x=>[{role:'system',content:'test'},{role:'assistant',content:'好啊'}, {role:'user',content:x}];
for(const reply of ['🥺','🫶🏻','😚','？','👩‍🎨','…']){
 const e=parse(JSON.stringify({reply,innerVoice:'我也想。',unspokenWords:'',zhTranslations:[]}));
 assert.equal(e.innerVoice,'我也想。');
 assert.deepEqual(splitNaturalBubbles(e.reply),[reply]);
 assert.match(acknowledgementCue(rows(reply)),/不必照抄/);
 for(const layout of ['single-v1','layered-v1'])assert.match(JSON.stringify(finalizeReplyLayout(rows(reply),{layout,baseVariant:'N2-cn-v1'})),/整轮 reply/);
}
assert.equal(acknowledgementCue(rows('🥺你觉得呢')),'');
const q=[{role:'user',content:'[表情包：抱抱]',sticker:{kind:'sticker',name:'抱抱',src:'test'}}],m={content:'[表情包]'};
apply(m,q);
assert.deepEqual(m.sticker,q[0].sticker);
m.content='哈哈';apply(m,q);assert.equal(m.sticker,undefined);
m.content='[表情包]';apply(m,[{...q[0],sticker:{kind:'photo',src:'test'}}]);assert.equal(m.sticker,undefined);
