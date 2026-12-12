import test from 'node:test';
import assert from 'node:assert/strict';
import {rankCognitiveRecords,retrievalTopics} from './cognitive-retrieval.mjs';
import {memoryRanges,rankSummaryText,selectSummaries} from './memory-summary.mjs';

// Independent reference for the old score, ordering and matching semantics.
const generic=new Set('我想 我们 你们 你的 我的 他的 她的 自己 对方 角色 现在 一个 这个 那个 就是 可以 觉得 这样 什么 怎么 时候 还有 因为 所以 不是 真的 可能 没有 如果 之前 之后 今天 最近'.split(' '));
function legacyRank(rows,query,content,max=Infinity,includeUnmatched=false){
 const q=typeof query==='string'?query.toLowerCase().slice(0,1600):'',keys=new Set(q.match(/[a-z0-9]{3,}/g)??[]);
 for(let i=0;i<q.length-1;i++){const t=q.slice(i,i+2);if(/^[\u3400-\u9fff]{2}$/.test(t)&&!generic.has(t))keys.add(t)}
 const tags=new Set(retrievalTopics(query));
 return rows.map((row,index)=>{
  const v=content(row),body=typeof v==='string'?v.toLowerCase().slice(0,3000):'',lexical=[...keys].filter(t=>body.includes(t)).length;
  const topics=retrievalTopics(body).filter(t=>tags.has(t));
  return {row,index,score:Math.min(lexical,12)*2+topics.length*3,lexical,topics,match:lexical?'wording':topics.length?'topic':'candidate'};
 }).filter(r=>includeUnmatched||r.score>0).sort((a,b)=>b.score-a.score||b.index-a.index).slice(0,max);
}
function legacySummary(rows,query){
 return rows.map((row,index)=>{
  const parts=[],s=row.text;
  for(let i=0;i<s.length;i+=2800)parts.push({text:s.slice(i,i+3000)});
  const best=legacyRank(parts,query,r=>r.text,1,true)[0];
  return {row,index,score:best?.score??0,match:best?.match??'candidate',topics:best?.topics??[],lexical:best?.lexical??0};
 }).sort((a,b)=>b.score-a.score||b.index-a.index);
}
const phrases=['喜欢音乐，晚上练琴','我想自己待，别联系我','上课考试，学习','sleep BUSY tomorrow','争吵以后道歉','喜欢音乐，晚上练琴','吃饭 午饭 早餐','无具体话题',''];
const rows=Array.from({length:120},(_,i)=>({start:i*2,end:i*2+2,text:(i%4===0?'无关描述'.repeat(850):'')+phrases[i%phrases.length],pinned:i===1}));
test('optimized matching retains identical scores, ties and topic order for short, long and empty queries',()=>{
 for(const q of [...phrases,'A'.repeat(1700)+'sleep','睡觉'.repeat(1000),null]){
  for(const max of [0,1,5,Infinity])for(const includeUnmatched of [false,true])
   assert.deepEqual(rankCognitiveRecords(rows,q,r=>r.text,max,{includeUnmatched}),legacyRank(rows,q,r=>r.text,max,includeUnmatched));
  assert.deepEqual(rankSummaryText(rows,q),legacySummary(rows,q));
 }
});
test('memory edits stay visible without persistent scoring cache; long later chunk still wins',()=>{
 const query='音乐练琴',entries=[{start:0,end:2,text:'无关内容'.repeat(1000)+'音乐练琴'},{start:2,end:4,text:'早餐'}];
 assert.equal(rankSummaryText(entries,query)[0].row,entries[0]);
 entries[0].text='早餐';entries[1].text='音乐练琴';
 assert.equal(rankSummaryText(entries,query)[0].row,entries[1]);
 assert.ok(selectSummaries(entries,query).some(e=>e.start===2&&e.text==='音乐练琴'));
});
test('large history preserves ranges, pending round count, recent suffix and unfinished input',()=>{
 const history=Array.from({length:40001},(_,i)=>({role:i%2?'assistant':'user',content:String(i)}));
 const w=memoryRanges(history,[{start:0,end:20000,text:'old'},{start:39990,end:39994,text:'new'}],500);
 assert.equal(w.totalRounds,20000);assert.equal(w.cutoff,39000);assert.equal(w.pendingRounds,9500);
 assert.equal(w.recentHistory.length,997);assert.equal(w.recentHistory.at(-1),history.at(-1));
 assert.equal(w.available.length,19996);assert.equal(w.available[0],20000);assert.equal(w.available.at(-1),39999);
 assert.equal(w.available,w.available);
});
