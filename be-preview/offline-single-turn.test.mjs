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
for(const reroll of [false,true])for(const response of [raw,raw.split('场景状态')[0]]){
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
