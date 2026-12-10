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
 const available=[];for(let i=0;i<completedEnd;i++)if(!covered(i))available.push(i);
 let pendingRounds=0;for(let j=0;j<starts.length&&starts[j]<cutoff;j++){for(let i=starts[j];i<(starts[j+1]??completedEnd);i++)if(!covered(i)){pendingRounds++;break}}
 return {history,starts,cutoff,summaries,completedEnd,available,pendingRounds,totalRounds:starts.length,recentRounds:Math.min(starts.length,recentLimit),recentHistory:history.filter((_,i)=>i>=cutoff&&!covered(i))};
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
