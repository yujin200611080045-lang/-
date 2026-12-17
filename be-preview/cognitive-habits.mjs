import {rankCognitiveRecords} from './cognitive-retrieval.mjs?v=5';
// Learned interaction strategies. All observations are bound to actual role/user messages.
// This is scoped experience, not a rewrite of the original personality or a reward model.
const clip=(v,n=160)=>typeof v==='string'?v.trim().slice(0,n):'';
const norm=v=>clip(v).toLowerCase().replace(/[\s\p{P}]/gu,'');
const list=(v)=>Array.isArray(v)?v:[];
const quote=(e,actor,value)=>!!value&&e?.observed?.some(r=>r.actor===actor&&r.text.includes(value));
const after=(a,b)=>Number.isFinite(Date.parse(a))&&Date.parse(a)>Date.parse(b);

export function habitReflectionContext(patterns=[],query=''){
 const relevant=recallBehaviorHabits(patterns,query,8).map(r=>r.id);
 const ranked=[...new Set([...relevant,...patterns.slice().sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))).map(p=>p.id)])].slice(0,12);
 return ranked.map(id=>patterns.find(p=>p.id===id)).map(p=>({id:p.id,trigger:p.trigger,cues:p.cues,episodes:p.episodes,
  strategies:p.strategies.map(({id,label,uses,episodes,soundEpisodes,misreadEpisodes,supported,blocked})=>({id,label,uses,episodes,soundEpisodes,misreadEpisodes,supported,blocked})),
  pending:p.attempts.filter(a=>!a.outcome).slice(-3).map(({sourceEventId,time,userQuote,roleQuote,strategyId})=>({sourceEventId,time,userQuote,roleQuote,strategyId})),
  nextAdjustment:p.nextAdjustment}));
}

export function parseHabitReflection(data,plan,feedback=[]){
 const events=new Map(list(plan.events).map(e=>[e.id,e]));
 const patterns=new Map(list(plan.behaviorHabits).map(p=>[p.id,p]));
 const fb=new Map(feedback.map(f=>[f.sourceEventId,f]));
 const seen=new Set();
 const observations=list(data.habit_observations).slice(0,20).flatMap(r=>{
  const e=events.get(r?.sourceEventId),userQuote=clip(r?.userQuote),roleQuote=clip(r?.roleQuote);
  const trigger=clip(r?.trigger,80),cue=clip(r?.cue,100),strategy=clip(r?.strategy,80);
  const pattern=r?.patternId?patterns.get(r.patternId):null;
  const knownStrategy=r?.strategyId?pattern?.strategies.find(s=>s.id===r.strategyId):null;
  if(!e||seen.has(e.id)||!quote(e,'mask',userQuote)||!quote(e,'role',roleQuote)||
   (r.patternId&&!pattern)||(r.strategyId&&!knownStrategy)||(!pattern&&!trigger)||(!knownStrategy&&!strategy)||!cue)return [];
  const review=fb.get(e.id);
  const assessment=review?.strategyAssessment??'unclear';
  seen.add(e.id);
  return [{sourceEventId:e.id,time:e.time,...(e.source==='offline'&&e.offlineSceneId?{offlineSceneId:e.offlineSceneId}:{}),patternId:pattern?.id,strategyId:knownStrategy?.id,
   trigger:pattern?.trigger??trigger,cue,strategy:knownStrategy?.label??strategy,userQuote,roleQuote,
   assessment,nextAdjustment:clip(review?.nextAdjustment,180)}];
 });
 // Feedback must be a later observable user response, not the model's own emotional appraisal.
 const pending=new Map([...patterns.values()].flatMap(p=>p.pending.map(a=>[a.sourceEventId,{...a,patternId:p.id}])));
 for(const a of observations)pending.set(a.sourceEventId,a);
 const used=new Set();
 const outcomes=list(data.habit_outcomes).slice(0,20).flatMap(r=>{
  const a=pending.get(r?.sourceEventId),e=events.get(r?.eventId),evidence=clip(r?.quote),reason=clip(r?.reason,180);
  if(!a||used.has(a.sourceEventId)||!e||!after(e.time,a.time)||!quote(e,'mask',evidence)||!reason||!['supported','blocked'].includes(r.result))return [];
  used.add(a.sourceEventId);
  return [{sourceEventId:a.sourceEventId,eventId:e.id,time:e.time,quote:evidence,result:r.result,reason}];
 });
 return {habitObservations:observations,habitOutcomes:outcomes};
}

export function evolveBehaviorHabits(rows=[],event){
 if(!event.habitObservations?.length&&!event.habitOutcomes?.length)return rows;
 const next=rows.map(p=>({...p,cues:[...p.cues],strategies:p.strategies.map(s=>({...s})),attempts:p.attempts.map(a=>({...a})),outcomeEventIds:[...(p.outcomeEventIds??[])]}));
 // A continuous conversation may be reflected in multiple batches. Count it as one
 // experience until a genuine gap, not one independent experience per API request.
 const observations=(event.habitObservations??[]).slice().sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
 for(const [i,o] of observations.entries()){
  let p=next.find(p=>o.patternId?p.id===o.patternId:norm(p.trigger)===norm(o.trigger));
  if(!p){
   if(o.patternId||next.length>=40)continue;
   p={id:event.id+'-habit-'+i,trigger:o.trigger,cues:[],episodes:0,strategies:[],attempts:[],outcomeEventIds:[],updatedAt:event.time};
   next.push(p);
  }
  if(p.attempts.some(a=>a.sourceEventId===o.sourceEventId))continue;
  let s=p.strategies.find(s=>o.strategyId?s.id===o.strategyId:norm(s.label)===norm(o.strategy));
  if(!s){
   if(o.strategyId||p.strategies.length>=8)continue;
   s={id:event.id+'-strategy-'+i,label:o.strategy,uses:0,episodes:0,soundEpisodes:0,misreadEpisodes:0,supported:0,blocked:0};
   p.strategies.push(s);
  }
  // Backfilled older events are retained as evidence but must not move a
  // newer habit's chronology backwards or masquerade as a fresh experience.
  if(p.lastObservedAt&&Date.parse(o.time)<Date.parse(p.lastObservedAt)){
   s.uses++;
   p.attempts.push({sourceEventId:o.sourceEventId,time:o.time,strategyId:s.id,reflectionId:event.id,userQuote:o.userQuote,roleQuote:o.roleQuote,assessment:o.assessment,historical:true});
   p.cues=[...new Set([...p.cues,o.cue])].slice(-6);
   continue;
  }
  if(o.offlineSceneId){
   const key='offline:'+o.offlineSceneId,once=(obj,field)=>{const ids=obj[field]??[];if(ids.includes(key))return false;obj[field]=[...ids,key].slice(-100);return true};
   if(once(p,'offlineEpisodes'))p.episodes++;
   if(once(s,'offlineEpisodes'))s.episodes++;
   if(o.assessment==='sound'&&once(s,'offlineSoundEpisodes'))s.soundEpisodes++;
   if(o.assessment==='misread'&&once(s,'offlineMisreadEpisodes'))s.misreadEpisodes++;
   p.episodeId=key;s.lastEpisodeId=key;
  }else{
   if(!p.episodeId||String(p.episodeId).startsWith('offline:')||Date.parse(o.time)-Date.parse(p.lastObservedAt)>30*60000){p.episodes++;p.episodeId=o.sourceEventId}
   if(s.lastEpisodeId!==p.episodeId){s.episodes++;s.lastEpisodeId=p.episodeId}
   if(o.assessment==='sound'&&s.lastSoundEpisode!==p.episodeId){s.soundEpisodes++;s.lastSoundEpisode=p.episodeId}
   if(o.assessment==='misread'&&s.lastMisreadEpisode!==p.episodeId){s.misreadEpisodes++;s.lastMisreadEpisode=p.episodeId}
  }
  p.lastObservedAt=o.time;
  s.uses++;
  p.cues=[...new Set([...p.cues,o.cue])].slice(-6);
  p.attempts.push({sourceEventId:o.sourceEventId,time:o.time,strategyId:s.id,reflectionId:event.id,userQuote:o.userQuote,roleQuote:o.roleQuote,assessment:o.assessment});
  if(o.nextAdjustment)p.nextAdjustment=o.nextAdjustment;
  p.updatedAt=event.time;
 }
 for(const o of event.habitOutcomes??[]){
  const p=next.find(p=>p.attempts.some(a=>a.sourceEventId===o.sourceEventId));
  const a=p?.attempts.find(a=>a.sourceEventId===o.sourceEventId);
  const s=p?.strategies.find(s=>s.id===a?.strategyId);
  if(!a||!s||a.outcome||p.outcomeEventIds.includes(o.eventId))continue;
  a.outcome={...o,reflectionId:event.id};s[o.result]++;p.outcomeEventIds.push(o.eventId);p.updatedAt=event.time;
 }
 return next.map(p=>({...p,attempts:p.attempts.slice(-20),outcomeEventIds:p.outcomeEventIds.slice(-80)}));
}

export function habitRecallCandidate(p){
 return {id:p.id,trigger:p.trigger,cues:p.cues.slice(-3),episodes:p.episodes,stage:p.episodes>=3?'repeated':'tentative',
  strategies:p.strategies.slice().sort((a,b)=>b.episodes-a.episodes).slice(0,4).map(({id,label,uses,episodes,soundEpisodes,misreadEpisodes,supported,blocked})=>({id,label,uses,episodes,soundEpisodes,misreadEpisodes,supported,blocked})),nextAdjustment:p.nextAdjustment};
}
export function recallBehaviorHabits(rows=[],query,max=3,contextQuery=''){
 return rankCognitiveRecords(rows,query,p=>[p.trigger,...p.cues,...p.attempts.slice(-4).map(a=>a.userQuote)].join(' '),max,{contextQuery})
  .map(({row,match,topics})=>({...habitRecallCandidate(row),retrieval:{match,topics}}));
}
