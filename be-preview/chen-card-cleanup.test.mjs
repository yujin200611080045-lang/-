import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=readPhoneSource();
const existing=source.slice(source.indexOf('function purgeExperimentData('),source.indexOf('function repairDeletedMask('));
const helpers=source.slice(source.indexOf('function chenDuplicates('),source.indexOf('function resetRoleData('));
const c=vm.createContext({window:{__beCognitive:{CognitiveCore:{remove:(hub,cid)=>Object.fromEntries(Object.entries(hub).filter(([id])=>id!==cid))}}},esc:s=>String(s)});
vm.runInContext(existing+'\n'+helpers,c);
const pair=(cid,mid='m')=>JSON.stringify([cid,mid]);
test('only exact duplicate 陈允生 IDs are removed, never the selected experiment or other names',()=>{
 const ids=['old1','current','old2','other','similar'];const names=['陈允生','陈允生','陈允生','周树生','陈允生（备份）'];
 const data={cid:'current',mid:'m',cards:ids.map((id,i)=>({id,name:names[i],prompt:'p'+id})),masks:[{id:'m',favorites:ids.map(cid=>({cid}))}],history:ids.map(cid=>({cid,mid:'m',content:cid})),experimentNumbers:Object.fromEntries(ids.map((cid,i)=>[pair(cid),i+60])),cognition:Object.fromEntries(ids.map(cid=>[pair(cid),{state:cid}])),cognitiveHub:Object.fromEntries(ids.map(cid=>[cid,{state:cid}])),usage:Object.fromEntries(ids.map((cid,i)=>[i+60,[cid]])),personalEvents:Object.fromEntries(ids.map((cid,i)=>[i+60,[cid]])),memorySummaries:Object.fromEntries(ids.map(cid=>[pair(cid),{memory:cid}]))};
 const before=structuredClone(data);
 assert.match(c.chenDisplayLabel(data,data.cards[1]),/实验 061/);
 const result=c.purgeOtherChenCards(data,'current',c.purgeExperimentData);
 assert.equal(result.count,2);assert.deepEqual([...result.numbers].sort(),[60,62]);
 assert.deepEqual(data.cards,before.cards.filter(row=>!['old1','old2'].includes(row.id)));
 assert.equal(data.cid,'current');assert.equal(data.mid,'m');
 for(const cid of ['current','other','similar']){
  assert.deepEqual(data.cognition[pair(cid)],before.cognition[pair(cid)]);
  assert.deepEqual(data.memorySummaries[pair(cid)],before.memorySummaries[pair(cid)]);
  assert.deepEqual(data.cognitiveHub[cid],before.cognitiveHub[cid]);
  assert.deepEqual(data.history.find(h=>h.cid===cid),before.history.find(h=>h.cid===cid));
  const n=before.experimentNumbers[pair(cid)];assert.deepEqual(data.usage[n],before.usage[n]);assert.deepEqual(data.personalEvents[n],before.personalEvents[n]);
 }
 assert.equal(data.history.length,3);
});
test('no cleanup if selected ID is missing, or not the exact requested role',()=>{
 const data={cards:[{id:'a',name:'陈允生'},{id:'b',name:'陈允生'},{id:'c',name:'周树生'}]};
 for(const id of ['missing','c']){const r=c.purgeOtherChenCards(data,id,()=>{throw Error('unexpected delete')});assert.equal(r.count,0);assert.equal(data.cards.length,3)}
 assert.equal(c.chenCleanupEntry(data,data.cards[2]),'');
});
