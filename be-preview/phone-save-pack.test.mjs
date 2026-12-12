import test from 'node:test';
import assert from 'node:assert/strict';
import {serializePhoneSnapshot} from './phone-save-pack.mjs';
function decode(raw){const v=JSON.parse(raw);if(v.format!=='be-pool-v1')return v;const walk=x=>!x||typeof x!=='object'?x:Object.hasOwn(x,'$bePoolRefV1')?walk(v.pool[x.$bePoolRefV1]):Array.isArray(x)?x.map(walk):Object.fromEntries(Object.entries(x).map(([k,y])=>[k,walk(y)]));return walk(v.data)}
test('pool retains exact contents across duplicate strings, object identity and structurally equal graphs',()=>{
 const prompt='重复\\\"设定'.repeat(120),graph={nodes:Array.from({length:30},(_,i)=>({id:i,prompt}))};
 const snapshot={cards:[{prompt,network:graph},{prompt,network:graph},{prompt,network:structuredClone(graph)}],history:[{raw:'不同内容'.repeat(200)}]};
 const raw=serializePhoneSnapshot(snapshot);
 assert.equal(JSON.parse(raw).format,'be-pool-v1');assert.deepEqual(decode(raw),snapshot);
 assert.ok(raw.length<JSON.stringify(snapshot).length/3);
 snapshot.cards[0].network.nodes[0].prompt='修改后';
 assert.deepEqual(decode(serializePhoneSnapshot(snapshot)),snapshot);
});
test('small and reserved-field data round trips without forced packing',()=>{
 const x={history:[{content:'hi'}]};assert.deepEqual(decode(serializePhoneSnapshot(x)),x);
 const reserved={prompt:{'$bePoolRefV1':0,source:'x'.repeat(500)}};assert.deepEqual(JSON.parse(serializePhoneSnapshot(reserved)),reserved);
});
test('copy-on-change keeps large ordinary history, nested pooled branches and special JSON keys intact',()=>{
 const prompt='长期角色档案'.repeat(1000);
 const history=Array.from({length:1000},(_,i)=>({id:String(i),role:i%2?'assistant':'user',content:'普通消息',nested:i%10===0?{prompt}:null}));
 const snapshot={history,cards:[{prompt},{prompt}],extra:JSON.parse('{"__proto__":{"prompt":"keep"},"constructor":"text"}')};
 const original=JSON.stringify(snapshot),raw=serializePhoneSnapshot(snapshot);
 assert.equal(JSON.stringify(snapshot),original);assert.equal(JSON.parse(raw).format,'be-pool-v1');assert.deepEqual(decode(raw),snapshot);
 assert.equal(Object.hasOwn(decode(raw).extra,'__proto__'),true);
});
