// Branch-local, read-only evidence links. Shared provenance is not causality.
// Use the existing ranked memory corpus (including unmatched entries), not a
// new store. Never recursively traverse a memory found by association.
import {rankCognitiveRecords} from './cognitive-retrieval.mjs?v=5';
const list=v=>Array.isArray(v)?v:[];
const norm=s=>String(s??'').replace(/\s+/g,'').toLowerCase();
const invalidKind=new Set(['unknown','inferred','inference','player-revision']);
const usable=row=>row?.memoryId&&row.text&&!row.playerRevision&&!row.userEdited&&!invalidKind.has(row.kind);
const sourceIds=row=>Array.isArray(row.sourceIds)?row.sourceIds:[row.eventId].filter(Boolean);
const evidenceFor=(row,module)=>{
 if(module==='development')return list(row.evidence).map(p=>({id:p.eventId,quote:p.quote}));
 if(module==='belief'){const history=list(row.evidence),latestRevision=history.findLastIndex(e=>e.action==='revise');return history.slice(Math.max(0,latestRevision)).filter(e=>e.action!=='challenge'&&e.action!=='resolve').flatMap(e=>{
  const quotes=list(e.quotes);return list(e.sourceIds).map(id=>({id,quote:quotes.find(q=>q.eventId===id)?.quote??''}));
 });}
 return list(row.attempts).map(a=>({id:a.sourceEventId,quote:a.roleQuote}));
};
export function createCognitionMemoryLinks(ranked,branch,when){
 const now=Date.parse(when);
 let live=null,bySource=null;
 function liveIds(){
  if(live)return live;
  const events=new Map(list(branch.events).map(e=>[e.id,e]));
  live=new Set(list(branch.history).filter(h=>!h.invalidated&&!h.discarded&&h.applied!==false).map(h=>h.eventId).filter(id=>{
   const e=events.get(id);return e&&e.audit?.commit!=='skipped'&&Number.isFinite(Date.parse(e.time))&&Date.parse(e.time)<=now;
  }));
  return live;
 }
 function index(){if(bySource)return bySource;bySource=new Map();const live=liveIds();
 for(const row of list(ranked)){
  const ids=sourceIds(row);
  if(!usable(row)||!ids.length||!ids.every(id=>live.has(id))||!live.has(row.eventId))continue;
  for(const id of new Set(ids)){
   const group=bySource.get(id)??[];group.push(row);bySource.set(id,group);
  }
 }
 return bySource;}
 // Multiple distinct memories can be extracted from one turn. Don't pick an
 // arbitrary one simply because they share an event ID. Exact provenance
 // plus matching saved quotation/basis wins; a sole unambiguous row is a
 // weaker shared-source hint. Prefer current over consolidated versions.
 function candidates(anchor,module){
  const out=new Map();
  for(const proof of evidenceFor(anchor,module)){
   if(!liveIds().has(proof.id))continue;
   const group=index().get(proof.id)??[];
   const active=group.filter(r=>!r.consolidatedInto?.length),pool=active.length?active:group;
   const q=norm(proof.quote);
   for(const row of pool){
    const texts=[row.quote,row.basis,row.text].map(norm).filter(Boolean);
    const exact=q.length>=4&&texts.some(t=>t.includes(q)||t.length>=8&&q.includes(t));
    if(!exact&&(pool.length!==1||sourceIds(row).length!==1))continue;
    const score=exact?100:40,prior=out.get(row.memoryId);
    if(!prior||score>prior.score)out.set(row.memoryId,{row,score,sourceId:proof.id,match:exact?'shared-quotation':'shared-source'});
   }
  }
  return [...out.values()];
 }
 return {candidates};
}
const strongDirect=row=>usable(row)&&row.match==='wording'&&row.primaryScore>=6;
// Direct memory -> one otherwise eligible tendency. Never use pinned-only,
// secondary, or newly associated memory as an anchor.
export function developmentFromMemory(links,selected,direct){
 const anchors=new Set(list(direct).filter(strongDirect).slice(0,2).map(r=>r.memoryId)),options=[];
 if(!anchors.size)return null;
 for(const row of selected){
  for(const match of links.candidates(row,'development'))if(anchors.has(match.row.memoryId))options.push({id:row.id,memoryId:match.row.memoryId,score:match.score});
 }
 return options.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id))[0]??null;
}
// A directly relevant tendency, self-belief or habit -> one source memory.
// No expansion from memory-derived tendencies or unrelated background.
export function memoryFromCognition(links,state,development,direct,query,contextQuery='',visible=null){
 const sources=[];
 for(const item of list(development)){
  if(!['direct','concept','learned-cue','continuity'].includes(item.retrieval?.match))continue;
  const row=list(state.selfDevelopment).find(r=>r.id===item.id);
  if(row)sources.push({row,module:'development',priority:3});
 }
 const strong=r=>r.lexical>=2||r.lexical>=1&&r.topics.length>0;
 const belief=rankCognitiveRecords(list(state.beliefs).filter(r=>r.status==='active'&&['self','general'].includes(r.scope)),query,r=>r.text,2,{contextQuery}).find(strong)?.row;
 if(belief&&(!visible||visible.beliefs?.some(r=>r.id===belief.id)))sources.push({row:belief,module:'belief',priority:2});
 const habit=rankCognitiveRecords(list(state.behaviorHabits),query,r=>[r.trigger,...list(r.cues)].join(' '),2,{contextQuery}).find(strong)?.row;
 if(habit&&(!visible||visible.behaviorHabits?.some(r=>r.id===habit.id)))sources.push({row:habit,module:'habit',priority:1});
 const options=[];
 for(const {row,module,priority} of sources){
  for(const match of links.candidates(row,module)){
   if(list(direct).some(r=>r.memoryId===match.row.memoryId||(r.consolidatedInto??[]).includes(match.row.eventId)||(match.row.consolidatedInto??[]).includes(r.eventId)))continue;
   // A direct memory already drawn from this source is sufficient; don't
   // re-inject the same episode in a different summary.
   if(list(direct).some(r=>sourceIds(r).includes(match.sourceId)))continue;
   options.push({...match,anchorId:row.id,module,priority});
  }
 }
 return options.sort((a,b)=>b.score-a.score||b.priority-a.priority||(b.row.score??0)-(a.row.score??0)||a.row.memoryId.localeCompare(b.row.memoryId))[0]??null;
}

export function pruneOrphanCognitionMemory(context){
 if(!Array.isArray(context.memory))return;
 const keys={development:'selfDevelopment',belief:'beliefs',habit:'behaviorHabits'};
 for(let i=context.memory.length-1;i>=0;i--){
  const a=context.memory[i].association;
  if(a?.type==='cognition-evidence'&&!list(context[keys[a.module]]).some(r=>r.id===a.anchorId))context.memory.splice(i,1);
 }
}
