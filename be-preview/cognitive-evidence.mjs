// Original provenance policy. Exact quotation validates occurrence, never truth or causality.
const clip=(v,n=160)=>typeof v==='string'?v.trim().slice(0,n):'';
export const evidenceKey=e=>e.actor+':'+String(e.quote??'').replace(/[\s\p{P}]/gu,'').toLowerCase();
export const corroborates=e=>e.origin==='user-expression'||e.origin==='completed-app-action';
export function evidenceEpisodes(rows,gap=30*60000){
 const times=[...new Set(rows.map(r=>Date.parse(r.time)).filter(Number.isFinite))].sort((a,b)=>a-b);
 let count=0,last=null;for(const t of times){if(last===null||t-last>gap)count++;last=t}return count;
}
export function quoteEvidence(raw,events,{userOnly=false,laterThan=null,max=6}={}){
 const seen=new Set();
 return (Array.isArray(raw)?raw.slice(0,max):[]).flatMap(r=>{
  const e=events.get(r?.eventId),quote=clip(r?.quote);
  if(!e||!quote||laterThan!==null&&Date.parse(e.time)<=Date.parse(laterThan))return [];
  const matches=(e.observed??[]).filter(x=>(userOnly?x.actor==='mask':['role','mask','reported'].includes(x.actor))&&(!r.actor||r.actor===x.actor)&&x.text.includes(quote));
  if(!matches.length||new Set(matches.map(x=>x.actor)).size!==1)return [];
  const actor=matches[0].actor,origin=actor==='mask'?'user-expression':actor==='role'?'generated-role-expression':e.source==='homestead'&&e.completedAppAction===true?'completed-app-action':'reported-unverified';
  if(actor==='reported'&&!corroborates({origin}))return [];
  const proof={eventId:e.id,quote,actor,time:e.time,origin},key=e.id+'|'+actor;
  if(seen.has(key))return [];seen.add(key);return [proof];
 });
}
export function freshProofs(proofs,previous=[]){
 const priorEvents=new Set(previous.map(r=>r.eventId)),seen=new Set(previous.map(evidenceKey));
 return proofs.filter(r=>{const key=evidenceKey(r);if(priorEvents.has(r.eventId)||seen.has(key))return false;seen.add(key);return true});
}
export function assessBeliefOperation(op,item,plan,ids){
 const existing=(plan.beliefs??[]).find(r=>r.id===op.id),scope=op.action==='create'?op.scope:existing?.scope;
 if(!scope)return null;
 const proofs=quoteEvidence(item.evidence,new Map((plan.events??[]).filter(e=>ids.includes(e.id)).map(e=>[e.id,e])));
 const oldIds=new Set(existing?.usedSourceIds??[]),fresh=freshProofs(proofs.filter(e=>!oldIds.has(e.eventId)),existing?.previousQuotes??[]);
 const external=fresh.filter(corroborates),role=fresh.filter(e=>e.actor==='role');
 if(!fresh.length)return null;
 if(['person','relationship'].includes(scope)&&!external.some(e=>e.actor==='mask'||e.origin==='completed-app-action'))return null;
 if(op.action==='support'&&!external.length)return null;
 if(!external.length&&!role.length)return null;
 const cap=external.length?scope==='self'?75:60:45;
 return {...op,scope,sourceIds:[...new Set(fresh.map(e=>e.eventId))],quotes:fresh,evidenceClass:external.length?'corroborated-interpretation':'role-self-report',confidence:Math.min(op.confidence,cap),confidenceCap:cap};
}
