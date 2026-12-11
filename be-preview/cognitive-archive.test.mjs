import assert from 'node:assert/strict';
import {selectSummaries,editSummary,summaryId,summaryExcerpt} from './memory-summary.mjs';
import {archivedMemory,rankMemory} from './cognitive-memory.mjs';
import {CognitiveCore as C,StateStore as S} from './cognitive-core.mjs';
const entries=Array.from({length:60},(_,i)=>({start:i*2,end:i*2+2,text:i===0?'早年的陶瓷雕塑经历':'普通散步 '+i,pinned:i===1}));
const chosen=selectSummaries(entries,'陶瓷雕塑');
assert.ok(chosen.some(r=>r.start===0));
assert.ok(chosen.some(r=>r.pinned));
assert.ok(chosen.length<=10);
assert.ok(summaryExcerpt('普通文字'.repeat(200)+'陶瓷雕塑', '陶瓷雕塑',180).includes('陶瓷雕塑'));
const edited=editSummary(entries,summaryId(entries[0]),{text:'修改后的经历',editedAt:'2026-12-11',pinned:true});
assert.equal(edited[0].end,2);assert.equal(edited[0].userEdited,true);assert.equal(entries[0].text,'早年的陶瓷雕塑经历');
const t='2026-12-11T00:00:00Z',scope={roleId:'r',maskId:'m',branchId:'b'};
let h=C.enable(null,scope,true);
const branch=S.read(h,scope);
const events=Array.from({length:90},(_,i)=>({id:'e'+i,time:t,source:'chat',observed:[{actor:'mask',text:'旧经历'},{actor:'role',text:'记得'}],memoryCandidate:{text:i===0?'陶瓷雕塑':'普通散步 '+i,basis:'经历'},importance:40}));
const history=events.map((e,i)=>({eventId:e.id,version:i+1,applied:true}));
let populated={...branch,events,history,state:{...branch.state,memory:events.slice(-80).map(e=>({...e.memoryCandidate,eventId:e.id}))}};
h=S.write(h,scope,populated);
assert.equal(archivedMemory(populated,t).length,90);
assert.ok(C.prepare(h,scope,'陶瓷雕塑',t).context.memory.some(x=>x.text==='陶瓷雕塑'));
const invalid={...populated,history:history.map((r,i)=>i===0?{...r,invalidated:'deleted'}:r)};
assert.ok(!archivedMemory(invalid,t).some(r=>r.eventId==='e0'));
const ref={id:'ref',source:'reflection',time:t,memoryCandidate:{text:'整合的陶瓷雕塑',sourceIds:['e0']}};
assert.ok(!archivedMemory({...populated,events:[...events,ref],history:[...history,{eventId:'ref',applied:true}]},t).some(r=>r.eventId==='e0'));

const long=[{start:0,end:2,text:'普通文字'.repeat(1200)+'陶瓷雕塑'},...entries.slice(1)];assert.ok(selectSummaries(long,'陶瓷雕塑').some(r=>r.start===0&&r.text.includes('陶瓷雕塑')));

assert.equal(C.memoryArchive(h,scope,t).length,90);assert.equal(C.memoryArchive(h,{...scope,maskId:'other'},t).length,0);
