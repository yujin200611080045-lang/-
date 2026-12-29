import {readPhoneSource,inspectorSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createModelTasks} from './phone-model-tasks.mjs';
const turn=()=>new Promise(r=>setImmediate(r));
function gate(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}}
function interrupted(signal){return new Promise((_,reject)=>{if(signal.aborted)reject(signal.reason);else signal.addEventListener('abort',()=>reject(signal.reason),{once:true})})}
test('unscoped foreground model calls remain exclusive with FIFO and cleanup',async()=>{
 const s=createModelTasks(),order=[],g=gate();
 const a=s.run(async()=>{order.push('a start');await g.promise;order.push('a end');return 1});
 const b=s.run(async()=>{order.push('b start');return 2});
 await turn();assert.deepEqual(order,['a start']);assert.equal(s.foregroundBusy(),true);
 g.resolve();assert.equal(await a,1);assert.equal(await b,2);assert.deepEqual(order,['a start','a end','b start']);assert.equal(s.foregroundBusy(),false);
});
test('automatic reflection yields to user and waits for cancelled request cleanup',async()=>{
 const s=createModelTasks(),order=[],cleanup=gate();
 const a=s.run(async signal=>{order.push('auto');try{await interrupted(signal)}finally{order.push('cleanup');await cleanup.promise}},{background:true,automatic:true});
 const rejected=assert.rejects(a,{code:'BE_TASK_DEFERRED'});
 await turn();const b=s.run(async()=>{order.push('user');return 'reply'});
 await turn();assert.deepEqual(order,['auto','cleanup']);
 cleanup.resolve();await rejected;assert.equal(await b,'reply');assert.deepEqual(order,['auto','cleanup','user']);
});
test('deferred call summary is retried once after foreground and remains cancellable',async()=>{
 const s=createModelTasks(),order=[];let tries=0;
 const a=s.run(async signal=>{tries++;order.push('summary '+tries);if(tries===1)await interrupted(signal);return 'summary'},{background:true,retryOnPreempt:true});
 await turn();assert.equal(await s.run(async()=>{order.push('chat');return 'reply'}),'reply');
 assert.equal(await a,'summary');assert.deepEqual(order,['summary 1','chat','summary 2']);
 const b=s.run(async signal=>interrupted(signal),{background:true,retryOnPreempt:true});
 const rejected=assert.rejects(b,{code:'BE_TASK_DEFERRED'});await turn();
 await s.run(async()=>{});await turn();await s.run(async()=>{});await rejected;
});
test('background waits for logical task commit and visible page; queued external cancellation does not start API',async()=>{
 let visible=false,ready=false,next=0;const timers=new Map(),s=createModelTasks({visible:()=>visible,backgroundReady:()=>ready,setTimer:(fn)=>{timers.set(++next,fn);return next},clearTimer:id=>timers.delete(id)});
 let calls=0;const ctrl=new AbortController();
 const x=s.run(async()=>{calls++},{background:true,signal:ctrl.signal});const reject=assert.rejects(x);
 await turn();assert.equal(timers.size,0);ctrl.abort();await reject;
 const y=s.run(async()=>++calls,{background:true});await turn();assert.equal(calls,0);
 visible=true;s.wake();await turn();assert.equal(timers.size,1);assert.equal(calls,0);
 ready=true;s.wake();assert.equal(await y,1);assert.equal(timers.size,0);
});
test('typing and visibility cancellations discard only automatic work, never call summaries',async()=>{
 let ready=false;const timers=new Map();let i=0;
 const s=createModelTasks({backgroundReady:()=>ready,setTimer:f=>{timers.set(++i,f);return i},clearTimer:n=>timers.delete(n)});
 const a=s.run(async()=>assert.fail('auto must not start'),{background:true,automatic:true});const rejected=assert.rejects(a,{code:'BE_TASK_DEFERRED'});
 const b=s.run(async()=>42,{background:true,retryOnPreempt:true});
 await turn();s.cancelAutomatic('typing');await rejected;ready=true;s.wake();assert.equal(await b,42);
});
test('central request wrapper classifies reflection, call summary, social and foreground calls without changing payload',async()=>{
 const {readFileSync}=await import('node:fs'),vm=await import('node:vm');
 const html=readPhoneSource(),code=html.slice(html.indexOf("function request(p,messages"),html.indexOf("async function requestDirect("));
 const calls=[],ctx=vm.createContext({window:{__beModelTasks:{run(fn,opts){calls.push(opts);return fn('signal')}}},experimentNumber:()=>1,requestDirect:(...args)=>args});
 vm.runInContext(code,ctx);
 const p={},messages=[{role:'user',content:'hi'}];
 for(const [kind,options,background,automatic,retry] of [['chat',{},false,false,false],['cognitive-reflection',{automatic:true,background:true},true,true,false],['cognitive-reflection',{},false,false,false],['social-auto-reply',{},true,true,false],['call-summary',{},true,false,true],['couple-meal',{},true,false,true],['couple-autonomy',{background:true,automatic:true},true,true,false]]){
  const args=ctx.request(p,messages,kind,1,null,options);assert.equal(args[1],messages);assert.equal(args[2],kind);
  const o=calls.at(-1);assert.equal(o.background,background);assert.equal(o.automatic,automatic);assert.equal(o.retryOnPreempt,retry);
 }
 ctx.request(p,messages,'chat',1,null,{chatScope:'["a","m"]'});assert.equal(calls.at(-1).chatScope,'["a","m"]');
 ctx.request(p,messages,'cognitive-reflection',1,null,{background:true,taskScope:'reflection:a'});assert.equal(calls.at(-1).taskScope,'reflection:a');
});

test('distinct private chats have no default ceiling; same-scope requests still wait',async()=>{
 const s=createModelTasks(),order=[],a=gate(),b=gate(),c=gate();
 const run=(key,name,g)=>s.run(async()=>{order.push(name);await g.promise;return name},{chatScope:key});
 const a1=run('a','a1',a),a2=run('a','a2',c),b1=run('b','b1',b),c1=run('c','c1',c);
 await turn();assert.deepEqual(order,['a1','b1','c1']);assert.equal(s.foregroundBusy({ignorePrivateChats:true}),false);assert.equal(s.foregroundBusy(),true);
 b.resolve();assert.equal(await b1,'b1');await turn();assert.deepEqual(order,['a1','b1','c1']);
 c.resolve();assert.equal(await c1,'c1');await turn();assert.deepEqual(order,['a1','b1','c1']);
 a.resolve();assert.equal(await a1,'a1');assert.equal(await a2,'a2');assert.deepEqual(order,['a1','b1','c1','a2']);
});
test('unscoped jobs remain exclusive and private-chat concurrency never bypasses queued exclusive work',async()=>{
 const s=createModelTasks(),order=[],a=gate(),b=gate();
 const x=s.run(async()=>{order.push('a');await a.promise},{chatScope:'a'});
 const y=s.run(async()=>{order.push('b');await b.promise},{chatScope:'b'});
 const exclusive=s.run(async()=>order.push('exclusive'));
 const z=s.run(async()=>order.push('c'),{chatScope:'c'});
 await turn();assert.deepEqual(order,['a','b']);assert.equal(s.foregroundBusy({ignorePrivateChats:true}),true);
 a.resolve();await x;await turn();assert.deepEqual(order,['a','b']);
 b.resolve();await y;await exclusive;await z;assert.deepEqual(order,['a','b','exclusive','c']);
});

test('independent model lanes overlap with chat, preserve same-scope FIFO and support live concurrency settings',async()=>{
 const s=createModelTasks({maxPrivateChats:2,maxBackgroundTasks:2}),order=[],a=gate(),b=gate(),c=gate(),d=gate(),other=gate();
 const background=(scope,name,g)=>s.run(async signal=>{order.push(name);assert.equal(signal.aborted,false);await g.promise;assert.equal(signal.aborted,false);return name},{taskScope:scope,background:true,automatic:true});
 const first=background('reflection:a','A',a),second=background('reflection:b','B',b),same=background('reflection:a','A2',d),summary=background('summary:c','summary',c);
 await turn();assert.deepEqual(order,['A','B']);
 const chat=s.run(async()=>{order.push('chat');await other.promise;return 'chat'},{chatScope:'c'});
 await turn();assert.deepEqual(order,['A','B','chat']);assert.equal(s.status().background,2);assert.equal(s.status().foreground,1);
 s.cancelAutomatic('typing',false,{legacyOnly:true});
 s.configure({background:3,foreground:3});await turn();assert.deepEqual(order,['A','B','chat','summary']);
 b.resolve();assert.equal(await second,'B');await turn();assert.ok(!order.includes('A2'));
 a.resolve();await first;await turn();assert.ok(order.includes('A2'));
 c.resolve();d.resolve();other.resolve();await Promise.all([chat,same,summary]);assert.equal(s.active(),false);
});
test('scoped background work waits only for its own readiness, not unrelated foreground activity',async()=>{
 const ready=[],s=createModelTasks({backgroundReady:(hidden,scoped)=>{ready.push(scoped);return scoped}}),g=gate();
 const chat=s.run(async()=>g.promise,{chatScope:'a'});
 assert.equal(await s.run(async()=>42,{background:true,taskScope:'reflect:b'}),42);
 assert.deepEqual(ready,[true]);g.resolve();await chat;
});

test('explicit cancellation never retries an automatic task even if retryOnPreempt is set',async()=>{
 const s=createModelTasks();let tries=0;
 const p=s.run(async signal=>{tries++;if(tries===1)await interrupted(signal);return 1},{background:true,automatic:true,retryOnPreempt:true});
 const rejected=assert.rejects(p,{code:'BE_TASK_DEFERRED'});await turn();s.cancelAutomatic('cancel');await rejected;await turn();assert.equal(tries,1);assert.equal(s.active(),false);
});
test('a cancelled request cannot resolve successfully if its implementation ignores abort',async()=>{
 const s=createModelTasks(),g=gate(),ctrl=new AbortController();
 const p=s.run(async()=>{await g.promise;return 'stale'},{signal:ctrl.signal});
 const rejected=assert.rejects(p);await turn();ctrl.abort();g.resolve();await rejected;
});

test('role network requests keep a five-minute fetch deadline and report local timeout separately from interrupted connection',async()=>{
 const {readFileSync}=await import('node:fs');
 const html=readPhoneSource();
 const start=html.indexOf('async function requestDirect('),end=html.indexOf('\nasync function sendMessage(',start);
 assert.ok(start>=0&&end>start);
 const code=inspectorSource(html)+html.slice(start,end),logs=[],messages=[],order=[];let wait,fire,count=0,mode='timeout';
 const deps={
  keys:{},usageFor:()=>logs,save:async()=>{order.push('save')},showGeneration:()=>{},requestLabel:x=>x,
  finishGeneration:(_state,detail)=>messages.push(detail),styleLabRequestBody:()=>({}),styleLabUsage:()=>({}),setTimeout:(fn,ms)=>{order.push('timer');wait=ms;fire=fn;return 1},clearTimeout:()=>{},
  fetch:async()=>{count++;if(mode==='timeout')fire();if(mode!=='success')throw new DOMException('Fetch is aborted','AbortError');return {ok:true,json:async()=>({choices:[{message:{content:'{"social_edges":[]}'},finish_reason:'stop'}]})}}
 };
 const call=new Function(...Object.keys(deps),code+';return requestDirect')(...Object.values(deps)),preset={id:'p',url:'https://example.com',model:'test'},metrics={};
 await assert.rejects(()=>call(preset,[],'cognitive-role-foundation',1,null,{metrics}),e=>e.code==='BE_REQUEST_TIMEOUT'&&e.message.includes('5 分钟'));
 assert.equal(wait,300000);assert.deepEqual(order.slice(0,2),['save','timer']);assert.equal(count,1);assert.equal(metrics.apiCalls,1);
 mode='abort';await assert.rejects(()=>call(preset,[],'cognitive-role-foundation',1,null,{}),e=>e.code==='BE_REQUEST_INTERRUPTED');
 assert.equal(logs.at(-1).failureKind,'BE_REQUEST_INTERRUPTED');
 mode='success';assert.equal(await call(preset,[],'cognitive-role-foundation',1,null,{}),'{"social_edges":[]}');
 assert.equal(count,3);
});

test('unlimited independent foreground and background scopes, including same-role chat and archive',async()=>{
 const s=createModelTasks(),g=gate(),started=[];
 const jobs=Array.from({length:24},(_,i)=>s.run(async()=>{started.push('chat:'+i);await g.promise},{chatScope:String(i)}));
 const archives=Array.from({length:24},(_,i)=>s.run(async()=>{started.push('archive:'+i);await g.promise},{background:true,automatic:true,taskScope:'reflection:'+i}));
 await turn();assert.equal(started.length,48);assert.equal(s.status().foreground,24);assert.equal(s.status().background,24);
 g.resolve();await Promise.all([...jobs,...archives]);assert.equal(s.active(),false);
});
