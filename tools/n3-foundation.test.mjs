import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {CognitiveCore as api,conversationFocus} from '../be-preview/cognitive-core.mjs';
import {sourceUnit,buildRoleFoundation,readRoleFoundation} from '../be-preview/cognitive-ownership.mjs';
const scope={roleId:'a',maskId:'m',branchId:'c'},time='2026-12-31T10:00:00Z',persona='我喜欢水彩。',hub=api.enableForChat({},scope);
const raw=JSON.stringify({interests:[{text:'我讨厌水彩。',quote:'水彩'}]});
const src=readFileSync(new URL('../be-preview/phone-core-legacy.js',import.meta.url),'utf8');
test('derive the claim from the source even when the generated summary reverses it',()=>{
 assert.equal(buildRoleFoundation('a',persona,raw,time,'f').data.interests[0].text,persona);
 assert.equal(sourceUnit('不喜欢水彩。','喜欢水彩'),'不喜欢水彩。');
});
test('never detach a conditional, ambiguous or oversize line',()=>{
 for(const heading of ['【确立关系后】','After dating:','如果她同意：']){
  const card=heading+'\n他习惯每天送我玫瑰。';
  assert.equal(sourceUnit(card,'送我玫瑰'),'');
  assert.doesNotMatch(conversationFocus({history:[],events:[]},'玫瑰',card,{},time).prompt??'',/送我玫瑰/);
 }
 assert.equal(sourceUnit(persona+persona,persona),'');
 assert.equal(sourceUnit('水彩'+'字'.repeat(150),'水彩'),'');
});
test('book changes invalidate the old foundation',()=>{
 const worldBook=[{title:'生活',body:'喜欢画画'}];
 const h=api.initializeRoleFoundation(hub,'a',{persona,raw,time,id:'f',worldBook});
 assert.equal(readRoleFoundation(h,'a',persona,time,worldBook).status,'ready');
 for(const books of [[],[{title:'生活',body:'喜欢音乐'}]])assert.equal(readRoleFoundation(h,'a',persona,time,books).status,'stale');
});
test('removed evidence stays out of chat even after reset, without erasing source history',()=>{
 const sources=[{id:'b',type:'有效世界书',text:'蓝紫色风铃'}];
 const h=api.initialize(hub,scope,{id:'init',time,sources,raw:JSON.stringify({emotion:[{label:'蓝紫色风铃',value:30,kind:'subjective',text:'我惦记蓝紫色风铃',basis:'喜欢',evidence:['b']}]})});
 for(const current of [h,api.resetRoleToInitial(h,'a')]){
  const context=settingSources=>JSON.stringify(api.prepare(current,scope,'风铃',time,undefined,{liveReply:true,protocolVariant:'N3-v1',persona,rolePersona:persona,settingSources,foundationBooks:[]}).context);
  assert.doesNotMatch(context([]),/蓝紫色风铃/);
  assert.match(context(sources),/蓝紫色风铃/);
 }
});
test('only permanent enabled role books enter the shared profile',()=>{
 const entries=[{body:'ok'},{body:'a',enabled:false},{body:'b',keywords:'x'},{body:'c',scope:'global'}];
 const result=runInNewContext(src.slice(src.indexOf('function beRoleFoundationWorldBook('),src.indexOf('function beInitialSettingSources('))+';beRoleFoundationWorldBook({})',{db:{},window:{__beDesktop:{orderedWorldBookEntries:()=>entries}}});
 assert.deepEqual(Array.from(result,e=>e.body),['ok']);
});
test('the N3 standalone relationship removes only the duplicate state input',()=>{
 const code=src.slice(src.indexOf('if(initialAffection&&replyCoverage'),src.indexOf('if(Number.isInteger(replyCoverage?.recentStart)'));
 for(const variant of ['N3-v1','legacy']){
  const materials={initialRelationship:'a'};
  runInNewContext(code,{initialAffection:'a',materials,replyCoverage:{baseVariant:variant}});
  assert.equal(materials.initialRelationship,variant==='N3-v1'?undefined:'a');
 }
});
test('save card without generating a second profile',async()=>{
 const c={id:'a',prompt:'old'},m={id:'m'},calls=[];
 const fields={cn:{value:'c'},cp:{value:persona}};
 const env={db:{cards:[c],masks:[m]},card:()=>c,mask:()=>m,$:key=>fields[key],beUserEditBusy:()=>false,beUserEditMutation:f=>f(),view:'other',languageOriginal:()=>'',save:async()=>calls.push('save'),beCognitivePreset:()=>({url:'mock',model:'mock'}),beCognitiveScope:()=>scope,beInitializeRoleFoundation:async()=>{calls.push('extract');throw Error('offline')}};
 const save=runInNewContext(src.slice(src.indexOf('async function saveCard('),src.indexOf('function chooseStartingRelationship('))+';saveCard',env);
 assert.equal(await save(),true);
 assert.equal(c.prompt,persona);
 assert.equal(await save(),true);
 assert.deepEqual(calls,['save','save']);
});
test('legacy traits stay out of the chat projection while life remains eligible',()=>{
 const stored=api.initializeRoleFoundation(hub,'a',{persona,raw,time,id:'f',worldBook:[]});
 assert.equal(readRoleFoundation(stored,'a',persona,time,[]).status,'ready');
 const prepared=api.prepare(stored,scope,'你最近有什么想聊的',time,undefined,{
  persona,rolePersona:persona,liveReply:true,protocolVariant:'N3-v1',foundationBooks:[],
 });
 assert.equal(prepared.context.roleFoundation,undefined);
 assert.equal(prepared.context.independentAttention?.interests,undefined);
});
