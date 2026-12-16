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

// Reverse scan must preserve the legacy chronological last-three result, including historical cutoffs.
test('recent cognitive situations retain the exact legacy selection',async()=>{
 const {readFileSync}=await import('node:fs'),vm=await import('node:vm');
 const source=readFileSync(new URL('./cognitive-core.mjs',import.meta.url),'utf8');
 const start=source.indexOf('function recentSituations('),end=source.indexOf('// Local resource allocation',start);
 const deps="const text=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';const admissibleOfflineEvidence=e=>!!e&&(!(e.source==='offline'&&e.offlineChapterId)||e.audit?.perceptionVersion===1);";
 const before=vm.runInNewContext(deps+"function recentSituations(branch,when){\n const events=new Map(branch.events.map(e=>[e.id,e]));\n return branch.history.filter(row=>!row.invalidated&&!row.discarded).flatMap(row=>{\n  const e=events.get(row.eventId);if(!admissibleOfflineEvidence(e)||!e.observed?.length||!(e.source==='chat'||e.source==='offline'&&row.offlineChapterId)||Date.parse(e.time)>Date.parse(when))return [];\n  const situation=e.behaviorDecision?.situation;\n  return [{id:e.id,time:e.time,...(e.source==='offline'?{source:'offline'}:{}),elapsedMinutes:Math.max(0,Math.round((Date.parse(when)-Date.parse(e.time))/60000)),\n   user:text(e.observed.filter(r=>r.actor==='mask').map(r=>r.text).join('\\n'),220),role:text(e.observed.filter(r=>r.actor==='role').map(r=>r.text).join('\\n'),220),\n   fastAnalysis:row.applied===false?'missing':'applied',interpretation:situation?.status==='observed'?text(situation.interpretation,150):'',uncertainty:text(situation?.uncertainty,120),\n   finalAppraisal:row.applied===false?'':text(e.understanding,150),revision:row.applied===false?'':text(e.appraisalRevision,120)}];\n }).slice(-3);\n}\n"+';recentSituations');
 const after=vm.runInNewContext(deps+source.slice(start,end)+';recentSituations');
 const events=Array.from({length:10000},(_,i)=>({id:'e'+i,time:new Date(1700000000000+i*60000).toISOString(),source:i%5?'chat':'offline',offlineChapterId:i%5?undefined:'c',audit:{perceptionVersion:i%2},observed:[{actor:'mask',text:'user '+i},{actor:'role',text:'reply '+i}],understanding:'u'}));
 const history=events.map((e,i)=>({eventId:e.id,offlineChapterId:e.offlineChapterId,invalidated:i%7===0,discarded:i%13===0,applied:i%3!==0}));history.push({eventId:'missing'});
 for(const n of [0,1,2,3,13,100,1000,9999,10000]){const branch={events,history:history.slice(0,n+1)},when=events[Math.min(n,9999)].time;assert.equal(JSON.stringify(after(branch,when)),JSON.stringify(before(branch,when)))}
});

test('indexed memory ranking and selected summaries equal full scans, including edits and historical corpora',()=>{
 const data=Array.from({length:80},(_,i)=>({start:i*2,end:i*2+2,text:['练琴与肖邦','party artist','睡眠 sleep','学习考试','我想我们','甲乙'.repeat(1500)+'later piano',''][i%7],pinned:i===3}));
 for(const q of ['练琴','钢琴','art','artist','sleep','piano','学习','我想','无关','','甲乙',null]){
  assert.deepEqual(rankSummaryText(data,q,undefined,{scope:'test:A'}),rankSummaryText(data,q));
  assert.deepEqual(selectSummaries(data,q,{scope:'test:A'}),selectSummaries(data,q));
 }
 data[0].text='修改后去旅行';data.splice(1,1);data.push({start:200,end:202,text:'new piano'});
 for(const q of ['练琴','旅行','art','piano'])assert.deepEqual(rankSummaryText(data,q,undefined,{scope:'test:A'}),rankSummaryText(data,q));
 const historical=data.slice(0,3);
 assert.deepEqual(rankSummaryText(historical,'piano',undefined,{scope:'test:A'}),rankSummaryText(historical,'piano'));
 assert.deepEqual(rankSummaryText(data,'piano',undefined,{scope:'test:A'}),rankSummaryText(data,'piano'));
 assert.deepEqual(rankSummaryText([{text:'unrelated'}],'piano',undefined,{scope:'test:B'}),rankSummaryText([{text:'unrelated'}],'piano'));
});
