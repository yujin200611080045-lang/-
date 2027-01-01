import {startJob,finishJob,jobs,pets} from './phone-couple-pets.mjs?v=4';
export const titles={letters:'信箱',plans:'共同计划',books:'共同书架',works:'专属创作',growth:'成长记录',explore:'外出探索',shop:'用品商店',travel:'旅行墙',album:'纪念册',games:'游戏机',capsules:'惊喜扭蛋'};
export const badges=[['🌿','薄荷叶',5],['🎀','蝴蝶结',8],['🌙','月亮吊牌',12],['👑','星星皇冠',20]];
const txt=(v,n=120)=>typeof v==='string'?v.trim().slice(0,n):'';
const date=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export const records=(s,k)=>(Array.isArray(s?.roomLife)?s.roomLife:[]).filter(x=>x?.id&&(!k||x.room===k));
export const available=(r,day)=>r.room!=='letters'||!r.date||r.date<=day;
export const guide='书房等可选操作 {"type":"room-note","room":"letters","content":"信的正文","title":"可选标题","date":"可选 YYYY-MM-DD 投递日期"}。room 也可为 plans 共同计划、works 专为对方的短作品、travel 已去过的城市、album 真实纪念、capsules 自愿兑现的惊喜券、growth 宠物日记（ref 填宠物ID）、books 共读批注（ref 填共享书目ID，page 填段号；只讨论对方明确分享的 excerpt 或留言，不假装已读其他章节）。仅记录双方实际经历，计划不是已发生的事。回信可用 ref 关联已收到的信件ID。';
export function note(x){
 if(x?.type!=='room-note'||!['letters','plans','works','travel','album','capsules','growth','books'].includes(x.room))return null;
 const content=txt(x.content,2400);
 if(!content||x.date&&!date(x.date))return null;
 return {type:x.type,room:x.room,title:txt(x.title,80),content,date:x.date||'',ref:txt(x.ref,180),page:Math.max(1,Math.min(99999,Math.floor(Number(x.page)||1)))};
}
export function context(s,day){
 if(!s.roomLife?.length)return undefined;
 const out={};
 for(const k of Object.keys(titles)){
  const rows=records(s,k).filter(r=>available(r,day)&&!(k==='capsules'&&r.actor==='user'&&!r.drawn));
  if(!rows.length)continue;
  const recent=rows.slice(-3);
  if(k==='books')for(const r of recent.slice()){
   const parent=rows.find(b=>b.id===r.ref&&b.bookId);
   if(parent&&!recent.includes(parent))recent.push(parent);
  }
  out[k]=recent.map(({id,title,content,actor,date,ref,page,done,drawn,excerpt})=>({id,title,content:txt(content,k==='letters'?900:160),actor,date,ref,page,done,drawn,excerpt:txt(excerpt,450)||undefined}));
 }
 return out;
}
export function change(s,a,{actor='user',id,time,day,random=Math.random}){
 if(s?.status!=='active'||!id||!date(day)||!Number.isFinite(Date.parse(time)))return null;
 const rows=records(s),p=pets(s).find(p=>p.id===a.ref);
 const append=r=>rows.some(x=>x.id===id)?null:{...s,roomLife:[...rows,{...r,id,time,actor}]};
 const patch=(row,values)=>({...s,roomLife:rows.map(x=>x===row?{...x,...values}:x)});
 if(a.type==='room-note'){
  const r=note(a);if(!r)return null;
  const same=records(s,r.room);
  if(r.room==='growth'&&!p||r.room==='books'&&!same.some(b=>b.id===r.ref&&b.bookId)||r.room==='letters'&&r.ref&&!same.some(b=>b.id===r.ref&&available(b,day)))return null;
  if(['travel','album','growth'].includes(r.room)&&r.date>day)return null;
  if(actor==='user'&&r.room==='books'&&a.excerpt)r.excerpt=txt(a.excerpt,450);
  const prev=same.at(-1);
  if(prev&&prev.actor===actor&&prev.content===r.content&&prev.ref===r.ref&&prev.page===r.page&&prev.title===r.title)return null;
  return append(r);
 }
 if(actor!=='user')return null;
 if(a.type==='quiz'){
  const q=memories(s,day).find(q=>q.title===a.title);
  if(!q||!date(a.answer))return null;
  return append({room:'games',title:'回忆猜猜看',content:q.title+' · '+q.date+(q.date===a.answer?' · 答对了':' · 猜的是 '+a.answer)});
 }
 const row=rows.find(x=>x.id===a.id);
 if(a.type==='toggle'&&row&&(row.room==='plans'||row.room==='capsules'&&row.drawn))return patch(row,{done:row.done?'':time});
 if(a.type==='remove'&&row&&row.actor==='user')return {...s,roomLife:rows.filter(x=>x!==row&&!(row.bookId&&x.room==='books'&&x.ref===row.id))};
 if(a.type==='draw'){
  const pool=records(s,'capsules').filter(r=>!r.drawn);
  return pool.length?patch(pool[Math.floor(random()*pool.length)],{drawn:time}):null;
 }
 if(a.type==='link'&&['works','books'].includes(a.room)&&a.ref&&!records(s,a.room).some(x=>x.bookId===a.ref))return append({room:a.room,bookId:a.ref,title:txt(a.title)});
 if(a.type==='page'&&row?.room==='books'&&row.bookId&&Number.isInteger(a.page)&&a.page>0)return patch(row,{page:a.page});
 if(a.type==='score'&&Number.isInteger(a.hits)&&a.hits>=0&&a.hits<=6)return append({room:'games',title:'翻牌配对',content:'用户 '+a.hits+' 比 '+(6-a.hits)+' 角色（本地对手）',hits:a.hits});
 if(!p)return null;
 if(a.type==='go'&&jobs.some(j=>j.id===a.job))return startJob(s,p.id,a.job,Date.parse(time));
 if(a.type==='claim')return finishJob(s,p.id,Date.parse(time));
 if(a.type==='wear'&&badges[a.index]){
  const [badge,,price]=badges[a.index],owned=p.badges||[],cost=owned.includes(badge)?0:price;
  if(!(p.coins>=cost))return null;
  const next={...p,coins:p.coins-cost,badges:cost?[...owned,badge]:owned,badge:p.badge===badge?'':badge};
  return {...s,pets:s.pets.map(x=>x===p?next:x)};
 }
 return null;
}

const archiveRooms={
 letters:['信件','room-letter'],plans:['共同计划','room-plan'],
 books:['共同书架','room-note'],works:['专属创作','room-note'],
 travel:['旅行墙','room-note'],album:['纪念册','room-note'],
 growth:['成长记录','room-note'],capsules:['惊喜券','room-capsule'],
};
export function roomMemoryMaterials(s){
 if(s?.status!=='active')return [];
 const rows=records(s);
 return rows.flatMap(row=>{
  const definition=Object.hasOwn(archiveRooms,row.room)?archiveRooms[row.room]:null;
  const created=Date.parse(row.time);
  if(!definition||!Number.isFinite(created)||!['assistant','user'].includes(row.actor))return [];
  let released=created;
  if(row.room==='letters'&&row.date){
   if(!date(row.date))return [];
   // The letter box opens by the device's calendar day, like the room UI.
   released=Math.max(created,Date.parse(row.date+'T00:00:00'));
  }
  if(row.room==='capsules'){
   const drawn=Date.parse(row.drawn);
   if(!(drawn>=created))return [];
   released=drawn;
  }
  const [label,source]=definition,author=row.actor==='assistant'?'我':'对方';
  const title=txt(row.title,80),body=txt(row.content,900);
  const excerpt=row.room==='books'?txt(row.excerpt,450):'';
  if(!title&&!body&&!excerpt)return [];
  const content=[title,body,excerpt&&'已分享摘录：'+excerpt].filter(Boolean).join('\n');
  const plan=row.room==='plans';
  const result=[{
   id:'couple-room:'+source+':'+row.id,source,
   text:author+'在'+label+'留下的记录'+(plan?'（计划）':'')+'：'+content,
   kind:plan?'plan':'reported',time:row.time,recordedAt:new Date(released).toISOString(),
   basis:plan?'共同计划的原文；计划内容本身不证明已经发生。':'当前共同空间内可见的原文，不证明对方已读或文字陈述属实。',
  }];
  const markedDone=Date.parse(row.done);
  if(plan&&markedDone>=released)result.push({
   id:'couple-room:room-plan-status:'+row.id,source:'room-plan-status',
   text:'共同计划已被标为完成：'+(title||txt(body,160)),
   kind:'reported',time:row.done,basis:'记录了计划的完成标记；未凭此推断执行细节或谁参与。',
  });
  return result;
 });
}

// Only completed, dated experiences are eligible. No unreleased letters or plans.
export function memories(s,day){
 const pool=[...records(s).filter(x=>['album','travel','growth'].includes(x.room)).map(x=>({title:x.title||x.content,date:x.date})),
 ...(s?.gifts||[]).map(g=>({title:'礼物 · '+g.name,date:g.date})),
 ...(s?.dates||[]).map(r=>({title:r.title,date:r.date}))];
 if(s?.startDate)pool.push({title:'恋爱纪念日',date:s.startDate});
 return pool.filter(x=>x.title&&date(x.date)&&x.date<=day&&pool.filter(y=>y.title===x.title).length===1);
}
