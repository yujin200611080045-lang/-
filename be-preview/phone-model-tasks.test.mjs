import test from 'node:test';
import assert from 'node:assert/strict';
import {createModelTasks} from './phone-model-tasks.mjs';
const turn=()=>new Promise(r=>setImmediate(r));
function gate(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}}
function interrupted(signal){return new Promise((_,reject)=>{if(signal.aborted)reject(signal.reason);else signal.addEventListener('abort',()=>reject(signal.reason),{once:true})})}
test('only one foreground model call at a time, with FIFO and cleanup before next request',async()=>{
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
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8'),code=html.slice(html.indexOf("function request(p,messages"),html.indexOf("async function requestDirect("));
 const calls=[],ctx=vm.createContext({window:{__beModelTasks:{run(fn,opts){calls.push(opts);return fn('signal')}}},experimentNumber:()=>1,requestDirect:(...args)=>args});
 vm.runInContext(code,ctx);
 const p={},messages=[{role:'user',content:'hi'}];
 for(const [kind,options,background,automatic,retry] of [['chat',{},false,false,false],['cognitive-reflection',{automatic:true,background:true},true,true,false],['cognitive-reflection',{},false,false,false],['social-auto-reply',{},true,true,false],['call-summary',{},true,false,true],['couple-meal',{},true,false,true],['couple-autonomy',{background:true,automatic:true},true,true,false]]){
  const args=ctx.request(p,messages,kind,1,null,options);assert.equal(args[1],messages);assert.equal(args[2],kind);
  const o=calls.at(-1);assert.equal(o.background,background);assert.equal(o.automatic,automatic);assert.equal(o.retryOnPreempt,retry);
 }
});
