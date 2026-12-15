import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {CognitiveCore as C} from './cognitive-core.mjs';
import {behaviorMessages,behaviorInstruction,parseBehaviorFeedback} from './cognitive-behavior.mjs';
import {recordMotivationIntentions} from './cognitive-continuity.mjs';
const lab=fs.readFileSync(new URL('./lab.html',import.meta.url),'utf8');
const source=lab.slice(lab.indexOf('const naturalPromptIdentity='),lab.indexOf('function naturalExperimentPanel'));
const n2=vm.runInNewContext(source+'\nnaturalPromptV2');
assert.equal(createHash('sha256').update(n2).digest('hex'),'b95748d3e32ca5d09dcbe8d1ade53130818a1f123acd9432607a522974dd485f');
const identity=vm.runInNewContext(source+'\nnaturalPromptIdentity');
const conversation=vm.runInNewContext(source+'\nnaturalPromptConversation');
assert.equal(createHash('sha256').update(identity).digest('hex'),'29d6c541d3a549d88faaa287f54454e071da4e2c587cff48deac4613aaf595be');
assert.equal(createHash('sha256').update(conversation).digest('hex'),'641b8a860751d96ca2a78e02cd2b70aba775e0f02ba97fce4c1493f9701301ad');
assert.match(conversation,/消息的长度由你本身的说话习惯决定/);
assert.match(conversation,/禁止将其理解为真实发生的行为/);
assert.doesNotMatch(conversation,/No two bubbles|count must vary/);
const body=lab.slice(lab.indexOf('function beHistoryBeforePending('),lab.indexOf('function historyAfterReplies('))+lab.split('\n').find(l=>l.startsWith('function buildChatInput('));
let cognition=false;
const engine={...C,view:()=>({enabled:cognition}),contextBudget:()=>({summaryCount:4,summaryChars:1000}),budgetChatHistory:rows=>({recent:rows,older:[],stats:{}})};
const world={__beCognitive:{CognitiveCore:engine},__beDesktop:{orderedWorldBookEntries:()=>[],worldBookContext:()=>({before:'世界书前置',after:'世界书后置'})},__beMemorySummary:{selectSummaries:()=>[]}};
const no=()=>false,empty=()=>'',history=[{role:'user',content:'近况如何'}];
const box={
 window:world,db:{sharedWorldBook:[],cognitiveHub:null},basePrompt:'旧气泡格式',
 beSharedOfflineRows:()=>[],memoryWindow:()=>({recentHistory:history,summaries:[]}),publicChatIdentity:empty,relationInput:()=>null,relationSnapshot:()=>null,chatPersonaContext:c=>c.prompt,chatModelHistory:h=>h,beCognitiveScope:()=>({roleId:'r'}),dynamicsEnabled:no,languageEnabled:no,
 unansweredBubbles:()=>[],chatMessageModelContent:r=>r.content,languageOriginal:empty,languageProfile:()=>null,beOnlineExperienceContext:empty,beCurrentVisitState:()=>null,memoryContext:()=> '【长期记忆】原有信息',timeContext:()=> '【时间】当前时间',formalSubjectMessages:m=>m,styleLabAppend:(m,s)=>m.map((r,i)=>i===0?{...r,content:r.content+'\n\n'+s}:r),chatVoiceInstructions:()=> '【输出】JSON'
};
const build=vm.runInNewContext(source+'\n'+body+'\nbuildChatInput',box);
for(const replyLanguageMode of ['natural','legacy']){
 for(const promptLayout of ['layered-v1','single-v1']){
  for(cognition of [true,false]){
   const res=build({prompt:'人物卡内容',timeEnabled:false,formalLanguageMode:replyLanguageMode,formalPromptLayout:promptLayout},{},'近况如何',new Date(),1,'off',false,{}, {enabled:false},false,false,false,'off',history,null);
   assert.ok(res.messages[0].content.startsWith(n2+'\n\n'));
   assert.ok(res.messages[0].content.includes('人物卡内容'));
   assert.equal(res.replyCoverage.baseVariant,'N2-cn-v1');
   const final=C.finalizeReplyLayout(res.messages,res.replyCoverage,cognition?'【认知上下文】资料':'','');
   const joined=final.map(x=>x.content).join('\n');
   assert.equal(joined.split(n2).length,2);
   assert.doesNotMatch(joined,/【角色语言】|【N2 · 角色表达】/);
   assert.ok(joined.includes('【长期记忆】原有信息'));
   assert.ok(joined.includes('【时间】当前时间'));
   assert.ok(joined.includes('近况如何'));
  }
 }
}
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
assert.match(lab,/api\.behaviorMessages\(prepared\.context,msg,recent,\{advisoryOnly:true\}\)/);
console.log('PASS: exact revised Chinese N2 in all eight online assembly combinations; no style replacement; non-directive evidence and state analysis');
