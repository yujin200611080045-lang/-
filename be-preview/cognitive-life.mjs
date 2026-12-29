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
 const wish=raw.share;
 if(obj(wish)){
  const topic=str(wish.topic,130),why=str(wish.why,90),id=str(wish.id,180),quote=str(wish.quote,120);
  if(wish.action==='keep'&&topic&&why){
   const parentId=str(wish.parentId,180);
   out.share={action:'keep',topic,why,...(parentId?{parentId}:{})};
  }
  if(!id&&wish.action==='sent'&&quote.length>=4&&topic)out.share={action:'sent',topic,quote};
  if(id&&['defer','drop'].includes(wish.action))out.share={action:wish.action,id};
  if(id&&wish.action==='sent'&&quote.length>=4)out.share={action:'sent',id,quote};
 }
 const feedback=raw.shareFeedback;
 if(obj(feedback)&&str(feedback.id,180)&&str(feedback.quote,120).length>=2)out.shareFeedback={id:str(feedback.id,180),quote:str(feedback.quote,120),signal:['invite','later','stop'].includes(feedback.signal)?feedback.signal:'neutral'};
 if(Array.isArray(raw.social)){
  const social=raw.social.slice(0,3).flatMap(r=>{
   if(!obj(r))return [];
   const action=r.action,id=str(r.id,120),name=str(r.name,48),context=str(r.context,100),encounter=str(r.encounter,360),impression=str(r.impression,200);
   if(!encounter)return [];
   if(action==='meet'&&name&&context)return [{action,name,context,encounter,...(impression?{impression}:{})}];
   if(action==='interact'&&id)return [{action,id,encounter,...(impression?{impression}:{})}];
   if(action==='known-contact'&&id&&name&&context)return [{action,id,name,context,encounter,...(impression?{impression}:{})}];
   return [];
  });
  if(social.length)out.social=social;
 }
 return Object.keys(out).length?out:undefined;
}
const key=v=>v.trim().toLocaleLowerCase().replace(/\s+/g,' ');
const shareDay=86400000;
// A preference belongs to one conversation thread, not a global personality score.
function shareReaction(event,feedback){
 if(event.source!=='chat'||!feedback)return null;
 const bubbles=event.observed?.filter(r=>r.actor==='mask'&&typeof r.text==='string')??[];
 const message=bubbles.find(r=>r.text.trim()===feedback.quote)??bubbles.find(r=>r.text.includes(feedback.quote));
 if(!message)return null;
 const q=feedback.quote.trim();
 if(/^(?:嗯+|哦+|噢+|好[的啊呀]?|行|知道了|收到|哈哈+|ok|okay|yes|[.。…]+)[\s。！!，,~～]*$/iu.test(q))return null;
 const full=message.text.trim()===q;
 const signal=full&&['invite','later','stop'].includes(feedback.signal)?feedback.signal:'neutral';
 return {feedback:q,signal,feedbackAt:event.time};
}
function evolveShares(life,event,update,source){
 const now=Date.parse(event.time),op=update.share,feedback=update.shareFeedback;
 const said=(actor,q)=>event.source==='chat'&&event.observed?.some(r=>r.actor===actor&&typeof r.text==='string'&&r.text.includes(q));
 const rows=(life.shares??[]).filter(r=>now-Date.parse(r.updatedAt)<14*shareDay).map(r=>{
  if(Date.parse(r.updatedAt)>now)return r;
  if(r.status==='sent'&&feedback?.id===r.id){
   const response=shareReaction(event,feedback);
   if(!response||response.signal==='neutral'&&r.signal&&r.signal!=='neutral')return r;
   if(r.signal==='stop'&&response.signal!=='invite')return r;
   const history=r.feedback?[...(r.feedbackHistory??[]),{feedback:r.feedback,signal:r.signal||'neutral',feedbackAt:r.feedbackAt||r.updatedAt}].slice(-4):[];
   return {...r,...response,...(history.length?{feedbackHistory:history}:{})};
  }
  if(!op||op.id!==r.id||r.status==='sent'||r.status==='dropped')return r;
  if(op.action==='sent'&&said('role',op.quote))return {...r,status:'sent',quote:op.quote,updatedAt:event.time};
  if(op.action==='drop'||op.action==='defer')return {...r,status:op.action==='drop'?'dropped':'deferred',updatedAt:event.time};
  return r;
 });
 if(op?.action==='keep'&&!rows.some(r=>key(r.topic)===key(op.topic)||r.id===source+':share')&&!said('role',op.topic)){
  const parent=op.parentId&&rows.find(r=>r.status==='sent'&&r.id===op.parentId&&Date.parse(r.updatedAt)<=now);
  if(!op.parentId||parent)rows.push({id:source+':share',topic:op.topic,why:op.why,...(parent?{parentId:parent.id}:{}),status:'pending',time:event.time,updatedAt:event.time});
 }
 if(op?.action==='sent'&&!op.id&&op.topic&&said('role',op.quote)&&!rows.some(r=>key(r.topic)===key(op.topic)||r.id===source+':share')){
  rows.push({id:source+':share',topic:op.topic,status:'sent',quote:op.quote,time:event.time,updatedAt:event.time});
 }
 return rows.slice(-10);
}
function shareContext(life,now,query){
 const rows=(life.shares??[]).filter(r=>Date.parse(r.updatedAt)<=now&&now-Date.parse(r.updatedAt)<14*shareDay);
 const sent=rows.filter(r=>r.status==='sent').map(r=>{
  const {feedbackHistory=[],...current}=r;
  if(!r.feedbackAt||Date.parse(r.feedbackAt)<=now)return current;
  const {feedback,feedbackAt,signal,...prior}=current;
  return {...prior,...feedbackHistory.findLast(x=>Date.parse(x.feedbackAt)<=now)};
 });
 const parent=r=>sent.find(p=>p.id===r.parentId);
 const pending=rows.filter(r=>{
  if(r.status!=='pending'&&!(r.status==='deferred'&&now-Date.parse(r.updatedAt)>=6*3600000))return false;
  if(!r.parentId)return true;
  const p=parent(r);
  return !!p&&p.signal!=='stop'&&(p.signal!=='later'||now-Date.parse(p.feedbackAt)>=6*3600000);
 }).sort((a,b)=>Number(parent(b)?.signal==='invite')-Number(parent(a)?.signal==='invite')||Date.parse(b.updatedAt)-Date.parse(a.updatedAt)); 
 // Reserve at most one place per list for topical recall. Keep eligibility and tie order.
 const tokens=recallTokens(query);
 function select(ranked,limit){
  if(!tokens.size||ranked.length<=limit)return ranked.slice(0,limit);
  let best=-1,high=0;
  ranked.forEach((row,i)=>{
   const terms=recallTokens([row.topic,parent(row)?.topic].filter(Boolean).join(' '));
   let score=0;
   for(const term of terms)if(tokens.has(term))score++;
   if(score>high){high=score;best=i}
  });
  const result=ranked.slice(0,limit);
  if(best>=limit)result[limit-1]=ranked[best];
  return result;
 }
 const recent=sent.sort((a,b)=>Date.parse(b.feedbackAt||b.updatedAt)-Date.parse(a.feedbackAt||a.updatedAt)); 
 return [...select(pending,3).map(r=>{const p=parent(r);return p?{...r,previousTopic:p.topic,previousSignal:p.signal||'neutral'}:r}),...select(recent,2)];
}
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
 const shares=evolveShares(life,event,update,source);
 return {...(shares.length?{shares}:{}),activity,plans:[...plans.filter(r=>r.status==='planned'),...plans.filter(r=>r.status!=='planned').slice(-8)],events:events.slice(-24),body,...(social?{social}:{})};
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
  encounters.push({id:encounterId,personId:person.id,time,sourceEventId:source,text:op.encounter,...(op.impression?{impression:op.impression}:{}),provenance:'role-fiction'});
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
 const people=social.people.filter(p=>Date.parse(p.firstMetAt??p.firstRecordedAt)<=now&&latest.has(p.id)).map(p=>({id:p.id,name:p.name,context:p.context,firstMetAt:p.firstMetAt,...(p.networkId?{networkId:p.networkId,firstRecordedAt:p.firstRecordedAt??p.firstMetAt}:{}),lastMetAt:latest.get(p.id).time,...(impressions.has(p.id)?{impression:impressions.get(p.id).impression,impressionHistory:(histories.get(p.id)??[]).slice().sort((a,b)=>Date.parse(a.time)-Date.parse(b.time)).slice(full?0:-4).map(e=>({text:e.impression,time:e.time,encounterId:e.id,sourceEventId:e.sourceEventId,encounter:e.text}))}:{}),provenance:'role-fiction'})).sort((a,b)=>Date.parse(b.lastMetAt)-Date.parse(a.lastMetAt));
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
export function lifeContext(life,when,{full=false,query=''}={}){
 if(!life)return {};
 const now=Date.parse(when),visible=t=>Date.parse(t)<=now,overdue=t=>t&&Date.parse(t)<=now;
 const activity=life.activity&&visible(life.activity.updatedAt)?life.activity:null;
 const plans=life.plans.filter(p=>visible(p.updatedAt)&&(full||p.status==='planned'));
 const shares=shareContext(life,now,query);
 const events=life.events.filter(e=>visible(e.time)).slice(full?-24:-3);
 const social=lifeSocialContext(life.social,when,{full,query,activity:activity?.status==='active'?activity.name:'',plans:plans.filter(p=>p.status==='planned').map(p=>p.text)});
 return {
  ...(social?{social}:{}),
  ...(activity?{activity:{...activity,...(activity.status==='active'&&overdue(activity.expectedEnd)?{timing:'awaiting-confirmation'}:{})}}:{}),
  ...(plans.length?{plans:plans.map(p=>({...p,...(p.status==='planned'&&overdue(p.dueAt)?{timing:'awaiting-confirmation'}:{})}))}:{}),
  ...(shares.length?{shares}:{}),
  ...(events.length?{events}:{}),
  ...(life.body&&visible(life.body.time)?{body:life.body}:{}),
 };
}
export const lifePrompt='【想告诉对方的事】personalLife.shares 只属于你与当前对象。话题被选入只说明可供回忆。若对方的话勾起你自己的经历，顺着那一点说自己的感受或见闻就可以，不必再转回提醒、劝告或提问。对方明确求助时先回应所求。pending 是还想说的，deferred 是曾搁置的，sent 已说过；feedback 是对方原话，只影响相关话题，别从简短回应推断厌烦。核对近期对话，已讲过的只在有进展或对方接话时延续。认知 JSON 的 life_update 可含 share（每轮至多一项）：确有想留到以后说的个人见闻或念头用 {action:"keep",topic:"我想说的具体细节",why:"我为什么想告诉这个人"}；已有话题出现确实想说的新细节时，keep 另填 parentId 指向相应 sent，不把旧事换词重存。本轮说出了已有条目用 {action:"sent",id,quote:"逐字摘录本轮正文中体现此事的至少四个字符"}；即兴分享了值得延续的新见闻时用 {action:"sent",topic,quote} 不填 id，quote 同样须逐字取自正文。暂缓用 {action:"defer",id}，已说过或失去兴趣用 {action:"drop",id}。对方明确回应已分享内容时可另记 life_update.shareFeedback:{id,quote:"对方本轮一条完整原话",signal}。仅针对对应 sent，明确想继续听用 invite，暂时没空用 later，明确拒绝再谈用 stop，其余用 neutral；允许对方后来改口。简短应答、沉默和时间间隔不作反馈。结合自己分享的初衷、情绪和动机理解回应，确有感受时沿用 emotion_delta、motivation_delta，不按反馈自动加减好感。优先考虑对方想了解的新进展，也可以有自己的顾虑；暂缓尊重对方时间，拒绝后不主动重提。禁止把未说的话、照料任务、用户隐私或猜想记为经历。无需为了记录推迟此刻想说的话。【个人生活记录】personalLife 是已保存的个人生活信息，供按 N2 自主交流时调用，不是行为指令或活动清单。此前活动与计划的记录只代表此前状态；有预计结束时间或长时间未更新的活动需要依据本轮实际确定的生活内容核对，而不是默认永久继续。若本轮人物自主确定新的个人生活变化，在认知 JSON 中记录 life_update：activity:{action:"start",name,expectedMinutes?} 或 {action:"continue|pause|resume|complete|cancel",id,expectedMinutes?}（复用当前ID；切换活动时 start 同时带旧 id 和 previousOutcome:"complete" 或 "cancel"）；plans:[{action:"create",text,dueInMinutes?} 或 {action:"reschedule|complete|cancel",id,dueInMinutes?}]最多两项；personalEvent 为本轮实际确定的个人经历；body 为新的身体感受。日期由当地时间决定，分钟为相对时长。有自然时长的活动可记录预计时长，预计结束不是实际完成证据。本人新形成的个人经历可记录，不能把对方未发生的行为、共同经历或未经确认的现实操作当成事实。不重复旧记录，不为填字段编造变化；若个人生活确实无变化才省略 life_update。生活变化可独立于本轮聊天发生并记录，不要求写入 reply 或心声；不得为形成记录而额外构造生活事件、行动或社交。可选 social:[{action:"meet",name,context,encounter,impression?} 或 {action:"interact",id,encounter,impression?}]，最多三项。只记录角色在故事情境内已经发生的具体交往；context 是持续身份线索，encounter 是交往经过，impression 是本次交往形成的具体主观认识，可以补充、质疑或修正以往认识，不必概括整个人。impressionHistory 是带时间及交往依据的历史印象，允许并存或矛盾，不把最新一条自动视为全部认识，也不把暂时感受当作稳定事实。已认识的人复用 personalLife.social.people 的 id，即使交往场景变化也不要新建；只有明确是另一个人时才使用 meet 和不同的持续身份线索；可以联系旧友，也可以没有社交。不要强制认识新人，不把计划或想象当作相遇，不把玩家、面具或真实联机对象加入故事人物网络，不编造玩家行为或共同经历，不因一次相遇自动产生亲密关系。';
