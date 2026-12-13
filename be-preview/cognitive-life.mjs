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
 return {activity,plans:[...plans.filter(r=>r.status==='planned'),...plans.filter(r=>r.status!=='planned').slice(-8)],events:events.slice(-24),body};
}
export function lifeContext(life,when,{full=false}={}){
 if(!life)return {};
 const now=Date.parse(when),visible=t=>Date.parse(t)<=now,overdue=t=>t&&Date.parse(t)<=now;
 const activity=life.activity&&visible(life.activity.updatedAt)?life.activity:null;
 const plans=life.plans.filter(p=>visible(p.updatedAt)&&(full||p.status==='planned'));
 const events=life.events.filter(e=>visible(e.time)).slice(full?-24:-3);
 return {
  ...(activity?{activity:{...activity,...(activity.status==='active'&&overdue(activity.expectedEnd)?{timing:'awaiting-confirmation'}:{})}}:{}),
  ...(plans.length?{plans:plans.map(p=>({...p,...(p.status==='planned'&&overdue(p.dueAt)?{timing:'awaiting-confirmation'}:{})}))}:{}),
  ...(events.length?{events}:{}),
  ...(life.body&&visible(life.body.time)?{body:life.body}:{}),
 };
}
export const lifePrompt='【个人生活记录】personalLife 是已保存的个人生活信息，供按 N2 自主交流时调用，不是行为指令或活动清单。此前活动与计划的记录只代表此前状态；有预计结束时间或长时间未更新的活动需要依据本轮实际确定的生活内容核对，而不是默认永久继续。若本轮人物自主确定新的个人生活变化，在认知 JSON 中记录 life_update：activity:{action:"start",name,expectedMinutes?} 或 {action:"continue|pause|resume|complete|cancel",id,expectedMinutes?}（复用当前ID；切换活动时 start 同时带旧 id 和 previousOutcome:"complete" 或 "cancel"）；plans:[{action:"create",text,dueInMinutes?} 或 {action:"reschedule|complete|cancel",id,dueInMinutes?}]最多两项；personalEvent 为本轮实际确定的个人经历；body 为新的身体感受。日期由当地时间决定，分钟为相对时长。有自然时长的活动可记录预计时长，预计结束不是实际完成证据。本人新形成的个人经历可记录，不能把对方未发生的行为、共同经历或未经确认的现实操作当成事实。不重复旧记录，不为填字段编造变化；若个人生活确实无变化才省略 life_update。';
