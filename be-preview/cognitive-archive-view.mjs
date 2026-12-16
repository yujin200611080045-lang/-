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
