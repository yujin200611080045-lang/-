import {resolveDimension} from './cognitive-dimensions.mjs?v=1';
// Original, transaction-local appraisal; tentative changes never mutate saved state.
const clip=(v,n=180)=>typeof v==='string'?v.trim().slice(0,n):'';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const round=v=>Math.round(v*100)/100;
export function axisStep(old,row,version,axis){
 const rate={emotion:.65,mood:.25,relationships:version>=11&&Array.isArray(row.sourceIds)&&row.sourceIds.length>0 ? .4 : .15,motivation:.45}[axis]??.25;
 const target=row.target??(row.delta>=0?100:-100);
 return version>=3?(row.target!==undefined?(target-old)*rate:row.delta*(row.delta>=0?(100-old)/100:(100+old)/100)*rate):row.delta;
}
export function influenceCatalog(context={}){
 const out=[];
 const add=(module,rows)=>{for(const row of rows??[]){
  const description=clip(row?.text??row?.label??row?.insight??row?.trigger??row?.observation??row?.cue??row?.hypothesis,160);
  if(!description)continue;
  out.push({ref:'I'+(out.length+1),module,description,...(row.id?{sourceId:row.id}:{}),...(row.label?{label:row.label}:{}),...(Number.isFinite(row.value)?{value:row.value}:{}),...(row.kind?{kind:row.kind}:{}),...(row.status?{status:row.status}:{})});
 }};
 for(const rows of Object.values(context.roleFoundation?.data??{}))if(Array.isArray(rows))add('roleFoundation',rows);
 add('personality',context.personality?.core);add('personality',context.personality?.habits);
 add('emotion',context.emotion);add('mood',context.mood);add('relationships',context.relationships?.axes);
 add('relationships',context.relationships?.profile);add('motivation',context.motivation);add('self',context.self);
 for(const k of ['memory','beliefs','otherProfile','selfReviews','behaviorHabits','behaviorFeedback','subconscious','unresolved'])add(k,context[k]);
 return out;
}
export function projectAppraisal(raw,context,input,situation){
 const source=clip(input,2400);
 if(situation?.status!=='observed'||!source||!raw||typeof raw!=='object')return {status:'unavailable',changes:[]};
 const catalog=new Map(influenceCatalog(context).map(r=>[r.ref,r]));
 const changes=[],rejected=[];
 for(const axis of ['emotion','motivation']){
  const used=new Set();
  for(const row of (Array.isArray(raw[axis])?raw[axis].slice(0,3):[])){
   const rawLabel=clip(row?.label,32),resolved=context.dimensionPolicy&&rawLabel?resolveDimension(rawLabel,[...(context.dimensionRegistry?.[axis]??context[axis]??[]),...changes.filter(r=>r.axis===axis).map(r=>({label:r.label}))].filter((r,i,all)=>all.findIndex(x=>x.label===r.label)===i),axis):{label:rawLabel};
   const label=resolved.label,reason=clip(row?.reason,200),quote=clip(row?.quote);
   if(!label||used.has(label)||!reason||!quote||!source.includes(quote)||!Number.isInteger(row?.delta)||Math.abs(row.delta)>30){rejected.push(axis+':'+(label||'invalid'));continue}
   const refs=Array.isArray(row.sourceRefs)?row.sourceRefs.slice(0,4):[];
   if(refs.some(ref=>typeof ref!=='string'||!catalog.has(ref))){rejected.push(axis+':'+label);continue}
   const before=(context[axis]??[]).find(r=>r.label===label);
   if(!before&&context.dimensionRegistry?.[axis]?.some(r=>r.label===label)||before&&typeof before.value!=='number'||axis==='motivation'&&!before&&row.horizon&&row.horizon!=='immediate'){rejected.push(axis+':'+label);continue}
   if(row.delta===0)continue;
   const base=before?.value??0,step=axisStep(base,{delta:row.delta},context.time?.evolutionVersion??9,axis);
   const projected=clamp(round(base+step),axis==='emotion'||axis==='motivation'&&before?.horizon==='need'?0:-100,100);
   used.add(label);
   changes.push({axis,label,...(rawLabel!==label?{inputLabel:rawLabel}:{}),before:before?.value??null,delta:row.delta,projected,reason,quote,sources:[...new Set(refs)].map(ref=>catalog.get(ref)),...(axis==='motivation'?{horizon:before?.horizon??'immediate'}:{})});
  }
 }
 return {status:rejected.length?'partial':'provisional',changes,...(rejected.length?{rejected}:{})};
}
export function compareAppraisal(projection,observed,before,after,event,applied){
 if(!projection||projection.status==='unavailable')return null;
 return {status:applied?'compared':'not-committed',changes:projection.changes.map(row=>{
  const grounded=observed.some(r=>r.actor==='mask'&&r.text.includes(row.quote));
  const prior=before[row.axis]?.find(r=>r.label===row.label)?.value??null;
  const actual=applied?after[row.axis]?.find(r=>r.label===row.label)?.value??null:null;
  const committed=(event[row.axis]??[]).find(r=>r.label===row.label);
  return {...row,grounded,prior,actual,committedDelta:applied&&committed?committed.delta:null,
   status:!grounded?'unverified':!applied?'not-committed':!committed?'omitted':Math.abs((actual??0)-row.projected)<.011?'matched':'revised'};
 })};
}
