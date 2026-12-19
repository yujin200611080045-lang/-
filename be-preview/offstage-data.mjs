// Shared classification and evidence rules for new and historical offstage articles.
export const offstageCategories=Object.freeze({daily:'生活',growth:'学业与事业',social:'人际关系',affection:'情感',creative:'兴趣与创造',inner:'内心世界'});
const legacy=Object.freeze({related:'与你有关',milestone:'人生大事',dramatic:'戏剧事件',unexpected:'意外事件'});
export const offstageQualifiers=Object.freeze({unexpected:'意外',encounter:'偶遇',milestone:'人生转折'});
export function offstagePrimary(article){return offstageTags(article)[0]??null;}
export function offstageQualities(article){const values=[...(Array.isArray(article?.qualities)?article.qualities:[]),...(Array.isArray(article?.tags)?article.tags:[]),article?.kind];return [...new Set(values.filter(v=>typeof v==='string'&&Object.hasOwn(offstageQualifiers,v)))];}
export function offstageTags(article){
 const values=[...(Array.isArray(article?.tags)?article.tags:[]),article?.kind];
 return [...new Set(values.filter(v=>typeof v==='string'&&Object.hasOwn(offstageCategories,v)))];
}
export function offstageLabels(article){
 const tags=offstageTags(article);
 return [...(tags.length?[offstageCategories[tags[0]]]:[legacy[article?.kind]??'旧篇章']),...offstageQualities(article).map(k=>offstageQualifiers[k]).filter(label=>label!==legacy[article?.kind])];
}
export function validOffstageKind(article){return offstageTags(article).length>0||Object.hasOwn(legacy,article?.kind)||offstageQualities(article).includes('unexpected')}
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

// Director instructions are private authoring metadata, never character memories.
export const directorModes=Object.freeze({possibility:'引入可能',event:'指定事件',outcome:'指定走向'});
export function directorEntry(input,{id,time}={}){
 const text=typeof input?.text==='string'?input.text.trim():'',mode=input?.mode;
 const delay=Number(input?.delay??0);
 if(!id||!Number.isFinite(Date.parse(time))||!Object.hasOwn(directorModes,mode)||!text||text.length>2000||![0,30,120,1440].includes(delay))throw Error('请填写有效的剧情安排');
 return {id,mode,text,createdAt:time,dueAt:new Date(Date.parse(time)+delay*60000).toISOString(),...(typeof input.anchor==='string'&&input.anchor?{anchor:input.anchor.slice(0,100)}:{})};
}
export function directorRecords(entries,articles){
 const applied=new Map();
 for(const a of articles??[])if(a.director?.id&&['applied','declined'].includes(a.director.status)&&!applied.has(a.director.id))applied.set(a.director.id,a);
 return (Array.isArray(entries)?entries:[]).map(e=>{const a=applied.get(e.id);return {...e,status:a?a.director.status:e.cancelledAt?'cancelled':'pending',...(a?{articleId:a.id, resolvedAt:a.time}:{})}});
}
export function dueDirector(rows,instant){
 const now=Date.parse(instant);
 return rows.filter(r=>r.status==='pending'&&Date.parse(r.dueAt)<=now).sort((a,b)=>Date.parse(a.dueAt)-Date.parse(b.dueAt)||Date.parse(a.createdAt)-Date.parse(b.createdAt))[0]??null;
}
export function directorResolution(article,entry){
 const d=article?.director,body=String(article?.body??''),evidence=typeof d?.evidence==='string'?d.evidence.trim():'';
 if(!entry||d?.id!==entry.id||!['applied','declined'].includes(d.status)||d.status==='declined'&&entry.mode!=='possibility'||evidence.length<4||evidence.length>500||!body.includes(evidence))return null;
 return {id:entry.id,status:d.status,evidence};
}
