import {summaryExcerpt,rankSummaryText} from './memory-summary.mjs?v=3';
// Original bounded memory retrieval. Scores are engineering heuristics, not psychology.
import {rankCognitiveRecords} from './cognitive-retrieval.mjs?v=1';
const clip=(x,n=160)=>typeof x==='string'?x.trim().slice(0,n):'';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const hash=x=>{let h=2166136261;for(const c of String(x)){h=Math.imul(h^c.charCodeAt(0),16777619)}return (h>>>0).toString(36)};
export const memoryKey=row=>'mem:'+String(row.eventId??row.id??'legacy')+':'+hash(row.text);
export function memoryMetadata(raw,events,ids){
 const chosen=events.filter(e=>ids.includes(e.id)),importance=chosen.map(e=>e.importance).filter(Number.isFinite);
 const emotions=[...new Set(chosen.flatMap(e=>(e.emotion??[]).filter(r=>Number.isFinite(r.delta)&&Math.abs(r.delta)>=5).map(r=>r.label)))].slice(0,6);
 const why=clip(raw?.whyRemembered,200),feeling=clip(raw?.feeling,200);
 return {importance:importance.length?Math.max(...importance):null,emotionTags:emotions,...(why?{whyRemembered:why}:{}),...(feeling?{subjectiveFeeling:feeling}:{})};
}
export function rankMemory(pool,branch,current,query,when){
 const now=Date.parse(when),events=new Map(branch.events.map(e=>[e.id,e]));
 const active=new Set(branch.state.unresolved??[]),usage=new Map((branch.state.memoryRecall??[]).map(r=>[r.id,r]));
 const emotionLabels=new Set([...(current.emotion??[]),...(current.mood??[])].filter(r=>Number.isFinite(r.value)&&Math.abs(r.value)>=20).map(r=>r.label));
 const seen=new Set();
 const rows=pool.filter(r=>r.kind!=='unknown'&&clip(r.text)).flatMap(row=>{
  const id=memoryKey(row);if(seen.has(id))return [];seen.add(id);
  const event=events.get(row.eventId),sourceIds=row.sourceIds??[row.eventId].filter(Boolean),meta=row.memoryMeta??{};
  const date=Date.parse(row.time??event?.time??''),recent=Number.isFinite(date)?2**(-Math.max(0,now-date)/86400000/7):0;
  if(Number.isFinite(date)&&date>now)return [];
  const importance=Number.isFinite(meta.importance)?meta.importance:Number.isFinite(event?.importance)?event.importance:null;
  const emotional=(meta.emotionTags??[]).filter(x=>emotionLabels.has(x)).length;
  const unresolved=sourceIds.some(x=>active.has(x));
  const u=usage.get(id),last=Date.parse(u?.lastAt??''),reactivation=Number.isFinite(last)?2**(-Math.max(0,now-last)/86400000/14):0;
  const activity=clamp(Math.round(100*(.5*recent+.3*reactivation+.2*(importance??35)/100)),0,100);
  return [{...row,memoryId:id,memoryMeta:meta,importance,activity,emotional,unresolved,recent,reactivation,usedCount:u?.count??0}];
 });
 return rankSummaryText(rows,query,r=>[r.text,r.memoryMeta.whyRemembered,r.memoryMeta.subjectiveFeeling].filter(Boolean).join(' ')).map(x=>{
  const r=x.row;
  const score=x.score+(r.pinned===true?4:0)+((r.importance??35)/100)*4+r.activity/100*3+Math.min(r.emotional,2)*2+(r.unresolved?5:0);
  return {...r,recallQuery:query,match:x.match,topics:x.topics,lexicalScore:x.score,score};
 }).sort((a,b)=>b.score-a.score||a.memoryId.localeCompare(b.memoryId));
}
export function memoryCard(r){
 return {id:r.memoryId,text:summaryExcerpt(r.text,r.recallQuery,180),kind:r.kind??'subjective',basis:clip(r.basis,100),importance:r.importance,activity:r.activity,
  ...(r.memoryMeta.subjectiveFeeling?{subjectiveFeeling:clip(r.memoryMeta.subjectiveFeeling,120)}:{}),...(r.memoryMeta.whyRemembered?{whyRemembered:clip(r.memoryMeta.whyRemembered,100)}:{}),
  recall:{match:r.match,emotional:r.emotional>0,unresolved:r.unresolved,topics:r.topics}};
}
export function memoryCandidates(ranked,direct,seed){
 const taken=new Set(direct.map(r=>r.memoryId)),out=[];
 function pick(r,reason){if(!r||taken.has(r.memoryId))return;taken.add(r.memoryId);out.push({id:'candidate:memory:'+r.memoryId,sourceId:r.memoryId,category:'memory',details:memoryCard(r),relevance:'undetermined',reason});}
 const remaining=()=>ranked.filter(r=>!taken.has(r.memoryId));
 pick(remaining().find(r=>r.unresolved),'unfinished');
 pick(remaining().find(r=>r.pinned===true),'pinned');
 pick(remaining().find(r=>r.emotional>0),'emotional');
 pick(remaining().find(r=>r.lexicalScore>0),'topic');
 if(out.length<3)pick(remaining().find(r=>r.importance>=70),'important');
 // At most one deterministic associative candidate, not automatic memory injection.
 if(out.length<3){const pool=remaining();if(pool.length&&parseInt(hash(seed),36)%5===0)pick(pool[parseInt(hash(seed+':association'),36)%pool.length],'association');}
 if(out.length<3)pick(remaining().find(r=>r.recent>=.5),'recent');
 return out.slice(0,3);
}
export function memorySelection(context,decision){
 if(decision?.status!=='planned')return [];
 const selected=new Set(decision.evidenceIds??[]),out=new Map();
 for(const r of context.memory??[])if(selected.has(r.id))out.set(r.id,{id:r.id,mode:'direct',reportedInfluence:false});
 for(const r of decision.recalledExperiences??[])if(r.category==='memory'&&selected.has(r.id)&&(context.experienceCandidates??[]).some(x=>x.id===r.id&&x.sourceId===r.sourceId))out.set(r.sourceId,{id:r.sourceId,mode:r.reason??'candidate',reportedInfluence:false});
 for(const change of decision.provisional?.changes??[])for(const source of change.sources??[])if(source.module==='memory'&&(context.memory??[]).some(r=>r.id===source.sourceId)){
  const prev=out.get(source.sourceId);out.set(source.sourceId,{id:source.sourceId,mode:prev?.mode??'direct',reportedInfluence:true});
 }
 return [...out.values()].slice(0,8);
}
export function evolveMemoryRecall(rows,event){
 if(!event.memorySelection?.length)return rows??[];
 let next=[...(rows??[])];
 for(const use of event.memorySelection){
  const old=next.find(r=>r.id===use.id);
  next=[...next.filter(r=>r.id!==use.id),{id:use.id,count:(old?.count??0)+1,lastAt:event.time,lastEventId:event.id,reportedInfluence:use.reportedInfluence}];
 }
 return next.slice(-160);
}

// Build a read-only archive from active event records, not a second persisted memory store.
export function archivedMemory(branch,when){
 const cutoff=Date.parse(when);if(!Number.isFinite(cutoff))return [];
 const live=new Set(branch.history.filter(h=>!h.invalidated&&!h.discarded&&h.applied!==false).map(h=>h.eventId));
 const events=branch.events.filter(e=>live.has(e.id)&&e.audit?.commit!=='skipped'&&Date.parse(e.time)<=cutoff);
 const covered=new Set(events.filter(e=>e.source==='reflection'&&e.memoryCandidate?.text).flatMap(e=>e.memoryCandidate.sourceIds??[]));
 return events.filter(e=>e.memoryCandidate?.text&&!covered.has(e.id)).map(e=>({kind:'subjective',...e.memoryCandidate,eventId:e.id,time:e.time}));
}
