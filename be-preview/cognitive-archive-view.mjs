// Presentation chronology uses saved event timestamps, never model-invented dates.
// A reflection's recording time is NOT the original event time.
const stamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?v:null;
const latest=values=>values.map(stamp).filter(Boolean).sort((a,b)=>Date.parse(b)-Date.parse(a))[0]??null;
export function archiveChronology(view){
 const live=new Set((view.history??[]).filter(r=>!r.invalidated&&!r.discarded&&r.applied!==false).map(r=>r.eventId));
 const events=new Map((view.events??[]).filter(e=>live.has(e.id)&&e.audit?.commit!=='skipped').map(e=>[e.id,e]));
 const init=view.initialization;
 const timeFor=id=>stamp(events.get(id)?.time??(init&&id===init.id?init.time:null));
 return (row,{experience=false,correction}={})=>{
  const recorded=stamp(row.createdAt)&&row.editedAt?stamp(row.createdAt):latest([row.updatedAt,row.time,row.createdAt,row.startedAt,timeFor(row.reflectionId),timeFor(row.eventId),timeFor(row.sourceEventId),...(row.evidence??[]).filter(e=>typeof e==='object'&&e).map(e=>timeFor(e.reflectionId??e.eventId))]);
  const sources=experience?(row.sourceIds??[]).map(id=>timeFor(id)).filter(Boolean).sort((a,b)=>Date.parse(a)-Date.parse(b)):[];
  const occurredAt=experience?stamp(row.occurredAt)??sources.at(-1)??(events.get(row.eventId)?.source!=='reflection'?timeFor(row.eventId):null):null;
  const occurredFrom=experience?stamp(row.occurredFrom)??sources[0]??occurredAt:null;
  return {time:occurredAt??recorded,occurredFrom,occurredAt,recorded,corrected:stamp(correction?.time??row.editedAt)};
 };
}
export function archiveFormatter(zone){
 const options={year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23'};
 let date,clock;
 try{date=new Intl.DateTimeFormat('zh-CN',{...options,...(zone?{timeZone:zone}:{})});clock=new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',...(zone?{timeZone:zone}:{})});}
 catch{return archiveFormatter(null)}
 const day=v=>stamp(v)?date.format(new Date(v)):'时间未记录';
 const hour=v=>stamp(v)?clock.format(new Date(v)):'';
 const full=v=>stamp(v)?day(v)+' '+hour(v):'时间未记录';
 return {day,hour,full};
}
export function groupArchiveRows(rows,formatter=archiveFormatter(),limit=30){
 const milliseconds=v=>stamp(v)?Date.parse(v):-Infinity;
 const sorted=rows.map((r,index)=>({...r,index})).sort((a,b)=>milliseconds(b.time)-milliseconds(a.time)||a.index-b.index);
 const groups=[];
 for(const row of sorted.slice(0,limit)){
  const key=formatter.day(row.time);
  if(groups.at(-1)?.day!==key)groups.push({day:key,rows:[]});
  groups.at(-1).rows.push(row);
 }
 return {groups,total:sorted.length};
}

// Reader-only projection. Branches are never merged into a model's context;
// the current mask remains an explicit private continuity.
export function socialArchiveGroups(records){
 const named=new Map();
 for(const r of records){
  const person=r.row?.person;
  if(r.collection!=='memory'||!person||r.row.consolidatedInto?.length)continue;
  if(!named.has(person))named.set(person,[]);
  named.get(person).push(r);
 }
 return [...named].map(([name,records])=>({name,records}));
}
const learnedFromExperience=(r,initialization)=>{
 if(!initialization?.id||r.row.eventId!==initialization.id)return true;
 const lived=new Set((initialization.sources??[]).filter(x=>!x.invalidated&&!['角色原始设定','公开面具设定','现有关系设定'].includes(x.type)).map(x=>x.id));
 return (r.row.evidence??[]).some(id=>lived.has(id));
};
export function growthRecords(records,initialization){
 return records.filter(r=>learnedFromExperience(r,initialization)).filter(r=>
  ['personality','habits','self'].includes(r.collection)||
  r.collection==='beliefs'&&['self','general'].includes(r.row.scope)
 );
}
export function peerRecords(records,initialization){
 return records.filter(r=>learnedFromExperience(r,initialization)).filter(r=>
  ['otherProfile','relationshipProfile'].includes(r.collection)||
  r.collection==='beliefs'&&['person','relationship'].includes(r.row.scope)||
  r.collection==='memory'&&!r.row.person&&r.row.focus!=='self'&&!r.row.consolidatedInto?.length
 );
}


// Stable public identity groups are a reader projection, never a cross-room
// model context. Preserve every room and its own evidence and relationship.
export function linkedSocialPeerGroups(store,roleId){
 const groups=new Map();
 for(const [sourceKey,row] of Object.entries(store?.branches??{})){
  if(!row||String(row.roleId)!==String(roleId))continue;
  const identified=typeof row.peerId==='string'&&row.peerId.length>0;
  const key=JSON.stringify(identified?['linked-peer',String(roleId),row.peerId]:['legacy-room',sourceKey]);
  let group=groups.get(key);
  if(!group){group={key,peerId:identified?row.peerId:null,peerName:row.peerName||'交谈对象',updatedAt:row.updatedAt,rooms:[]};groups.set(key,group)}
  group.rooms.push({sourceKey,row});
  if(String(row.updatedAt??'')>String(group.updatedAt??'')){group.updatedAt=row.updatedAt;group.peerName=row.peerName||group.peerName}
 }
 for(const group of groups.values())group.rooms.sort((a,b)=>String(b.row.updatedAt??'').localeCompare(String(a.row.updatedAt??'')));
 return [...groups.values()].sort((a,b)=>String(b.updatedAt??'').localeCompare(String(a.updatedAt??'')));
}

// Reader-only union: never create new memories or alter model retrieval.
// Collapse only identical text from a common saved event; keep distinct
// subjective interpretations, original/merged records and player revisions.
const experienceText=value=>String(value??'').trim().replace(/\s+/g,' ');
export function mergeExperienceRows(memoryRows,lifeRows){
 const rows=memoryRows.slice(),bySource=new Map(),lifeSeen=new Set();
 for(const [i,row] of rows.entries())for(const source of row.sourceIds??[]){
  const key=JSON.stringify([source,experienceText(row.rawText??row.text)]);
  if(!bySource.has(key))bySource.set(key,i);
 }
 for(const row of lifeRows){
  const raw=experienceText(row.text);
  if(!raw)continue;
  const sources=row.sourceIds??[],key=JSON.stringify([row.id??null,sources,raw]);
  if(lifeSeen.has(key))continue;lifeSeen.add(key);
  const match=sources.map(source=>bySource.get(JSON.stringify([source,raw]))).find(i=>i!==undefined);
  if(match!==undefined){
   const existing=rows[match];
   rows[match]={...existing,details:[...new Set([...(existing.details??[]),...(row.details??[]),row.meta].filter(Boolean))]};
   continue;
  }
  rows.push(row);
 }
 return rows;
}
