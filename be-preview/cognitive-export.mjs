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
   context:recorded(audit?.context),rawCognitiveResult:recorded(audit?.raw),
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
  currentVersion:recorded(branch?.version),
  enabled:recorded(branch?.enabled),
  stateVersions:Array.isArray(branch?.history)?versions:unrecorded,
  events:recorded(branch?.events),
  memory:{summaries:recorded(memories),experiences:recorded(experiences),current:recorded(branch?.state?.memory),
   candidates:Array.isArray(branch?.events)?candidates('memoryCandidate'):unrecorded},
  subconscious:{current:recorded(branch?.state?.subconscious),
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
   stateVersions:'只列出存档中保存的版本与快照。未保存的完整快照不从增量推算。',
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
