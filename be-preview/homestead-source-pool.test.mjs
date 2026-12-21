import test from 'node:test';
import assert from 'node:assert/strict';
import {createSourcePool} from './homestead/source-pool.mjs';
test('same content shares one in-flight source until final lease releases',async()=>{
 let loads=0,disposed=0;
 const pool=createSourcePool(()=>disposed++);
 const load=async()=>({id:++loads});
 const [a,b]=await Promise.all([pool.acquire('sha',load),pool.acquire('sha',load)]);
 assert.equal(a.value,b.value);assert.equal(loads,1);
 a.release();a.release();assert.equal(disposed,0);b.release();assert.equal(disposed,1);
 const c=await pool.acquire('sha',load);assert.equal(loads,2);c.release();assert.equal(disposed,2);
});
test('failed shared source can be retried and distinct keys remain separate',async()=>{
 const pool=createSourcePool(()=>{});let loads=0;
 const bad=()=>{loads++;throw Error('bad')};
 const r=await Promise.allSettled([pool.acquire('a',bad),pool.acquire('a',bad)]);
 assert.equal(loads,1);assert.ok(r.every(x=>x.status==='rejected'));
 const a=await pool.acquire('a',()=>({})),b=await pool.acquire('b',()=>({}));
 assert.notEqual(a.value,b.value);a.release();b.release();
});
