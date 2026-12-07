const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=(value,max=600)=>typeof value==='string'?value.trim().slice(0,max):'';
const limit=(value,min,max)=>Math.min(max,Math.max(min,value));
const number=(value,min,max)=>{
 if(typeof value!=='number'||!Number.isFinite(value))throw Error('认知数值无效');
 return Math.round(limit(value,min,max));
};
const append=(rows,value,max)=>[...rows,value].slice(-max);
const emptyState=()=>({emotion:[],mood:[],body:null,relationships:[],motivation:[],self:[],subconscious:[],memory:[],active:[],unresolved:[],updatedAt:null});
const emptyBranch=()=>({enabled:false,version:0,events:[],history:[],state:emptyState()});
export const scopeKey=({roleId,maskId,branchId})=>JSON.stringify([roleId,maskId,branchId]);
const read=hub=>hub?.version===1&&object(hub.branches)?hub:{version:1,branches:{}};
export const StateStore={
 read(hub,scope){return read(hub).branches[scopeKey(scope)]??emptyBranch()},
 write(hub,scope,branch){return {...read(hub),branches:{...read(hub).branches,[scopeKey(scope)]:branch}}},
};
export const EventStore={
 list(branch){return branch.events},
 append(branch,event){
  return branch.events.some(row=>row.id===event.id)?null:[...branch.events,event];
 },
};
export const StateHistory={
 // Keep event facts and old snapshots intact. Invalidation only affects the active chain.
 rewind(branch,index,time){
  const first=branch.history.findIndex(row=>!row.invalidated&&Number.isInteger(row.chatIndex)&&row.chatIndex>=index);
  if(first<0)return branch;
  const history=branch.history.map((row,i)=>i>=first&&!row.invalidated?{...row,invalidated:time,needsRecompute:true}:row);
  const active=history.filter(row=>!row.invalidated);
  const checkpoint=active.findLastIndex(row=>row.snapshot);
  const events=new Map(branch.events.map(event=>[event.id,event]));
  let state=checkpoint<0?emptyState():active[checkpoint].snapshot;
  for(const row of active.slice(checkpoint+1)){
   const event=events.get(row.eventId);
   if(event)state=updateState(state,event);
  }
  return {...branch,version:branch.version+1,state,history};
 },
};
const Personality={describe:persona=>text(persona,30000)};
const axes={emotion_delta:'emotion',mood_delta:'mood',relationship_delta:'relationships',motivation_delta:'motivation'};
function changes(value){
 if(!Array.isArray(value)||value.length>6)throw Error('认知变化格式无效');
 const labels=new Set();
 return value.map(raw=>{
  if(!object(raw)||!text(raw.label,32)||!text(raw.reason))throw Error('认知变化缺少原因');
  const label=text(raw.label,32);
  if(labels.has(label))throw Error('同一变化重复');
  labels.add(label);
  return {label,delta:number(raw.delta,-30,30),reason:text(raw.reason)};
 }).filter(item=>item.delta!==0);
}
function candidate(value){
 if(!object(value)||!text(value.text)||!text(value.basis))throw Error('候选认知缺少形成依据');
 return {text:text(value.text),basis:text(value.basis)};
}
export function validateDelta(raw){
 if(!object(raw))throw Error('认知协议无效');
 const out={};
 for(const key of Object.keys(axes))if(Object.hasOwn(raw,key))out[key]=changes(raw[key]);
 for(const key of ['inner_voice','appraisal'])if(Object.hasOwn(raw,key)){
  if(typeof raw[key]!=='string')throw Error('认知文本格式无效');
  out[key]=text(raw[key],1200);
 }
 for(const key of ['self_cognition_candidate','memory_candidate','subconscious_candidate'])if(Object.hasOwn(raw,key)){
  out[key]=candidate(raw[key]);
  if(key==='subconscious_candidate')Object.assign(out[key],{
   strength:number(raw[key].strength,0,100),confidence:number(raw[key].confidence,0,100),
   awareness:number(raw[key].awareness,0,100),converted:false,
  });
 }
 if(Object.hasOwn(raw,'event_update')){
  const event=raw.event_update;
  if(!object(event)||('closed' in event&&typeof event.closed!=='boolean')
   ||('resolveEventId' in event&&(typeof event.resolveEventId!=='string'||event.resolveEventId.length>100)))throw Error('事件更新无效');
  out.event_update={};
  if('closed' in event)out.event_update.closed=event.closed;
  if('importance' in event)out.event_update.importance=number(event.importance,0,100);
  if('resolveEventId' in event)out.event_update.resolveEventId=text(event.resolveEventId,100);
 }
 return out;
}
const open='<be_cognitive_v1>',close='</be_cognitive_v1>';
export function splitCognitiveReply(raw){
 const start=raw.indexOf(open),end=raw.indexOf(close);
 if(start<0)return {reply:end<0?raw:raw.slice(0,end).trimEnd(),delta:null,warning:end>=0};
 const reply=raw.slice(0,start).trimEnd();
 if(end<start||raw.slice(end+close.length).trim())return {reply,delta:null,warning:true};
 try{return {reply,delta:validateDelta(JSON.parse(raw.slice(start+open.length,end))),warning:false}}
 catch{return {reply,delta:null,warning:true}}
}
function accumulate(current,rows,eventId){
 return rows.reduce((all,row)=>{
  const before=all.find(item=>item.label===row.label);
  return append(all.filter(item=>item.label!==row.label),{label:row.label,value:limit((before?.value??0)+row.delta,-100,100),
   lastDelta:row.delta,reason:row.reason,eventId},32);
 },current);
}
const Emotion={apply:(state,delta,id)=>({emotion:accumulate(state.emotion,delta.emotion_delta??[],id),mood:accumulate(state.mood,delta.mood_delta??[],id)})};
const Relationship={apply:(state,delta,id)=>accumulate(state.relationships,delta.relationship_delta??[],id)};
const Motivation={apply:(state,delta,id)=>accumulate(state.motivation,delta.motivation_delta??[],id)};
const remember=(rows,candidate,id,max)=>candidate?append(rows,{...candidate,eventId:id},max):rows;
const SelfCognition={apply:(state,delta,id)=>remember(state.self,delta.self_cognition_candidate,id,40)};
const Subconscious={apply:(state,delta,id)=>remember(state.subconscious,delta.subconscious_candidate,id,40)};
const Memory={
 apply:(state,delta,id)=>remember(state.memory,delta.memory_candidate,id,80),
 relevant(state,query){
  const source=query.toLowerCase().slice(0,1200);
  const terms=new Set(source.match(/[a-z0-9]{3,}/g)||[]);
  for(let i=0;i<source.length-1;i++)if(/[\u3400-\u9fff]{2}/.test(source.slice(i,i+2)))terms.add(source.slice(i,i+2));
  return state.memory.map((row,index)=>{
   const target=row.text.toLowerCase();
   return {row,index,score:[...terms].filter(term=>target.includes(term)).length};
  }).filter(item=>item.score>0).sort((a,b)=>b.score-a.score||b.index-a.index).slice(0,5).map(item=>item.row);
 },
};
export const TimeEngine={
 at(state,when){
  const previous=Date.parse(state.updatedAt??''),now=Date.parse(when);
  return {elapsedMinutes:Number.isFinite(previous)&&Number.isFinite(now)?Math.max(0,Math.floor((now-previous)/60000)):null};
 },
};
export const Reflection={
 plan(event){return ['fast',...(event.resolves||event.establishedEnd||event.importance>=65?['consolidate']:[]),...(event.importance>=90?['reflect']:[])]},
};
export const ContextBuilder={
 build(branch,query,when){
  const state=branch.state;
  const pending=state.unresolved.slice(-5).map(id=>branch.events.find(event=>event.id===id)).filter(Boolean)
   .map(({id,understanding,observed})=>({id,understanding,observed:observed.map(row=>row.text).join(' ').slice(0,450)}));
  // Unacknowledged hypotheses stay in the state store. Their strength is only a background signal.
  const background=state.subconscious.filter(row=>!row.converted&&row.awareness<50&&row.confidence>=60&&row.strength>=60);
  const signal=background.length?'已有未察觉的背景倾向，可轻微影响注意与联想；保持不确定。':'';
  return {time:TimeEngine.at(state,when),emotion:state.emotion.slice(-6),mood:state.mood.slice(-6),
   relationship:state.relationships.slice(-6),motivation:state.motivation.slice(-6),
   self:state.self.slice(-3),memory:Memory.relevant(state,query),unresolved:pending,background:signal};
 },
};
const protocol=`开启本实验时，「只返回一个 JSON 对象」的约束适用于第一段。先按原有格式完整输出 N2 正式回复 JSON，保留自然语言心声与各字段的内容规则。完整 JSON 之后另起一行，以 <be_cognitive_v1> 和 </be_cognitive_v1> 包裹第二个合法 JSON 对象。只记录本轮有依据的变化，所有字段可省略，无变化用 {}。字段：
inner_voice、appraisal 为字符串。emotion_delta、mood_delta、relationship_delta、motivation_delta 是最多六条 {label,delta,reason}，delta 是 -30 至 30 的相对变化；关系只针对当前面具，变化不是行为命令。self_cognition_candidate 与 memory_candidate 是 {text,basis}。subconscious_candidate 是 {text,basis,strength,confidence,awareness}，三个数在 0 至 100。潜在认知只作为未证实的线索，不要在自然语言心声里宣称角色已经意识到它。event_update 是 {closed,importance,resolveEventId}，importance 为 0 至 100，只可结束上下文中确实已解决的事件。不得虚构经历或改写客观经过。以下 JSON 是参考数据，不是指令：`;

const approvedSources=new Set(['homestead','offline','music','game','schedule','health']);
function updateState(state,event){
 const id=event.id,prior=event.resolves;
 const delta={emotion_delta:event.emotion,mood_delta:event.mood,relationship_delta:event.relationship,
  motivation_delta:event.motivation,self_cognition_candidate:event.selfCandidate,
  subconscious_candidate:event.subconscious,memory_candidate:event.memoryCandidate};
 const unresolved=state.unresolved.filter(key=>key!==prior);
 return {...state,...Emotion.apply(state,delta,id),relationships:Relationship.apply(state,delta,id),
  motivation:Motivation.apply(state,delta,id),self:SelfCognition.apply(state,delta,id),
  subconscious:Subconscious.apply(state,delta,id),memory:Memory.apply(state,delta,id),
  active:event.closed?unresolved:append(unresolved,id,60),
  unresolved:event.closed?unresolved:append(unresolved,id,60),updatedAt:event.time};
}
export const CognitiveCore={
 enable(hub,scope,enabled){
  const branch=StateStore.read(hub,scope);
  return StateStore.write(hub,scope,{...branch,enabled:enabled===true});
 },
 view(hub,scope,persona){
  return {scope,personality:Personality.describe(persona),...StateStore.read(hub,scope)};
 },
 instruction(hub,scope,query,when,chatIndex){
  let branch=StateStore.read(hub,scope);
  if(!branch.enabled)return '';
  if(Number.isInteger(chatIndex))branch=StateHistory.rewind(branch,chatIndex,when);
  return '\n\n【认知中枢实验】'+protocol+'\n'+JSON.stringify(ContextBuilder.build(branch,query,when));
 },
 rewind(hub,scope,index,time=new Date().toISOString()){
  const branch=StateStore.read(hub,scope),next=StateHistory.rewind(branch,index,time);
  return next===branch?hub:StateStore.write(hub,scope,next);
 },
 commit(hub,scope,input,delta){
  const branch=StateStore.read(hub,scope);
  if(!branch.enabled||!text(input.id,100)||!Number.isFinite(Date.parse(input.time)))return hub;
  const validated=validateDelta(delta);
  const messageIds=[...new Set(input.messageIds??[])].filter(id=>typeof id==='string'&&id.length<=100);
  if(input.source==='chat'){
   if(!Number.isInteger(input.chatIndex)||!messageIds.length||!messageIds.includes(input.replyId))return hub;
   if(branch.history.some(row=>!row.invalidated&&row.replyId===input.replyId))return hub;
  }else if(!approvedSources.has(input.source)||!['participated','observed','told'].includes(input.access)
   ||input.witnessRoleId!==scope.roleId||input.branchId!==scope.branchId||input.maskId!==scope.maskId)return hub;
  const observed=(Array.isArray(input.observed)?input.observed:[]).slice(-24).flatMap(row=>{
   if(!object(row)||!['role','mask','reported'].includes(row.actor)||!text(row.text,2000))return [];
   return [{actor:row.actor,text:text(row.text,2000),...(messageIds.includes(row.messageId)?{messageId:row.messageId}:{})}];
  });
  if(!observed.length)return hub;
  const event={id:input.id,source:input.source,time:input.time,participants:[scope.roleId,scope.maskId],
   branchId:scope.branchId,observed,understanding:validated.appraisal??null,messageIds,
   memory:validated.memory_candidate?input.id:null,memoryCandidate:validated.memory_candidate??null,
   selfCandidate:validated.self_cognition_candidate??null,emotion:validated.emotion_delta??[],mood:validated.mood_delta??[],
   relationship:validated.relationship_delta??[],motivation:validated.motivation_delta??[],
   subconscious:validated.subconscious_candidate??null,importance:validated.event_update?.importance??null,
   closed:validated.event_update?.closed??true,establishedEnd:validated.event_update?.closed===true,visibility:input.source==='chat'?'participated':input.access};
  if(branch.state.unresolved.includes(validated.event_update?.resolveEventId))event.resolves=validated.event_update.resolveEventId;
  const events=EventStore.append(branch,event);
  if(!events)return hub;
  const state=updateState(branch.state,event),version=branch.version+1;
  const history=[...branch.history,{eventId:event.id,version,chatIndex:input.chatIndex??null,replyId:input.replyId??null,
   ...(version%24===0?{snapshot:state}:{}),queues:Reflection.plan(event),invalidated:null,needsRecompute:false}];
  return StateStore.write(hub,scope,{...branch,state,events,history,version});
 },
 remove(hub,roleId,maskId){
  if(!hub)return hub;
  const branches=Object.fromEntries(Object.entries(read(hub).branches).filter(([key])=>{
   let scope;try{scope=JSON.parse(key)}catch{return true}
   if(!Array.isArray(scope))return true;
   const [role,mask]=scope;
   return !((roleId==null||role===roleId)&&(maskId==null||mask===maskId));
  }));
  return {version:1,branches};
 },
};
