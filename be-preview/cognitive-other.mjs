import {rankCognitiveRecords} from './cognitive-retrieval.mjs?v=5';
// Scoped, evidence-bound impressions of the current interlocutor, not a relationship score.
export const otherCategories={interest:'兴趣爱好',habits:'生活习惯',life:'生活与经历',values:'价值观与思维方式',personality:'性格',communication:'交流与表达习惯',needs:'需求与偏好',boundaries:'界限与相处方式'};
const clip=(x,n=240)=>typeof x==='string'?x.trim().slice(0,n):'';
const normalized=x=>clip(x,50).replace(/\s+/g,'').toLowerCase();
const normalizedClaim=x=>clip(x,240).replace(/\s+/g,'').toLowerCase();
const kinds=['reported','observed','inferred'];
const cap=kind=>kind==='inferred'?60:kind==='reported'?85:90;
const confidence=(kind,n)=>Math.max(0,Math.min(cap(kind),Number.isFinite(n)?Math.round(n):kind==='inferred'?40:65));
export function otherEvidence(events){
 return events.flatMap(e=>{
  const messages=(e.observed??[]).filter(x=>x.actor==='mask'&&clip(x.text)).slice(0,8).map(x=>clip(x.text,400));
  return messages.length?[{id:e.id,time:e.time,messages}]:[];
 });
}
export function parseOtherOps(raw,plan){
 const events=new Map((plan.otherEvidence??[]).map(e=>[e.id,e])),existing=new Map((plan.otherProfile??[]).map(row=>[row.id,row])),used=new Set();
 return (Array.isArray(raw)?raw.slice(0,8):[]).flatMap(row=>{
  if(!row||!['create','support','revise','challenge','resolve'].includes(row.action))return [];
  // Only exact equivalent claims with the same evidence kind are promoted to
  // support. Similar wording, conflict and a resolved claim are not merged.
  if(row.action==='create'&&clip(row.text)&&kinds.includes(row.kind)){
   const matches=[...existing.values()].filter(x=>x.status!=='resolved'&&x.category===row.category&&x.kind===row.kind&&normalizedClaim(x.text)===normalizedClaim(row.text));
   const exact=matches.filter(x=>normalized(x.topic)===normalized(row.topic));
   const target=exact.length===1?exact[0]:!exact.length&&matches.length===1?matches[0]:null;
   if(target)row={...row,action:'support',id:target.id};
  }
  const old=existing.get(row.id);
  const category=row.action==='create'?row.category:old?.category;
  if(!Object.hasOwn(otherCategories,category)||row.action!=='create'&&(!old||old.status==='resolved'))return [];
  const seenEvidence=new Set();
  const evidence=(Array.isArray(row.evidence)?row.evidence.slice(0,3):[]).flatMap(ref=>{
   const event=events.get(ref?.eventId),quote=clip(ref?.quote,160);
   if(!event||!quote||!event.messages.some(message=>message.includes(quote))||seenEvidence.has(event.id))return [];
   seenEvidence.add(event.id);return [{eventId:event.id,quote}];
  });
  if(!evidence.length)return [];
  const topic=row.action==='create'?clip(row.topic,45):old.topic;
  const key=row.action==='create'?category+':'+normalized(topic):row.id;
  if(!topic||used.has(key))return [];
  const claim=clip(row.text,240),basis=clip(row.basis,240),kind=kinds.includes(row.kind)?row.kind:null;
  if(!basis||(['create','revise'].includes(row.action)&&(!claim||!kind)))return [];
  const claimKey=row.action==='create'?'claim:'+JSON.stringify([category,kind,normalizedClaim(claim)]):null;
  if(claimKey&&used.has(claimKey))return [];
  used.add(key);if(claimKey)used.add(claimKey);
  return [{action:row.action,id:row.id,category,topic,text:claim,kind:kind??old?.kind,basis,confidence:Math.min(confidence(kind??old?.kind,row.confidence),category==='communication'&&row.action==='create'&&evidence.length===1&&kind!=='reported'?60:100),evidence}];
 });
}
export function evolveOtherProfile(rows,event){
 let next=rows.slice();
 for(const [index,op] of (event.otherOps??[]).entries()){
  const evidence=op.evidence.map(ref=>({...ref,reflectionId:event.id,action:op.action,basis:op.basis}));
  if(op.action==='create'){
   if(next.some(row=>row.category===op.category&&normalized(row.topic)===normalized(op.topic)&&row.status!=='resolved'))continue;
   next.push({id:event.id+'-other-'+index,category:op.category,topic:op.topic,text:op.text,kind:op.kind,confidence:op.confidence,status:'active',evidence,revisions:[],updatedAt:event.time});
   continue;
  }
  const i=next.findIndex(row=>row.id===op.id&&row.status!=='resolved');if(i<0)continue;
  const old=next[i],newEvidence=evidence.filter(ref=>!old.evidence.some(prior=>prior.eventId===ref.eventId));
  if(!newEvidence.length)continue;
  const revision=op.action==='revise'||op.action==='resolve';
  next[i]={...old,evidence:[...old.evidence,...newEvidence].slice(-16),updatedAt:event.time,
   confidence:op.action==='support'?confidence(old.kind,old.confidence+((event.evolutionVersion??0)>=12&&old.status==='contested'?0:4)):op.action==='challenge'?confidence(old.kind,old.confidence-12):op.action==='revise'?op.confidence:old.confidence,
   ...(op.action==='revise'?{text:op.text,kind:op.kind,status:'active'}:op.action==='challenge'?{status:'contested'}:op.action==='resolve'?{status:'resolved'}:{}),
   ...(revision?{revisions:[...old.revisions,{text:old.text,kind:old.kind,confidence:old.confidence,status:old.status,reflectionId:event.id,time:event.time}].slice(-12)}:{})};
 }
 return next.slice(-100);
}
export function recallOtherProfile(rows,query,max=5,contextQuery='',{liveReply=false}={}){
 const active=rows.filter(r=>r.status!=='resolved'&&(!liveReply||r.status!=='contested'));
 const doubt=liveReply?rankCognitiveRecords(rows.filter(r=>r.status==='contested'),query,r=>r.topic+' '+r.text,1,{contextQuery})[0]?.row:null;
 const capacity=Math.max(0,max-(doubt?1:0));
 const matches=rankCognitiveRecords(active,query,r=>r.topic+' '+r.text,Infinity,{includeUnmatched:!liveReply,contextQuery}).map(x=>x.row);
 const ranked=liveReply?[...new Set([...matches,...active.slice(-1)])]:matches;
 const chosen=[],categories=new Set();
 for(const r of ranked)if(!categories.has(r.category)&&chosen.length<capacity){chosen.push(r);categories.add(r.category)}
 for(const r of ranked)if(!chosen.includes(r)&&chosen.length<capacity)chosen.push(r);
 if(doubt&&max>0)chosen.push(doubt);
 return chosen.map(r=>({id:r.id,category:r.category,topic:r.topic,text:r.text,kind:r.kind,confidence:r.confidence,status:r.status,...(liveReply&&r.status==='contested'?{challenge:clip((r.evidence??[]).findLast(e=>e.action==='challenge')?.basis,140)}:{})}));
}
