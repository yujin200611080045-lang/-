import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRecallCue} from './cognitive-core.mjs';
import {rankSummaryText} from './memory-summary.mjs';
import {rankMemory,directMemory} from './cognitive-memory.mjs';
const situations=[{received:'钢琴排练遇到停电',sent:'我很难受',pastInnerVoice:'我想起了去年演出失败'}];
const cue=buildRecallCue('然后呢',situations);
const rows=[{id:'direct',text:'钢琴排练停电'},{id:'context',text:'去年演出失败以后不愿登台'},{id:'unrelated',text:'吃饭买水果'}];
test('recorded role experiences aid continuity but not greetings or changed topics',()=>{
 assert.ok(cue.includes('演出失败'));
 assert.equal(buildRecallCue('早安',situations),'');
 assert.equal(buildRecallCue('今天吃什么',situations),'');
 assert.ok(buildRecallCue('钢琴排练',situations).includes('停电'));
 assert.equal(buildRecallCue('然后呢',[]),'');
});
test('one local index lookup with independent fresh and contextual scores',()=>{
 const ranked=rankSummaryText(rows,'钢琴排练',r=>r.text,{contextQuery:cue,scope:'test-contextual'});
 assert.equal(ranked[0].row.id,'direct');
 assert.equal(ranked.find(r=>r.row.id==='context').match,'context');
 assert.equal(ranked.find(r=>r.row.id==='unrelated').score,0);
 const plain=rankSummaryText(rows,'钢琴排练',r=>r.text,{scope:'test-contextual'});
 assert.equal(plain.find(r=>r.row.id==='context').score,0);
});
test('only one context-only recall slot, direct query first',()=>{
 const branch={events:[],state:{unresolved:[],memoryRecall:[]}};
 const rank=q=>rankMemory(rows,branch,{emotion:[],mood:[]},q,'2026-12-17T10:00:00Z',new Map(),'test-context-memory',cue);
 const continuation=directMemory(rank('然后呢'),4);
 assert.equal(continuation.length,1);
 assert.equal(continuation[0].match,'context');
 assert.equal(directMemory(rank('钢琴排练'),4)[0].id,'direct');
});
test('long current message retains original index terms',()=>{
 const query='甲'.repeat(1000)+'钢琴排练';
 const ranked=rankSummaryText(rows,query,r=>r.text,{contextQuery:cue,scope:'test-long-query'});
 assert.ok(ranked.find(r=>r.row.id==='direct').score>0);
 assert.equal(buildRecallCue(query,situations),'');
});
test('multi-chunk record retains primary match over secondary-only match',()=>{
 const row={id:'long',text:'钢琴排练'+'甲'.repeat(3100)+'去年演出失败以后不愿登台'};
 const ranked=rankSummaryText([row],'钢琴排练',r=>r.text,{contextQuery:cue,scope:'test-chunks'});
 assert.ok(ranked[0].primaryScore>0);
 assert.notEqual(ranked[0].match,'context');
});
