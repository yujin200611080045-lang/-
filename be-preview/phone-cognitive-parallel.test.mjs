import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createModelTasks} from './phone-model-tasks.mjs';
const html=readPhoneSource();
const source=html.slice(html.indexOf('let beReflectionRunning=false'),html.indexOf('let beLastChatInputAt='));
const turn=()=>new Promise(r=>setImmediate(r));
const gate=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
const scope=id=>({roleId:id,maskId:'m',branchId:JSON.stringify([id,'m'])});
const key=s=>JSON.stringify([s.roleId,s.maskId,s.branchId]);
function fixture(){
 const roles=['a','b','c'].map(id=>({id,prompt:id,url:'https://api.example.test',model:'model-'+id})),m={id:'m',prompt:'mask'};
 const db={cards:roles,masks:[m],memorySummaries:{},cognitiveHub:{version:1,branches:Object.fromEntries(roles.map(r=>[key(scope(r.id)),{enabled:r.id!=='c',version:0,state:r.id}]))}};
 const voices=[];
 const tasks=createModelTasks({maxBackgroundTasks:3}),jobs=new Map(),chatJobs=new Map(),commits=[],models=[],failures=[],gates={a:gate(),b:gate()};
 let writes=Promise.resolve(),id=0;
 const core={contextBudget:()=>({}),canContinueReflection(h,s,plan){return h.branches[key(s)]?.version===plan.version},reflectionPlan(h,s){const b=h.branches[key(s)];return b?.enabled&&b.version===0?{sourceEventIds:[s.roleId],version:b.version}:null},commitReflection(h,s,plan,{raw}){const old=h.branches[key(s)];if(old.version!==plan.version)return h;commits.push(s.roleId);return {...h,branches:{...h.branches,[key(s)]:{...old,version:1,state:JSON.parse(raw).summary}}}}};
 const ctx=vm.createContext({db,window:{__beModelTasks:tasks,__beMemorySummary:{hybridHistory:()=>({recentStart:0}),archivePlan:()=>null},__beCognitive:{CognitiveCore:core,reflectionMessages:(p,voice)=>{voices.push(voice);return [{role:'system',content:'反思 JSON'}]}}},document:{hidden:false},view:'home',pending:false,sendingBubble:false,beChatJobs:chatJobs,beChatSending:new Set(),beChatWrites:0,reviewing:false,building:false,beGroupBusy:new Set(),beCall:null,beOfflineSending:null,
  languageProfile:()=>null,languageEnabled:()=>true,languageFresh:()=>false,languageOriginal:c=>'sample-'+c.id,chatMaskProfile:()=>'',resolveChatPlaceholders:v=>v,memoryWorldEntries:c=>[{title:'语言习惯',body:'voice-'+c.id}],
  memoryWindow:()=>({history:[]}),chatMessageModelContent:r=>r.content,chatModelHistory:rows=>rows,beMemorySummaryJobs:new Set(),save:async()=>{},experimentBusy:()=>'',beCognitiveTarget:s=>({c:roles.find(r=>r.id===s.roleId),m}),beCognitivePreset:c=>({url:c.url,model:c.model}),beCognitiveExperiment:s=>s.roleId,
  request:(p,messages,k,n,t,opts)=>tasks.run(async()=>{models.push(p.model);await gates[n].promise;return JSON.stringify({summary:'reflected-'+n,reviewed_event_ids:[n],memory_candidates:[],social_edges:[]})},{background:opts.background,automatic:opts.automatic,taskScope:opts.taskScope}),
  beChatMutation:f=>{const q=writes.then(f);writes=q.catch(()=>{});return q},beSaveCognitiveHub:async h=>{db.cognitiveHub=h},beLogCognitiveFailure:async(...args)=>failures.push(args),uid:()=>String(++id),console});
 vm.runInContext(source,ctx);
 return {ctx,db,chatJobs,tasks,commits,models,voices,failures,gates,run:()=>vm.runInContext('beRunDueReflections()',ctx),active:()=>vm.runInContext('beReflectionActive.size',ctx)};
}
test('automatic reflection discovers all enabled role branches and saves out-of-order results without overwriting',async()=>{
 const f=fixture();f.run();await turn();assert.deepEqual(f.models,['model-a','model-b']);assert.equal(f.active(),2);assert.deepEqual(f.voices.map(v=>v.persona),['a','b']);assert.deepEqual(f.voices.map(v=>v.languageExamples),['sample-a','sample-b']);
 f.run();await turn();assert.equal(f.models.length,2);
 f.gates.b.resolve();await turn();await turn();assert.equal(f.db.cognitiveHub.branches[key(scope('b'))].version,1);assert.equal(f.active(),1);
 f.gates.a.resolve();await turn();await turn();assert.deepEqual(f.commits,['b','a']);assert.equal(f.db.cognitiveHub.branches[key(scope('a'))].version,1);assert.equal(f.db.cognitiveHub.branches[key(scope('b'))].version,1);assert.equal(f.active(),0);assert.equal(f.failures.length,0);
});
test('same-role stale result is discarded while a different role still commits',async()=>{
 const f=fixture();f.run();await turn();const branch=f.db.cognitiveHub.branches[key(scope('a'))];f.db.cognitiveHub={...f.db.cognitiveHub,branches:{...f.db.cognitiveHub.branches,[key(scope('a'))]:{...branch,version:2,state:'newer'}}};
 f.gates.a.resolve();f.gates.b.resolve();await turn();await turn();
 assert.equal(f.db.cognitiveHub.branches[key(scope('a'))].state,'newer');assert.equal(f.db.cognitiveHub.branches[key(scope('b'))].state,'reflected-b');assert.deepEqual(f.commits,['b']);
 assert.equal(vm.runInContext('beReflectionRuntime.get('+JSON.stringify(scope('a').branchId)+').state',f.ctx),'deferred');
});
