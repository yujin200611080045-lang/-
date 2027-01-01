// A read-only index over author's text. Entry categories are navigation hints;
// they never prove that a situation occurred or a relationship has changed.
const exampleCue=/例句|示例|对话范例|台词样例|examples?|sample dialogue/iu;
const conditionCue=/如果|假如|除非|只有|只在|仅在|仅限|仅当|前提|[^，。\n]{1,20}的时候|(?:在|面对|遇到|和)[^，。\n]{1,20}(?:时|的情况下)|(?:确认关系|确立关系|确立恋爱关系|确认恋爱关系|确立伴侣关系|成为恋人|成为伴侣|相识|熟悉|交往|表白|告白|结婚|订婚|热恋|同居|分手|分开|争吵|冷战)(?:前|后|初期|阶段)|(?:关系|恋爱|交往)阶段|初识|暧昧期|婚后|\b(?:if|unless|once|when|only|after|before|until|provided)\b/iu;
const temporaryCue=/^(?:当前(?:状态|心情|处境)?|近期(?:状态|心情)?|暂时|此刻|今天|这几天|current(?: state)?|currently|today|temporary)(?:$|[\s：:]|在|感到|很|正)/iu;

const stableHeading=/^(?:核心人格|人格|性格|性格特点|行为习惯|长期习惯|稳定特征|价值观|personality|traits|habits|values)$/iu;

function headingFor(line){
 const markdown=line.match(/^(#{1,6})\s+(.+)$/u);
 if(markdown)return {depth:markdown[1].length,label:markdown[2].trim()};
 const bracketed=line.match(/^(?:【(.+)】|\[([^\]]+)\])[：:]?$/u);
 if(bracketed)return {depth:7,label:bracketed[1]??bracketed[2]};
 if(/[：:]$/u.test(line))return {depth:7,label:line.slice(0,-1).trim()};
 return null;
}

function indexSource(source){
 const rows=[],sections=[];
 let offset=0,scopeLine=null,lastEntry=null;
 for(const [index,raw] of source.text.split(/(?<=\n)/u).entries()){
  const start=offset;
  offset+=raw.length;
  const line=raw.trim();
  if(!line){scopeLine=null;lastEntry=null;continue}
  const heading=headingFor(line);
  if(heading){
   while(sections.length&&sections.at(-1).depth>=heading.depth)sections.pop();
   sections.push({...heading,quote:line});
   scopeLine=null;
   lastEntry=null;
   continue;
  }
  const qualifier=/^(?:[-–—*]\s*)?(?:但仅|但是只|但需要|仍须|还须|必须|只在|前提|仅限|只限|此处仅|否则|仅当|只有|only\b|unless\b|provided\b)/iu.test(line);
  if(qualifier&&lastEntry){
   if(lastEntry.kind!=='example')lastEntry.kind='conditional';
   lastEntry.conditions.push(line);
  }
  const labels=sections.map(row=>row.label);
  const conditions=sections.filter(row=>conditionCue.test(row.label)).map(row=>row.quote);
  if(scopeLine)conditions.push(scopeLine);
  if(conditionCue.test(line))conditions.push(line);
  const kind=source.kind==='language'||[...labels,line].some(value=>exampleCue.test(value))?'example':
   conditions.length?'conditional':
   [...labels,line].some(value=>temporaryCue.test(value.replace(/^[-*]\s*/u,'')))?'temporary':
   labels.some(value=>stableHeading.test(value))?'stable':'description';
  lastEntry={sourceId:source.id,kind,line:index+1,start,end:offset,text:line,headings:labels,conditions:[...new Set(conditions)]};
  rows.push(lastEntry);
  if(conditionCue.test(line)&&/(?:[：:,，]|时|以后|之后|后|前)$/u.test(line))scopeLine=line;
 }
 return rows;
}

export function buildPersonaIndex({persona='',language='',books=[]}={}){
 const sources=[
  {id:'card',kind:'card',title:'原始人设',text:persona},
  {id:'language',kind:'language',title:'语言示例',text:language},
  ...books.map((row,index)=>({id:'book-'+index,kind:'book',title:row.title||'专属世界书',text:row.body})),
 ].filter(row=>typeof row.text==='string'&&row.text.trim());
 return {sources,entries:sources.flatMap(indexSource)};
}

// Only exact author-written gates supported by the existing relationship
// evidence are resolved here. Extra clauses never inherit a positive match.
const relationshipGates=[
 {stage:'恋人',pattern:/^(?:确立恋爱关系后|确认恋爱关系后|正式交往后|成为恋人后|恋爱后|after becoming a couple)$/iu},
 {stage:'伴侣',pattern:/^(?:成为伴侣后|确立伴侣关系后|after becoming partners)$/iu},
 {stage:'已分开',pattern:/^(?:分手后|正式分开后|after breaking up)$/iu},
];

export function personaRelationshipEvidence(branch,when){
 const confirmed=branch.state?.relationshipSnapshot?.confirmed;
 const cutoff=Date.parse(when);
 const visible=time=>Number.isFinite(cutoff)&&Date.parse(time)<=cutoff;
 if(!confirmed||!visible(confirmed.time))return null;
 if(confirmed.origin==='seed'){
  const seed=branch.relationshipSeed;
  return seed?.time===confirmed.time&&seed.stage===confirmed.stage
   ?{stage:confirmed.stage,origin:'seed',time:confirmed.time}
   :null;
 }
 if(!['turn','reflection'].includes(confirmed.origin)||!confirmed.eventId)return null;
 const live=new Set((branch.history??[]).filter(row=>!row.invalidated&&!row.discarded&&!row.needsRecompute&&row.applied!==false).map(row=>row.eventId));
 const events=new Map((branch.events??[]).filter(event=>live.has(event.id)&&visible(event.time)).map(event=>[event.id,event]));
 const confirmationEvent=events.get(confirmed.eventId);
 if(confirmed.origin==='reflection'?confirmationEvent?.source!=='reflection':!['chat','offline'].includes(confirmationEvent?.source))return null;
 const proofs=['role','mask'].map(actor=>{
  const proof=confirmed.evidence?.find(row=>row.actor===actor&&typeof row.quote==='string'&&row.quote.trim());
  const event=proof&&events.get(proof.eventId);
  if(!['chat','offline'].includes(event?.source)||!event.observed?.some(row=>row.actor===actor&&row.text?.includes(proof.quote)))return null;
  return {actor,quote:proof.quote,time:event.time};
 });
 return proofs.every(Boolean)?{stage:confirmed.stage,origin:confirmed.origin,time:confirmed.time,proofs}:null;
}

export function personaApplicability(row,relationship){
 if(row.kind!=='conditional')return null;
 if(!row.conditions?.length)return {status:'unknown'};
 const gates=row.conditions.map(condition=>{
  const heading=headingFor(condition);
  return heading&&relationshipGates.find(gate=>gate.pattern.test(heading.label));
 });
 if(gates.some(gate=>!gate)||!relationship||new Set(gates.map(gate=>gate.stage)).size!==1)return {status:'unknown'};
 return relationship.stage===gates[0].stage
  ?{status:'met',origin:relationship.origin,time:relationship.time}
  :{status:'not-established'};
}
