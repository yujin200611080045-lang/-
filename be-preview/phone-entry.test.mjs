import test from 'node:test';
import assert from 'node:assert/strict';
import {enterPhone} from './phone-entry.mjs';
const trace={mark(){}};
test('new login waits for authentication, returning session prepares once without opening storage early',async()=>{
 for(const returning of [false,true]){
  const calls=[],session={user:{id:'fixture'}};
  let finish;
  const job=enterPhone({shell:{},trace,authenticate:(_,prepare)=>{
   if(returning){prepare();prepare()}
   return new Promise(resolve=>finish=resolve);
  },load:async()=>{calls.push('load');return {startPhone:s=>{assert.equal(s,session);calls.push('start')}}}});
  await new Promise(r=>setImmediate(r));
  assert.deepEqual(calls,returning?['load']:[]);
  finish(session);await job;
  assert.deepEqual(calls,['load','start']);
 }
});
test('a failed warmup is handled during a delayed session check and reported after sign-in',async()=>{
 await assert.rejects(enterPhone({shell:{},trace,authenticate:async(_,prepare)=>{
  prepare();await new Promise(r=>setImmediate(r));return {};
 },load:async()=>{throw Error('offline')}}),/offline/);
});
