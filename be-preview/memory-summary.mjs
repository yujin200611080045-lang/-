import {rankCognitiveRecords,prepareRetrieval,summaryPostingIndex} from './cognitive-retrieval.mjs?v=4';
// Boundaries are half-open message indexes, not bubble counts or turn counts.
export function memoryRanges(history,entries=[],recentLimit=500){
 const starts=[];let start=-1,completedEnd=0;
 for(let i=0;i<history.length;i++){
  if(history[i].role==='user'&&start<0)start=i;
  else if(history[i].role==='assistant'&&start>=0){starts.push(start);start=-1;completedEnd=i+1}
 }
 const cutoff=starts.length>recentLimit?starts[starts.length-recentLimit]:0;
 const summaries=[];let last=0;
 for(const e of [...entries].sort((a,b)=>a.start-b.start)){
  if(!Number.isInteger(e.start)||!Number.isInteger(e.end)||e.start<last||e.end<=e.start||e.end>completedEnd||typeof e.text!=='string'||!e.text.trim())continue;
  summaries.push(e);last=e.end;
 }
 const coverage=new Uint8Array(completedEnd);for(const e of summaries)coverage.fill(1,e.start,e.end);
 const covered=i=>coverage[i]===1;
 let available;
 let pendingRounds=0;for(let j=0;j<starts.length&&starts[j]<cutoff;j++){for(let i=starts[j];i<(starts[j+1]??completedEnd);i++)if(!covered(i)){pendingRounds++;break}}
 return {history,starts,cutoff,summaries,completedEnd,
  get available(){if(!available){available=[];for(let i=0;i<completedEnd;i++)if(!covered(i))available.push(i)}return available},
  pendingRounds,totalRounds:starts.length,recentRounds:Math.min(starts.length,recentLimit),
  recentHistory:history.slice(cutoff).filter((_,i)=>!covered(cutoff+i))};
}
export function summaryRange(w,first,last){
 if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last>w.completedEnd)throw Error('请选择有效的消息起止范围（仅已完成的聊天）');
 const start=first-1,end=last;
 if(w.summaries.some(e=>e.start<end&&e.end>start))throw Error('选定范围包含已总结消息，请选择未总结的范围');
 return {start,end,count:end-start,chunk:w.history.slice(start,end)};
}
export function defaultSummaryRange(w,first=w.available[0]+1){
 if(!Number.isInteger(first)||!w.available.includes(first-1))return null;
 const next=w.summaries.find(e=>e.start>=first-1);
 return {first,last:Math.min(first+19,w.completedEnd,next?.start??Infinity)};
}

// A completed round starts with one or more user messages and includes the assistant reply.
export function summaryRoundRange(w,first,last){
 if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last>w.totalRounds)throw Error('请选择有效的完整对话轮数');
 const range=summaryRange(w,w.starts[first-1]+1,w.starts[last]??w.completedEnd);
 return {...range,rounds:last-first+1};
}
export function defaultRoundRange(w,first){
 const free=i=>!w.summaries.some(e=>e.start<(w.starts[i+1]??w.completedEnd)&&e.end>w.starts[i]);
 if(first===undefined)first=w.starts.findIndex((_,i)=>free(i))+1;
 if(!Number.isInteger(first)||first<1||first>w.totalRounds||!free(first-1))return null;
 let last=first;
 while(last<Math.min(w.totalRounds,first+19)&&free(last))last++;
 return {first,last};
}

// Preserve the original ranges; selecting an excerpt never alters coverage or source history.
export const summaryId=r=>'summary:'+r.start+':'+r.end;
export function summaryExcerpt(value,query='',max=900){
 const s=String(value??'').trim();if(s.length<=max)return s;
 const pieces=[];for(let i=0;i<s.length;i+=Math.max(1,max-100))pieces.push({i,text:s.slice(Math.max(0,i-50),i+max-50)});
 const best=rankCognitiveRecords(pieces,query,r=>r.text,1)[0]?.row;
 return best&&best.i>0?'…'+best.text.slice(0,max-2)+'…':s.slice(0,max-1)+'…';
}
export function rankSummaryText(entries,query,content=r=>r.text,{scope}={}){
 const score=prepareRetrieval(query),values=entries.map(row=>String(content(row)??''));
 const candidates=summaryPostingIndex(scope)?.candidates(values,query)??null;
 return entries.map((row,index)=>{
  const s=values[index];let best;
  if(candidates&&!candidates.has(s))return {row,index,score:0,match:'candidate',topics:[],lexical:0};
  for(let i=0;i<s.length;i+=2800){
   const part=score(null,i,s.slice(i,i+3000));
   if(!best||part.score>=best.score)best=part;
  }
  return {row,index,score:best?.score??0,match:best?.match??'candidate',topics:best?.topics??[],lexical:best?.lexical??0};
 }).sort((a,b)=>b.score-a.score||b.index-a.index);
}
export function selectSummaries(entries,query,{max=10,budget=12000,scope}={}){
 const ranked=rankSummaryText(entries,query,undefined,{scope}).filter(x=>x.score>0),picked=[],seen=new Set();
 function add(r){if(!r||seen.has(summaryId(r))||picked.length>=max)return;seen.add(summaryId(r));picked.push(r)}
 entries.filter(r=>r.pinned===true).slice(-3).forEach(add);
 ranked.slice(0,5).forEach(x=>add(x.row));
 entries.slice(-3).reverse().forEach(add);
 ranked.forEach(x=>add(x.row));
 let left=budget;return picked.flatMap(r=>{if(left<160)return [];const text=summaryExcerpt(r.text,query,Math.min(1400,left-100));left-=text.length+100;return [{...r,text,excerpt:text!==r.text}]})
 .sort((a,b)=>a.start-b.start);
}
export function editSummary(entries,id,patch){
 const i=entries.findIndex(r=>summaryId(r)===id);if(i<0)throw Error('记忆已变化，请重新打开');
 const old=entries[i];
 if(typeof patch.expectedText==='string'&&old.text!==patch.expectedText)throw Error('记忆已变化，请重新打开');
 if(patch.delete===true)return entries.filter((_,j)=>j!==i);
 const next={...old};
 if(typeof patch.pinned==='boolean')next.pinned=patch.pinned;
 if(typeof patch.text==='string'){const value=patch.text.trim();if(!value||value.length>50000)throw Error('请输入有效记忆正文（最多50000字）');next.text=value;next.editedAt=patch.editedAt;next.userEdited=true}
 return entries.map((r,j)=>j===i?next:r);
}
