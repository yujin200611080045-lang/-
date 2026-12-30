import {readPhoneSource,inspectorSource} from './phone-core-source-fixture.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {CognitiveCore as C} from './cognitive-core.mjs';
import * as desktop from './phone-desktop.mjs';
import {behaviorMessages,behaviorInstruction,parseBehaviorFeedback} from './cognitive-behavior.mjs';
import {recordMotivationIntentions} from './cognitive-continuity.mjs';
const lab=readPhoneSource();
const start=lab.indexOf('const onlinePresetEntries='),end=lab.indexOf('function formalChatConfig(',start);
assert.ok(start>=0&&end>start);
const source=lab.slice(start,end);
const renderPreset=vm.runInNewContext(source+'\nrenderOnlinePreset');
const conversation=renderPreset({name:'甲'},{name:'乙'});
assert.match(conversation,/你是 甲，正在与 乙 进行线上交流/);
assert.match(conversation,/长度和气泡数量随内容变化/);
assert.match(conversation,/不理解为实际发生的行为/);
assert.match(conversation,/自己的知识、经历、兴趣和未尽思绪影响注意力/);
assert.doesNotMatch(conversation,/\{\{(?:char|user)\}\}/);
assert.doesNotMatch(conversation,/你必须结合自己的身份资料，适当分享|尽可能多地表达自己的感受/);
assert.doesNotMatch(conversation,/No two bubbles|count must vary/);
const body=lab.slice(lab.indexOf('function beVoiceEndingCue('),lab.indexOf('function chatVoiceInstructions('))+lab.slice(lab.indexOf('function beHistoryBeforePending('),lab.indexOf('function chatModelHistory('))+lab.split('\n').find(l=>l.startsWith('function buildChatInput('));
let cognition=false;
const engine={...C,view:()=>({enabled:cognition}),contextBudget:()=>({summaryCount:4,summaryChars:1000}),budgetChatHistory:rows=>({recent:rows,older:[],stats:{}})};
const world={__beCognitive:{CognitiveCore:engine},__beDesktop:desktop,__beMemorySummary:{hybridHistory:()=>({recent:history,older:[],summaries:[],recentStart:0,stats:{}})}};
const no=()=>false,empty=()=>'',history=[{role:'user',content:'近况如何'}];
const box={
 window:world,pair:()=> 'scope',db:{sharedWorldBook:[],cognitiveHub:null,cards:[],masks:[]},basePrompt:'旧气泡格式',
 beSharedOfflineRows:()=>[],memoryWindow:()=>({recentHistory:history,summaries:[]}),publicChatIdentity:empty,bePersonaPeerIdentity:empty,beCreativeMemory:()=>[],relationInput:()=>null,relationSnapshot:()=>null,chatPersonaContext:c=>c.prompt,chatModelHistory:h=>h,beCognitiveScope:()=>({roleId:'r'}),dynamicsEnabled:no,languageEnabled:no,
 unansweredBubbles:()=>[],chatMessageModelContent:r=>r.content,languageOriginal:c=>c.languageExamples??'',languageProfile:()=>null,beOnlineExperienceContext:empty,beCurrentVisitState:()=>null,memoryContext:()=> '【长期记忆】原有信息',timeContext:()=> '【时间】当前时间',formalSubjectMessages:m=>m,styleLabAppend:(m,s)=>m.map((r,i)=>i===0?{...r,content:r.content+'\n\n'+s}:r),chatVoiceInstructions:()=> '【输出】JSON'
};
const build=vm.runInNewContext(source+'\n'+body+'\nbuildChatInput',box);
const formal=vm.runInNewContext(lab.slice(lab.indexOf('function formalChatConfig('),lab.indexOf('function recentChatVoices('))+'\nformalChatConfig',{relationData:()=>({enabled:false}),diaConfig:c=>c.dia});
const persona='起始身份、性格和经历\n'+('完整独立生活设定\n'.repeat(3500))+'末尾语言要求：只在熟人面前说方言。\n例句：晓得了';
const language='第一组规则：不使用句末句号\n例句：嗯，晓得了\n\n'+('保留原始段落和例句\n'.repeat(2200))+'\n末尾规则：生气时不用感叹号\n例句：随你';
assert.ok(persona.length>30000&&language.length>3000);
const guardedSource=lab.slice(lab.indexOf('function beFormalReplyPayload('),lab.indexOf('async function beLogCognitiveFailure('));
const requestBodySource=lab.slice(lab.indexOf('function styleLabRequestBody('),lab.indexOf('function styleLabUsage('));
const sent=[];
const guarded=vm.runInNewContext(inspectorSource(lab)+guardedSource+'\n'+requestBodySource+'\nbeGuardedChatRequest',{
 ...box,
 window:{...world,__beChatRepeat:{generateSingleChatReply:async({generate})=>generate('避免重复回复')}},
 beSearchRoleRule:empty,beChatVisionEvidence:async()=>'',beAttachStickerImages:messages=>messages,beSearchAvailable:no,beCreativeFactsPrompt:empty,beSearchQuery:empty,beFreshSearchClaim:no,
 request:async(p,messages)=>{sent.push(JSON.parse(JSON.stringify(messages)));return '{}';},beOnlineMemoryTraces:new Map(),
});
const requestBody=vm.runInNewContext(requestBodySource+'\nstyleLabRequestBody');

for(const replyLanguageMode of ['natural','legacy']){
 for(const promptLayout of ['layered-v1','single-v1']){
  for(cognition of [true,false]){
   const c=formal({id:'long-role',name:'长人设角色',prompt:persona,languageExamples:language,timeEnabled:false,replyLanguageMode,promptLayout,personaMode:'network'}).c;
   assert.equal(c.personaMode,'original');
   const res=build(c,{},'近况如何',new Date(),history,null);
   const n2=box.renderOnlinePreset(c,{},{formalN2:true,current:'近况如何'});
   assert.ok(res.messages[0].content.startsWith('【当前回复身份】'));
   assert.ok(res.messages[0].content.indexOf(persona)<res.messages[0].content.indexOf(n2));
   assert.ok(res.messages[0].content.includes('【辅助演绎规则 · 不替代原始人设】'));
   assert.ok(res.messages[0].content.includes('【完整角色人设】\n'+persona));
   assert.equal(res.replyCoverage.baseVariant,'N2-cn-v1');
   assert.ok(!res.messages[0].content.includes(C.naturalBubblePrompt));
   const final=C.finalizeReplyLayout(res.messages,res.replyCoverage,cognition?'【认知上下文】资料':'','');
   const joined=final.map(x=>x.content).join('\n');
   assert.equal(joined.split(n2).length,2);
   assert.doesNotMatch(joined,/【角色语言】|【N2 · 角色表达】/);
   assert.ok(joined.includes('【长期记忆】原有信息'));
   assert.ok(joined.includes('【时间】当前时间'));
   assert.ok(joined.includes('近况如何'));
   assert.equal(joined.split(persona).length,2);
   assert.equal(joined.split(language).length,2);
   assert.match(joined,/完整阅读并理解全部原始角色人设及补充资料/);
    assert.doesNotMatch(joined,/当前有效世界书及补充资料|不按存放位置区分重要程度/);
   assert.match(joined,/专属语言设定优先于通用表达风格/);
   assert.doesNotMatch(joined,/（节选）/);
   // Exercise the actual final outgoing-request path, with exactly one API invocation.
   await guarded({model:'mock'},{messages:res.messages,replyCoverage:res.replyCoverage,cognitiveState:cognition?'【认知上下文】资料':'',behavior:'',unpack:x=>x},1,null,{},history,'近况如何');
   assert.equal(sent.length,1);
   for(const payload of sent.splice(0)){
    const body=requestBody({model:'mock'},payload);
    assert.equal(body.messages.filter(m=>m.role==='system').length,promptLayout==='layered-v1'?2:1);
    assert.equal(body.messages.at(-1).role,promptLayout==='layered-v1'?'system':'user');
    const systems=body.messages.filter(m=>m.role==='system').map(m=>m.content).join('\n');
    assert.equal(systems.split(persona).length,2);
    assert.equal(systems.split(language).length,2);
    assert.equal(systems.split(C.naturalBubblePrompt).length,2);
    assert.ok(systems.endsWith(C.naturalBubblePrompt));
    assert.match(systems,/仅约束正式 JSON 的 reply 字符串/);
    assert.match(systems,/普通语言例句与历史聊天仅供参考，不能单独作为覆盖依据/);
    if(promptLayout==='layered-v1')assert.ok(!body.messages[0].content.includes(C.naturalBubblePrompt));
    assert.doesNotMatch(systems,/每轮必填|发送前核对/);
   }
   // Rebuild using the current card during a manual reroll, not stale historical role settings.
   const updated={...c,languageExamples:language+'\n更新后的最新规则：不使用反问。'};
   const rerolled=build(updated,{},'近况如何',new Date(),history,null);
   assert.ok(C.finalizeReplyLayout(rerolled.messages,rerolled.replyCoverage).some(m=>m.content.includes(updated.languageExamples)));

  }
 }
}
// Real assembly + transport with two distinct characters, opposite language habits,
// long raw source, and an interleaved pair of final API calls.
const roleA=formal({id:'a',timeEnabled:false,name:'甲角色',prompt:'甲角色原始人设：只用短句。\n末尾独有设定 A_MARK',languageExamples:'A_STYLE：绝不使用句号。\n例：知道啦',promptLayout:'layered-v1'}).c;
const roleB=formal({id:'b',timeEnabled:false,name:'乙角色',prompt:'乙角色原始人设：用正式称呼。\n末尾独有设定 B_MARK',languageExamples:'B_STYLE：保留句号与逗号。\n例：好的，我知道了。',promptLayout:'single-v1'}).c;
const sharedMask={id:'m'};
const entry=(title,body,position='after',keywords='',scope='role')=>({title,body,position,keywords,scope,enabled:true});
const worldA='A_WORLD：每次回复都不用句号。\n例句：行吧';
const worldB='B_WORLD：保持完整标点。\n例句：嗯，好的。';
roleA.worldBook=[entry('甲语言',worldA,'before'),entry('甲生活','A_PRIVATE')];
roleB.worldBook=[entry('乙语言',worldB),entry('乙活动','B_PRIVATE','before'),entry('条件','B_MATCH','after','想你'),entry('不触发','B_UNMATCHED','after','雪山')];
box.db.sharedWorldBook=[entry('背景','GLOBAL_WORLD','before','','global')];

const prepareRole=c=>build(c,sharedMask,'想你了啊',new Date(),[{role:'user',content:'想你了啊'}],null);
const ia=prepareRole(roleA),ib=prepareRole(roleB),metricsA={},metricsB={};
const cogFor=(c,parts)=>({scope:{roleId:c.id,maskId:'m',branchId:JSON.stringify([c.id,'m'])},messages:parts.messages,replyCoverage:parts.replyCoverage,cognitiveState:'当前认知参考',behavior:'当前行为参考',unpack:x=>x});
const ca=cogFor(roleA,ia),cb=cogFor(roleB,ib);
await Promise.all([guarded({model:'model-a'},ca,1,null,metricsA,history,'想你了啊'),guarded({model:'model-b'},cb,2,null,metricsB,history,'想你了啊')]);
assert.equal(sent.length,2);
for(const payload of sent.splice(0)){
 const system=payload[0].content,isA=system.includes('A_MARK'),own=isA?roleA:roleB,other=isA?roleB:roleA;
 assert.equal(payload.filter(r=>r.role==='system').length,isA?2:1);
 assert.ok(system.includes(own.prompt));assert.ok(system.includes(own.languageExamples));
 assert.ok(system.includes('你是「'+own.name+'」'));
 assert.ok(!system.includes(other.prompt));assert.ok(!system.includes(other.languageExamples));
 assert.ok(system.includes(isA?worldA:worldB));assert.ok(!system.includes(isA?worldB:worldA));
 assert.ok(system.includes('GLOBAL_WORLD'));assert.ok(!system.includes(isA?'B_PRIVATE':'A_PRIVATE'));
 assert.equal(system.includes('B_MATCH'),!isA);assert.ok(!system.includes('B_UNMATCHED'));
 assert.equal(system.split(isA?worldA:worldB).length,2);
 assert.ok(system.indexOf(isA?worldA:worldB)!==-1);
 assert.equal(payload.at(-1).role,isA?'system':'user');
}
assert.equal(metricsA.promptLayout.roleSource.roleId,'a');
assert.equal(metricsB.promptLayout.roleSource.roleId,'b');
assert.equal(metricsB.promptLayout.roleSource.model,'model-b');
assert.equal(metricsB.promptLayout.roleSource.languageChars,roleB.languageExamples.length);
assert.equal(metricsA.promptLayout.roleSource.worldBookCount,3);
assert.equal(metricsB.promptLayout.roleSource.worldBookCount,4);
assert.ok(ia.messages[0].content.indexOf(worldA)<ia.messages[0].content.indexOf(roleA.prompt));
assert.ok(ib.messages[0].content.indexOf(worldB)>ib.messages[0].content.indexOf(roleB.prompt));
const worldOnly={...roleB,languageExamples:''};
const worldOnlyInput=prepareRole(worldOnly);
assert.ok(worldOnlyInput.messages[0].content.includes(worldB));
assert.match(worldOnlyInput.messages[0].content,/【角色人设与补充资料的理解与表达】/);
assert.doesNotMatch(worldOnlyInput.messages[0].content,/当前有效世界书及补充资料|不按存放位置区分重要程度|它们共同构成你的身份/);
const independentEntry=entry('独立交互规则','独立规则：本条仅规定交互方式，不属于角色身份。','after');
const independentInput=prepareRole({...roleB,worldBook:[independentEntry]});
assert.ok(independentInput.messages[0].content.includes(independentEntry.body));
assert.ok(independentInput.messages[0].content.indexOf(independentEntry.body)>independentInput.messages[0].content.indexOf(roleB.prompt));
assert.equal(independentInput.messages[0].content.split(independentEntry.body).length,2);
await assert.rejects(guarded({model:'model-b'},{...cb,messages:cb.messages.map(r=>({...r,content:r.content.replace(worldB,'丢失世界书')}))},1,null,{},history,'想你了啊'),/资料不完整/);
await assert.rejects(guarded({model:'model-b'},{...cb,scope:ca.scope},1,null,{},history,'想你了啊'),/会话与角色资料不匹配/);
await assert.rejects(guarded({model:'model-b'},{...cb,messages:cb.messages.map(r=>({...r,content:r.content.replace(roleB.languageExamples,'丢失')}))},1,null,{},history,'想你了啊'),/资料不完整/);
assert.equal(sent.length,0);
// Ordinary send and manual reroll both rebuild and route through the same final request path.
const rerollPath=lab.slice(lab.indexOf('async function rerollChatReply('),lab.indexOf('async function rerollChatReply(')+4500);
assert.match(rerollPath,/formalChatConfig\(source\)/);
assert.match(rerollPath,/buildChatInput\(c,m,/);
assert.match(rerollPath,/beGuardedChatRequest\(/);
assert.match(lab,/const \{messages,relSnap,replyCoverage\}=buildChatInput\(c,m,msg/);
// Autonomous private chat shares the same source material without changing send/wait scheduling.
const initiativeSource=lab.slice(lab.indexOf('window.__beInitiative={'),lab.indexOf('function beRoleMessageSettings()'));
const initiativeCard={id:'r',name:'角色',prompt:persona,languageExamples:language,personaMode:'network',worldBook:[entry('语言',worldA)]};
const initiativeMask={id:'m'};
const initiativeScope={roleId:'r',maskId:'m',branchId:'r/m'};
const proactiveRequests=[];
const initiativeWindow={
 __beCognitive:{CognitiveCore:{...C,view:()=>({enabled:true}),prepare:()=>({context:{}}),prepareApp:()=>({context:{}})}},
 __beDesktop:world.__beDesktop,
 __beCoupleMeals:{mealCognitiveContext:()=>({})},__beLinkedAccounts:{linkedState:()=>null},
};
vm.runInNewContext(initiativeSource,{beRoleCreativeEnabled:()=>false,
 onlinePresetEntries:[{id:'natural-life-sharing'}],beOnlinePresetEnabled:(e,c,m)=>{assert.equal(e.id,'natural-life-sharing');assert.equal(c.id,'r');assert.equal(m.id,'m');return true;},
 window:initiativeWindow,db:{cards:[initiativeCard],masks:[initiativeMask],sharedWorldBook:box.db.sharedWorldBook},beCognitiveScope:()=>initiativeScope,beCognitivePreset:()=>({url:'https://example.invalid',model:'mock'}),
 historyFor:()=>[],view:'home',beChatJobs:new Map(),beChatSending:new Set(),beHasUnansweredBubble:no,chatModelHistory:r=>r,beRoleClock:()=>null,beCognitiveMaterials:()=>({}),beOnlineExperienceContext:empty,
 chatPersonaContext:c=>{assert.equal(c.personaMode,'original');return c.prompt;},languageOriginal:c=>c.languageExamples,publicChatIdentity:empty,timeContext:empty,
 beLinkedRolePrompt:empty,beCommissionDelivery:empty,coupleState:()=>null,beCognitiveExperiment:()=>1,beAutonomousSearchRequest:async(p,c,scope,messages)=>{proactiveRequests.push(messages);return '{"action":"wait","nextMinutes":60}';},
});
const initiative=initiativeWindow.__beInitiative.prepare('r','m');
assert.equal(await initiative.request(), '{"action":"wait","nextMinutes":60}');
assert.ok(proactiveRequests[0][0].content.includes(persona));
assert.ok(proactiveRequests[0][0].content.includes(worldA));
assert.ok(proactiveRequests[0][0].content.includes('GLOBAL_WORLD'));
assert.ok(!proactiveRequests[0][0].content.includes(worldB));
assert.equal(JSON.parse(proactiveRequests[0][1].content).persona,undefined);
assert.ok(proactiveRequests[0][0].content.includes(language));
assert.doesNotMatch(proactiveRequests[0][0].content,/当前有效世界书及补充资料|不按存放位置区分重要程度/);
assert.match(proactiveRequests[0][0].content,/下次考虑不等于一定发消息/);
const ctx={clock:{roleLocal:{}},motivation:[{label:'好奇'}]};
const advisory=behaviorMessages(ctx,'你好',[],{advisoryOnly:true})[0].content;
assert.match(advisory,/不制定行动计划/);
assert.doesNotMatch(advisory,/判断自己的活动是否该继续/);
const planned={status:'planned',advisoryOnly:true,action:'wait',intention:'强制意图测试',strategy:'强制策略测试',tension:'指定行为测试',situation:{interpretation:'可能是问候'},provisional:{emotion:[],motivation:[]},evidenceIds:['known'],recalledExperiences:[{id:'known',text:'此前经历'}],motivationLabels:['好奇']};
const prompt=behaviorInstruction(planned);
assert.match(prompt,/不是台词、策略或行动指令/);
assert.match(prompt,/此前经历/);
assert.doesNotMatch(prompt,/强制意图测试|强制策略测试|指定行为测试|"action"|"strategy"|"intention"/);
assert.deepEqual(recordMotivationIntentions([],{id:'1',behaviorDecision:planned,observed:[{actor:'role',text:'你好'}]}),[]);
assert.deepEqual(parseBehaviorFeedback([{sourceEventId:'1',assessment:'aligned',observation:'符合',quote:'你好'}],[{id:'1',behaviorDecision:planned,observed:[{actor:'role',text:'你好'}]}]),[]);
assert.doesNotMatch(lab.slice(lab.indexOf('async function beCognitiveChat('),lab.indexOf('function beFormalReplyPayload(')),/await request\(/);
console.log('PASS: current N2 in all eight input compatibility combinations; full persona and ordered language across both formats, layouts and cognitive states; single final request; latest language on rebuild');

// Lightweight advisory routing: never bypass complex, historical or unresolved input.
for(const q of ['早安','哈哈哈','嗯','hello'])assert.equal(C.skipAdvisoryForChat(q,C.contextBudget(q),{}),true);
for(const q of ['你还记得吗','我不愿意','刚才是在开玩笑','我很难过'])assert.equal(C.skipAdvisoryForChat(q,C.contextBudget(q),{}),false);
assert.equal(C.skipAdvisoryForChat('早安',C.contextBudget('早安'),{memory:[{}]}),false);
assert.equal(C.skipAdvisoryForChat('早安',C.contextBudget('早安'),{unresolved:[{}]}),false);
assert.equal(C.skipAdvisoryForChat('早安',C.contextBudget('早安'),{explicitSignals:[{kind:'boundary'}]}),false);
assert.doesNotMatch(lab,/budgetProfile=modern\?window\.__beCognitive/);

// The player-authored bubble instructions must be preserved verbatim.
assert.match(C.naturalBubblePrompt,/每行对应一个实际发送的气泡/);
assert.match(C.naturalBubblePrompt,/单句或多句/);
assert.match(C.naturalBubblePrompt,/不强制口语化或碎片化/);
assert.doesNotMatch(C.naturalBubblePrompt,/只允许存在没有标点连接的一个句子|省略号出现时只能使用一半/);

// Optional preset must not leak across roles or masks and must leave default prompt identical.
{
 const base=renderPreset({id:'r',name:'角色'},{id:'m',name:'用户'});
 const off=renderPreset({id:'r',name:'角色'},{id:'m',name:'用户',chatStrongPersonaFidelity:{r:false}});
 const on=renderPreset({id:'r',name:'角色'},{id:'m',name:'用户',chatStrongPersonaFidelity:{r:true}});
 assert.equal(off,base);assert.equal(on.split('【情绪浓度强化】').length,2);assert.equal(on.replace(/【情绪浓度强化】\n[^\n]+\n\n/,''),base);
 assert.match(on,/保持人设支持的情绪浓度/);
 assert.equal(renderPreset({id:'r',name:'角色'},{id:'m2',name:'用户',chatStrongPersonaFidelity:{other:true}}),base);
 assert.match(lab,/beSaveUserValue\(m,'chatStrongPersonaFidelity'/);
}

// Stage-conditioned persona must precede auxiliary instructions in the real transport.
const stagePersona='情感发展阶段：\n初识：刚加好友，礼貌，称呼姓名。\n好感期：害羞，期待回复但不自知。\n热恋期：主动亲密，称呼宝宝。';
for(const promptLayout of ['layered-v1','single-v1']){
 const role=formal({id:'stage',name:'阶段角色',prompt:stagePersona,timeEnabled:false,promptLayout}).c;
 const parts=prepareRole(role),metrics={};
 await guarded({model:'mock'},cogFor(role,parts),1,null,metrics,history,'你好');
 const outgoing=sent.pop(),systems=outgoing.filter(r=>r.role==='system').map(r=>r.content).join('\n');
 assert.equal(systems.split(stagePersona).length,2);
 assert.ok(systems.indexOf(stagePersona)<systems.indexOf('【辅助演绎规则 · 不替代原始人设】'));
 assert.match(systems,/尚未成立的阶段不得借专项强化提前激活/);
 assert.match(systems,/依据原文定义及实际相处证据判断当前适用阶段/);
 assert.match(systems,/数值、辅助案例和旧回复不能提前激活后期设定/);
 assert.equal(metrics.promptLayout.roleSource.personaFirst,true);
}

// Same utterances across three distinct identities and the two production layouts.
{
 const roles=['钢琴学生，刚认识对方，表达拘谨。','摄影师，和对方是多年朋友，喜欢开玩笑。','陶艺师，话少，有不同意见会直接说。'];
 const previous=history.slice();
 const scope={roleId:'r',maskId:'m',branchId:'pair'},hub=C.enable(null,scope,true);
 cognition=true;
 for(const promptLayout of ['single-v1','layered-v1'])for(const prompt of roles)for(const msg of ['喵喵喵','你想选哪个','我先去忙了']){
  history.splice(0,history.length,{role:'user',content:msg});
  const c=formal({id:'r',name:'甲',prompt,timeEnabled:false,promptLayout,personaMode:'original'}).c;
  const now=new Date(),res=build(c,{},msg,now,history,null),cov=res.replyCoverage;
  const prepared=C.prepare(hub,scope,msg,now.toISOString(),1,{liveReply:true});
  const projected=C.replyPrompt(prepared,cov);
  const layered=promptLayout==='layered-v1';
  const joined=box.styleLabAppend(res.messages,layered?projected.protocolBlock:projected.instruction);
  const rows=C.finalizeReplyLayout(joined,cov,layered?projected.stateBlock:'','',prepared.context);
  const sys=rows.filter(r=>r.role==='system').map(r=>r.content).join('\n');
  assert.equal(sys.split('区分感情强度、实际了解、探索意愿与关系投入。').length,2);
  assert.equal(sys.split(prompt).length,2);
  for(const other of roles)if(other!==prompt)assert.ok(!sys.includes(other));
  assert.ok(rows.some(r=>r.role==='user'&&r.content===msg));
  assert.match(sys,/正式 N2 JSON 首字段 appraisal/);
  assert.doesNotMatch(sys,/selfDevelopment 中萌芽/);
  prepared.context.selfDevelopment=[{topic:'测试倾向'}];
  assert.match(C.replyPrompt(prepared,cov).protocolBlock,/selfDevelopment 中萌芽/);
  assert.match(C.replyPrompt(prepared,{...cov,relationshipScopeIncluded:false}).protocolBlock,/区分感情强度、实际了解/);
 }
 history.splice(0,history.length,...previous);
}
