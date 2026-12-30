import assert from 'node:assert/strict';
import fs from 'node:fs';
import {budgetChatHistory,finalizeReplyLayout} from './cognitive-core.mjs';
const s=fs.readFileSync(new URL('./phone-core-legacy.js',import.meta.url),'utf8');
const [history,pack]=Function('chatMessageModelContent',s.slice(s.indexOf('function chatModelHistory('),s.indexOf('const MEMORY_RECENT_ROUNDS'))+s.slice(s.indexOf('function beUserBubbleTransport('),s.indexOf('async function beGuardedChatRequest('))+';return [chatModelHistory,beFormalReplyPayload]')(r=>r.content);
const words=['我要','把你','略略略的','舌头','拔掉'],user=content=>({role:'user',content});
for(const layout of ['single-v1','layered-v1']){
 const groups=new WeakMap(),raw=[user(words.join('\n')),{role:'assistant',content:'？'},...words.map(user)];
 const {recent}=budgetChatHistory(history(raw,groups),'',{historyChars:5000,minRounds:2,olderRounds:0});
 const coverage={layout,baseVariant:'N2-cn-v1',userBubbles:recent.filter(r=>r.role==='user').map(r=>groups.get(r))};
 const rows=finalizeReplyLayout([{role:'system',content:'test'},...recent],coverage);
 const out=pack(rows,coverage).messages;
 assert.deepEqual(out.filter(r=>r.role==='user').map(r=>JSON.parse(r.content.slice('【气泡序列】'.length))),[[words.join('\n')],words]);
 assert.ok(out.some(r=>r.role==='system'&&r.content.includes('顺着节奏')));
 assert.equal(recent.at(-1).content,words.join('\n'));
 assert.equal(pack([{role:'system',content:'test'},user('🥺')],{layout,userBubbles:[['🥺']]}).messages.at(-1).content,'🥺');
}
