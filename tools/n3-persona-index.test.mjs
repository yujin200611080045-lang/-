import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPersonaIndex} from '../be-preview/cognitive-persona-index.mjs';
import {CognitiveCore as core,conversationFocus} from '../be-preview/cognitive-core.mjs';

test('source spans preserve original content, language, context and conflicting traits',()=>{
 const persona='# 性格\r\n平时不爱热闹。\r\n# 确立关系后\r\n## 兴趣\r\n和对方在广场跳舞。\r\n# 当前状态\r\n正在发烧。\r\n# 示例\r\n我们出去跳舞吧。\r\n';
 const language='“Keep the light on.”';
 const books=[{title:'住处',body:'房间朝北。'}];
 const index=buildPersonaIndex({persona,language,books});
 assert.equal(index.sources[0].text,persona);
 assert.equal(index.sources[1].text,language);
 assert.deepEqual(index.entries.map(row=>row.kind),['stable','conditional','temporary','example','example','description']);
 assert.deepEqual(index.entries[1].headings,['确立关系后','兴趣']);
 assert.ok(index.entries[1].conditions.includes('# 确立关系后'));
 for(const row of index.entries){
  const source=index.sources.find(source=>source.id===row.sourceId);
  assert.equal(source.text.slice(row.start,row.end).trim(),row.text);
 }
});

test('standalone and trailing conditions remain attached to original lines',()=>{
 const index=buildPersonaIndex({persona:'和熟人相处时\n话多，偶尔抢话。\n\n很少主动打电话。\n\n主动打电话。\n仅限看到约好的信号。'});
 const find=text=>index.entries.find(row=>row.text===text);
 assert.equal(find('话多，偶尔抢话。').kind,'conditional');
 assert.ok(find('话多，偶尔抢话。').conditions.includes('和熟人相处时'));
 assert.equal(find('很少主动打电话。').kind,'description');
 assert.equal(find('主动打电话。').kind,'conditional');
 assert.ok(find('主动打电话。').conditions.includes('仅限看到约好的信号。'));
});

test('chat recall uses an eligible original instead of promoting a temporary or conditional statement',()=>{
 const persona='# 兴趣\n我喜欢学琴，常弹古典钢琴。\n# 当前状态\n我正在练钢琴。\n# 确立关系后\n## 兴趣\n我常为伴侣用钢琴弹情歌。';
 const result=conversationFocus({events:[],history:[]},'你喜欢钢琴吗',persona,{},'2026-12-31T10:00:00Z');
 assert.match(result.prompt,/我喜欢学琴/);
 assert.doesNotMatch(result.prompt,/伴侣|正在练/);
});

const when='2026-12-31T12:00:00Z',earlier='2026-12-31T10:00:00Z';
function confirmedBranch(){
 const observed=[{actor:'mask',text:'我们正式交往吧'},{actor:'role',text:'好，我们是恋人了'}];
 const event={id:'t',source:'chat',time:earlier,observed};
 const confirmed={stage:'恋人',origin:'turn',time:earlier,eventId:'t',
  evidence:observed.map(row=>({actor:row.actor,eventId:'t',quote:row.text}))};
 return {events:[event],history:[{eventId:'t',applied:true}],state:{relationshipSnapshot:{confirmed}}};
}

test('condition needs a live confirmation and recalls the author wording as a unit',()=>{
 const persona='# 确立恋爱关系后\n每周都想给你带蓝色铃兰。';
 const query='你会带蓝色铃兰给我吗';
 const branch=confirmedBranch();
 const run=(value,now=when,q=query,card=persona)=>conversationFocus(value,q,card,{},now).prompt;
 assert.match(run(branch),/确立恋爱关系后.*蓝色铃兰/);
 assert.doesNotMatch(run({...branch,state:{relationshipSnapshot:{perceivedStage:'恋人',feeling:'已经很喜欢你'}}}),/蓝色铃兰/);
 assert.doesNotMatch(run({...branch,history:[{eventId:'t',invalidated:earlier}]}),/蓝色铃兰/);
 assert.doesNotMatch(run(branch,'2026-12-31T08:00:00Z'),/蓝色铃兰/);
 assert.doesNotMatch(run(branch,when,'我们已经分手了。你会带蓝色铃兰吗'),/蓝色铃兰/);
 assert.doesNotMatch(run(branch,when,query,persona+'\n前提是已经同居。'),/蓝色铃兰/);
 assert.doesNotMatch(run(branch,when,query,persona.replace('确立恋爱关系后','婚后')),/蓝色铃兰/);
 const separated={...branch,state:{relationshipSnapshot:{confirmed:{...branch.state.relationshipSnapshot.confirmed,stage:'已分开'}}}};
 assert.doesNotMatch(run(separated),/蓝色铃兰/);
});

test('missing participant quote blocks runtime relationship applicability',()=>{
 const branch=confirmedBranch();
 branch.events[0].observed=branch.events[0].observed.slice(0,1);
 const result=conversationFocus(branch,'你会带蓝色铃兰吗','# 确立恋爱关系后\n每周都想给你带蓝色铃兰。',{},when);
 assert.doesNotMatch(result.prompt,/蓝色铃兰/);
});

test('assembled context distinguishes setting-derived traits from later experience',()=>{
 const scope={roleId:'role',maskId:'player',branchId:'test'};
 const key=JSON.stringify([scope.roleId,scope.maskId,scope.branchId]);
 const base=core.enableForChat({},scope);
 const sources=[{id:'card',type:'角色原始设定',text:'从小练钢琴。'}];
 const seeded=core.initialize(base,scope,{id:'initial',time:earlier,sources,raw:JSON.stringify({
  personality:[{text:sources[0].text,kind:'fact',evidence:['card'],basis:'角色原设'}],
 })});
 const branch=seeded.branches[key],event={id:'later',source:'chat',time:when,observed:[]};
 const updated={...branch,events:[event],history:[{eventId:event.id,version:branch.version+1,applied:true}],
  state:{...branch.state,self:[{eventId:event.id,text:'现在我更愿意一起排练。',kind:'subjective'}]}};
 const hub={...seeded,branches:{...seeded.branches,[key]:updated}};
 const context=core.prepare(hub,scope,'排练',when,undefined,{settingSources:sources}).context;
 assert.equal(context.personality.core[0].origin,'setting-derived');
 assert.equal(context.self[0].origin,'experience-derived');
});

function activityBranch({status='active',speech='我正在排练',expectedEnd='2026-12-31T13:00:00Z'}={}){
 const branch=confirmedBranch();
 const event={id:'act',source:'chat',time:earlier,lifeUpdate:{activity:{action:'start',name:'排练'}},observed:[{actor:'role',text:speech}]};
 branch.events.push(event);
 branch.history.push({eventId:event.id,applied:true});
 branch.state.personalLife={activity:{id:'act:activity',name:'排练',status,startedAt:earlier,updatedAt:earlier,expectedEnd}};
 return branch;
}

test('exact author activity condition needs witnessed current activity in the valid window',()=>{
 const persona='# 排练时\n她把手机调成静音。\n# 平常\n她会开着消息提醒。';
 const ask=(branch,time=when,card=persona)=>conversationFocus(branch,'为什么把手机调成静音了',card,{},time).prompt;
 assert.match(ask(activityBranch()),/排练时.*手机调成静音/);
 assert.doesNotMatch(ask(activityBranch({status:'paused'})),/手机调成静音/);
 assert.doesNotMatch(ask(activityBranch({speech:'我等会儿去排练'})),/手机调成静音/);
 assert.doesNotMatch(ask(activityBranch({speech:'如果我正在排练的话'})),/手机调成静音/);
 assert.doesNotMatch(ask(activityBranch(), '2026-12-31T13:00:00Z'),/手机调成静音/);
 assert.doesNotMatch(ask(activityBranch({expectedEnd:null})),/手机调成静音/);
 const invalidated=activityBranch();
 invalidated.history[1].invalidated=when;
 assert.doesNotMatch(ask(invalidated),/手机调成静音/);
});

test('combine explicitly nested gates and retain all author text when recalling',()=>{
 const persona='# 确立恋爱关系后\n## 正在排练时\n她会发一张剧场的蓝色票根。';
 const query='你会发剧场的蓝色票根给我吗';
 assert.match(conversationFocus(activityBranch(),query,persona,{},when).prompt,/确立恋爱关系后.*排练时.*蓝色票根/);
 assert.doesNotMatch(conversationFocus(confirmedBranch(),query,persona,{},when).prompt,/蓝色票根/);
 const unmet=activityBranch();unmet.state.relationshipSnapshot={perceivedStage:'恋人'};
 assert.doesNotMatch(conversationFocus(unmet,query,persona,{},when).prompt,/蓝色票根/);
 const inline='确立恋爱关系后，如果已经同居，她会发一张剧场的蓝色票根。';
 assert.doesNotMatch(conversationFocus(activityBranch(),query,inline,{},when).prompt,/蓝色票根/);
});

function promptForSetting(card,query,stage,custom){
 const scope={roleId:'paired',maskId:'peer',branchId:'test'};
 const blank=core.enableForChat({},scope);
 const hub=stage?core.seedRelationship(blank,scope,{id:'start',time:earlier,stage,custom,values:{familiarity:20,trust:10,affection:5}}):blank;
 const prepared=core.prepare(hub,scope,query,when,undefined,{persona:card,rolePersona:card,liveReply:true,protocolVariant:'N3-v1'});
 const output=core.replyPrompt(prepared,{baseVariant:'N3-v1',persona:card},[],query);
 return output.stateBlock.split('\n【本轮认知上下文】')[0];
}

test('paired dialogue changes only the audience and retrieves the corresponding author-written behavior',()=>{
 const card='# 面对陌生人时\n遇到冷场，我习惯说个笑话应付过去。\n# 和亲近的朋友相处时\n遇到冷场，我习惯安静坐一会儿。\n# 在熟人面前\n遇到冷场，偷偷观察桌上的杯子。';
 const query='遇到冷场你会怎么做';
 const stranger=promptForSetting(card,query,'陌生人');
 const friend=promptForSetting(card,query,'亲近的朋友');
 assert.match(stranger,/面对陌生人时.*说个笑话/);
 assert.doesNotMatch(stranger,/安静坐|杯子/);
 assert.match(friend,/亲近的朋友相处时.*安静坐/);
 assert.doesNotMatch(friend,/说个笑话|杯子/);
 assert.doesNotMatch(promptForSetting(card,query,null),/笑话|安静坐|杯子/);
});

test('an exact author named relationship can be used without adding a general stage',()=>{
 const card='# 双方关系为「多年笔友」时\n遇到冷场，我会说个笑话。';
 const query='你遇到冷场会说笑话吗';
 assert.match(promptForSetting(card,query,'其他','多年笔友'),/多年笔友.*说个笑话/);
 assert.doesNotMatch(promptForSetting(card,query,'其他','新笔友'),/说个笑话/);
});

test('baseline and applicable contrasting trait can appear together with its original condition',()=>{
 const card='# 性格\n遇到冷场，我习惯沉默。\n# 和亲近的朋友相处时\n遇到冷场，我习惯说笑话。';
 const query='遇到冷场你有什么习惯';
 const active=promptForSetting(card,query,'亲近的朋友');
 assert.match(active,/习惯沉默/);
 assert.match(active,/亲近的朋友相处时.*习惯说笑话/);
 assert.doesNotMatch(promptForSetting(card,query,'普通朋友'),/习惯说笑话/);
});

test('an inline audience condition stays attached and unproven audience cannot be promoted',()=>{
 const card='在普通朋友面前，遇到冷场我会说个笑话。';
 const query='你遇到冷场会说笑话吗';
 assert.match(promptForSetting(card,query,'普通朋友'),/在普通朋友面前，遇到冷场我会说个笑话/);
 assert.doesNotMatch(promptForSetting(card,query,'陌生人'),/会说个笑话/);
});

function relationshipTimeline(stages){
 const events=stages.map(([stage,time],i)=>{
  const id='relation-'+i;
  const observed=[{actor:'mask',text:'我们确认是'+stage},{actor:'role',text:'嗯，确认是'+stage}];
  return {id,time,source:'chat',observed,relationshipSnapshot:{confirmed:{
   stage,time,eventId:id,origin:'turn',evidence:observed.map(row=>({actor:row.actor,eventId:id,quote:row.text})),
  }}};
 });
 return {events,history:events.map(e=>({eventId:e.id,applied:true})),state:{relationshipSnapshot:events.at(-1).relationshipSnapshot}};
}

test('elapsed relationship conditions obey the exact boundary and keep the original wording',()=>{
 const card='# 正式交往满七天后\n我会给你寄手写信。';
 const query='你会给我寄手写信吗';
 const branch=relationshipTimeline([['恋人','2026-12-24T12:00:00Z']]);
 assert.doesNotMatch(conversationFocus(branch,query,card,{},'2026-12-31T11:59:59Z').prompt,/我会给你寄手写信/);
 assert.match(conversationFocus(branch,query,card,{},when).prompt,/正式交往满七天后.*我会给你寄手写信/);
});

test('reaffirmation keeps the continuous span, but separation restarts it',()=>{
 const card='# 恋爱满1周后\n我会给你寄手写信。';
 const query='你会给我寄手写信吗';
 const start=['恋人','2026-12-22T12:00:00Z'],latest=['恋人','2026-12-30T12:00:00Z'];
 const continuous=relationshipTimeline([start,latest]);
 const resumed=relationshipTimeline([start,['已分开','2026-12-28T12:00:00Z'],latest]);
 assert.match(conversationFocus(continuous,query,card,{},when).prompt,/寄手写信/);
 assert.doesNotMatch(conversationFocus(resumed,query,card,{},when).prompt,/寄手写信/);
});

test('inline conjunction activates only when every condition is supported',()=>{
 const card='正式交往满7天后且排练时，我会寄一封蓝色手写信。';
 const query='你会寄蓝色手写信吗';
 const relationship=relationshipTimeline([['恋人','2026-12-20T12:00:00Z']]);
 const activity=activityBranch();
 const branch={
  events:[...relationship.events,activity.events[1]],history:[...relationship.history,activity.history[1]],
  state:{...relationship.state,personalLife:activity.state.personalLife},
 };
 assert.match(conversationFocus(branch,query,card,{},when).prompt,/正式交往满7天后且排练时，我会寄一封蓝色手写信/);
 assert.doesNotMatch(conversationFocus(relationship,query,card,{},when).prompt,/蓝色手写信/);
 const unknown=card.replace('且排练时','且同居后');
 assert.doesNotMatch(conversationFocus(branch,query,unknown,{},when).prompt,/蓝色手写信/);
});

test('casual wording can express a relationship gate without changing the original',()=>{
 const card='真成了恋人以后，我就会给对方留一张蓝色票根。';
 const branch=confirmedBranch();
 const query='你会给我留蓝色票根吗';
 assert.match(conversationFocus(branch,query,card,{},when).prompt,/真成了恋人以后，我就会给对方留一张蓝色票根/);
 assert.doesNotMatch(conversationFocus({...branch,state:{}},query,card,{},when).prompt,/蓝色票根/);
});

test('ongoing activity wording can be verified while an onset or vague condition stays pending',()=>{
 const query='你会把手机调成静音吗';
 const active=activityBranch();
 const card='只要我还在排练，我就把手机调成静音。';
 assert.match(conversationFocus(active,query,card,{},when).prompt,/只要我还在排练，我就把手机调成静音/);
 assert.doesNotMatch(conversationFocus(activityBranch({status:'paused'}),query,card,{},when).prompt,/手机调成静音/);
 for(const line of ['她一开始排练就把手机调成静音。','她一忙起来就把手机调成静音。','每逢下雨我就把手机调成静音。']){
  const index=buildPersonaIndex({persona:'# 性格\n'+line});
  assert.equal(index.entries[0].kind,'conditional');
  assert.doesNotMatch(conversationFocus(active,query,line,{},when).prompt,/手机调成静音/);
 }
});

test('a limitation written as a heading still governs the previous trait',()=>{
 const card='# 性格\n她习惯给对方留一张蓝色票根。\n前提：\n对方必须先主动提起。';
 const listing=buildPersonaIndex({persona:card});
 assert.equal(listing.entries[0].kind,'conditional');
 assert.ok(listing.entries[0].conditions.includes('前提：'));
 assert.doesNotMatch(conversationFocus(confirmedBranch(),'会给我留蓝色票根吗',card,{},when).prompt,/她习惯给对方留/);
});

test('N3 retrieves an authored implicit situation only as unverified with the matching current quote',()=>{
 const card='她平时看起来很好说话，一旦对方替她拿主意就会疏远。';
 const branch={events:[],history:[]};
 const query='我已经替你拿主意了，直接选了周五。';
 const result=conversationFocus(branch,query,card,{},when,{includeUnverified:true});
 const facts=JSON.parse(result.prompt.split('\n').at(-1));
 assert.equal(facts.相关人设原句仍须满足原文条件,undefined);
 assert.deepEqual(facts.possiblePersonaContext,{
  sourceQuote:card,triggerQuote:'对方替她拿主意',
  currentQuote:query,status:'unverified',
 });
 const assembly=promptForSetting(card,query,null);
 assert.match(assembly,/"possiblePersonaContext".*"status":"unverified"/);
 assert.doesNotMatch(conversationFocus(branch,query,card,{},when).prompt,/possiblePersonaContext/);
});

test('a vague cue stays out when speech is unrelated, negated, hypothetical, or a question',()=>{
 const card='她平时看起来很好说话，一旦对方替她拿主意就会疏远。';
 for(const query of ['周五见吧。','我不会替你拿主意。','你替我拿主意了。','如果他们替你拿主意，你会生气吗？','你希望我替你拿主意吗？','你晚安，以后我替你拿主意。']){
  assert.doesNotMatch(promptForSetting(card,query,null),/possiblePersonaContext/);
 }
});

test('missing proof for a known relationship gate does not fall back to an unverified suggestion',()=>{
 const card='一旦正式交往，我会主动给你寄手写信。';
 assert.doesNotMatch(promptForSetting(card,'你现在就要寄手写信了吗',null),/possiblePersonaContext|我会主动给你/);
});
