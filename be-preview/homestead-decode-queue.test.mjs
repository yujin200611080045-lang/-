import test from 'node:test';
import assert from 'node:assert/strict';
import {createModelDecodeQueue} from './homestead/model-decode-queue.mjs';
test('heavy model work is serialized, priority is respected and abandoned queued work is skipped',async()=>{
 const q=createModelDecodeQueue(),order=[];let active=0,peak=0;
 const work=name=>async()=>{order.push(name);peak=Math.max(peak,++active);await new Promise(r=>setTimeout(r,2));active--;return name};
 const jobs=[q.run(work('furniture')),q.run(work('avatar'),{priority:10}),q.run(work('cancelled'),{cancelled:()=>true}),q.run(work('furniture2'))];
 const results=await Promise.allSettled(jobs);
 assert.deepEqual(order,['avatar','furniture','furniture2']);assert.equal(peak,1);assert.equal(results[2].reason.name,'AbortError');assert.equal(results[3].value,'furniture2');
});
test('a failed decode does not block later jobs',async()=>{
 const q=createModelDecodeQueue();const a=q.run(()=>{throw Error('bad model')});const b=q.run(()=>42);const r=await Promise.allSettled([a,b]);assert.equal(r[0].status,'rejected');assert.equal(r[1].value,42);
});
