import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CognitiveCore as core,naturalReplyStyle,cognitiveReplyStyle,roleClockInstruction,replayMessages} from './cognitive-core.mjs';
import {behaviorMessages,behaviorInstruction} from './cognitive-behavior.mjs';
import {lifePrompt,emptyLife,evolveLife,lifeContext} from './cognitive-life.mjs';
const scope={roleId:'r',maskId:'m',branchId:'branch'};
const hub=core.enable(null,scope,true);
const time='2026-12-13T10:00:00Z';
const prepared=core.prepare(hub,scope,'你在干嘛？',time,undefined,{clock:{roleLocal:{date:'2026-12-13'}}});
const decision=behaviorMessages(prepared.context,'你在干嘛？',[])[0].content;
const reply=core.replyPrompt(prepared,{});
const clock=roleClockInstruction({});
for(const prompt of [naturalReplyStyle,cognitiveReplyStyle,decision,reply.protocolBlock,clock,lifePrompt]){
 assert.doesNotMatch(prompt,/虚拟|虚构角色|虚构人物|虚构生活|虚构叙事/);
}
assert.match(naturalReplyStyle,/不是活动清单或台词库/);
assert.match(naturalReplyStyle,/主动推进自己的生活/);
assert.match(naturalReplyStyle,/重复源于实际安排，而非默认退路/);
assert.match(naturalReplyStyle,/不能改写历史/);
assert.match(decision,/新行动与新想法不需要曾经发生过/);
assert.match(decision,/不可捏造旧经历或对方的行为/);
assert.match(clock,/时钟本身不证明某件事已完成/);
assert.match(reply.protocolBlock,/而不是默认永久继续/);
assert.match(reply.protocolBlock,/旧 id 和 previousOutcome/);
assert.match(reply.protocolBlock,/若个人生活确实无变化才省略 life_update/);
assert.match(reply.protocolBlock,/不能把对方未发生的行为、共同经历或未经确认的现实操作当成事实/);
assert.match(behaviorInstruction({status:'planned'}),/自主修订计划/);
assert.doesNotMatch(replayMessages({},[],'')[0].content,/life_update/);
// Existing state schema accepts the explicit transition prescribed by the new prompt.
const initial=evolveLife(emptyLife(),{id:'old',time:'2026-12-12T10:00:00Z',lifeUpdate:{activity:{action:'start',name:'日常练习',expectedMinutes:45}}});
assert.equal(lifeContext(initial,time).activity.timing,'awaiting-confirmation');
const advanced=evolveLife(initial,{id:'new',time,lifeUpdate:{activity:{action:'start',name:'整理书架',id:initial.activity.id,previousOutcome:'complete',expectedMinutes:20}}});
assert.equal(advanced.activity.name,'整理书架');
assert.equal(advanced.events.at(-1).text,'日常练习');
const lab=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
assert.doesNotMatch(lab,/虚拟角色|虚构角色|虚构人物|虚构来访者|虚构餐食/);
assert.match(lab,/让当下处境自然引出想法/);
assert.match(lab,/根据自身意愿和实际关系主动决定/);
console.log('PASS: online personal agency, fresh activity choices, clock distinction, explicit life transition and source-grounded memory');
