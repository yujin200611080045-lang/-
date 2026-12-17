// Shared classification and evidence rules for new and historical offstage articles.
export const offstageCategories=Object.freeze({daily:'日常',affection:'情感',social:'社交',growth:'成长',inner:'内在',unexpected:'意外'});
const legacy=Object.freeze({related:'与你有关',milestone:'人生大事',dramatic:'戏剧事件'});
export function offstageTags(article){
 const values=[...(Array.isArray(article?.tags)?article.tags:[]),article?.kind];
 return [...new Set(values.filter(v=>typeof v==='string'&&Object.hasOwn(offstageCategories,v)))];
}
export function offstageLabels(article){
 const tags=offstageTags(article);
 return tags.length?tags.map(k=>offstageCategories[k]):[legacy[article?.kind]??'旧篇章'];
}
export function validOffstageKind(article){return offstageTags(article).length>0||Object.hasOwn(legacy,article?.kind)}
export function offstageLifeUpdate(article,body=String(article?.body??'')){
 const raw=article?.lifeUpdate;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
 const supported=v=>v&&typeof v==='object'&&!Array.isArray(v)&&typeof v.evidence==='string'&&v.evidence.trim().length>=4&&body.includes(v.evidence.trim());
 const out={};
 if(supported(raw.activity)){const {evidence,...activity}=raw.activity;out.activity=activity}
 if(Array.isArray(raw.plans)){const plans=raw.plans.filter(supported).slice(0,2).map(({evidence,...p})=>p);if(plans.length)out.plans=plans}
 if(supported(raw.body)&&typeof raw.body.text==='string')out.body=raw.body.text;
 return out;
}
// Preserve only real records from cognitive personalLife. Time passing is never completion evidence.
export function offstageSchedule(life,instant,zone){
 const now=Date.parse(instant),fmt=new Intl.DateTimeFormat('en-CA',{...(zone?{timeZone:zone}:{}),year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const parts=t=>{if(!t||!Number.isFinite(Date.parse(t)))return null;const p=Object.fromEntries(fmt.formatToParts(new Date(t)).map(r=>[r.type,r.value]));return {day:p.year+'-'+p.month+'-'+p.day,time:p.hour+':'+p.minute}};
 const today=parts(instant),rows=[],a=life?.activity;
 if(a&&['active','paused'].includes(a.status)&&Date.parse(a.updatedAt)<=now){
  const expired=a.expectedEnd&&Date.parse(a.expectedEnd)<=now;
  rows.push({id:a.id,title:a.name,status:expired?'待确认':a.status==='paused'?'已暂停':'进行中',at:a.startedAt,time:parts(a.startedAt)?parts(a.startedAt).day===today?.day?parts(a.startedAt).time:parts(a.startedAt).day.slice(5)+' '+parts(a.startedAt).time:'未定',kind:'activity',expectedEnd:a.expectedEnd??null});
 }else if(a&&['completed','cancelled'].includes(a.status)&&parts(a.updatedAt)?.day===today?.day&&Date.parse(a.updatedAt)<=now){
  rows.push({id:a.id,title:a.name,status:a.status==='completed'?'已完成':'已取消',at:a.updatedAt,time:parts(a.updatedAt)?.time,kind:'activity'});
 }
 for(const p of life?.plans??[]){
  if(!p?.id||!p.text||Date.parse(p.updatedAt)>now)continue;
  const target=parts(p.dueAt),updated=parts(p.updatedAt);
  if(p.status==='planned'){
   const overdue=p.dueAt&&Date.parse(p.dueAt)<=now;
   rows.push({id:p.id,title:p.text,status:overdue?'待确认':'计划',at:p.dueAt??null,time:target?target.day===today?.day?target.time:target.day.slice(5)+' '+target.time:'未定',kind:'plan'});
  }else if(['completed','cancelled'].includes(p.status)&&updated?.day===today?.day){
   rows.push({id:p.id,title:p.text,status:p.status==='completed'?'已完成':'已取消',at:p.updatedAt,time:updated.time,kind:'plan'});
  }
 }
 return {date:today?.day??'',time:today?.time??'',zone:zone??null,rows:rows.sort((a,b)=>(a.kind==='activity'?-1:0)-(b.kind==='activity'?-1:0)||(Date.parse(a.at)||Infinity)-(Date.parse(b.at)||Infinity))};
}
