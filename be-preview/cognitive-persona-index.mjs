// A read-only index over author's text. Entry categories are navigation hints;
// they never prove that a situation occurred or a relationship has changed.
const explicitConditionLead=/^(?:当|在)?(?:我)?[^，。\n]{1,24}(?:的时候|时)(?:[，,]|$)|^during\s+[^,]{1,40}(?:,|$)/iu;
const socialScene=/^(?:面对([^，。]{1,24})时|(?:和|与)([^，。]{1,24})相处时|(?:在)?([^，。]{1,24})面前(?:时)?|(?:when (?:talking to|with)|around) (.{1,30}))$/iu;
const namedRelation=/^(?:与对方的关系为|双方关系为)[「《“"]([^」》”"]{1,32})[」》”"]时$/u;
const relationshipNames=new Map([
 ['陌生人','陌生人'],['刚认识的人','刚认识'],['普通朋友','普通朋友'],
 ['亲近的朋友','亲近的朋友'],['恋人','恋人'],['伴侣','伴侣'],['家人','家人'],
 ['a stranger','陌生人'],['a close friend','亲近的朋友'],['an ordinary friend','普通朋友'],
]);
const durationPhrase=/(?:正式交往|交往|恋爱|确立恋爱关系|成为伴侣|确立伴侣关系)(?:已满|满|至少)\s*(?:[0-9]+|[一二两三四五六七八九十]+)\s*(?:天|周)(?:后|时|以上)?/u;
const naturalConditionCue=/(?:^|[，。；：,!\s])(?:[他她我](?:只|总|还)?\s*)?(?:一[^，。；\n]{1,28}(?:就|便)|每逢|每当|只要|等到|要是|只会在|只有在|真(?:的)?成了恋人|熟起来以后)|\b(?:whenever|as long as|once)\b/iu;
export function hasPersonaCondition(value){
 const opening=value.split(/[，,]/u,1)[0];
 return conditionCue.test(value)||naturalConditionCue.test(value)||explicitConditionLead.test(value)||socialScene.test(opening)||namedRelation.test(opening)||durationPhrase.test(opening);
}
const exampleCue=/例句|示例|对话范例|台词样例|examples?|sample dialogue/iu;
const conditionCue=/如果|假如|除非|一旦|只有|只在|仅在|仅限|仅当|前提|[^，。\n]{1,20}的时候|(?:在|面对|遇到|和)[^，。\n]{1,20}(?:时|的情况下)|(?:确认关系|确立关系|确立恋爱关系|确认恋爱关系|确立伴侣关系|成为恋人|成为伴侣|相识|熟悉|交往|表白|告白|结婚|订婚|热恋|同居|分手|分开|争吵|冷战)(?:前|后|初期|阶段)|(?:关系|恋爱|交往)阶段|初识|暧昧期|婚后|\b(?:if|unless|once|when|only|after|before|until|provided)\b/iu;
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
  const qualifier=/^(?:[-–—*]\s*)?(?:但仅|但是只|但需要|仍须|还须|必须|只在|前提|仅限|只限|此处仅|否则|仅当|只有|only\b|unless\b|provided\b)/iu.test(line);
  if(qualifier&&lastEntry){
   if(lastEntry.kind!=='example')lastEntry.kind='conditional';
   lastEntry.conditions.push(line);
  }
  const heading=headingFor(line);
  if(heading){
   while(sections.length&&sections.at(-1).depth>=heading.depth)sections.pop();
   sections.push({...heading,quote:line});
   scopeLine=null;
   lastEntry=null;
   continue;
  }
  const labels=sections.map(row=>row.label);
  const conditions=sections.filter(row=>hasPersonaCondition(row.label)).map(row=>row.quote);
  if(scopeLine)conditions.push(scopeLine);
  if(hasPersonaCondition(line))conditions.push(line);
  const kind=source.kind==='language'||[...labels,line].some(value=>exampleCue.test(value))?'example':
   conditions.length?'conditional':
   [...labels,line].some(value=>temporaryCue.test(value.replace(/^[-*]\s*/u,'')))?'temporary':
   labels.some(value=>stableHeading.test(value))?'stable':'description';
  lastEntry={sourceId:source.id,kind,line:index+1,start,end:offset,text:line,headings:labels,conditions:[...new Set(conditions)]};
  rows.push(lastEntry);
  if(hasPersonaCondition(line)&&/(?:[：:,，]|面前|时|以后|之后|后|前)$/u.test(line))scopeLine=line;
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
 {stage:'恋人',pattern:/^(?:确立恋爱关系后|确认恋爱关系后|正式交往后|成为恋人后|恋爱后|真(?:的)?成了恋人(?:以后|之后|后)|成了恋人(?:以后|之后|后)|after becoming a couple)$/iu},
 {stage:'伴侣',pattern:/^(?:成为伴侣后|确立伴侣关系后|after becoming partners)$/iu},
 {stage:'已分开',pattern:/^(?:分手后|正式分开后|after breaking up)$/iu},
];

function witnessedRelationship(confirmed,events){
 if(!['turn','reflection'].includes(confirmed?.origin)||!confirmed.eventId)return null;
 const confirmationEvent=events.get(confirmed.eventId);
 if(confirmed.origin==='reflection'?confirmationEvent?.source!=='reflection':!['chat','offline'].includes(confirmationEvent?.source))return null;
 const proofs=['role','mask'].map(actor=>{
  const proof=confirmed.evidence?.find(row=>row.actor===actor&&typeof row.quote==='string'&&row.quote.trim());
  const event=proof&&events.get(proof.eventId);
  if(!['chat','offline'].includes(event?.source)||!event.observed?.some(row=>row.actor===actor&&row.text?.includes(proof.quote)))return null;
  return {actor,quote:proof.quote,time:event.time};
 });
 return proofs.every(Boolean)?proofs:null;
}

function relationshipRunStart(confirmed,events,seed){
 // Count only the continuous span supported by this branch. A changed or
 // unverified identity is a boundary, even when an older identity matched.
 const current=Date.parse(confirmed.time);
 const records=[...events.values()].flatMap(event=>{
  const relation=event.relationshipSnapshot?.confirmed;
  const time=relation?.time??event.time;
  return relation&&Date.parse(time)<=current?[{...relation,eventId:event.id,time}]:[];
 });
 if(seed&&Date.parse(seed.time)<=current)records.unshift({stage:seed.stage==='其他'?seed.custom:seed.stage,time:seed.time,origin:'seed'});
 records.sort((a,b)=>Date.parse(b.time)-Date.parse(a.time));
 let knownSince=confirmed.time;
 for(const record of records){
  if(record.stage!==confirmed.stage||record.origin!=='seed'&&!witnessedRelationship(record,events))break;
  if(Date.parse(record.time)<Date.parse(knownSince))knownSince=record.time;
 }
 return knownSince;
}

export function personaRelationshipEvidence(branch,when){
 const confirmed=branch.state?.relationshipSnapshot?.confirmed;
 const cutoff=Date.parse(when);
 if(!confirmed||!(Date.parse(confirmed.time)<=cutoff))return null;
 const seed=branch.relationshipSeed;
 if(confirmed.origin==='seed'){
  return seed?.time===confirmed.time&&(seed.stage==='其他'?seed.custom:seed.stage)===confirmed.stage
   ?{stage:confirmed.stage,origin:'seed',time:confirmed.time,knownSince:confirmed.time}
   :null;
 }
 const events=new Map(visiblePersonaEvents(branch,when).map(event=>[event.id,event]));
 const proofs=witnessedRelationship(confirmed,events);
 let knownSince;
 return proofs?{
  stage:confirmed.stage,origin:confirmed.origin,time:confirmed.time,proofs,
  get knownSince(){return knownSince??=relationshipRunStart(confirmed,events,seed)},
 }:null;
}

function visiblePersonaEvents(branch,when){
 const cutoff=Date.parse(when);
 const live=new Set((branch.history??[]).filter(row=>!row.invalidated&&!row.discarded&&!row.needsRecompute&&row.applied!==false).map(row=>row.eventId));
 return branch.events?.filter(event=>live.has(event.id)&&Date.parse(event.time)<=cutoff)??[];
}

const activityName=value=>String(value??'').trim().normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
export function personaSituationEvidence(branch,when){
 const relationship=personaRelationshipEvidence(branch,when);
 const current=branch.state?.personalLife?.activity;
 const cutoff=Date.parse(when),updated=Date.parse(current?.updatedAt),expectedEnd=Date.parse(current?.expectedEnd);
 if(!current||current.status!=='active'||!(updated<=cutoff&&cutoff<expectedEnd))return {relationship,activity:null,when};
 const visible=visiblePersonaEvents(branch,when);
 const source=visible.findLast(event=>{
  if(Date.parse(event.time)!==updated)return false;
  const update=event.lifeUpdate?.activity,sourceId=event.lifeSourceId??event.id;
  if(update?.action==='start')return current.id===sourceId+':activity'&&activityName(update.name)===activityName(current.name);
  return ['resume','continue'].includes(update?.action)&&update.id===current.id;
 });
 if(!source)return {relationship,activity:null,when};
 const name=activityName(current.name);
 const quote=source.observed?.filter(row=>row.actor==='role'&&(source.source!=='offstage'||row.kind==='offstage-perception'))
  .flatMap(row=>String(row.text??'').split(/[。！？!?\n]/u)).map(line=>line.trim())
  .find(line=>{
   const match=line.match(/^(?:我)?(?:现在|此刻)?(?:正在|在)([^，；;]{1,40})$/u)??line.match(/^I(?: am|'m) (?:currently )?([^,;]{1,40})$/iu);
   return !!match&&activityName(match[1])===name;
  });
 return {relationship,when,activity:quote?{name,origin:'activity',time:source.time,proofs:[{actor:'role',quote,time:source.time}]}:null};
}

function durationGate(label){
 const parts=label.match(/^(正式交往|交往|恋爱|确立恋爱关系|成为伴侣|确立伴侣关系)(?:已满|满|至少)\s*([0-9]+|[一二两三四五六七八九十]+)\s*(天|周)(?:后|时|以上)?$/u);
 if(!parts)return null;
 const digits='零一二三四五六七八九';
 const number=parts[2].replaceAll('两','二');
 let count=Number(number);
 if(!Number.isFinite(count)){
  if(number.length===1)count=number==='十'?10:digits.indexOf(number);
  else if(/^[一二三四五六七八九]?十[一二三四五六七八九]?$/u.test(number)){
   const [tens,units]=number.split('十');
   count=(tens?digits.indexOf(tens):1)*10+(units?digits.indexOf(units):0);
  }
 }
 const elapsed=count*(parts[3]==='周'?7:1)*86400000;
 if(!Number.isSafeInteger(elapsed)||elapsed<=0)return null;
 return {type:'relationship',value:parts[1].includes('伴侣')?'伴侣':'恋人',elapsed};
}

function parseGate(label){
 const duration=durationGate(label);
 if(duration)return duration;
 const relationship=relationshipGates.find(gate=>gate.pattern.test(label));
 if(relationship)return {type:'relationship',value:relationship.stage};
 const named=label.match(namedRelation);
 if(named)return {type:'relationship',value:named[1]};
 const audience=label.match(socialScene)?.slice(1).find(Boolean);
 if(audience){
  const stage=relationshipNames.get(audience.toLowerCase());
  return stage?{type:'relationship',value:stage}:null;
 }
 if(/并且|而且|且|\s+and\s+/iu.test(label))return null;
 const activity=label.match(/^(?:我)?(?:正在|正处于|在)?([^，、。]{1,24})(?:的时候|时)$/u)??label.match(/^during (.{1,40})$/iu);
 return activity?{type:'activity',value:activityName(activity[1])}:null;
}

function parseConditions(condition){
 const header=headingFor(condition)?.label;
 const inline=condition.match(/^([^，,:：]{1,80})[，,](.*)$/u);
 if(!header&&inline&&(hasPersonaCondition(inline[2])||/^(?:只有|仍需|还需|还须|还要|必须|同时|除非|否则)/u.test(inline[2].trim())))return null;
 const label=(header??inline?.[1]??condition).trim().replace(/^(?:如果|当|只要)/u,'');
 // An explicit ongoing activity can be verified now. An onset such as
 // “一开始排练就……” remains unresolved because active is not the same as just started.
 const ongoing=label.match(/^(?:我)?(?:还在|仍在)[「“"]?([^，、。；:：」”"]{1,24})[」”"]?$/u)??label.match(/^(?:as long as )?I(?: am|'m) still (.{1,40})$/iu);
 if(ongoing)return [{type:'activity',value:activityName(ongoing[1])}];
 const single=parseGate(label);
 if(single)return [single];
 const parts=label.split(/\s*(?:并且|而且|且)\s*|\s+and\s+/iu);
 if(parts.length<2||parts.some(part=>!part))return null;
 const gates=parts.map(part=>parseGate(part.replace(/^(?:如果|当)/u,'')));
 return gates.every(Boolean)?gates:null;
}

// Surface a single uncertain source passage only on direct wording overlap.
// An overlap is a retrieval cue. It cannot establish that anyone acted or felt a certain way.
export function unverifiedPersonaCue(row,query){
 if(row.kind!=='conditional'||row.conditions?.length!==1||row.conditions[0]!==row.text||parseConditions(row.text))return null;
 const text=row.text;
 if(durationPhrase.test(text)||/阶段|恋人|交往|分手|成为伴侣|暧昧|初识|婚后|同居|确立关系|\b(?:relationship|dating|breakup|married)\b/iu.test(text))return null;
 const chinese=[...text.matchAll(/(?:^|[，,；;])(?:一旦|当|如果|要是|每当|每逢)([^，。！？;；\n]{3,36}?)(?:就(?:会)?|才(?:会)?|便(?:会)?|[，,])/gu)];
 const english=[...text.matchAll(/(?:^|[;,]\s*)(?:when|whenever|once)\s+([^,.;!?]{8,64}),/giu)];
 const snippets=[...chinese,...english];
 if(snippets.length!==1)return null;
 const trigger=snippets[0][1].trim();
 const normalize=value=>value.toLowerCase().normalize('NFKC').replace(/\s+/gu,' ');
 const phrase=normalize(trigger);
 const chunks=String(query??'').match(/[^。！？；;!?\n]+[。！？；;!?]?/gu)??[];
 let best=null;
 for(const chunk of chunks){
  if(chunk.trim().length>100||/^对方/u.test(trigger)&&/(?:^|[，,])\s*你[^，。]{0,6}替我/u.test(chunk))continue;
  if(/[？?「」“”"『』]|不会|没有|没替|不替|不帮|别替|不要|假如|如果|能不能|会不会|是不是|\b(?:not|never|if|whether|could|would)\b/iu.test(chunk))continue;
  const current=normalize(chunk.trim());
  const terms=new Set(phrase.match(/[a-z]{4,}/gu)??[]);
  const englishMatches=[...terms].filter(term=>current.split(/[^a-z]+/u).includes(term)&&!['when','make','have','takes','their','about','still','then','with','your','been','only','there','this','that'].includes(term));
  let length=0;
  for(const part of phrase.match(/\p{Script=Han}+/gu)??[]){
   for(let size=Math.min(8,part.length);size>=3&&size>length;size--){
    for(let index=0;index+size<=part.length;index++){
     if(current.includes(part.slice(index,index+size))){length=size;break}
    }
   }
  }
  const weight=Math.max(length,englishMatches.length>=2?englishMatches.length+1:0);
  if(weight>=3&&(!best||weight>best.weight))best={weight,currentQuote:chunk.trim()};
 }
 return best?{weight:best.weight,sourceQuote:text,triggerQuote:trigger,currentQuote:best.currentQuote,status:'unverified'}:null;
}

export function personaApplicability(row,situation){
 if(row.kind!=='conditional')return null;
 if(!row.conditions?.length)return {status:'unknown'};
 // An inline qualifier can only be parsed at the start of its own full author
 // sentence. A trailing restriction is never silently dropped.
 const parsed=row.conditions.map(parseConditions);
 if(parsed.some(gates=>!gates))return {status:'unknown'};
 const gates=parsed.flat();
 const matches=[];
 let knownSince;
 for(const {type,value,elapsed} of gates){
  const evidence=situation?.[type];
  if(!evidence)return {status:'unknown'};
  const actual=type==='relationship'?evidence.stage:evidence.name;
  if(actual!==value)return {status:'not-established'};
  if(elapsed){
   const known=Date.parse(situation.when)-Date.parse(evidence.knownSince);
   if(!Number.isFinite(known))return {status:'unknown'};
   if(known<elapsed)return {status:'duration-not-established',knownSince:evidence.knownSince};
   knownSince=evidence.knownSince;
  }
  matches.push(evidence);
 }
 const origins=[...new Set(matches.map(evidence=>evidence.origin))];
 const proofs=matches.flatMap(evidence=>evidence.proofs??[]);
 return {status:'met',origins,...(knownSince?{knownSince}:{}),proofs:[...new Map(proofs.map(proof=>[JSON.stringify(proof),proof])).values()]};
}
