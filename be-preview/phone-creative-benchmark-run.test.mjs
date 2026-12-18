import test from 'node:test';import assert from 'node:assert/strict';import {runComparison,comparisonReport} from './phone-creative-benchmark.mjs';
test('four isolated calls and complete export',async()=>{let calls=0;const s=await runComparison({run:async()=>{calls++;return {raw:'{"action":"decline"}'}}});assert.equal(calls,4);assert.equal(comparisonReport(s).complete,true)});
test('cancel stops later requests',async()=>{let calls=0;await runComparison({valid:()=>calls<1,run:async()=>{calls++;return {raw:'{}'}}});assert.equal(calls,1)});
