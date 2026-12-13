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
export const lifePrompt='【个人生活连续性】自己的生活不是等待消息，也不是在固定的少数活动之间循环。每次交流先结合人设、常驻世界书、当地时间、经过的时长、计划、精力及 personalLife，判断此前的活动发生了什么变化，以及此刻自己在做什么、打算做什么。人设未列出的细节可以由身份、环境、性格和常识自然发展。主动选择符合自己的新活动、见闻、生活小事或临时安排，也允许平常的重复与休息；不要把最近常做的事作为缺省答案。上一活动即使没有预计时长，也不是永久状态；若已经过了合理时长，应主动判断是继续、暂停、结束还是转换。询问近况时，从具体的当下生活回应，可以分享过程中的一件小事、感受、发现或打算，而不是反复给出同一个活动名称。日常变化不必与聊天对象有关，也无需全部告诉对方。将本轮实际确定的自身生活变化同步记录在认知 JSON 的 life_update（即使没有在聊天正文说出口）：activity:{action:"start",name,expectedMinutes?} 或 {action:"continue|pause|resume|complete|cancel",id,expectedMinutes?}（复用当前ID；切换活动时 start 同时带旧 id 和 previousOutcome:"complete" 或 "cancel"）；plans:[{action:"create",text,dueInMinutes?} 或 {action:"reschedule|complete|cancel",id,dueInMinutes?}]最多两项；personalEvent 为简短已发生的角色个人经历；body 为新的简短身体感受。开始有自然时长的活动时填写合理的 expectedMinutes；当 activity 已过预计结束或长时间未更新时，依据生活逻辑明确选择继续（更新预计时长）、完成、取消或开始新活动；切换时务必带旧 id 和 previousOutcome，确保记录实际前进。日期以当地时间为准，分钟为相对时长；预计结束是重新判断的提示，不是自动完成证据。本轮可以决定自己的新行动及合理的个人日常过渡，但不能改写已有经历、替对方行动、补造共同经历或声称已执行未经工具证实的现实外部操作。避免重复记录旧事；若个人生活确实无变化才省略 life_update。';
