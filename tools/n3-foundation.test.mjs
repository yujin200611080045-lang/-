import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {CognitiveCore as api,conversationFocus,dialogueEvidence} from '../be-preview/cognitive-core.mjs';
import {sourceUnit,buildRoleFoundation,readRoleFoundation} from '../be-preview/cognitive-ownership.mjs';
import {worldBookAlwaysOn} from '../be-preview/phone-desktop.mjs';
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
 const entries=[{body:'ok'},{body:'a',enabled:false},{body:'b',keywords:'x'},{body:'c',scope:'global'},{body:'偶发',importRules:{probability:40}},{body:'深度',importRules:{unsupported:['导入位置']}}];
 const result=runInNewContext(src.slice(src.indexOf('function beRoleFoundationWorldBook('),src.indexOf('function beInitialSettingSources('))+';beRoleFoundationWorldBook({})',{db:{},window:{__beDesktop:{orderedWorldBookEntries:()=>entries,worldBookAlwaysOn}}});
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
test('save first, extract only on changed card and preserve saves on failure',async()=>{
 const c={id:'a',prompt:'old'},m={id:'m'},calls=[];
 const fields={cn:{value:'c'},cp:{value:persona}};
 const env={db:{cards:[c],masks:[m]},card:()=>c,mask:()=>m,$:key=>fields[key],beUserEditBusy:()=>false,beUserEditMutation:f=>f(),view:'other',languageOriginal:()=>'',save:async()=>calls.push('save'),beCognitivePreset:()=>({url:'mock',model:'mock'}),beCognitiveScope:()=>scope,beInitializeRoleFoundation:async()=>{calls.push('extract');throw Error('offline')}};
 const save=runInNewContext(src.slice(src.indexOf('async function saveCard('),src.indexOf('function chooseStartingRelationship('))+';saveCard',env);
 assert.equal(await save(),true);
 assert.equal(c.prompt,persona);
 assert.equal(await save(),true);
 assert.deepEqual(calls,['save','extract','save']);
});
test('nested headings and adjacent qualifications cannot turn a condition into a standing trait',()=>{
 for(const card of [
  '# After dating\n## Hobbies\nDraws a rose every day.',
  '如果关系确定了才会这样。\n每天送我玫瑰。',
  '每天送我玫瑰。\n仅限结婚以后。',
 ]){
  const line=card.includes('rose')?'Draws a rose every day.':'每天送我玫瑰。';
  assert.equal(sourceUnit(card,line),'');
 }
 assert.match(sourceUnit('# Hobbies\nDraws daily.','Draws daily.'),/Draws daily/);
});
test('book invalidation reaches replay, hub editing and reflection without deleting old evidence',()=>{
 const sources=[{id:'b',type:'有效世界书',text:'薄荷绿色票根',sourceTitle:'收藏'}];
 const input={text:'我收藏薄荷绿色票根',basis:'资料明确说明',kind:'subjective',evidence:['b']};
 const initialized=api.initialize(hub,scope,{id:'init',time,raw:JSON.stringify({personality:[input],memory:[input]}),sources});
 const branchKey=JSON.stringify([scope.roleId,scope.maskId,scope.branchId]);
 const branch=initialized.branches[branchKey];
 const chat={id:'chat',source:'chat',time,observed:[{actor:'mask',text:'今天早上出门'}]};
 const testHub={...initialized,branches:{...initialized.branches,[branchKey]:{
  ...branch,events:[chat],history:[{eventId:'chat',version:branch.version+1,chatIndex:0,applied:false}],version:branch.version+1,
 }}};
 const check=(settings,expected)=>{
  const materials={settingSources:settings,foundationBooks:[],rolePersona:persona};
  const values=[
   api.view(testHub,scope,persona,materials).state,
   api.editableRecords(testHub,scope,time,materials),
   api.replayContext(testHub,scope,'票根',time,materials).personality,
   api.reflectionPlan(testHub,scope,true,null,10,persona,'me',materials)?.prior,
  ];
  for(const value of values)assert.equal(JSON.stringify(value??{}).includes('薄荷绿色票根'),expected);
 };
 check(sources,true);
 check([],false);
 check([{...sources[0],sourceTitle:'另一条世界书'}],false);
 assert.equal(testHub.branches[branchKey].initialization.sources[0].text,'薄荷绿色票根');
});
test('compact initial traits retain conditions at the end of the text and evidence',()=>{
 const condition='，仅限对方先确认关系时。';
 const value='这是一段角色说明。'.repeat(20)+condition;
 const sources=[{id:'p',type:'角色原始设定',text:value}];
 const initialized=api.initialize(hub,scope,{id:'init',time,sources,raw:JSON.stringify({
  personality:[{text:value,basis:value,kind:'subjective',evidence:['p']}],
 })});
 const material=api.replayContext(initialized,scope,'角色',time,{settingSources:sources}).personality.core[0];
 assert.ok(material.text.endsWith(condition));
 assert.ok(material.basis.endsWith(condition));
});

test('old derived traits are re-checked against colloquial restrictions when read',()=>{
 const card='她一忙起来就把手机调成静音。';
 const previous={roleFoundations:{a:{id:'old',roleId:'a',time,sourcePersona:card,bookKey:'[]',
  data:{personality:[{text:'她喜欢给手机开静音。',quote:'把手机调成静音',source:'role-card'}]},
 }}};
 assert.equal(sourceUnit(card,'把手机调成静音'),'');
 const material=readRoleFoundation(previous,'a',card,time,[]);
 assert.equal(material.status,'ready');
 assert.deepEqual(material.data.personality,[]);
 assert.equal(previous.roleFoundations.a.data.personality.length,1);
});

test('shared language requires two speakers and valid original turns and respects withdrawal',()=>{
 const a={id:'a',time:'2026-12-28T00:00:00Z',source:'chat',observed:[{actor:'mask',text:'拼好夫又开团了'}]};
 const b={id:'b',time:'2026-12-29T00:00:00Z',source:'chat',observed:[{actor:'role',text:'今天不拼好夫了'}]};
 const c={id:'c',time:'2026-12-30T00:00:00Z',source:'chat',observed:[{actor:'mask',text:'不要再说拼好夫了'}]};
 const records=[a,b].map(turn=>({eventId:turn.id,actor:turn.observed[0].actor,topic:'拼好夫',kind:'shared_phrase',quote:turn.observed[0].text}));
 const plan={events:[a,b],sourceEventIds:['a','b']};
 assert.throws(()=>dialogueEvidence([{...records[0],actor:'role'}],plan),/引文无效/);
 assert.throws(()=>dialogueEvidence([{...records[0],kind:'shared_stop'}],plan),/引文无效/);
 const archived={id:'r',time:'2026-12-29T12:00:00Z',source:'reflection',dialogueEvidence:dialogueEvidence(records,plan)};
 const focus=(events,invalidated,now=time)=>conversationFocus({events,history:events.map(event=>({eventId:event.id,invalidated:event.id===invalidated}))},'拼好夫还开团吗','',{},now,{includeUnverified:true}).prompt;
 assert.match(focus([a,b,archived]),/sharedExpression.*拼好夫又开团了.*今天不拼好夫了/);
 assert.doesNotMatch(focus([a,b,archived],'b'),/sharedExpression/);
 assert.doesNotMatch(focus([a,b,archived,c]),/sharedExpression/);
 assert.doesNotMatch(focus([a,b,archived],null,a.time),/sharedExpression/);
});
