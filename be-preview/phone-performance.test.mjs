import {readPhoneSource,inspectorSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const html=readPhoneSource(),boot=read('phone-boot.mjs');
const slice=(source,start,end)=>{const a=source.indexOf(start),b=source.indexOf(end,a+start.length);assert.ok(a>=0&&b>a,`Missing source boundaries: ${start} / ${end}`);return source.slice(a,b)};
function clock(){
 let next=0;const tasks=new Map();
 return {tasks,setTimeout(fn,delay){const id=++next;tasks.set(id,{fn,delay});return id},clearTimeout(id){tasks.delete(id)}};
}
test('desktop clock schedules only while visible at minute boundary, cancels on leaving',()=>{
 const c=clock(),context=vm.createContext({...c,Date:{now:()=>120012},beHomeClockTimer:0,view:'home',document:{hidden:false,documentElement:{toggleAttribute(){}},addEventListener(){}},beHomeClock(){context.draws++},draws:0});
 vm.runInContext(slice(html,'function beScheduleHomeClock(){','function beHomePlaceholder'),context);
 vm.runInContext('beScheduleHomeClock()',context);
 assert.equal(context.draws,1);assert.equal(c.tasks.size,1);
 assert.equal([...c.tasks.values()][0].delay,60008);
 context.view='settings';vm.runInContext('beScheduleHomeClock()',context);
 assert.equal(c.tasks.size,0);assert.equal(context.draws,1);
 context.view='home';context.document.hidden=true;vm.runInContext('beScheduleHomeClock()',context);
 assert.equal(c.tasks.size,0);
 context.document.hidden=false;vm.runInContext('beScheduleHomeClock()',context);
 assert.equal(c.tasks.size,1);assert.equal(context.draws,2);
});
test('generation timer is active only for visible running notice and stops immediately on completion',()=>{
 const c=clock(),element={hidden:true,dataset:{},querySelector(){return {}}};
 const context=vm.createContext({...c,Date,view:'settings',document:{hidden:false,getElementById:()=>element},generationNotice:null});
 vm.runInContext(slice(html,'function showGeneration(','function requestLabel('),context);
 vm.runInContext("showGeneration('test')",context);
 assert.equal(c.tasks.size,1);assert.equal(element.hidden,false);
 vm.runInContext("finishGeneration('ok')",context);
 assert.equal(c.tasks.size,0);assert.equal(element.dataset.state,'ok');
 context.view='chat';vm.runInContext("showGeneration('test')",context);
 assert.equal(c.tasks.size,0);assert.equal(element.hidden,true);
 context.view='home';context.document.hidden=true;vm.runInContext('paintGeneration()',context);assert.equal(c.tasks.size,0);
 context.document.hidden=false;vm.runInContext('paintGeneration()',context);assert.equal(c.tasks.size,1);
});
test('local saves remain immediate; repeated snapshots coalesce and identical saved data does not upload twice',async()=>{
 const c=clock(),uploads=[],saved=[];
 const ctx=vm.createContext({...c,window:{},row:{raw:'initial',dirty:false,cloudRev:0},pending:0,tail:Promise.resolve(),syncTimer:undefined,syncJob:undefined,bothEdited:false,lastSyncAt:0,Date,localOnly:false,dataPending:0,backupBusy:false,upgradeInProgress:false,syncTooLarge:false,videoService:{busy:()=>false},journal:{entries:[]},
  saveRow:async row=>{saved.push(row.raw);return row},cloudCopy:x=>x,api:async(path,o)=>{if(o?.method==='PUT')uploads.push(o.raw);return {revision:uploads.length}},report(){},location:{},setToken(){}});
 vm.runInContext(slice(boot,'async function enqueue(','async function resolveConflict'),ctx);
 vm.runInContext(slice(boot,'window.__bePersist=','window.addEventListener(\'storage\''),ctx);
 for(const raw of ['a','b','c'])await ctx.window.__bePersist(raw);
 assert.deepEqual(saved,['a','b','c']);assert.equal(uploads.length,0);
 assert.equal(c.tasks.size,1);assert.equal([...c.tasks.values()][0].delay,3000);
 await vm.runInContext('sync()',ctx);
 assert.deepEqual(uploads,['c']);assert.equal(ctx.row.dirty,false);
 await ctx.window.__bePersist('c');assert.equal(c.tasks.size,0);
 assert.deepEqual(saved,['a','b','c','c']); // last write commits cloud revision
 ctx.window.__beAppBusy=()=>true;await ctx.window.__bePersist('d');await vm.runInContext('sync()',ctx);
 assert.equal([...c.tasks.values()][0].delay,5000);assert.deepEqual(uploads,['c']);
 ctx.window.__beAppBusy=()=>false;await vm.runInContext('sync()',ctx);
 assert.deepEqual(uploads,['c','d']);
});
test('automatic reflection timer cancels on background and resumes without replaying missed ticks',async()=>{
 const c=clock(),events=new Map();
 const ctx=vm.createContext({...c,document:{hidden:false,addEventListener:(n,f)=>events.set(n,f)},window:{__beCognitive:true},beReflectionRunning:false,coupleAutoRunning:false,beOfflineRecoveryRunning:false,beOfflineSceneRunning:false,beOfflineEndRunning:false,beOfflineCognitionPending:()=>[],coupleAutoTick:async()=>{ctx.autoCalls++;return false},autoCalls:0,experimentBusy:()=>false,view:'home',card:()=>({id:'r'}),mask:()=>({id:'m'}),beCognitiveScope:()=>({}),beRunDueOfflineSummaries:()=>false,beRunDueReflections:()=>{ctx.calls++},beCommissionTick(){},beLinkedScan(){},beLinkedPhoneTick(){},beRoleMomentTick(){ctx.momentCalls++},momentCalls:0,calls:0,console});
 vm.runInContext(slice(html,'let beReflectionTimer=0;','function beCognitivePage(){'),ctx);
 assert.equal(c.tasks.size,1);
 ctx.document.hidden=true;events.get('visibilitychange')();assert.equal(c.tasks.size,0);
 ctx.document.hidden=false;events.get('visibilitychange')();assert.equal(c.tasks.size,1);assert.equal(ctx.calls,0);assert.equal(ctx.momentCalls,0);
 const [id,job]=[...c.tasks.entries()][0];c.tasks.delete(id);job.fn();
 await new Promise(resolve=>setImmediate(resolve));assert.equal(ctx.autoCalls,1);assert.equal(ctx.calls,1);assert.equal(ctx.momentCalls,1);assert.equal(c.tasks.size,1);
});

// Ordinary chat commits request logs together with the accepted reply; unrelated
// calls still retain their previous durable start/end saves.
test('scoped normal chat defers only its usage log snapshots',async()=>{
 const source=inspectorSource(html)+slice(html,'async function requestDirect(','async function sendMessage(');
 for(const [kind,defer,fail,expected] of [['chat',true,false,0],['cognitive-decision',true,false,0],['chat',false,false,2],['reflection',true,false,2],['chat',true,true,0]]){
  let saves=0,calls=0;const logs=[];
  const ctx=vm.createContext({URL,AbortController,DOMException,Date,JSON,setTimeout:()=>0,clearTimeout(){},keys:{},view:'home',pair:()=> 'p',beChatMutation:fn=>fn(),usageFor:()=>logs,save:async()=>{saves++},fetch:async()=>{calls++;if(fail)throw Error('network');return {ok:true,json:async()=>({choices:[{message:{content:'reply'},finish_reason:'stop'}],usage:{prompt_tokens:11,completion_tokens:3}})}},styleLabRequestBody:()=>({}),styleLabUsage:()=>({}),showGeneration(){},finishGeneration(){},requestLabel:()=>'',diaTracePut:async()=>{}});
  vm.runInContext(source,ctx);
  const result=vm.runInContext('requestDirect({url:"https://example.com",model:"test",id:"p"},[],'+JSON.stringify(kind)+',1,null,{chatScope:"p",deferUsageSave:'+defer+',silent:true})',ctx);
  if(fail)await assert.rejects(result,/network/);else assert.equal(await result,'reply');
  assert.equal(saves,expected);assert.equal(calls,1);assert.equal(logs.length,1);assert.equal(logs[0].status,fail?'failed':'ok');
 }
 assert.match(html,/replyCoverage\.deferUsageSave=true;[\s\S]{0,700}cog=await beCognitiveChat\(c,m,/);
 assert.match(html,/if\(!committed\)try\{await beChatMutation\(\(\)=>save\(\)\)/);
});
