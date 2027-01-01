import {summaryExcerpt,rankSummaryText} from './memory-summary.mjs?v=9';
// Original bounded memory retrieval. Scores are engineering heuristics, not psychology.
import {rankCognitiveRecords} from './cognitive-retrieval.mjs?v=3';
import {recallEvidence} from './cognitive-experience-source.mjs?v=3';
const clip=(x,n=160)=>typeof x==='string'?x.trim().slice(0,n):'';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const hash=x=>{let h=2166136261;for(const c of String(x)){h=Math.imul(h^c.charCodeAt(0),16777619)}return (h>>>0).toString(36)};
export const memoryKey=row=>'mem:'+String(row.eventId??row.id??'legacy')+':'+hash(row.text);
// An event may now store several independently sourced memories. Old archives use the single field.
export function eventMemoryCandidates(event){
 if(Array.isArray(event?.memoryCandidates))return event.memoryCandidates.filter(r=>r?.text);
 if(event?.memoryCandidate?.text)return [event.memoryCandidate];
 // Derive recall views from accepted app records, including old records.
 // No second store, no invented feelings, no reader-only narrative or future plans.
 if(event?.source==='offstage'&&event.offstage?.summary&&event.observed?.some(o=>o.actor==='role'&&o.text===event.offstage.summary))
  return [{text:clip(event.offstage.summary,220),kind:'subjective',focus:'experience',basis:'幕外已保存的角色亲历摘要',sourceIds:[event.id],source:'offstage'}];
 if(event?.source==='inspectphone')return (event.phoneThreads??[]).flatMap(t=>{
  const messages=(t.messages??[]).filter(m=>['role','contact'].includes(m.sender)&&clip(m.text,500));
  if(!messages.length||!clip(t.name,48))return [];
  return [{text:clip('与'+t.name+'的已保存手机对话：'+messages.map(m=>(m.sender==='role'?'我：':t.name+'：')+m.text).join('；'),650),kind:'reported',focus:'social',person:t.name,basis:'实际保存的角色手机消息；对方说过不等于事实',sourceIds:[event.id],source:'inspectphone'}];
 });
 return [];
}
// Optional same-call experiential memory. Only exact observed quotations can
// authorize entries; names are branch-local references, not global identities.
export function normalizeExperienceCandidates(raw){
 const seen=new Set();
 return (Array.isArray(raw)?raw.slice(0,4):[]).flatMap(r=>{
  const text=clip(r?.text,320),quote=clip(r?.quote,240),person=clip(r?.person,48);
  if(!text||quote.length<2||!['role','mask','reported'].includes(r.actor)||seen.has(text))return [];
  seen.add(text);
  const focus=['self','social','experience'].includes(r.focus)?r.focus:'experience';
  return [{text,quote,actor:r.actor,focus,...(person&&quote.includes(person)?{person}: {})}];
 });
}
export function captureExperiences(raw,observed,id,time){
 return normalizeExperienceCandidates(raw).flatMap(r=>observed.some(o=>o.actor===r.actor&&o.text.includes(r.quote))?[{...r,basis:r.quote,sourceIds:[id],occurredFrom:time,occurredAt:time,capture:'turn'}]:[]);
}
export function replacesExperience(row,candidate){
 return row.capture==='turn'
  ?(candidate.replacesMemoryKeys??[]).includes(memoryKey(row))
  :(candidate.sourceIds??[]).includes(row.eventId);
}
export function memoryOccurrence(events,ids){
 const times=events.filter(e=>ids.includes(e.id)&&Number.isFinite(Date.parse(e.time))).map(e=>e.time).sort((a,b)=>Date.parse(a)-Date.parse(b));
 return times.length?{occurredFrom:times[0],occurredAt:times.at(-1)}:{};
}
export function memoryMetadata(raw,events,ids){
 const chosen=events.filter(e=>ids.includes(e.id)),importance=chosen.map(e=>e.importance).filter(Number.isFinite);
 const emotions=[...new Set(chosen.flatMap(e=>(e.emotion??[]).filter(r=>Number.isFinite(r.delta)&&Math.abs(r.delta)>=5).map(r=>r.label)))].slice(0,6);
 const why=clip(raw?.whyRemembered,200),feeling=clip(raw?.feeling,200);
 return {importance:importance.length?Math.max(...importance):null,emotionTags:emotions,...(why?{whyRemembered:why}:{}),...(feeling?{subjectiveFeeling:feeling}:{})};
}
export function rankMemory(pool,branch,current,query,when,events=new Map(branch.events.map(e=>[e.id,e])),scope,contextQuery=''){
 const now=Date.parse(when);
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
 return rankSummaryText(rows,query,r=>[r.text,r.person,r.memoryMeta.whyRemembered,r.memoryMeta.subjectiveFeeling].filter(Boolean).join(' '),{scope,contextQuery}).map(x=>{
  const r=x.row;
  const score=x.score+(r.pinned===true?4:0)+((r.importance??35)/100)*4+r.activity/100*3+Math.min(r.emotional,2)*2+(r.unresolved?5:0);
  return {...r,recallQuery:x.match==='context'?contextQuery:query,match:x.match,topics:x.topics,lexicalScore:x.score,primaryScore:x.primaryScore??x.score,score};
 }).sort((a,b)=>b.score-a.score||a.memoryId.localeCompare(b.memoryId));
}
// The highest ranked representation wins a direct slot; an original detail can
// still be selected separately as a linked candidate, not independent evidence.
export function directMemory(ranked,max=4,{includePinned=false}={}){
 const selected=[];let contextual=0;
 if(max<=0)return selected;
 // Keep explicitly pinned summaries, but reserve a direct relevance slot where possible.
 if(includePinned){const cap=Math.min(3,max>1?max-1:max);for(const row of ranked){if(row.pinned===true&&!selected.some(other=>(row.consolidatedInto??[]).includes(other.eventId)||(other.consolidatedInto??[]).includes(row.eventId))){selected.push(row);if(selected.length>=cap)break;}}}
 // Preserve direct matches first; a single supplemental continuity-only slot may fill unused space.
 const ordered=ranked.some(r=>r.match==='context')?[...ranked.filter(r=>r.match!=='context'),...ranked.filter(r=>r.match==='context')]:ranked;
 for(const row of ordered){
  if(selected.length>=max)break;
  if(selected.includes(row)||!(row.lexicalScore>0)||row.match==='context'&&contextual>=1)continue;
  if(selected.some(other=>(row.consolidatedInto??[]).includes(other.eventId)||(other.consolidatedInto??[]).includes(row.eventId)))continue;
  selected.push(row);if(row.match==='context')contextual++;if(selected.length>=max)break;
 }
 return selected;
}
export function memoryCard(r,{summaryChars=180}={}){
 const source=r.provenance?recallEvidence(r.provenance,r.kind):null;
 return {id:r.memoryId,...(/^summary:\d+:\d+$/.test(r.id??'')?{summaryRef:r.id}:{}),text:summaryExcerpt(r.text,r.recallQuery,/^summary:\d+:\d+$/.test(r.id??'')?summaryChars:180),...(r.occurredAt?{occurredFrom:r.occurredFrom??r.occurredAt,occurredAt:r.occurredAt}:{}),kind:r.kind??'subjective',...(r.playerRevision?{playerRevision:r.playerRevision}:{}),...(r.source?{source:r.source}:{}),...(source?{provenance:source}:{}),...(r.person?{person:r.person}:{}),...(r.focus?{focus:r.focus}:{}),basis:clip(r.basis,100),importance:r.importance,activity:r.activity,...(r.consolidatedInto?.length?{consolidatedInto:r.consolidatedInto}:{}),
  ...(r.memoryMeta.subjectiveFeeling?{subjectiveFeeling:clip(r.memoryMeta.subjectiveFeeling,120)}:{}),...(r.memoryMeta.whyRemembered?{whyRemembered:clip(r.memoryMeta.whyRemembered,100)}:{}),
  recall:{match:r.match,emotional:r.emotional>0,unresolved:r.unresolved,topics:r.topics}};
}
// Derive links on demand from live, scoped records. No second memory database.
// Co-selection is a retrieval hint; shared source is provenance, not independent corroboration.
export function relatedMemory(ranked,anchors,branch,when,{includeTopicOverlap=true,excludeIds=[]}={}){
 const now=Date.parse(when);if(!Number.isFinite(now)||!anchors.length)return [];
 const ids=new Set([...anchors.map(r=>r.memoryId),...excludeIds]),available=new Map(ranked.map(r=>[r.memoryId,r])),out=new Map();
 const record=(anchor,row,type,count=1)=>{
  if(!row||ids.has(row.memoryId))return;
  const score=type==='shared-source'?100:type==='co-recalled'?50+count:10+count;
  const old=out.get(row.memoryId);if(!old||score>old.score)out.set(row.memoryId,{row,anchorId:anchor.memoryId,type,count,score});
 };
 const live=new Set(branch.history.filter(h=>!h.invalidated&&!h.discarded&&h.applied!==false).map(h=>h.eventId));
 const co=new Map();
 for(const event of branch.events){
  // Most events have no recorded recall. Skip before parsing dates or allocating sets.
  if(!event.memorySelection?.length||!live.has(event.id)||event.audit?.commit==='skipped')continue;
  const at=Date.parse(event.time);if(!Number.isFinite(at)||at>now)continue;
  // Old ID-only and advisory selections do not establish an evidenced co-use link.
  const used=[...new Set(event.memorySelection.filter(r=>r.mode==='same-call-evidenced'&&r.reportedInfluence===true).map(r=>r.id))];
  for(const anchor of anchors)if(used.includes(anchor.memoryId))for(const id of used){
   if(ids.has(id)||!available.has(id))continue;
   const key=JSON.stringify([anchor.memoryId,id]),times=co.get(key)??[];times.push(at);co.set(key,times);
  }
 }
 for(const anchor of anchors){
  const sourceIds=new Set(anchor.sourceIds??[anchor.eventId].filter(Boolean));
  for(const row of ranked){
   if((row.sourceIds??[row.eventId].filter(Boolean)).some(id=>sourceIds.has(id)))record(anchor,row,'shared-source');
   const times=co.get(JSON.stringify([anchor.memoryId,row.memoryId]));
   if(times?.length>=2){
    times.sort((a,b)=>a-b);let episodes=0,last=-Infinity;
    for(const t of times){if(t-last>30*60000)episodes++;last=t}
    if(episodes>=2)record(anchor,row,'co-recalled',episodes);
   }
  }
  // Lexical + topic overlap is only a possible association, never an observed link.
  if(includeTopicOverlap){
   const hints=rankCognitiveRecords(ranked,summaryExcerpt(anchor.text,anchor.recallQuery,180),row=>row.text,8);
   for(const hint of hints)if(hint.lexical>=2&&hint.topics.length)record(anchor,hint.row,'topic-overlap',hint.lexical);
  }
 }
 return [...out.values()].sort((a,b)=>b.score-a.score||b.row.score-a.row.score||a.row.memoryId.localeCompare(b.row.memoryId)).slice(0,3);
}
export function memoryCandidates(ranked,direct,seed,branch,when,associations){
 const taken=new Set(direct.map(r=>r.memoryId)),out=[];
 function pick(r,reason,link){if(!r||taken.has(r.memoryId))return;taken.add(r.memoryId);out.push({id:'candidate:memory:'+r.memoryId,sourceId:r.memoryId,category:'memory',details:memoryCard(r),relevance:'undetermined',reason,...(link?{association:link}:{})});}
 const remaining=()=>ranked.filter(r=>!taken.has(r.memoryId));
 pick(ranked.find(r=>!taken.has(r.memoryId)&&(r.unresolved)),'unfinished');
 const link=branch?(associations??relatedMemory(ranked,direct.slice(0,2),branch,when)).find(x=>taken.has(x.anchorId)&&!taken.has(x.row.memoryId)):null;
 if(link)pick(link.row,'linked',{anchorId:link.anchorId,type:link.type,count:link.count});
 pick(ranked.find(r=>!taken.has(r.memoryId)&&(r.pinned===true)),'pinned');
 pick(ranked.find(r=>!taken.has(r.memoryId)&&(r.emotional>0)),'emotional');
 pick(ranked.find(r=>!taken.has(r.memoryId)&&(r.lexicalScore>0)),'topic');
 if(out.length<3)pick(ranked.find(r=>!taken.has(r.memoryId)&&(r.importance>=70)),'important');
 // At most one deterministic associative candidate, not automatic memory injection.
 if(out.length<3){const pool=remaining();if(pool.length&&parseInt(hash(seed),36)%5===0)pick(pool[parseInt(hash(seed+':association'),36)%pool.length],'association');}
 if(out.length<3)pick(ranked.find(r=>!taken.has(r.memoryId)&&(r.recent>=.5)),'recent');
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
// Same-call self-report, with a verifiable quote from the actual saved role output.
const useEffects=new Set(['understanding','feeling','choice','expression']);
export function normalizeMemoryUses(raw){
 if(!Array.isArray(raw))return [];
 return raw.slice(0,8).flatMap(r=>{
  if(!r||typeof r.id!=='string'||!r.id||r.id.length>160||!useEffects.has(r.effect)||!['reply','innerVoice'].includes(r.channel))return [];
  if(typeof r.quote!=='string'||r.quote.trim().length<3||r.quote.length>120||typeof r.reason!=='string'||!r.reason.trim()||r.reason.length>120)return [];
  return [{id:r.id,effect:r.effect,channel:r.channel,quote:r.quote.trim(),reason:r.reason.trim()}];
 });
}
export function verifyMemoryUses(raw,context,observed,innerVoice){
 const shown=new Map((context?.memory??[]).filter(r=>typeof r.id==='string').map(r=>[r.id,r]));
 const roleWords=(observed??[]).filter(r=>r.actor==='role').map(r=>r.text);
 const out=[],seen=new Set();
 for(const use of normalizeMemoryUses(raw)){
  if(seen.has(use.id)||!shown.has(use.id))continue;
  const words=use.channel==='innerVoice'?[innerVoice]:roleWords;
  if(!words.some(v=>typeof v==='string'&&v.includes(use.quote)))continue;
  seen.add(use.id);
  out.push({...use,mode:'same-call-evidenced',reportedInfluence:true});
  if(out.length>=2)break;
 }
 return out;
}
export function evolveMemoryRecall(rows,event){
 if(!event.memorySelection?.length)return rows??[];
 let next=[...(rows??[])];
 for(const use of event.memorySelection){
  // Keep old saved events readable; new unsupported ID-only reports never reinforce recall.
  if(use.mode==='same-call-unverified')continue;
  const old=next.find(r=>r.id===use.id);
  next=[...next.filter(r=>r.id!==use.id),{id:use.id,count:(old?.count??0)+1,lastAt:event.time,lastEventId:event.id,reportedInfluence:use.reportedInfluence}];
 }
 return next.slice(-160);
}

// Build a read-only archive from active event records, not a second persisted memory store.
export function archivedMemory(branch,when,{includeConsolidated=false}={}){
 const cutoff=Date.parse(when);if(!Number.isFinite(cutoff))return [];
 const live=new Set(branch.history.filter(h=>!h.invalidated&&!h.discarded&&h.applied!==false).map(h=>h.eventId));
 const events=branch.events.filter(e=>live.has(e.id)&&e.audit?.commit!=='skipped'&&Date.parse(e.time)<=cutoff);
 const covered=new Map(),byKey=new Map();
 for(const e of events)if(e.source==='reflection')for(const candidate of eventMemoryCandidates(e)){
  for(const id of candidate.sourceIds??[]){const refs=covered.get(id)??[];refs.push(e.id);covered.set(id,refs)}
  for(const key of candidate.replacesMemoryKeys??[]){const refs=byKey.get(key)??[];refs.push(e.id);byKey.set(key,refs)}
 }
 const byId=new Map(events.map(e=>[e.id,e]));
 return events.flatMap(e=>eventMemoryCandidates(e).flatMap(candidate=>{
  const refs=candidate.capture==='turn'?byKey.get(memoryKey({...candidate,eventId:e.id})):covered.get(e.id);
  if(refs?.length&&!includeConsolidated)return [];
  return [{kind:'subjective',...candidate,...(e.provenance?{provenance:e.provenance}:{}),...memoryOccurrence((candidate.sourceIds??(e.source==='reflection'?[]:[e.id])).map(id=>byId.get(id)).filter(Boolean),candidate.sourceIds??(e.source==='reflection'?[]:[e.id])),eventId:e.id,time:e.time,...(refs?.length?{consolidatedInto:[...new Set(refs)]}:{})}];
 }));
}
