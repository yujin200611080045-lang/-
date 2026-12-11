import {quoteEvidence,corroborates,evidenceEpisodes,evidenceKey} from './cognitive-evidence.mjs?v=1';
// Original evidence-bound simulation, not a physiological measurement.
const clip=(v,n=200)=>typeof v==='string'?v.trim().slice(0,n):'';
export function needParameters(r){
 if(!Number.isInteger(r?.needBaseline)||r.needBaseline<0||r.needBaseline>100||!Number.isInteger(r.needHalfLife)||r.needHalfLife<120||r.needHalfLife>10080)return null;
 return {needBaseline:r.needBaseline,needHalfLife:r.needHalfLife};
}
export function evolveNeed(r,minutes){
 const p=needParameters(r);if(r.horizon!=='need'||!p||!Number.isFinite(r.value)||!(minutes>0))return r;
 return {...r,value:Math.round(Math.min(100,Math.max(0,p.needBaseline+(r.value-p.needBaseline)*2**(-minutes/p.needHalfLife)))*100)/100};
}
export function parseNeedProfiles(raw,plan){
 if(!plan.needPolicy||plan.reviewOnly||plan.otherOnly)return [];
 const existing=new Map((plan.prior?.motivationAxes??[]).map(r=>[r.label,r])),events=new Map((plan.events??[]).map(e=>[e.id,e])),used=new Set();
 return (Array.isArray(raw)?raw.slice(0,4):[]).flatMap(r=>{
 const label=clip(r?.label,32),old=existing.get(label),p=needParameters(r),reason=clip(r?.reason,240);
 if(!old||used.has(label)||!['unclassified','sustained'].includes(old.horizon??'unclassified')||!Number.isFinite(old.value)||old.value<0||!p||!reason)return [];
 const ids=new Set(),evidence=(Array.isArray(r.evidence)?r.evidence.slice(0,3):[]).flatMap(x=>{const e=events.get(x?.eventId),quote=clip(x?.quote,160);if(!e||ids.has(e.id)||!quote||!e.observed.some(o=>o.actor==='role'&&o.text.includes(quote)))return [];ids.add(e.id);return [{eventId:e.id,quote,actor:'role',time:e.time}]});
 if(plan.needPolicy>=2){
  const available=new Map([...(plan.needEvidence??[]),...(plan.events??[])].map(e=>[e.id,e]));
  const seen=new Set(),proofs=quoteEvidence(r.evidence,available,{max:8}).filter(e=>{const key=evidenceKey(e);if(seen.has(key))return false;seen.add(key);return true});
  const role=proofs.filter(e=>e.actor==='role'),external=proofs.filter(corroborates);
  if(evidenceEpisodes(role)<3||evidenceEpisodes(external)<2||!role.some(e=>events.has(e.eventId)))return [];
  used.add(label);return [{label,...p,reason,evidence:proofs,evidenceClass:'corroborated-interpretation'}];
 }
 if(!evidence.length)return [];used.add(label);return [{label,...p,reason,evidence}];
 });
}
export function applyNeedProfiles(rows,event){
 if((event.evolutionVersion??0)<10||event.reviewOnly||event.otherOnly)return rows;
 const ops=new Map((event.needProfiles??[]).map(r=>[r.label,r]));
 return rows.map(r=>{const op=ops.get(r.label),p=needParameters(op);if(!op||!p||!op.evidence?.length||!['unclassified','sustained'].includes(r.horizon??'unclassified')||!Number.isFinite(r.value)||r.value<0)return r;return {...r,horizon:'need',...p,needProfileEventId:event.id,needEvidence:op.evidence,needReason:op.reason,eventId:event.id,reason:op.reason}});
}
export function parseNeedConflict(raw,context,projection){
 if(!raw||typeof raw!=='object')return null;
 const rows=new Map((context.motivation??[]).filter(r=>r.label).map(r=>[r.label,r]));
 const favored=[...new Set(Array.isArray(raw.favored)?raw.favored:[])].filter(x=>rows.has(x)).slice(0,3),deferred=[...new Set(Array.isArray(raw.deferred)?raw.deferred:[])].filter(x=>rows.has(x)&&!favored.includes(x)).slice(0,3),reason=clip(raw.reason,300);
 if(!favored.length||!deferred.length||!reason)return null;
 const view=label=>{const r=rows.get(label),p=projection?.changes?.find(x=>x.axis==='motivation'&&x.label===label);return {label,horizon:r.horizon??'unclassified',value:Number.isFinite(r.value)?r.value:null,projected:p?.projected??null}};
 return {favored:favored.map(view),deferred:deferred.map(view),reason,status:'proposed'};
}
