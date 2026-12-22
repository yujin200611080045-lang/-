import test from 'node:test';
import assert from 'node:assert/strict';
import {releaseSceneResources} from './resource-cleanup.mjs';
test('all GPU and lifecycle releases run in reverse order even if one disposer fails',()=>{
 const calls=[],resources=[()=>calls.push('a'),()=>{calls.push('b');throw Error('asset release failed')},()=>calls.push('c')];
 const failures=releaseSceneResources(resources,{dispose(){calls.push('renderer');throw Error('renderer failure')},forceContextLoss(){calls.push('context')}},{stop:()=>calls.push('stop'),observer:{disconnect(){calls.push('observer')}},report:()=>calls.push('report')});
 assert.deepEqual(calls,['stop','observer','c','b','a','renderer','context','report']);assert.equal(failures.length,2);assert.equal(resources.length,0);
});
