import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as api from './phone-offline.mjs';
const src=fs.readFileSync(new URL('./phone-core-legacy.js',import.meta.url),'utf8');
function part(start,end){const i=src.indexOf(start),j=src.indexOf(end,i);assert.ok(i>=0&&j>i);return src.slice(i,j)}
const traits=Function(part('const onlinePresetEntries=','const beTraitCompactConfig=')+part('function beOfflineTraitNotes','function beOfflineBuildPrompt')+';return beOfflineTraitNotes')();
const mask={onlinePresetSwitches:{x:{'gentle-daddy':true,'insecure-self':true}},chatStrongPersonaFidelity:{x:true}};
const notes=traits({id:'x'},mask);
assert.match(notes,/先承担/);assert.match(notes,/低估自己/);assert.match(notes,/价值排序/);
assert.equal(traits({id:'y'},mask),'');
const user={role:'user',id:'start',content:'点头。'};
const assistant={role:'assistant',id:'old',content:'他合上书。',sceneState:{current:'在藏书室',pending:['归还蓝色信封']}};
const messages=[user,assistant,{...user,id:'second'}];
for(const history of [[user],messages]){
 const system=api.offlinePrompt({messages:history})[0].content;
 assert.equal(system.split('【亲密场景的节奏】').length,2);
 assert.match(system,/日常相处不主动套用/);
 assert.match(system,/原设写明的偏好、边界和主动方式在亲密情境中照样生效/);
 assert.match(system,/若换个角色依然原样成立，重写这处反应或决定/);
 assert.match(system,/需要用户回应就停在这里/);
 assert.doesNotMatch(system,/重复过程略写/);
}
const world=api.offlineWorldRows(messages);
assert.match(world.at(-1).content,/藏书室.*\n归还蓝色信封/);
assert.equal(messages.at(-1).content,user.content);
const preset={...api.offlineBuiltinPresets().at(-1),examplesEnabled:true};
const prompt=(messages,reroll=false)=>api.offlinePrompt({messages,preset,reroll,traitNotes:notes,commitCognition:true})[0].content;
const excerpt=t=>t.split('【文体例文')[1].split('—— 例文结束')[0];
assert.equal(excerpt(prompt([user])),excerpt(prompt(messages,true)));
assert.match(prompt(messages),/低估自己/);
const body='他把她揉进骨血。';
const state={current:'在书房',perceptions:[{source:'body',kind:'self',quote:body}],cognition:{appraisal:'',event_update:{importance:5,closed:true}}};
const raw='标题：短篇\n题头：冬天\n正文：'+body+'\n场景状态：\n'+JSON.stringify(state);
const parsed=api.offlineLocalResult(raw,api.DEFAULT_OFFLINE_RANGE,'stop',{commitCognition:true});
assert.equal(parsed.content,body);assert.equal(parsed.sceneState.current,state.current);
assert.deepEqual(parsed.cognitiveDelta,state.cognition);
assert.equal(api.offlineQualityCheck(parsed,[]).repair.length,1);
assert.throws(()=>api.offlineLocalResult('只有正文',api.DEFAULT_OFFLINE_RANGE,'stop'));
const recovered=api.offlineLocalResult('正文：'+body+'\n场景状态：\n'+JSON.stringify(state),api.DEFAULT_OFFLINE_RANGE,'stop');
assert.equal(recovered.content,body);
assert.equal(recovered.sceneState.current,state.current);
assert.deepEqual(recovered.formatOmissions,['标题','题头']);
assert.match(api.offlineLengthNote(recovered),/模型漏写标题、题头/);
assert.throws(()=>api.offlineLocalResult('正文：'+body,api.DEFAULT_OFFLINE_RANGE,'content_filter'));
assert.throws(()=>api.offlineLocalResult('标题：短篇\n正文：',api.DEFAULT_OFFLINE_RANGE,'stop'));

for(const reroll of [false,true])for(const response of [raw,raw.split('场景状态')[0],'正文：'+body,'【标题】\n短篇\n【正文】\n'+body]){
 let calls=0;
 const m={offlineThreads:{x:{messages:reroll?[user,assistant]:[user]}}},c={id:'x'};
 const errors=new Map();
 const generate=Function('window','m','c','request','beOfflineErrors',`
 let beOfflineSending,beOfflineEndRunning,beOfflineRecoveryRunning,beOfflineSceneRunning;
 const db={cognitiveHub:{}},view='',beOfflineTarget=()=>({c,m,key:'x'}),experimentBusy=()=>false,
 beOfflineReplyTarget=()=>true,beOfflineActive=()=>false,beCognitiveScope=()=>({}),
 beOfflineBuildPrompt=(c,m,t,opts)=>{opts.captureCognition({});return window.__beOffline.offlinePrompt({messages:t.messages})},
 beCognitivePreset=()=>({}),beOfflineRememberPrompt=()=>{},beCognitiveExperiment=()=>1,
 beChatMutation=f=>f(),uid=()=>'new',beOfflineCommitHub=(c,m,h)=>h,beOfflineInvalidate=()=>({}),
 beOfflineSave=(c,m,t)=>{m.offlineThreads.x=t};
 `+part('async function beOfflineGenerate(','let beCognitiveSelection;')+';return beOfflineGenerate')({__beOffline:api,__beCognitive:{CognitiveCore:{view:()=>({history:[]})}}},m,c,async()=>{calls++;return response},errors);
 await generate('',reroll?1:-1,assistant);
 assert.equal(errors.size,0);assert.equal(calls,1);assert.equal(m.offlineThreads.x.messages.length,2);
 assert.equal(m.offlineThreads.x.messages[1].content,body);
}

const range={min:2000,max:3000};
const old={...assistant,targetRange:{min:100,max:200}};
const plan=api.offlineLengthPlan(range,old);
assert.match(plan,/目标 2720 字/);
assert.match(plan,/比本次下限少 1996 字/);
assert.match(api.offlineLengthPlan({min:100,max:100}),/目标 100 字/);
assert.equal(api.offlineLengthNote({...old,targetRange:range}),'正文 4 字 · 距下限差 1996 字');
assert.match(api.offlineLengthNote({...old,targetRange:range,truncated:true}),/接口达到输出上限/);
const wire=Function(part('function styleLabRequestBody(','function styleLabUsage(')+';return styleLabRequestBody')();
assert.deepEqual(wire({model:'a',temperature:1},[]),{model:'a',temperature:1,messages:[]});
for(const key of ['max_tokens','max_completion_tokens']){
 const offlineOutputLimit=api.offlineOutputLimit({key,tokens:8192});
 assert.equal(wire({},[],{offlineOutputLimit})[key],8192);
}
assert.equal(api.offlineOutputLimit({key:'messages',tokens:500}),null);
for(const [expand,n,finish,keep] of [[false,2500,'stop',false],[true,1999,'stop',true],[true,3001,'stop',true],[true,2100,'length',true],[true,2000,'stop',false],[true,3000,'stop',false]]){
 const c={id:'x'},m={offlineThreads:{x:{range,messages:[user,old],outputLimit:{key:'max_tokens',tokens:8192}}}};
 const errors=new Map();let calls=0,requestRows,opts;
 const generate=Function('window','m','c','request','beOfflineErrors',`
 let beOfflineSending,beOfflineEndRunning,beOfflineRecoveryRunning,beOfflineSceneRunning;
 const db={cognitiveHub:{}},view='',beOfflineTarget=()=>({c,m,key:'x'}),experimentBusy=()=>false,
 beOfflineReplyTarget=()=>true,beOfflineActive=()=>false,beCognitiveScope=()=>({}),
 beOfflineBuildPrompt=(c,m,t,o)=>window.__beOffline.offlinePrompt({...o,range:t.range,messages:t.messages}),
 beCognitivePreset=()=>({}),beOfflineRememberPrompt=()=>{},beCognitiveExperiment=()=>1,
 beChatMutation=f=>f(),beOfflineInvalidate=()=>({}),beOfflineSave=(c,m,t)=>{m.offlineThreads.x=t};
 `+part('async function beOfflineGenerate(','let beCognitiveSelection;')+';return beOfflineGenerate')({__beOffline:api},m,c,async(p,rows,k,x,y,options)=>{
  calls++;requestRows=rows;opts=options;options.metrics.finishReason=finish;
  return '【标题】\n测试\n【题头】\n测试\n【正文】\n'+'书'.repeat(n);
 },errors);
 await generate(null,1,old,expand);
 assert.equal(calls,1);assert.match(requestRows[0].content,/2000–3000 字/);
 assert.match(requestRows[0].content,/已经有的铺垫不用重来/);
 assert.match(requestRows[0].content,/不对应剧情阶段/);
 assert.equal(opts.offlineOutputLimit.tokens,8192);
 assert.equal(requestRows.at(-1).content.includes('至少增加 1996 字'),expand);
 const saved=m.offlineThreads.x.messages[1];
 if(keep){assert.equal(saved,old);assert.match(errors.get('x'),/未替换原文/)}
 else{assert.equal(saved.words,n);assert.deepEqual(saved.targetRange,range);assert.equal(errors.size,0)}
}

const pacedText='他先开了句玩笑。对方认真回答后，他改了口。';
const pacedScene={current:'谈话中',progress:{beats:[
 {kind:'decision',summary:'改口',quote:'他改了口'},
 {kind:'action',summary:'玩笑开场',quote:'先开了句玩笑'},
 {kind:'plot',summary:'并未发生',quote:'他离开了'}
]}};
const pacedChapter={role:'assistant',content:pacedText,sceneState:pacedScene};
const pacing=api.offlinePacingContext([pacedChapter,{...pacedChapter,truncated:true}]);
assert.deepEqual(pacing.recentSequences,[['玩笑开场','改口']]);
assert.equal(api.offlinePacingContext([{...pacedChapter,sceneState:undefined}]).recentSequences,undefined);
const pacedPrompt=api.offlinePrompt({messages:[user,pacedChapter,user]})[0].content;
assert.match(pacedPrompt,/"recentSequences":\[\["玩笑开场","改口"\]\]/);
assert.match(pacedPrompt,/不把不同回应写成通往同一个结果/);

const builtin=api.offlineBuiltinPresets()[0];
assert.deepEqual(api.offlineInteractionSettings(builtin),{userTurn:'reserved',userInput:'continue'});
for(const userTurn of ['shared','reserved']){
 for(const userInput of ['restate','continue']){
  const preset=api.cloneOfflinePreset({...builtin,userTurn,userInput},'custom-interaction','测试预设');
  const imported=api.normalizeOfflinePreset(api.offlinePresetExport(preset),{id:'import-interaction'});
  assert.deepEqual(api.offlineInteractionSettings(imported),{userTurn,userInput});
  for(const reroll of [false,true]){
   const prompt=api.offlinePrompt({preset:imported,reroll,messages,persona:'熟悉的领域里有主见。'})[0].content;
   assert.match(prompt,/模型可以让角色和其他在场人物主动做事/);
   assert.match(prompt,/熟悉的领域里有主见。/);
   assert.ok(prompt.includes(userTurn==='shared'?'允许补少量':'用户新台词、新动作及反应由其实际输入提供'));
   assert.ok(prompt.includes(userInput==='restate'?'重描本轮：':'直接接写：'));
  }
 }
}

const unmarked='他俯身把骰盅扶稳，等桌上的笑声低下去，才把手挪开。门外有人路过，鞋底踩过地毯，响动很轻。';
const plain=api.offlineLocalResult(unmarked,api.DEFAULT_OFFLINE_RANGE,'stop');
assert.equal(plain.content,unmarked);
assert.deepEqual(plain.formatOmissions,['标题','题头','正文标记']);
assert.equal(api.offlineLocalResult(unmarked,api.DEFAULT_OFFLINE_RANGE,'length').truncated,true);
assert.equal(api.offlineLocalResult('**正文**\n'+unmarked,api.DEFAULT_OFFLINE_RANGE,'stop').content,unmarked);
assert.throws(()=>api.offlineLocalResult('抱歉，我不能继续这段内容。'+unmarked,api.DEFAULT_OFFLINE_RANGE,'stop'),/缺少标题/);
assert.throws(()=>api.offlineLocalResult('',api.DEFAULT_OFFLINE_RANGE,'stop'),/空回复/);
assert.throws(()=>api.offlineLocalResult(unmarked,api.DEFAULT_OFFLINE_RANGE,'content_filter'),/过滤或拒绝/);

assert.equal(api.offlineLocalResult(JSON.stringify({title:'掷骰',body:unmarked}),api.DEFAULT_OFFLINE_RANGE,'stop').content,unmarked);
assert.throws(()=>api.offlineLocalResult(JSON.stringify({error:unmarked}),api.DEFAULT_OFFLINE_RANGE,'stop'));
