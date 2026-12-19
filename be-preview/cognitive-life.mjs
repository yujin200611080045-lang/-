// Fictional personal continuity, never evidence of player actions or real-world execution.
const str=(v,n=160)=>typeof v==='string'?v.trim().slice(0,n):'';
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const minutes=v=>Number.isFinite(v)?Math.max(1,Math.min(7*24*60,Math.round(v))):undefined;
const nextTime=(t,m)=>m===undefined?null:new Date(Date.parse(t)+m*60000).toISOString();
export const emptyLife=()=>({activity:null,plans:[],events:[],body:null});
export function normalizeLifeUpdate(raw){
 if(!obj(raw))return undefined;
 const out={},a=raw.activity;
 if(obj(a)){
  const action=a.action,id=str(a.id,120),name=str(a.name),expectedMinutes=minutes(a.expectedMinutes);
  if(action==='start'&&name)out.activity={action,name,...(expectedMinutes===undefined?{}:{expectedMinutes}),...(id&&['complete','cancel'].includes(a.previousOutcome)?{id,previousOutcome:a.previousOutcome}:{})};
  else if(['continue','pause','resume','complete','cancel'].includes(action)&&id)out.activity={action,id,...(expectedMinutes===undefined?{}:{expectedMinutes})};
 }
 if(Array.isArray(raw.plans)){
  const plans=raw.plans.slice(0,2).flatMap(p=>{
   if(!obj(p))return [];
   const action=p.action,id=str(p.id,120),text=str(p.text),dueInMinutes=minutes(p.dueInMinutes);
   if(action==='create'&&text)return [{action,text,...(dueInMinutes===undefined?{}:{dueInMinutes})}];
   if(['complete','cancel','reschedule'].includes(action)&&id&&(action!=='reschedule'||dueInMinutes!==undefined))return [{action,id,...(action==='reschedule'?{dueInMinutes}:{})}];
   return [];
  });
  if(plans.length)out.plans=plans;
 }
 const experience=str(raw.personalEvent,220),body=str(raw.body,100);
 if(experience)out.personalEvent=experience;
 if(body)out.body=body;
 if(Array.isArray(raw.social)){
  const social=raw.social.slice(0,3).flatMap(r=>{
   if(!obj(r))return [];
   const action=r.action,id=str(r.id,120),name=str(r.name,48),context=str(r.context,100),encounter=str(r.encounter,360),impression=str(r.impression,200);
   if(!encounter)return [];
   if(action==='meet'&&name&&context)return [{action,name,context,encounter,...(impression?{impression}:{}),...(str(r.evidence,500)?{evidence:str(r.evidence,500)}:{})}];
   if(action==='interact'&&id)return [{action,id,encounter,...(impression?{impression}:{}),...(str(r.evidence,500)?{evidence:str(r.evidence,500)}:{})}];
   if(action==='known-contact'&&id&&name&&context)return [{action,id,name,context,encounter,...(impression?{impression}:{}),...(str(r.evidence,500)?{evidence:str(r.evidence,500)}:{})}];
   return [];
  });
  if(social.length)out.social=social;
 }
 return Object.keys(out).length?out:undefined;
}
const key=v=>v.trim().toLocaleLowerCase().replace(/\s+/g,' ');
export function evolveLife(previous,event){
 const update=event.lifeUpdate;
 if(!update)return previous??emptyLife();
 const life=previous??emptyLife(),time=event.time,source=event.lifeSourceId??event.id;
 let activity=life.activity,plans=life.plans.slice(),events=life.events.slice(),body=life.body;
 const record=(id,text,kind)=>{if(!events.some(e=>e.id===id))events.push({id,text,kind,time,sourceEventId:source,provenance:'role-fiction'});};
 const a=update.activity;
 if(a?.action==='start'){
  const occupied=activity&&['active','paused'].includes(activity.status);
  const switching=occupied&&a.id===activity.id&&a.previousOutcome;
  if(!occupied||switching){
   if(switching&&a.previousOutcome==='complete')record(source+':completed',activity.name,'activity-completed');
   activity={id:source+':activity',name:a.name,status:'active',startedAt:time,updatedAt:time,expectedEnd:nextTime(time,a.expectedMinutes)};
  }
 }else if(a&&a.id===activity?.id){
  const status=activity.status,allowed={continue:['active'],pause:['active'],resume:['paused'],complete:['active','paused'],cancel:['active','paused']};
  if(allowed[a.action]?.includes(status)){
   activity={...activity,status:({continue:'active',pause:'paused',resume:'active',complete:'completed',cancel:'cancelled'})[a.action],updatedAt:time,...(a.expectedMinutes!==undefined?{expectedEnd:nextTime(time,a.expectedMinutes)}:{})};
   if(a.action==='complete')record(source+':completed',activity.name,'activity-completed');
  }
 }
 for(const [index,p] of (update.plans??[]).entries()){
  if(p.action==='create'){
   if(plans.filter(r=>r.status==='planned').length>=8||plans.some(r=>r.status==='planned'&&key(r.text)===key(p.text)))continue;
   plans.push({id:source+':plan:'+index,text:p.text,status:'planned',createdAt:time,updatedAt:time,dueAt:nextTime(time,p.dueInMinutes)});
  }else{
   const i=plans.findIndex(r=>r.id===p.id&&r.status==='planned');
   if(i<0)continue;
   plans[i]={...plans[i],updatedAt:time,...(p.action==='reschedule'?{dueAt:nextTime(time,p.dueInMinutes)}:{status:p.action==='complete'?'completed':'cancelled'})};
   if(p.action==='complete')record(source+':plan-completed:'+index,plans[i].text,'plan-completed');
  }
 }
 if(update.personalEvent&&!events.some(r=>r.kind==='personal'&&key(r.text)===key(update.personalEvent)&&Date.parse(time)-Date.parse(r.time)<86400000))
  record(source+':personal',update.personalEvent,'personal');
 if(update.body)body={text:update.body,time,sourceEventId:source,provenance:'role-fiction'};
 const social=evolveLifeSocial(life.social,update.social,source,time);
 return {activity,plans:[...plans.filter(r=>r.status==='planned'),...plans.filter(r=>r.status!=='planned').slice(-8)],events:events.slice(-24),body,...(social?{social}:{})};
}
// Role-fiction acquaintances remain within their own continuity branch.
export function evolveLifeSocial(previous,operations,source,time){
 if(!operations?.length)return previous;
 const people=(previous?.people??[]).slice(),encounters=(previous?.encounters??[]).slice();
 for(const [i,op] of operations.entries()){
  const encounterId=source+':social:'+i;
  if(encounters.some(e=>e.id===encounterId))continue;
  let person=op.action==='interact'?people.find(p=>p.id===op.id):null;
  if(op.action==='known-contact'){
   person=people.find(p=>p.networkId===op.id);
   if(!person){const matches=people.filter(p=>!p.networkId&&key(p.name)===key(op.name)&&key(p.context)===key(op.context));if(matches.length>1)continue;person=matches[0];if(person){const linked={...person,networkId:op.id};people[people.indexOf(person)]=linked;person=linked}else{person={id:encounterId+':person',networkId:op.id,name:op.name,context:op.context,firstMetAt:null,firstRecordedAt:time,lastMetAt:time,provenance:'role-fiction'};people.push(person)}}
  }
  if(op.action==='meet'){
   const matched=people.filter(p=>key(p.name)===key(op.name)&&key(p.context)===key(op.context));
   if(matched.length>1)continue;
   person=matched[0];
   // Distinct persistent identity contexts may distinguish namesakes.
   // Existing acquaintances should be referenced by their stable id.
   if(!person){
    person={id:encounterId+':person',name:op.name,context:op.context,firstMetAt:time,lastMetAt:time,provenance:'role-fiction'};
    people.push(person);
   }
  }
  if(!person||Date.parse(time)<Date.parse(person.firstMetAt??person.firstRecordedAt))continue;
  const latest=Date.parse(time)>=Date.parse(person.lastMetAt);
  encounters.push({id:encounterId,personId:person.id,time,sourceEventId:source,text:op.encounter,...(op.evidence?{evidence:op.evidence}:{}),...(op.impression?{impression:op.impression}:{}),provenance:'role-fiction'});
  if(latest)people[people.indexOf(person)]={...person,lastMetAt:time,...(op.impression?{impression:op.impression,impressionEventId:encounterId}:{})};
 }
 return people.length?{people,encounters}:previous;
}
// Recall is a bounded read-only projection, not a relationship score.
const recallText=v=>typeof v==='string'?v.toLocaleLowerCase().replace(/[\p{P}\p{S}\s]+/gu,' '):'';
function recallTokens(v){
 const s=recallText(v),out=new Set(s.match(/[a-z0-9]{3,}/g)??[]);
 for(const run of s.match(/\p{Script=Han}+/gu)??[])for(let i=0;i+1<run.length;i++)out.add(run.slice(i,i+2));
 return out;
}
export function lifeSocialContext(social,when,{full=false,query='',activity='',plans=[]}={}){
 if(!social?.people?.length)return undefined;
 const now=Date.parse(when),encounters=(social.encounters??[]).filter(e=>Date.parse(e.time)<=now),latest=new Map(),impressions=new Map(),histories=new Map();
 for(const e of encounters){
  if(!latest.has(e.personId)||Date.parse(e.time)>=Date.parse(latest.get(e.personId).time))latest.set(e.personId,e);
  if(e.impression){
   const history=histories.get(e.personId)??[];history.push(e);histories.set(e.personId,history);
   if(!impressions.has(e.personId)||Date.parse(e.time)>=Date.parse(impressions.get(e.personId).time))impressions.set(e.personId,e);
  }
 }
 const people=social.people.filter(p=>Date.parse(p.firstMetAt??p.firstRecordedAt)<=now&&latest.has(p.id)).map(p=>({id:p.id,name:p.name,context:p.context,firstMetAt:p.firstMetAt,...(p.networkId?{networkId:p.networkId,firstRecordedAt:p.firstRecordedAt??p.firstMetAt}:{}),lastMetAt:latest.get(p.id).time,...(p.socialReflections?.length?{socialReflections:p.socialReflections.filter(r=>Date.parse(r.time)<=now).slice(full?0:-3)}:{}),...(impressions.has(p.id)?{impression:impressions.get(p.id).impression,impressionHistory:(histories.get(p.id)??[]).slice().sort((a,b)=>Date.parse(a.time)-Date.parse(b.time)).slice(full?0:-4).map(e=>({text:e.impression,time:e.time,encounterId:e.id,sourceEventId:e.sourceEventId,encounter:e.text}))}:{}),provenance:'role-fiction'})).sort((a,b)=>Date.parse(b.lastMetAt)-Date.parse(a.lastMetAt));
 if(!people.length)return undefined;
 if(full)return {people,encounters};
 const q=recallText(query),active=recallText([activity,...plans].filter(Boolean).join(' ')),qt=recallTokens(q),at=recallTokens(active);
 const overlap=(s,t)=>{let n=0;for(const token of recallTokens(s))if(t.has(token))n++;return Math.min(n,12)};
 const nameMatch=p=>{const name=recallText(p.name).trim();return name.length>=2&&q.includes(name)};
 const evidence=new Map(),byPerson=new Map();
 for(const e of encounters){
  const score=overlap([e.text,e.impression].filter(Boolean).join(' '),qt)*3+overlap(e.text,at);
  const old=evidence.get(e.personId);
  if(score>0&&(!old||score>old.score||score===old.score&&Date.parse(e.time)>Date.parse(old.row.time)))evidence.set(e.personId,{score,row:e});
  const last=byPerson.get(e.personId);if(!last||Date.parse(e.time)>=Date.parse(last.time))byPerson.set(e.personId,e);
 }
 const ranked=people.map((p,i)=>({p,i,score:(nameMatch(p)?100:0)+overlap([p.context,p.impression].filter(Boolean).join(' '),qt)*4+overlap(p.context,at)*2+(evidence.get(p.id)?.score??0)})).filter(r=>r.score>0).sort((a,b)=>b.score-a.score||a.i-b.i);
 // Up to eight context-relevant people, remaining places for recent continuity.
 const selected=[...new Map([...ranked.slice(0,8).map(r=>r.p),...people].map(p=>[p.id,p])).values()].slice(0,12),ids=new Set(selected.map(p=>p.id));
 const relevant=ranked.filter(r=>ids.has(r.p.id)).slice(0,4).map(r=>evidence.get(r.p.id)?.row??byPerson.get(r.p.id)).filter(Boolean);
 const recent=encounters.filter(e=>ids.has(e.personId)).slice().sort((a,b)=>Date.parse(b.time)-Date.parse(a.time));
 const recalled=[...new Map([...relevant,...recent].map(e=>[e.id,e])).values()].slice(0,6).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
 return {people:selected,encounters:recalled};
}
// Reflection is a separate subjective interpretation of saved encounters.
// Never changes identity, first meeting, relationship labels or original impressions.
export function socialReflectionMaterial(social,batch,when){
 const cutoff=Date.parse(when),events=new Set(batch.map(e=>e.id)),people=social?.people??[];
 const all=(social?.encounters??[]).filter(e=>Date.parse(e.time)<=cutoff),current=all.filter(e=>events.has(e.sourceEventId)&&e.evidence);
 const ids=[...new Set(current.map(e=>e.personId))].slice(0,8);
 return ids.flatMap(id=>{const p=people.find(x=>x.id===id);if(!p)return [];
  const rows=all.filter(e=>e.personId===id).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
  const old=rows.filter(e=>!events.has(e.sourceEventId)),chosen=[...new Map([old[0],...old.slice(-3)].filter(Boolean).map(e=>[e.id,e])).values()];
  const project=e=>({id:e.id,sourceEventId:e.sourceEventId,time:e.time,text:str(e.text,240),impression:str(e.impression,160),...(e.evidence?{evidence:str(e.evidence,500)}:{})});
  return [{id,name:p.name,context:p.context,prior:(p.socialReflections??[]).filter(r=>Date.parse(r.time)<=cutoff).slice(-3),history:chosen.map(project),current:current.filter(e=>e.personId===id).slice(-3).map(project)}];
 });
}
export function parseSocialReflections(raw,plan){
 if(plan.reviewOnly||plan.otherOnly)return [];
 const seen=new Set(),out=[];
 for(const row of Array.isArray(raw)?raw.slice(0,8):[]){
  const person=plan.socialReflection?.find(p=>p.id===row?.personId),kind=row?.kind,thought=str(row?.thought,300);
  if(!person||seen.has(person.id)||!['support','extend','revise','uncertain'].includes(kind)||!thought)continue;
  const proof=person.current.find(e=>e.id===row.encounterId&&e.evidence===row.quote&&e.evidence.length>=4);
  if(!proof||!(plan.sourceEventIds??[]).includes(proof.sourceEventId))continue;
  const prior=person.prior??[];
  if(['support','revise'].includes(kind)&&(!row.priorId||!prior.some(p=>p.id===row.priorId)))continue;
  seen.add(person.id);out.push({personId:person.id,kind,thought,encounterId:proof.id,sourceEventId:proof.sourceEventId,quote:proof.evidence,...(prior.some(p=>p.id===row.priorId)?{priorId:row.priorId}:{})});
 }
 return out;
}
export function evolveSocialReflections(life,event){
 if(!event.socialReflections?.length||!life?.social)return life;
 const {people,encounters}=life.social;
 return {...life,social:{...life.social,people:people.map(p=>{
  const history=p.socialReflections??[],rows=event.socialReflections.filter(r=>r.personId===p.id&&encounters.some(e=>e.id===r.encounterId&&e.personId===p.id&&e.evidence===r.quote)&&!history.some(h=>h.encounterId===r.encounterId));
  return rows.length?{...p,socialReflections:[...history,...rows.map((r,i)=>({...r,id:event.id+':social-reflection:'+p.id+':'+i,time:event.time}))]}:p;
 })}};
}
export function lifeContext(life,when,{full=false,query=''}={}){
 if(!life)return {};
 const now=Date.parse(when),visible=t=>Date.parse(t)<=now,overdue=t=>t&&Date.parse(t)<=now;
 const activity=life.activity&&visible(life.activity.updatedAt)?life.activity:null;
 const plans=life.plans.filter(p=>visible(p.updatedAt)&&(full||p.status==='planned'));
 const events=life.events.filter(e=>visible(e.time)).slice(full?-24:-3);
 const social=lifeSocialContext(life.social,when,{full,query,activity:activity?.status==='active'?activity.name:'',plans:plans.filter(p=>p.status==='planned').map(p=>p.text)});
 return {
  ...(social?{social}:{}),
  ...(activity?{activity:{...activity,...(activity.status==='active'&&overdue(activity.expectedEnd)?{timing:'awaiting-confirmation'}:{})}}:{}),
  ...(plans.length?{plans:plans.map(p=>({...p,...(p.status==='planned'&&overdue(p.dueAt)?{timing:'awaiting-confirmation'}:{})}))}:{}),
  ...(events.length?{events}:{}),
  ...(life.body&&visible(life.body.time)?{body:life.body}:{}),
 };
}
export const lifePrompt='【个人生活记录】personalLife 是已保存的个人生活信息，供按 N2 自主交流时调用，不是行为指令或活动清单。此前活动与计划的记录只代表此前状态；有预计结束时间或长时间未更新的活动需要依据本轮实际确定的生活内容核对，而不是默认永久继续。若本轮人物自主确定新的个人生活变化，在认知 JSON 中记录 life_update：activity:{action:"start",name,expectedMinutes?} 或 {action:"continue|pause|resume|complete|cancel",id,expectedMinutes?}（复用当前ID；切换活动时 start 同时带旧 id 和 previousOutcome:"complete" 或 "cancel"）；plans:[{action:"create",text,dueInMinutes?} 或 {action:"reschedule|complete|cancel",id,dueInMinutes?}]最多两项；personalEvent 为本轮实际确定的个人经历；body 为新的身体感受。日期由当地时间决定，分钟为相对时长。有自然时长的活动可记录预计时长，预计结束不是实际完成证据。本人新形成的个人经历可记录，不能把对方未发生的行为、共同经历或未经确认的现实操作当成事实。不重复旧记录，不为填字段编造变化；若个人生活确实无变化才省略 life_update。可选 social:[{action:"meet",name,context,encounter,impression?} 或 {action:"interact",id,encounter,impression?}]，最多三项。只记录角色自身虚构生活中已发生的具体交往；context 是持续身份线索，encounter 是交往经过，impression 是本次交往形成的具体主观认识，可以补充、质疑或修正以往认识，不必概括整个人。impressionHistory 是带时间及交往依据的历史印象，允许并存或矛盾，不把最新一条自动视为全部认识，也不把暂时感受当作稳定事实。已认识的人复用 personalLife.social.people 的 id，即使交往场景变化也不要新建；只有明确是另一个人时才使用 meet 和不同的持续身份线索；可以联系旧友，也可以没有社交。不要强制认识新人，不把计划或想象当作相遇，不把玩家、面具或真实联机对象加入虚构人物网络，不编造玩家行为或共同经历，不因一次相遇自动产生亲密关系。';
