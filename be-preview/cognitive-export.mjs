import {readRoleFoundation,scopeDescription} from './cognitive-ownership.mjs?v=1';
import {eventMemoryCandidates} from './cognitive-memory.mjs?v=9';
const unrecorded='未记录';
const recorded=value=>value??unrecorded;
const array=value=>Array.isArray(value)?value:[];
const has=(record,key)=>Object.hasOwn(record??{},key);

export function savedExperiment(data,scope){
 const role=array(data?.cards).find(row=>row.id===scope.roleId);
 const mask=array(data?.masks).find(row=>row.id===scope.maskId);
 const firstMaskId=data?.masks?.[0]?.id??'m1';
 const number=data?.experimentNumbers?.[scope.branchId];
 const pairMessages=array(data?.history).filter(row=>row.cid===scope.roleId&&(row.mid??firstMaskId)===scope.maskId);
 const branch=data?.cognitiveHub?.branches?.[JSON.stringify([scope.roleId,scope.maskId,scope.branchId])];
 const legacy=data?.cognition?.[scope.branchId];
 const memories=data?.memorySummaries?.[scope.branchId];
 const usage=number==null?undefined:data?.usage?.[number];
 const experiences=number==null?undefined:data?.personalEvents?.[number];
 return {role,mask,number,branch,legacy,memories,usage,experiences,pairMessages};
}

function generation(record){
 return {model:recorded(record?.model),temperature:recorded(record?.temperature),
  presetId:recorded(record?.presetId),otherParameters:unrecorded};
}
function requestRecord(trace){
 const request=trace.request;
 if(!request)return unrecorded;
 const parameters=Object.fromEntries(Object.entries(request).filter(([key])=>!['messages','headers','url','endpoint'].includes(key)));
 const {messages}=request;
 return {messages:recorded(messages),systemAndDeveloperPrompts:Array.isArray(messages)?
  messages.filter(row=>row.role==='system'||row.role==='developer'):unrecorded,parameters};
}

export function buildCognitiveExport(data,scope,{traces=[],traceError,exportedAt=new Date().toISOString()}={}){
 const {role,mask,number,branch,legacy,memories,usage,experiences,pairMessages}=savedExperiment(data,scope);
 const history=array(branch?.history),events=array(branch?.events);
 const messagesById=new Map(pairMessages.filter(row=>row.id!=null).map(row=>[row.id,row]));
 const eventsById=new Map(events.map(event=>[event.id,event]));
 const traceIds=new Set(array(usage).map(row=>row.traceId).filter(Boolean));
 const traceById=new Map(traces.filter(row=>row.number===number&&traceIds.has(row.id)).map(row=>[row.id,row]));
 const versionsByReply=new Map();
 const versions=history.map(row=>{
  const event=eventsById.get(row.eventId);
  const audit=event?.audit;
  if(row.replyId!=null){
   const links=versionsByReply.get(row.replyId)??[];
   links.push(row.version);
   versionsByReply.set(row.replyId,links);
  }
  // A rerolled message retains its ID. Only the current live chat can use its current generation metadata.
  const reply=!row.invalidated&&!audit?.replay&&event?.source==='chat'?messagesById.get(row.replyId):null;
  const trace=traceById.get(audit?.traceId??row.traceId??reply?.traceId);
  return {...row,snapshot:recorded(row.snapshot),
   context:recorded(audit?.context),contextProjection:recorded(audit?.contextProjection),rawCognitiveResult:recorded(audit?.raw),
   changeLog:recorded(audit?.changes),validatedDelta:recorded(audit?.normalized),
   timeEvolution:recorded(audit?.time),innerVoice:recorded(audit?.innerVoice),
   parsing:recorded(audit?.parse),submission:recorded(audit?.commit),
   actualRequest:trace?requestRecord(trace):unrecorded,generation:generation(trace?.request??reply),
  };
 });
 const initial=branch?.initialization;
 const candidates=key=>events.flatMap(event=>event[key]?[{eventId:event.id,time:event.time,candidate:event[key]}]:[]);
 return {
  format:'be-cognitive-experiment',schemaVersion:1,exportedAt,
  scope:{...scope,experimentNumber:recorded(number)},
  ownership:scopeDescription(scope),roleFoundation:readRoleFoundation(data?.cognitiveHub,scope.roleId,role?.prompt,exportedAt),
  role:role?{id:role.id,name:recorded(role.name),prompt:recorded(role.prompt),
   parentCardId:recorded(role.parentCardId),parentExperiment:recorded(role.parentExperiment)}:unrecorded,
  mask:recorded(mask),
  // The application's stored transcript includes hidden records. Hard-deleted content may survive only as event evidence.
  messages:has(data,'history')?pairMessages:unrecorded,
  chatTurns:has(data,'history')?pairMessages.filter(row=>row.role==='assistant').map(row=>({
   messageId:recorded(row.id),time:recorded(row.time),innerVoice:recorded(row.innerVoice),unspokenWords:recorded(row.unspokenWords),
   generation:generation(row),stateVersions:recorded(versionsByReply.get(row.id)),
   actualRequest:traceById.has(row.traceId)?requestRecord(traceById.get(row.traceId)):unrecorded,
  })):unrecorded,
  initialization:initial?{...initial,actualRequest:traceById.has(initial.traceId)?requestRecord(traceById.get(initial.traceId)):unrecorded,
   snapshot:recorded(initial.snapshot)}:unrecorded,
  currentState:recorded(branch?.state),
  playerCorrections:branch?array(branch.userCorrections):unrecorded,
  currentVersion:recorded(branch?.version),
  enabled:recorded(branch?.enabled),
  stateVersions:Array.isArray(branch?.history)?versions:unrecorded,
  events:recorded(branch?.events),
  memory:{summaries:recorded(memories),experiences:recorded(experiences),current:recorded(branch?.state?.memory),
   candidates:Array.isArray(branch?.events)?events.flatMap(event=>eventMemoryCandidates(event).map(candidate=>({eventId:event.id,time:event.time,candidate}))):unrecorded},
  motivation:{current:recorded(branch?.state?.motivation),intentions:recorded(branch?.state?.motivationIntentions),feedback:events.flatMap(event=>(event.motivationFeedback??[]).map(row=>({...row,reflectionId:event.id})))},
  subconscious:{current:recorded(branch?.state?.subconscious),operations:events.flatMap(event=>(event.latentOps??[]).map(row=>({...row,reflectionId:event.id}))),
   candidates:Array.isArray(branch?.events)?candidates('subconscious'):unrecorded},
  selfCognition:{current:recorded(branch?.state?.self),changes:Array.isArray(branch?.events)?candidates('selfCandidate'):unrecorded},
  timeEvolution:{settings:recorded(branch?.settings)},
  legacyCognition:recorded(legacy),
  requests:{
   usage:recorded(usage),
   storedTraces:traceById.size?[...traceById.values()].map(row=>({
    id:row.id,time:recorded(row.time),kind:recorded(row.kind),status:recorded(row.status),
    request:requestRecord(row),usage:recorded(row.usage),
   })):unrecorded,
   missingTraceIds:traceIds.size?[...traceIds].filter(id=>!traceById.has(id)):unrecorded,
   ...(traceError?{readError:traceError}:{}),
  },
  logs:{
   attempts:recorded(branch?.attempts),
   rollbacks:Array.isArray(branch?.history)?history.filter(row=>row.invalidated).map(row=>({
    eventId:row.eventId,replyId:recorded(row.replyId),version:row.version,invalidated:row.invalidated,
    needsRecompute:recorded(row.needsRecompute),discarded:recorded(row.discarded),replacedBy:recorded(row.replacedBy),
   })):unrecorded,
  },
  recordingNotes:{
   missing:unrecorded,
   playerCorrections:'玩家修订及恢复记录独立保存，不属于角色原始证据。修订内容为 null 表示恢复原始认知；当前有效性取决于原记录是否仍有效。',
   stateVersions:'保留全部事件与版本；新版本约每十个有效提交保存完整检查点，中间版本可由程序重放事件恢复。本导出不伪造未存储的完整快照。',
   actualRequest:'实际请求取自已保存且能按 ID 确认的请求档案。普通 N2 历史通常只保存认知上下文，不能据此还原完整提示词。',
  },
 };
}

const credentialField=/^(?:api(?:access)?(?:key|token|secret)s?|savedkey|rememberkey|authorization|proxyauthorization|bearer(?:token)?|(?:(?:access|refresh|auth|session|security|id|csrf)token|token)s?|clientsecret|privatekey|secret|password|passwd|credential[s]?|cookie|setcookie|apikeyheader|xapikey|xauthtoken)$/i;
const protectedField=key=>{
 const compact=key.replace(/[^a-z]/gi,'');
 return credentialField.test(compact)||/(?:apikey|apitoken|subscriptionkey|accesskeyid|authorization)$/i.test(compact);
};
function encodedSecret(secret){
 try{return encodeURIComponent(secret)}catch{return secret}
}

// Sanitize the whole document, including old request payloads and error strings.
export function stripExportCredentials(value,knownSecrets=[]){
 const literals=[...new Set(knownSecrets.filter(secret=>typeof secret==='string'&&secret).flatMap(secret=>
  [secret,encodedSecret(secret),JSON.stringify(secret).slice(1,-1)]))].sort((a,b)=>b.length-a.length);
 function redact(value){
  for(const literal of literals)value=value.replaceAll(literal,'[已移除]');
  return value
   .replace(/(https?:\/\/)[^\s@/?#]+:[^\s@/?#]+@/gi,'$1[已移除]@')
   .replace(/\b(Bearer|Basic)\s+[-\w./~+=]{8,}/gi,'$1 [已移除]')
   .replace(/\bsk-(?:[\w-]{12,})/g,'[已移除]')
   .replace(/((?:api[-_ ]?(?:key|token)|access[-_ ]?token|auth[-_ ]?token|session[-_ ]?token|client[-_ ]?secret|password|credential)\s*["']?\s*[:=]\s*["']?)[^"'\s&,;}]+/gi,'$1[已移除]')
   .replace(/([?&](?:token|key|signature|x-amz-signature|x-goog-signature|sig)=)[^\s"'&#]+/gi,'$1[已移除]');
 }
 function visit(value){
  if(typeof value==='string')return redact(value);
  if(Array.isArray(value))return value.map(visit);
  if(value&&typeof value==='object'){
   return Object.fromEntries(Object.entries(value).filter(([key])=>!protectedField(key)&&!literals.includes(key)).map(([key,item])=>[key,visit(item)]));
  }
  return value;
 }
 return visit(value);
}

// Compact documents retain the transcript once, decisions, observable results and the latest state.
// Full exports remain available for request-level debugging and historical snapshots.
export function compactCognitiveExport(doc){
 const omit=(obj,keys)=>Object.fromEntries(Object.entries(obj??{}).filter(([k])=>!keys.includes(k)));
 const map=(rows,fn)=>Array.isArray(rows)?rows.map(fn):rows;
 return {...doc,exportMode:'compact',
  mask:typeof doc.mask==='object'&&doc.mask?{...Object.fromEntries(['id','name','prompt','public','signature'].filter(k=>Object.hasOwn(doc.mask,k)).map(k=>[k,doc.mask[k]])),moments:map(doc.mask.moments,row=>omit(row,['images','image','avatar']))}:doc.mask,
  messages:map(doc.messages,row=>omit(row,['request','actualRequest','cognitiveContext'])),
  chatTurns:map(doc.chatTurns,row=>omit(row,['actualRequest','innerVoice','unspokenWords'])),
  initialization:typeof doc.initialization==='object'&&doc.initialization?omit(doc.initialization,['actualRequest']):doc.initialization,
  stateVersions:map(doc.stateVersions,row=>omit(row,['snapshot','context','actualRequest','rawCognitiveResult','innerVoice'])),
  events:map(doc.events,row=>({...row,...(row.audit?{audit:omit(row.audit,['context','raw','innerVoice'])}:{})})),
  logs:{...doc.logs,attempts:map(doc.logs?.attempts,row=>omit(row,['context','raw']))},
  requests:{usage:doc.requests?.usage,traceDetails:'精简导出未读取请求正文；完整导出可查看已保存的请求档案'},
  recordingNotes:{...doc.recordingNotes,compact:'已省略面具装饰素材、重复历史快照、请求正文及原始认知输出；保留聊天、认知增量、实际行为决策和反馈。'}
 };
}
const deltaLists=[
 ['messages',r=>r.id],['chatTurns',r=>r.messageId],['stateVersions',r=>r.version],
 ['events',r=>r.id],['playerCorrections',r=>JSON.stringify([r.key,r.time])],['memory.summaries',r=>r.start],['memory.experiences',r=>r.id],
 ['memory.candidates',r=>r.eventId],['subconscious.candidates',r=>r.eventId],
 ['selfCognition.changes',r=>r.eventId],['requests.usage',r=>r.traceId],
 ['logs.attempts',r=>r.id],['logs.rollbacks',r=>r.eventId]
];
function fingerprint(value){
 const s=JSON.stringify(value);let a=2166136261,b=5381;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c}
 return s.length+':'+(a>>>0).toString(36)+':'+(b>>>0).toString(36);
}
export function incrementalCognitiveExport(compact,previous=null){
 const document={...compact,exportMode:'incremental',baseExportedAt:previous?.exportedAt??null,removedRecords:{},recordKeys:{},recordingNotes:{...compact.recordingNotes,incremental:'以最近一次导出为基准；数组为新增或修改的记录，removedRecords 列出撤销或删除的记录键，recordKeys 与数组一一对应；当前状态始终完整。无基准时导出全部精简记录。'}};
 const manifest={exportedAt:compact.exportedAt,collections:{}};
 for(const [path,keyOf] of deltaLists){
  const [a,b]=path.split('.'),rows=b?compact[a]?.[b]:compact[a];
  if(!Array.isArray(rows))continue;
  const prior=previous?.collections?.[path]??{},current=Object.create(null),selected=[],keys=[],used=new Set();
  rows.forEach((row,i)=>{
   const base=keyOf(row),stable=base==null||base===unrecorded?'index:'+i:'id:'+String(base);
   let key=stable;if(used.has(key))key=stable+':'+i;used.add(key);
   const hash=fingerprint(row);current[key]=hash;
   if(prior[key]!==hash){selected.push(row);keys.push(key)}
  });
  manifest.collections[path]=current;
  document.removedRecords[path]=Object.keys(prior).filter(key=>!Object.hasOwn(current,key));
  document.recordKeys[path]=keys;
  if(b)document[a]={...document[a],[b]:selected};else document[a]=selected;
 }
 return {document,manifest};
}
