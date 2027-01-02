import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {assemble,replyTailForTurn} from '../be-preview/online-n3.mjs';
import {fitRequest} from '../be-preview/online-n3-budget.mjs';

const legacy=readFileSync(new URL('../be-preview/phone-core-legacy.js',import.meta.url),'utf8');
const start=legacy.indexOf('function beUserBubbleTransport(');
const end=legacy.indexOf('async function beGuardedChatRequest(',start);
assert.ok(start>=0&&end>start);
const pack=runInNewContext(legacy.slice(start,end)+'\nbeFormalReplyPayload');
const clock={currentInputFirst:{roleLocal:{date:'2027-01-02'}}};
const user=content=>({role:'user',content});
const assistant=content=>({role:'assistant',content});
const readTiming={openedChatAt:'2027-01-02T10:05:00Z',userSentReplyAt:'2027-01-02T10:06:00Z',elapsedSeconds:60};
const plans=[
 {anticipation:{quote:'周末去城南书店见面',dueAt:'2027-01-02T11:00:00Z',minutesUntilExpected:54}},
 {anticipation:{quote:'周末去湖畔餐厅吃饭',dueAt:'2027-01-02T12:00:00Z',minutesUntilExpected:114}},
];

function request(history,latest,{userBubbles,unresolved,readTiming,limit,state=''}={}){
 const coverage={baseVariant:'N3-v1',layout:'single-v1',userBubbles};
 const rows=assemble([{role:'system',content:'角色资料'},...history,user(latest)],coverage,state,'');
 const {messages}=pack(rows,coverage);
 return fitRequest(messages,coverage,limit,replyTailForTurn(clock,latest,{unresolved,readTiming})).messages;
}

test('the current correction survives budget trimming',()=>{
 const correction='你刚才说错了。我见过你，只是没好意思打招呼。';
 const old=user('一段无关的旧话题'.repeat(100));
 const rows=request([old,assistant('知道了'),user('继续聊'),assistant('好')],correction);
 const limit=rows.reduce((n,row)=>n+row.content.length,0)-old.content.length;
 const fitted=request([old,assistant('知道了'),user('继续聊'),assistant('好')],correction,{limit});
 assert.ok(!fitted.some(row=>row.content===old.content));
 assert.equal(fitted.findLast(row=>row.role==='user').content,correction);
});

test('quoted context and a multiline bubble retain their boundaries',()=>{
 const bubbles=['【引用消息】真的一次都没见过？\n【回复】我见过你','只是没好意思\n打招呼'];
 const rows=request([],bubbles.join('\n'),{userBubbles:[bubbles]});
 const content=rows.findLast(row=>row.role==='user').content;
 assert.equal(content,'【气泡序列】'+JSON.stringify(bubbles));
 assert.equal(rows.filter(row=>row.role==='user').length,1);
 assert.match(rows[0].content,/数组每项是一次独立发送/);
});

test('casual chat omits exact read receipts and unrelated appointment details',()=>{
 const rows=request([],'新年快乐',{readTiming,unresolved:plans});
 const wire=rows.map(row=>row.content).join('\n');
 assert.doesNotMatch(wire,/openedChatAt|本轮已读时间|城南书店|湖畔餐厅/);
 const asked=request([],'我几点看到你那条的？',{readTiming});
 assert.match(asked.at(-1).content,/openedChatAt/);
});

test('asking about an old appointment includes only the matching unresolved quote',()=>{
 const rows=request([],'说好的城南书店见面还去吗？',{unresolved:plans});
 assert.match(rows.at(-1).content,/周末去城南书店见面/);
 assert.match(rows.at(-1).content,/预计时间约 54 分钟/);
 assert.doesNotMatch(rows.at(-1).content,/湖畔餐厅/);
});

test('multiline quoted history cannot trigger read timing or appointment recall',()=>{
 const latest='【引用消息】你几点看到的？\n说好的城南书店见面还去吗？\n【回复】晚安';
 const rows=request([],latest,{readTiming,unresolved:plans});
 assert.equal(rows.findLast(row=>row.role==='user').content,latest);
 assert.doesNotMatch(rows.at(-1).content,/openedChatAt|本轮已读时间|未决事项的原话/);
 const explicit=request([],'【引用消息】那天见面。\n后来下雨。\n【回复】说好的城南书店见面还去吗？',{unresolved:plans});
 assert.match(explicit.at(-1).content,/未决事项的原话.*城南书店/);
});

test('a current follow-up can use a quote to identify one unresolved appointment',()=>{
 const latest='【引用消息】周末去城南书店见面\n【回复】那还去吗？';
 const rows=request([],latest,{unresolved:plans});
 assert.match(rows.at(-1).content,/未决事项的原话.*城南书店/);
 assert.doesNotMatch(rows.at(-1).content,/湖畔餐厅/);
 const redirected=request([],'【引用消息】周末去城南书店见面\n【回复】湖畔餐厅还去吗？',{unresolved:plans});
 assert.match(redirected.at(-1).content,/未决事项的原话.*湖畔餐厅/);
 assert.doesNotMatch(redirected.at(-1).content,/城南书店/);
 const ambiguous=request([],'那还去吗？',{unresolved:plans});
 assert.doesNotMatch(ambiguous.at(-1).content,/未决事项的原话/);
 const unrelated=request([],'【引用消息】这周末去海边\n【回复】那还去吗？',{unresolved:[plans[0]]});
 assert.doesNotMatch(unrelated.at(-1).content,/未决事项的原话/);
});

test('ordinary sightings and unrelated questions do not reveal read receipts',()=>{
 for(const latest of ['我刚才看到一只猫','你有没有看到流星？','你几点看到电影结尾的？']){
  assert.doesNotMatch(request([],latest,{readTiming}).at(-1).content,/openedChatAt/);
 }
 for(const latest of ['我几点看到你那条的？','我几点已读的？','我看到消息后多久才回的？','我什么时候看到的？']){
  assert.match(request([],latest,{readTiming}).at(-1).content,/openedChatAt/);
 }
});
