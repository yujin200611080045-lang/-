import {normalizeDevelopmentSeed,developmentFromSeed,developmentLabel,evolveRelationshipDevelopment} from './cognitive-relationship-development.mjs?v=1';
// The configured starting point, current private feeling and mutually confirmed
// identity are distinct. An emotional score never decides a relationship identity.
export const relationshipStages=['未设定','陌生人','刚认识','普通朋友','亲近的朋友','暧昧中','恋人','伴侣','家人','已分开','其他'];
export const relationshipAxes=[
 {key:'familiarity',label:'熟悉程度',aliases:['熟悉程度','熟悉度'],min:0,max:100},
 {key:'trust',label:'信任',aliases:['信任','信任度'],min:-100,max:100},
 {key:'affection',label:'好感浓度',aliases:['好感浓度','好感','好感度'],min:-100,max:100},
];
const clean=(v,max=240)=>typeof v==='string'?v.trim().slice(0,max):'';
export function normalizeRelationshipSeed(input){
 if(!input||!relationshipStages.includes(input.stage)||!clean(input.id,100)||!Number.isFinite(Date.parse(input.time)))throw Error('起始关系设置无效');
 const development=input.development?normalizeDevelopmentSeed(input.development):null;
 const values={};
 if(!development||input.values)for(const axis of relationshipAxes){
  const v=input.values?.[axis.key];if(typeof v!=='number'||!Number.isFinite(v)||v<axis.min||v>axis.max)throw Error(axis.label+'超出范围');
  values[axis.key]=Math.round(v);
 }
 const custom=clean(input.custom,32);if(input.stage==='其他'&&!custom)throw Error('请填写起始关系');
 return {id:input.id,time:input.time,stage:input.stage,custom,...(Object.keys(values).length?{values}:{}),...(development?{development}:{}),feeling:clean(input.feeling)};
}
export function seedRelationshipState(state,seed){
 if(!seed)return state;
 // During initial establishment only, the player's explicitly entered values
 // win over guessed values on these three axes. Preserve all other dimensions.
 const defined=new Set(relationshipAxes.flatMap(axis=>axis.aliases));
 const relationships=seed.values?[...state.relationships.filter(r=>!defined.has(r.label)),
  ...relationshipAxes.map(axis=>({label:axis.label,value:seed.values[axis.key],kind:'subjective',eventId:seed.id,reason:'玩家设定的起始值'}))]:state.relationships;
 return {...state,relationships,relationshipSnapshot:{
  ...(seed.development?{development:developmentFromSeed(seed.development,seed.time,seed.id)}:{}),
  ...(seed.feeling?{feeling:seed.feeling,feelingTime:seed.time,feelingEventId:seed.id,feelingOrigin:'seed'}:{}),
  ...(seed.stage!=='未设定'?{confirmed:{stage:seed.stage==='其他'?seed.custom:seed.stage,time:seed.time,origin:'seed'}}:{})
 },updatedAt:state.updatedAt??seed.time};
}
export function parseRelationshipStage(value){return clean(value,40)||null;}
export function parseRelationshipFeeling(value){
 const feeling=clean(value,240);return feeling||null;
}
// Exact participant quotes are required; the model proposes meaning, never scores.
const confirmable=stage=>relationshipStages.includes(stage)&&!['未设定','其他','暧昧中','陌生人','刚认识'].includes(stage);
export function normalizeTurnConfirmation(value){
 if(!confirmable(value?.stage))return null;
 const maskQuote=clean(value.maskQuote,200),roleQuote=clean(value.roleQuote,200);
 return maskQuote&&roleQuote?{stage:value.stage,maskQuote,roleQuote}:null;
}
// Match quotes against participant speech, excluding app operation labels.
function hasAgreementQuote(value,quote){
 return String(value??'').split(/\[\[COUPLE_(?:INVITE|ACCEPT|DECLINE|CANCEL)\]\]|\[情侣空间操作[：:][^\]]*\]|(?:发送|接受|拒绝|撤回)情侣空间邀请|已接受情侣空间邀请|情侣空间已开通/gu).some(part=>part.includes(quote));
}
export function turnRelationshipSnapshot(value,event){
 const c=normalizeTurnConfirmation(value);if(!c)return null;
 const evidence=['mask','role'].map(actor=>{
  const quote=c[actor+'Quote'];return event.observed?.some(o=>o.actor===actor&&hasAgreementQuote(o.text,quote))?{actor,eventId:event.id,quote}:null;
 });
 return evidence.every(Boolean)?{sourceIds:[event.id],time:event.time,confirmed:{stage:c.stage,evidence,origin:'turn'}}:null;
}
export function parseRelationshipSnapshot(value,plan){
 if(!value||plan.reviewOnly||plan.otherOnly)return null;
 const allowed=new Set(plan.sourceEventIds??[]),events=(plan.events??[]).filter(e=>allowed.has(e.id)&&['chat','offline'].includes(e.source));
 const sourceIds=Array.isArray(value.sourceIds)?[...new Set(value.sourceIds)]:[];
 if(!sourceIds.length||!sourceIds.every(id=>events.some(e=>e.id===id)))return null;
 const feeling=parseRelationshipFeeling(value.feeling),perceivedStage=clean(value.perceivedStage,40);
 const confirmed=value.confirmed;let accepted=null,confirmedTime=null;
 const historical=(plan.relationshipEvidence??[]).filter(e=>['chat','offline'].includes(e.source));
 const identityEvents=[...historical,...events];
 // Quotes must be actual participant expressions, from this batch, and not
 // merely the model's appraisal. The model assesses explicit mutual agreement.
 if(confirmed&&confirmable(confirmed.stage)){
  const proofs=['mask','role'].map(actor=>{
   const p=Array.isArray(confirmed.evidence)?confirmed.evidence.find(r=>r?.actor===actor):null,quote=clean(p?.quote,200);
   return quote&&identityEvents.some(e=>e.id===p.eventId&&(sourceIds.includes(e.id)||historical.some(h=>h.id===e.id))&&e.observed?.some(o=>o.actor===actor&&hasAgreementQuote(o.text,quote)))?{actor,eventId:p.eventId,quote}:null;
  });
  if(proofs.every(Boolean)){confirmedTime=identityEvents.filter(e=>proofs.some(p=>p.eventId===e.id)).map(e=>e.time).sort().at(-1);const previous=plan.prior?.relationshipSnapshot?.confirmed;if(!previous?.time||Date.parse(confirmedTime)>=Date.parse(previous.time))accepted={stage:confirmed.stage,evidence:proofs,origin:'reflection',time:confirmedTime};}
 }
 if(!feeling&&!perceivedStage&&!accepted)return null;
 const time=events.filter(e=>sourceIds.includes(e.id)).map(e=>e.time).sort().at(-1);
 return {feeling,perceivedStage,confirmed:accepted,sourceIds,time};
}
export function evolveRelationshipSnapshot(state,event){
 const previous=state.relationshipSnapshot??{},r=event.relationshipSnapshot;
 const next={...previous};
 if(event.relationshipFeeling&&(!previous.feelingTime||Date.parse(event.time)>=Date.parse(previous.feelingTime))){
  Object.assign(next,{feeling:event.relationshipFeeling,feelingTime:event.time,feelingEventId:event.id,feelingOrigin:'turn'});
 }
 if(event.relationshipStage&&(!previous.stageTime||Date.parse(event.time)>=Date.parse(previous.stageTime)))Object.assign(next,{perceivedStage:event.relationshipStage,stageTime:event.time,stageEventId:event.id});
 if(event.relationshipDevelopment)next.development=evolveRelationshipDevelopment(previous.development,event.relationshipDevelopment,event.id);
 if(r){
  if(r.feeling&&(!previous.feelingTime||Date.parse(r.time)>=Date.parse(previous.feelingTime)))Object.assign(next,{feeling:r.feeling,feelingTime:r.time,feelingEventId:event.id,feelingOrigin:'reflection'});
  if(r.perceivedStage&&(!previous.stageTime||Date.parse(r.time)>=Date.parse(previous.stageTime)))Object.assign(next,{perceivedStage:r.perceivedStage,stageTime:r.time,stageEventId:event.id});
  if(r.confirmed&&(!previous.confirmed?.time||Date.parse(r.confirmed.time??r.time)>=Date.parse(previous.confirmed.time)))next.confirmed={...r.confirmed,time:r.confirmed.time??r.time,eventId:event.id};
 }
 return Object.keys(next).length?next:null;
}
export function relationshipSummary(state){
 const snapshot=state?.relationshipSnapshot??{};
 return {development:snapshot.development??null,developmentView:developmentLabel(snapshot.development),feeling:snapshot.feeling??'',feelingTime:snapshot.feelingTime,feelingOrigin:snapshot.feelingOrigin,perceivedStage:snapshot.perceivedStage??'',stageTime:snapshot.stageTime,confirmed:snapshot.confirmed??null,axes:relationshipAxes.map(axis=>({...axis,value:(state?.relationships??[]).find(r=>axis.aliases.includes(r.label))?.value}))};
}
