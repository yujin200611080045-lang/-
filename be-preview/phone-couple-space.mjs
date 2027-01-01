import * as life from './phone-room-life.mjs?v=2';
export {titles as roomTitles,change as changeRoomLife} from './phone-room-life.mjs?v=2';
import {changeSharedLife,sharedContext,sharedMemories} from './phone-shared-furniture.mjs?v=1';
import {diningRoutes,diningLife,diningContext,diningMemory,diningGuide,normalizeDiningAction,applyDining,recordHomeMeal} from './phone-couple-dining-life.mjs?v=1';
export {diningRoutes,diningLife,recordHomeMeal};
import {careContext,feed,petMemory} from './phone-couple-pets.mjs?v=4';
// Scoped shared-space activity. Events are committed with the changed record;
// no private data is sent to a notification provider by this module.
const text=(x,n)=>typeof x==='string'?x.trim().slice(0,n):'';
const dateOK=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const imageOK=x=>typeof x==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(x);
export function activities(s){return (Array.isArray(s?.activities)?s.activities:[]).filter(x=>x?.id&&x.actor==='assistant')}
export function unread(s){return activities(s).filter(x=>!x.readAt).length}
export function notice(s,{id,kind,section,recordId,time,label}){
 if(!id||activities(s).some(x=>x.id===id))return s;
 const row={id,actor:'assistant',kind,section,recordId,time,label:text(label,100),readAt:null};
 return {...s,activities:[...activities(s),row]};
}
export function readActivities(s,time,id){return {...s,activities:activities(s).map(x=>x.readAt||(id&&x.id!==id)?x:{...x,readAt:time})}}
export function posts(s){return (Array.isArray(s?.posts)?s.posts:[]).filter(x=>x?.id&&['user','assistant'].includes(x.actor))}
export function putPost(s,{id,actor,caption,photo,imagePrompt,time,recordId}){
 if(s?.status!=='active'||!['user','assistant'].includes(actor))return null;
 const rows=posts(s),old=recordId?rows.find(x=>x.id===recordId&&x.actor===actor):null;
 if(recordId&&!old)return null;
 const nextCaption=text(caption,1200);
 const captionUpdatedAt=old&&old.caption===nextCaption?(old.captionUpdatedAt??old.updatedAt??old.time):time;
 const next={...(old||{}),id:old?.id||id,actor,time:old?.time||time,caption:nextCaption,captionUpdatedAt,photo:imageOK(photo)?photo:old?.photo||'',imagePrompt:text(imagePrompt,1200)||old?.imagePrompt||'',updatedAt:time};
 if(!next.id||(!next.caption&&!next.photo&&!next.imagePrompt))return null;
 if(old&&next.caption===old.caption&&next.photo===old.photo&&next.imagePrompt===old.imagePrompt)return null;
 return {space:{...s,posts:old?rows.map(x=>x.id===old.id?next:x):[...rows,next]},post:next,edit:!!old};
}
// Role-authored relationship reflections; visible in the shared space, never sent as chat messages.
export function voiceNotes(s){return (Array.isArray(s?.voiceNotes)?s.voiceNotes:[]).filter(x=>x?.id&&x.actor==='assistant'&&typeof x.content==='string'&&x.content.trim()&&Number.isFinite(Date.parse(x.time)))}
export function loveNotes(s){return (Array.isArray(s?.loveNotes)?s.loveNotes:[]).filter(x=>x?.id&&x.actor==='assistant'&&typeof x.content==='string'&&x.content.trim()&&Number.isFinite(Date.parse(x.time)))}
export function validateAction(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return null;
 if(x.type==='room-note')return life.note(x);
 const dining=normalizeDiningAction(x);if(dining)return dining;
 const type=x.type,caption=text(x.caption,1200),imagePrompt=text(x.imagePrompt,1200),id=text(x.id,180),title=text(x.title,60),date=x.date;
 if(type==='voice-note'&&text(x.content,360))return {type,content:text(x.content,360)};
 if(type==='plant-water')return {type};
 if(type==='film-add'&&title)return {type,title,note:text(x.note,240)};
 if(type==='meal'&&caption){
  const impression=x.impression,kind=impression?.kind,food=text(impression?.food,80),detail=text(impression?.detail,240),dish=text(x.food,80);
  return {type,caption,imagePrompt,...(['breakfast','lunch','dinner','other'].includes(x.meal)?{meal:x.meal}:{}),...(dish?{food:dish}:{}),...(['loved','disliked'].includes(kind)&&food&&detail?{impression:{kind,food,detail}}:{})};
 }
 if(type==='meal-impression'&&id&&['loved','disliked','want'].includes(x.kind)&&text(x.food,80)&&text(x.detail,240))return {type,id,kind:x.kind,food:text(x.food,80),detail:text(x.detail,240)};
 if(type==='love-note'&&text(x.content,3000))return {type,content:text(x.content,3000),...(title?{title}:{})};
 if(type==='pet-feed'&&id)return {type,id};
 if(type==='post'&&(caption||imagePrompt))return {type,caption,imagePrompt};
 if(type==='edit-post'&&id&&caption)return {type,id,caption};
 if(type==='edit-meal'&&id&&caption)return {type,id,caption};
 if(type==='add-date'&&title&&dateOK(date))return {type,title,date,yearly:x.yearly===true};
 if(type==='edit-date'&&id&&title&&dateOK(date))return {type,id,title,date,yearly:x.yearly===true};
 if(['role-birthday','anniversary'].includes(type)&&dateOK(date))return {type,date};
 return null;
}
export function parseSpaceAction(reply,allow=true){
 const raw=String(reply??''),hits=[...raw.matchAll(/\[\[COUPLE_ACTION:([\s\S]*?)\]\]/g)],content=raw.replace(/\[\[COUPLE_ACTION:[\s\S]*?\]\]/g,'').replace(/\[\[COUPLE_ACTION(?::[\s\S]*)?$/g,'').trim();
 let action=null;if(allow&&hits.length===1)try{action=validateAction(JSON.parse(hits[0][1]))}catch{}
 return {content,action,count:hits.length};
}
export function applyAction(s,action,{id,time,day,putMeal,putMealImpression,observedRecordId}){
 if(s?.status!=='active'||!action)return null;
 let next=s,kind,section,recordId,label,photoJob;
 const a=validateAction(action);if(!a)return null;
 if(a.type==='plant-water'||a.type==='film-add'){
  next=changeSharedLife(s,a,{actor:'assistant',id,time,day});if(!next)return null;
  kind=a.type;section='home';recordId=id;label=a.type==='plant-water'?'给共同盆栽浇了水':'在共同片单里加了一部电影';
 }else if(['dining-record','dining-remove','cook-step'].includes(a.type)){
  next=applyDining(s,a,{actor:'assistant',id,time});if(!next)return null;
  kind=a.type;section=a.type==='cook-step'?'kitchen':a.collection==='favorites'?'food-favorites':a.collection;recordId=a.id||id;label=a.type==='cook-step'?'完成了料理步骤':a.type==='dining-remove'?'移除了一条餐厅记录':'更新了'+diningRoutes[section];
 }else if(a.type==='room-note'){
  next=life.change(s,a,{actor:'assistant',id,time,day});if(!next)return null;
  if(a.room==='letters'&&a.date>day)return {space:next,eventId:null};
  kind='room-'+a.room;section='home';recordId=id;label=a.room==='capsules'?'放入了一张惊喜券':'更新了'+life.titles[a.room];
 }else if(a.type==='voice-note'){
  const rows=voiceNotes(s);
  if(!id||!Number.isFinite(Date.parse(time))||rows.some(x=>x.id===id)||canonical(rows.at(-1)?.content||'')===canonical(a.content))return null;
  next={...s,voiceNotes:[...rows,{id,actor:'assistant',time,content:a.content}]};
  kind=a.type;section='home';recordId=id;label='给你留了一条语音';
 }else if(a.type==='love-note'){
  const rows=loveNotes(s);if(!id||!Number.isFinite(Date.parse(time))||rows.some(x=>x.id===id))return null;
  const recent=rows.at(-1);if(recent&&canonical(recent.content)===canonical(a.content))return null;
  const row={id,actor:'assistant',time,title:a.title||'',content:a.content};
  next={...s,loveNotes:[...rows,row]};kind='love-note-written';section='love-notes';recordId=id;label='写了一则恋爱手记';
 }else if(a.type==='pet-feed'){
  const pet=s.pets?.find(p=>p.id===a.id);
  next=feed(s,a.id,'assistant',Date.parse(time));
  if(!next)return null;
  kind='pet-fed';section='pets';recordId=a.id;label='喂养了'+pet.name;
 }else if(a.type==='meal'){
  const r=putMeal(s.mealBook,{day,actor:'assistant',meal:a.meal||'other',entry:{caption:a.caption,imagePrompt:a.imagePrompt,food:a.food||a.impression?.food,impression:a.impression,source:'role-text'},today:day,now:time});
  next={...s,mealBook:r.book};kind='meal-shared';section='meals';recordId=r.recordKey;label='分享了一份餐食';photoJob={section,recordId};
 }else if(a.type==='meal-impression'){
  const book=putMealImpression?.(s.mealBook,{recordId:a.id,impression:a,now:time,observedRecordId});
  // This is a private cognitive impression, not a post or a notification.
  return book?{space:{...s,mealBook:book},eventId:null}:null;
 }else if(a.type==='edit-meal'){
  const old=s.mealBook?.records?.[a.id];if(!old||a.id.split('|')[1]!=='assistant'||old.caption===a.caption)return null;
  const [d,actor,meal]=a.id.split('|');
  const r=putMeal(s.mealBook,{day:d,actor,meal,entry:{...old,caption:a.caption},recordKey:a.id,today:day,now:time});
  next={...s,mealBook:r.book};kind='meal-edited';section='meals';recordId=a.id;label='编辑了餐桌留言';
 }else if(a.type==='post'||a.type==='edit-post'){
  const r=putPost(s,{id,actor:'assistant',caption:a.caption,imagePrompt:a.imagePrompt,time,recordId:a.type==='edit-post'?a.id:undefined});if(!r)return null;
  next=r.space;kind=r.edit?'post-edited':'post-shared';section='daily';recordId=r.post.id;label=r.edit?'编辑了日常分享':'分享了新的日常';
  if(!r.edit&&a.imagePrompt)photoJob={section,recordId};
 }else if(a.type==='add-date'||a.type==='edit-date'){
  const dates=Array.isArray(s.dates)?s.dates:[],old=a.type==='edit-date'?dates.find(x=>x.id===a.id):null;
  if(a.type==='edit-date'&&!old)return null;
  if(dates.some(x=>x.id!==old?.id&&x.title===a.title&&x.date===a.date)||old&&old.title===a.title&&old.date===a.date&&old.yearly===a.yearly)return null;
  const row={...old,id:old?.id||id,title:a.title,date:a.date,yearly:a.yearly,updatedAt:time};
  next={...s,datesUpdatedAt:time,dates:old?dates.map(x=>x.id===old.id?row:x):[...dates,row]};kind=old?'date-edited':'date-added';section='home';recordId=row.id;label=(old?'编辑了':'添加了')+'纪念日 · '+a.title;
 }else if(a.type==='role-birthday'||a.type==='anniversary'){
  if(a.date>day)return null;
  if(a.type==='role-birthday'){if(s.birthdays?.role===a.date)return null;next={...s,datesUpdatedAt:time,birthdays:{...s.birthdays,role:a.date}};label='更新了自己的生日'}
  else{if(s.startDate===a.date)return null;next={...s,datesUpdatedAt:time,startDate:a.date};label='更新了恋爱纪念日'}
  kind='date-edited';section='home';recordId=a.type;
 }
 if(!kind)return null;
 const eventId='couple:'+id;
 return {space:notice(next,{id:eventId,kind,section,recordId,time,label}),eventId,photoJob};
}
export function memoryMaterials(s){
 if(s?.status!=='active')return [];
 const ds=[s.startDate&&'恋爱纪念日 '+s.startDate,s.birthdays?.role&&'本人生日 '+s.birthdays.role,s.birthdays?.mask&&'对方生日 '+s.birthdays.mask,...(Array.isArray(s.dates)?s.dates:[]).map(x=>x.title+' '+x.date)].filter(Boolean);
 const out=ds.length?[{id:'couple-dates',text:'共同空间当前记录：'+ds.join('；'),basis:'情侣空间内双方共享的纪念日记录',kind:'subjective',time:s.datesUpdatedAt||s.openedAt}]:[];
 const mail=voiceNotes(s).map(n=>({
  id:'couple-voice-note:'+n.id,text:'我在情侣空间留过一条语音：'+n.content.trim(),
  basis:'留言箱保存的留言原文；保存留言不代表对方听过，也不验证留言所述内容。',kind:'reported',time:n.time,
 }));
 const daily=posts(s).filter(p=>p.caption||p.photo).map(p=>({
  id:'couple-post:'+p.id,text:(p.actor==='assistant'?'本人':'对方')+'在情侣空间分享日常：'+(p.caption||'照片（未识别内容）'),
  basis:'实际保存的共享记录；自述不等于客观事实，不是当前正在发生的事',kind:'subjective',time:p.time,
  editedAt:(p.caption?p.captionUpdatedAt:undefined)??p.updatedAt,
 }));
 return out.concat(sharedMemories(s),petMemory(s),diningMemory(s),loveNotes(s).map(n=>({id:'couple-love-note:'+n.id,text:'本人在恋爱手记中曾写下的主观感受：'+n.content,basis:'本人在当时的自述和情感反思，仅代表那时的观点与感受；不是对方的真实动机、客观事件或当前情绪的证明',kind:'subjective',time:n.time})),daily,mail,life.roomMemoryMaterials(s));
}
export function roleContext(s){
 const dates=(Array.isArray(s?.dates)?s.dates:[]).slice(-15).map(x=>({id:x.id,title:x.title,date:x.date,yearly:x.yearly}));
 const ownPosts=posts(s).filter(x=>x.actor==='assistant').slice(-8).map(x=>({id:x.id,caption:x.caption,time:x.time,photo:!!x.photo}));
 const ownMeals=Object.entries(s?.mealBook?.records||{}).filter(([k])=>k.includes('|assistant|')).sort(([,a],[,b])=>String(a.time).localeCompare(String(b.time))).slice(-8).map(([id,x])=>({id,caption:x.caption,time:x.time}));
 const now=new Date(),today=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
 return JSON.stringify({rooms:life.context(s,today),living:s?.sharedLife?sharedContext(s):undefined,anniversary:s?.startDate,birthdays:s?.birthdays,dates,ownPosts,ownMeals,dining:diningContext(s),recentVoiceNotes:voiceNotes(s).slice(-3),recentLoveNotes:loveNotes(s).slice(-4).map(n=>({id:n.id,time:n.time,title:n.title,content:n.content.slice(0,900)})),recentDaily:memoryMaterials(s).filter(x=>!x.id.startsWith('couple-voice-note:')&&!x.id.startsWith('couple-room:')).slice(-8).map(x=>({text:x.text,time:x.time}))});
}
export const actionGuide=life.guide+'\n'+'客厅可选操作：给对方留语音用 {"type":"voice-note","content":"直接对对方说的话"}，最多360字，供电话留言箱朗读，不写动作或旁白，不重复聊天内容。也可选择{"type":"film-add","title":"片名","note":"想一起看的理由"} 或 {"type":"plant-water"}（每日每人一次）。按个人兴趣决定，不必每天做。片单不代表看过。情侣空间里你和对方都可实际操作。可分享餐食、日常小事、喜欢或讨厌的东西、照片（写具体图像描述）、添加或编辑共同纪念日、更新自己的生日、自主修改恋爱纪念日、编辑自己过去的分享。操作 JSON 类型：meal 或 post（caption、可选 imagePrompt，meal 可附 food 和 impression:{kind:loved 或 disliked,food,detail}，仅印象深刻才附加，图片描述必须对应实际餐食；meal 应按实际经历提供 breakfast 早餐、lunch 午餐、dinner 晚餐或 other 其他，不按上传钟点猜测；post 用于双方照片册，确有想分享的画面时附 imagePrompt，生成后自动加入手账，caption 可以写自己的日期感受与排版主题）；meal-impression（id,kind,food,detail，kind=loved/disliked 只用于本人分享，want 只用于对方分享；有文字或实际看过的图片依据且真的想尝试才记录；仅是主观印象，不是新的分享，无需通知，不得把想吃说成吃过）；edit-post 或 edit-meal（id、caption）；add-date（title,date,yearly）；edit-date（id,title,date,yearly）；role-birthday（date）；anniversary（date）。日期 YYYY-MM-DD。只使用实际存在的记录 ID，不替对方编辑分享，不为积分而分享，不重复相同内容，根据自己的经历和意愿决定纪念日，无需再次征求同意。没有想做的事就不操作。另有书房的恋爱手记：只有当你自己确实想记录这段关系中的念头时，才可选择 love-note（content 必填，title 可选）。这是一则你主动留在共同空间、对方可以阅读的文字，不是私密思维链或对关系的客观诊断。用第一人称和自己的日常口吻，长短随意；可以不满、困惑、犹豫、吃醋、怀念、反省或单纯开心，不必解释原因、不必给结论、不必安慰或讨好对方。只依据已经知道的经历和此刻感受，不臆测对方动机为事实；不要求每次有矛盾都写，不因定时检查而写，不重复已有手记，也不要把手记正文复制到聊天回复里。'+diningGuide;
export function parseDecision(raw){
 let x;try{x=JSON.parse(String(raw).trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))}catch{return null}
 if(!x||typeof x!=='object'||!('action' in x))return null;
 const action=x.action===null?null:validateAction(x.action);if(x.action!==null&&!action)return null;
 // All validated shared-space actions are available to autonomous checks.
 return {action,minutes:Math.max(45,Math.min(240,Math.round(Number(x.nextCheckMinutes)||90)))};
}

// Foreground decision timing is durable, independent of refreshes. A request
// reservation is stored before calling the user's API; interrupted checks back off.
const minute=60000;
const finiteTime=x=>typeof x==='number'&&Number.isFinite(x)&&x>0?x:0;
export function autonomyDue(s,now){
 if(s?.status!=='active'||s.autonomy?.enabled===false)return Infinity;
 return finiteTime(s.autonomy?.nextCheckAt)||(Math.max(0,Date.parse(s.openedAt)||Date.parse(s.startDate)||0)+5*minute);
}
export function autonomyAvailable(spaces,now){
 return !Object.values(spaces||{}).some(s=>finiteTime(s?.autonomy?.lastAttemptAt)>now-2*minute&&finiteTime(s?.autonomy?.lastAttemptAt)<=now);
}
export function reserveAutonomy(s,now,id){
 if(!id||autonomyDue(s,now)>now)return null;
 const old=s.autonomy||{},failures=Math.min(5,(Number.isInteger(old.failures)&&old.failures>=0?old.failures:0)+1);
 return {...s,autonomy:{...old,enabled:true,attemptId:id,lastAttemptAt:now,failures,nextCheckAt:now+Math.min(120,15*2**(failures-1))*minute}};
}
export function completeAutonomy(s,id,now,minutes){
 if(s?.status!=='active'||s.autonomy?.enabled===false||s.autonomy?.attemptId!==id)return null;
 const bounded=Math.max(45,Math.min(240,Math.round(Number(minutes)||90)));
 const {attemptId,...old}=s.autonomy;
 return {...s,autonomy:{...old,failures:0,nextCheckAt:now+bounded*minute,lastCheckAt:new Date(now).toISOString()}};
}
// The same exact recent unsolicited content is not a new event. This is not a
// meal limit: different feelings about the same food and explicit chat shares are allowed.
const canonical=x=>text(x,1200).toLocaleLowerCase().replace(/[\s，。！？、,.!?]+/g,'');
export function isRepeatedAutoShare(s,a,now){
 if(a?.type==='love-note'){const prev=loveNotes(s).at(-1);return !!prev&&canonical(prev.content)===canonical(a.content)}
 if(!a||!['meal','post'].includes(a.type))return false;
 const rows=a.type==='meal'?Object.entries(s?.mealBook?.records||{}).filter(([k])=>k.split('|')[1]==='assistant').map(([,v])=>v):posts(s).filter(x=>x.actor==='assistant');
 return rows.some(r=>{const age=now-Date.parse(r.time);return age>=0&&age<90*minute&&canonical(a.caption)===canonical(r.caption)&&canonical(a.imagePrompt)===canonical(r.imagePrompt)});
}
// A decision sees actual time-stamped shared records, not a quota or reward counter.
export function autonomyContext(s){
 const rows=[...posts(s).map(x=>({kind:'daily',actor:x.actor,caption:text(x.caption,300),sharedAt:x.time,updatedAt:x.updatedAt,photo:!!x.photo})),
 ...Object.entries(s?.mealBook?.records||{}).flatMap(([k,x])=>{const [day,actor]=k.split('|');return ['user','assistant'].includes(actor)?[{kind:'meal',actor,caption:text(x.caption,300),sharedAt:x.time,sharedDay:day,photo:!!x.photo}]:[]})];
 return {space:JSON.parse(roleContext(s)),recentShares:rows.sort((a,b)=>String(b.sharedAt).localeCompare(String(a.sharedAt))).slice(0,12),note:'sharedAt 是已发布的时间，不是吃饭或事情发生的时间。过去的分享不代表现在正在进行；区分本人 assistant 和对方 user。'};
}

export function petActionGuide(s){
 const rows=careContext(s);
 if(!rows.length)return '';
 return '\n【一起照顾的宠物】'+JSON.stringify(rows)+'。喂养是实际操作。只有 canRoleFeed 为 true 且此刻愿意喂养时，聊天可在 reply 末尾单独添加 [[COUPLE_ACTION:{"type":"pet-feed","id":"宠物 ID"}]]。自主检查可选择 action:{type:"pet-feed",id:"宠物 ID"}。已经喂饱、成年或轮到对方时，不能再喂，不要声称已完成未执行的照料。';
}

