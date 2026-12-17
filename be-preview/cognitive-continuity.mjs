import {quoteEvidence,corroborates,freshProofs,evidenceEpisodes} from './cognitive-evidence.mjs?v=1';
import {evolveNeed} from './cognitive-needs.mjs?v=2';
// Original event-bound continuity logic. No background API calls or autonomous execution.
const clip=(v,n=200)=>typeof v==='string'?v.trim().slice(0,n):'';
const bounded=(v,min,max)=>Math.max(min,Math.min(max,v));
const round=v=>Math.round(v*100)/100;
const key=v=>clip(v,100).replace(/\s+/g,'').toLowerCase();
export const MOTIVATION_HALF_LIFE=480;
export const LATENT_HALF_LIFE=4320;
export function latentRows(rows=[]){
 return rows.map((r,i)=>({...r,id:r.id??('latent-'+(r.eventId??'legacy')+'-'+i),
  status:r.promotedBeliefId?'converted':r.converted?'aware':r.status??'candidate',evidence:r.evidence??[]}));
}
export function evolveContinuity(state,elapsed,version=8){
 if(!(elapsed>0))return state;
 const f=2**(-elapsed/MOTIVATION_HALF_LIFE),g=2**(-elapsed/LATENT_HALF_LIFE);
 return {...state,motivation:state.motivation.map(r=>version>=10&&r.horizon==='need'?evolveNeed(r,elapsed):typeof r.value==='number'?{...r,value:round(r.value*(version>=9&&r.horizon==='goal'?1:version>=9&&r.horizon==='sustained'?2**(-elapsed/10080):f))}:r),
  subconscious:latentRows(state.subconscious).map(r=>typeof r.strength==='number'&&!['retired','converted'].includes(r.status)?
   {...r,strength:round(r.strength*g)}:r)};
}
export function motivationContext(rows,intentions=[]){
 const ranked=rows.filter(r=>typeof r.value==='number'||r.text).slice().sort((a,b)=>Math.abs(b.value??0)-Math.abs(a.value??0));
 const chosen=[...new Set([...ranked.slice(0,4),ranked.find(r=>r.horizon==='need'),ranked.find(r=>r.horizon==='goal'),...ranked].filter(Boolean))].slice(0,6);
 return chosen.map(r=>({
  label:r.label,value:r.value,horizon:r.horizon??'unclassified',...(r.horizon==='need'?{needBaseline:r.needBaseline,needHalfLife:r.needHalfLife,needReason:clip(r.needReason??r.basis,100)}:{}),reason:clip(r.reason??r.basis,120),
  recentOutcome:intentions.findLast(i=>i.label===r.label&&i.outcome)?.outcome??null,
  recentOutcomeReason:clip(intentions.findLast(i=>i.label===r.label&&i.outcome)?.reason,120),
 }));
}
export function normalizeTurnIntentions(raw){
 const seen=new Set();
 return (Array.isArray(raw)?raw.slice(0,3):[]).flatMap(r=>{
  const label=clip(r?.label,80),quote=clip(r?.quote,180),intention=clip(r?.intention,180);
  if(!label||quote.length<2||!intention||seen.has(label))return [];
  seen.add(label);return [{label,quote,intention}];
 });
}
export function captureTurnIntentions(raw,observed,axes){
 const labels=new Set((axes??[]).map(r=>r.label));
 return normalizeTurnIntentions(raw).filter(r=>labels.has(r.label)&&(observed??[]).some(o=>o.actor==='role'&&o.text.includes(r.quote)));
}
export function recordMotivationIntentions(rows,event){
 const d=event.behaviorDecision,reply=event.observed.find(r=>r.actor==='role'&&clip(r.text));
 if(!reply)return rows;
 const actual=event.actionIntentions??[];
 const additions=actual.length?actual.map((r,i)=>({id:event.id+'-intent-'+i,label:r.label,eventId:event.id,time:event.time,action:'reply',intention:r.intention,reply:r.quote,status:'pending',feedbackEvents:[],provenance:'same-call-reported-action'})):
 d?.status==='planned'&&d.advisoryOnly!==true&&Array.isArray(d.motivationLabels)?d.motivationLabels.slice(0,3).map((label,i)=>({
  id:event.id+'-intent-'+i,label,eventId:event.id,time:event.time,action:d.action,intention:clip(d.intention),
  reply:clip(reply.text,300),status:d.action==='wait'?'deferred':'pending',feedbackEvents:[],
 })): [];
 if(!additions.length)return rows;
 const next=[...rows,...additions.filter(r=>!rows.some(old=>old.id===r.id))];
 if((event.evolutionVersion??8)<12)return next.slice(-60);
 const active=next.filter(r=>['pending','deferred'].includes(r.status));
 const terminal=next.filter(r=>!['pending','deferred'].includes(r.status));
 const keep=new Set([...active.slice(-120),...terminal.slice(-60)].map(r=>r.id));
 return next.filter(r=>keep.has(r.id));
}
function quotedEvidence(raw,events,{userOnly=false,laterThan=null}={}){
 const seen=new Set();
 return (Array.isArray(raw)?raw.slice(0,4):[]).flatMap(r=>{
  const e=events.get(r?.eventId),quote=clip(r?.quote,160);
  if(!e||!quote||seen.has(e.id)||laterThan!==null&&Date.parse(e.time)<=Date.parse(laterThan))return [];
  const proof=e.observed?.find(x=>(userOnly?x.actor==='mask':['role','mask'].includes(x.actor))&&x.text.includes(quote));
  if(!proof)return [];
  seen.add(e.id);return [{eventId:e.id,quote,actor:proof.actor,time:e.time}];
 });
}
// Conservative episode gate: separate clusters of actual dated interactions.
export function latentEpisodes(evidence=[]){
 const times=[...new Set(evidence.filter(e=>['create','support','notice','promote'].includes(e.operation)&&Number.isFinite(Date.parse(e.time))).map(e=>Date.parse(e.time)))].sort((a,b)=>a-b);
 let count=0,last=null;
 for(const t of times){if(last===null||t-last>30*60000)count++;last=t}
 return count;
}
export function latentEligibility(row,policy=0){
 const evidence=row.evidence??[];
 const lastChallenge=evidence.findLastIndex(e=>e.operation==='challenge');
 const current=evidence.slice(lastChallenge+1);
 const corroboration=current.filter(e=>['create','support','promote'].includes(e.operation)&&(!policy||corroborates(e)));
 return {episodes:latentEpisodes(corroboration),noticed:current.some(e=>e.operation==='notice'&&e.actor==='role'),eligible:row.status==='aware'&&!row.converted&&row.confidence>=60&&row.awareness>=60&&latentEpisodes(corroboration)>=3&&current.some(e=>e.operation==='notice'&&e.actor==='role')};
}
export function parseContinuityReflection(raw,plan){
 const events=new Map((plan.events??[]).map(e=>[e.id,e]));
 const feedbackEvents=new Map([...(plan.motivationEvidence??[]).map(e=>[e.id,e]),...events]);
 const pending=new Map((plan.motivationIntentions??[]).filter(r=>r.status==='pending'||r.status==='deferred').map(r=>[r.id,r]));
 const latent=new Map((plan.latentCandidates??[]).map(r=>[r.id,r]));
 const used=new Set(),consumed=new Set([...(plan.motivationConsumed??[]),...(plan.motivationIntentions??[]).flatMap(r=>(r.feedbackEvents??[]).map(id=>r.label+'|'+id))]);
 const motivationFeedback=(Array.isArray(raw.motivation_feedback)?raw.motivation_feedback.slice(0,8):[]).flatMap(r=>{
  const old=pending.get(r?.intentionId),outcome=r?.outcome,reason=clip(r?.reason,300);
  if(!old||used.has(old.id)||!reason||!['satisfied','blocked','deferred','unclear'].includes(outcome))return [];
  const isNeed=(plan.prior?.motivationAxes??[]).some(x=>x.label===old.label&&x.horizon==='need');
   const evidence=quotedEvidence(r.evidence,feedbackEvents,{userOnly:!isNeed,laterThan:old.time}).filter(e=>e.eventId!==old.eventId&&!(old.feedbackEvents??[]).includes(e.eventId)&&!consumed.has(old.label+'|'+e.eventId));
  // Only a subsequent observable response counts as feedback; sending a message is insufficient.
  if(!evidence.length||isNeed&&outcome==='satisfied'&&!evidence.some(e=>e.actor==='role'))return [];
  used.add(old.id);evidence.forEach(e=>consumed.add(old.label+'|'+e.eventId));return [{intentionId:old.id,label:old.label,outcome,reason,evidence}];
 });
 const touched=new Set();
 const latentOps=(Array.isArray(raw.latent_ops)?raw.latent_ops.slice(0,6):[]).flatMap(r=>{
  const action=r?.action,old=latent.get(r?.id),claim=clip(r?.text,240),cue=clip(r?.attentionHint,120),basis=clip(r?.basis,300);
  if(!['create','support','challenge','notice','retire','promote'].includes(action)||!basis)return [];
  if(action==='create'?(!claim||!cue||[...latent.values()].some(x=>x.status!=='retired'&&key(x.text)===key(claim))):(!old||old.converted||['retired','converted'].includes(old.status)))return [];
  const id=action==='create'?'new:'+key(claim):old.id;
  if(touched.has(id))return [];
  const evidence=plan.evidencePolicy?freshProofs(quoteEvidence(r.evidence,events),old?.evidence??[]):quotedEvidence(r.evidence,events).filter(e=>!old?.evidence?.some(x=>x.eventId===e.eventId));
  if(plan.evidencePolicy&&['support','promote'].includes(action)&&!evidence.some(corroborates))return [];
  if(!evidence.length)return [];
  // Awareness requires an actual role expression, not an inferred user intention.
  if(action==='notice'&&!evidence.some(e=>e.actor==='role'))return [];
  if(action==='promote'){
   if(!plan.latentPolicy||!latentEligibility(old,plan.evidencePolicy).eligible||!['self','person','relationship','general'].includes(r.scope))return [];
   // A fresh corroborating quotation must come from the relevant actor.
   const actor=r.scope==='self'?'role':r.scope==='person'||r.scope==='relationship'?'mask':null;
   if(actor&&!evidence.some(e=>e.actor===actor))return [];
   if(!evidence.some(e=>Date.parse(e.time)>Math.max(...old.evidence.map(x=>Date.parse(x.time)).filter(Number.isFinite))))return [];
  }
  touched.add(id);return [{action,id:old?.id,text:claim,attentionHint:cue,basis,evidence,...(action==='promote'?{scope:r.scope}:{})}];
 });
 return {motivationFeedback,latentOps};
}
export function applyMotivationFeedback(state,event){
 let motivation=state.motivation,rows=state.motivationIntentions??[];
 for(const feedback of event.motivationFeedback??[]){
  const old=rows.find(r=>r.id===feedback.intentionId&&['pending','deferred'].includes(r.status));
  if(!old)continue;
  const ev=feedback.evidence.filter(e=>!(old.feedbackEvents??[]).includes(e.eventId));
  if(!ev.length)continue;
  const status=feedback.outcome==='unclear'?'pending':feedback.outcome;
  rows=rows.map(r=>r.id===old.id?{...r,status,outcome:feedback.outcome,reason:feedback.reason,feedbackEvents:[...(r.feedbackEvents??[]),...ev.map(e=>e.eventId)],evidence:[...(r.evidence??[]),...ev].slice(-12),reflectionId:event.id}:r);
  // Satisfaction releases only part of this drive; blocked/deferred do not reward or amplify it.
  const feedbackTime=Math.max(...ev.map(e=>Date.parse(e.time)).filter(Number.isFinite));
  const superseded=(event.evolutionVersion??8)>=12&&rows.some(r=>r.label===old.label&&r.id!==old.id&&Date.parse(r.time)>feedbackTime);
  if(status==='satisfied'&&!superseded)motivation=motivation.map(r=>r.label===old.label&&typeof r.value==='number'&&((event.evolutionVersion??8)<9||r.horizon!=='goal')?{...r,value:round(r.value*0.75),lastDelta:round(-r.value*0.25),reason:feedback.reason,eventId:event.id}:r);
 }
 return {...state,motivation,motivationIntentions:rows};
}
export function applyLatentOps(rows,event){
 let next=latentRows(rows);
 for(const [i,op] of (event.latentOps??[]).entries()){
  if(op.action==='promote')continue;
  if(op.action==='create'){
   if(next.some(x=>key(x.text)===key(op.text)&&x.status!=='retired'))continue;
   next.push({id:event.id+'-latent-'+i,eventId:event.id,text:op.text,basis:op.basis,attentionHint:op.attentionHint,
    kind:'inference',strength:30,confidence:35,awareness:10,status:'candidate',converted:false,evidence:event.latentPolicy?op.evidence.map(e=>({...e,operation:'create'})):op.evidence,updatedAt:event.time});
   continue;
  }
  const index=next.findIndex(x=>x.id===op.id&&!x.converted&&x.status!=='retired');if(index<0)continue;
  const old=next[index],evidence=op.evidence.filter(e=>!old.evidence.some(x=>x.eventId===e.eventId));
  if(!evidence.length)continue;
  const changes={support:[12,8,0],challenge:[-14,-16,0],notice:[5,0,18],retire:[-20,-10,0]}[op.action];
  const val=(v,d,base)=>bounded((typeof v==='number'?v:base)+d,0,100);
  const strength=val(old.strength,changes[0],25),confidence=val(old.confidence,changes[1],30),awareness=val(old.awareness,changes[2],10);
  const combined=[...old.evidence,...(event.latentPolicy?evidence.map(e=>({...e,operation:op.action})):evidence)].slice(-24);
  const status=op.action==='retire'?'retired':op.action==='challenge'?'contested':
   awareness>=60&&confidence>=60&&new Set(combined.map(x=>x.eventId)).size>=3?'aware':'candidate';
  next[index]={...old,strength,confidence,awareness,status,converted:false,basis:op.basis,updatedAt:event.time,evidence:combined};
 }
 return next.slice(-60);
}
export function latentContext(rows){
 return latentRows(rows).filter(r=>!r.converted&&!['retired','contested'].includes(r.status)&&r.strength>=15&&r.confidence>=25)
  .sort((a,b)=>b.strength-a.strength).slice(0,2).flatMap(r=>{
  if(r.status==='aware')return [{id:r.id,kind:'inference',hypothesis:clip(r.text,140),confidence:r.confidence,awareness:r.awareness}];
  // Low awareness: expose only the attention direction, not the asserted hypothesis.
  return clip(r.attentionHint)?[{id:r.id,kind:'attention',cue:clip(r.attentionHint,120),strength:r.strength}]:[];
 });
}

 // Formalization is a separate operation; never creates an objective fact or changes the persona.
export function applyLatentPromotions(state,event){
 if(!event.latentPolicy)return state;
 let subconscious=state.subconscious,beliefs=state.beliefs??[];
 for(const [i,op] of (event.latentOps??[]).entries()){
  if(op.action!=='promote')continue;
  const old=subconscious.find(r=>r.id===op.id);
  if(!old||!latentEligibility(old,event.evidencePolicy).eligible||!['self','person','relationship','general'].includes(op.scope))continue;
  const fresh=op.evidence.filter(e=>!old.evidence.some(x=>x.eventId===e.eventId)&&Date.parse(e.time)>Math.max(...old.evidence.map(x=>Date.parse(x.time)).filter(Number.isFinite)));
  const actor=op.scope==='self'?'role':op.scope==='person'||op.scope==='relationship'?'mask':null;
  if(!fresh.length||event.evidencePolicy&&!fresh.some(corroborates)||actor&&!fresh.some(e=>e.actor===actor)||beliefs.some(r=>r.scope===op.scope&&key(r.text)===key(old.text)))continue;
  const id=event.id+'-promoted-'+i;
  const proofs=[...old.evidence,...fresh.map(e=>({...e,operation:'promote'}))];
  const sourceIds=[...new Set(proofs.map(e=>e.eventId))];
  const confidence=Math.min(old.confidence,op.scope==='self'?75:60);
  beliefs=[...beliefs,{id,text:old.text,scope:op.scope,kind:'inference',confidence,status:'active',...(event.evidencePolicy?{evidenceClass:'corroborated-interpretation'}:{}),originLatentId:old.id,evidence:[{eventId:event.id,action:'promote',basis:op.basis,sourceIds,quotes:proofs}],revisions:[]}].slice(-120);
  subconscious=subconscious.map(r=>r.id===old.id?{...r,status:'converted',converted:true,promotedBeliefId:id,promotedAt:event.time,evidence:proofs.slice(-24),updatedAt:event.time}:r);
 }
 return {...state,subconscious,beliefs};
}
