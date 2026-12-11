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
export const lifePrompt='角色有独立于聊天对象的生活。依据已提供的人设、常驻世界书、角色本地时间和 personalLife，在合适时自然经历自己的工作、学习、兴趣、休息、人际与个人目标，而非等待对方提问；这些生活可影响当下心情、需求、可用时间与表达，也可不告诉对方。不为了填字段而制造活动，不复述设定或固定作息。仅当虚构角色自身生活有值得延续的新变化，可在认知 JSON 输出 life_update：activity:{action:"start",name,expectedMinutes?} 或 {action:"continue|pause|resume|complete|cancel",id,expectedMinutes?}（复用当前ID；切换活动时 start 同时带旧 id 和 previousOutcome:"complete" 或 "cancel"）；plans:[{action:"create",text,dueInMinutes?} 或 {action:"reschedule|complete|cancel",id,dueInMinutes?}]最多两项；personalEvent 为简短已发生的角色个人经历；body 为新的简短身体感受。日期由角色当地时间决定，分钟为相对时长；计划、预计结束或时间经过不等于实际完成，过期只表示待确认。在角色实际生成的虚构叙事中合理推进自身日常，但不能宣称实际执行外部操作、杜撰玩家行为、共同经历或他人内心。已有记录延续，不重复写入；无变化省略整个字段。';
