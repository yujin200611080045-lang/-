// A branch-local, event-derived view of the role's learned tendencies.
// Evidence is drawn only from saved role-visible episodes; no extra model request.
import {normalizeDevelopmentCues,mergeDevelopmentCues,rankDevelopmentMatches} from './cognitive-development-recall.mjs?v=2';
const clean=(s,n=240)=>typeof s==='string'?s.trim().slice(0,n):'';
const list=v=>Array.isArray(v)?v:[];
const norm=s=>clean(s,500).replace(/\s+/g,'').toLowerCase();
export const developmentLabels={interest:'兴趣',value:'价值观',goal:'长期目标',trait:'人格倾向',identity:'自我认同'};
export const developmentStages={emerging:'萌芽',exploring:'探索',forming:'形成中',stable:'相对稳定',contested:'动摇',retired:'已消退'};
const contexts=new Set(['study','work','creation','personal-life','social','relationship','other']);
export const developmentRule='self_development_ops 可省略或填[]：[{action:create/support/challenge/revise/retire,id,category:interest/value/goal/trait/identity,topic,before,current,reason,evidence:[{eventId,quote,kind:expression/behavior,context:study/work/creation/personal-life/social/relationship/other}],beliefIds,habitIds,recallCues}]。只记录角色自身在经历中形成的具体变化，不重复原始人设、普通经历、短时情绪、讨好或一时愿望。区分针对特定对象的相处适应、实际重复习惯和跨情境的人格倾向变化；一次让步、亲密关系进展、用户赞许或一次成功沟通不证明人格改变。人格倾向及自我认同的变化须有本人跨经历的实际依据，不把更温和、更理性或更恋爱化当成长方向。before 无依据留空，current 描述自身倾向而非指令，reason 说明主观意义。必须逐字引用本批 observed 中 role 的原句；expression 是自述或意愿，behavior 是实际保存的行为（线上仅实际交流行为，声称做过某事不是独立行动；线下/此间仅角色实际经历的正文）。独处、兴趣、创作等不需要用户评价；不能用他人评价替代角色自身证据。相同主题使用已有 id，支持须新证据，反例用 challenge，明确形成新倾向才 revise，明确不再持有才 retire。beliefIds/habitIds 仅引用提供的ID，可省略。recallCues 可选，最多4条简短、具体的未来相关情境表述，从本次经历提炼可能触发同一心理意义的不同说法，不写命令或泛化标签；仅作检索线索，不是新增经历、证据或他人意图。不要自行指定稳定阶段或人格分数。';
export function parseDevelopmentOps(raw,plan){
 if(plan.reviewOnly||plan.otherOnly||plan.developmentPolicy!==1)return [];
 const old=new Map(list(plan.selfDevelopment).map(r=>[r.id,r])),eligible=new Set(list(plan.sourceEventIds));
 const events=new Map(list(plan.events).filter(e=>eligible.has(e.id)&&['chat','offline','offstage'].includes(e.source)).map(e=>[e.id,e]));
 const beliefIds=new Set(list(plan.beliefs).filter(r=>['self','general'].includes(r.scope)&&r.status==='active').map(r=>r.id)),habitIds=new Set(list(plan.developmentHabitIds));
 const seen=new Set(),result=[];
 for(const item of list(raw).slice(0,4)){
  if(!item||!['create','support','challenge','revise','retire'].includes(item.action))continue;
  const prior=old.get(item.id),create=item.action==='create',category=create?item.category:prior?.category,topic=create?clean(item.topic,80):prior?.topic;
  if(!Object.hasOwn(developmentLabels,category)||!topic||!create&&(!prior||prior.stage==='retired'))continue;
  const key=category+'|'+norm(topic);
  if(seen.has(key)||create&&[...old.values()].some(r=>r.category===category&&norm(r.topic)===norm(topic)&&r.stage!=='retired'))continue;
  const current=clean(item.current),reason=clean(item.reason),before=clean(item.before);
  if(!reason||((create||item.action==='revise')&&!current)||item.action==='revise'&&norm(current)===norm(prior.current)||item.action==='support'&&prior.stage==='contested')continue;
  const used=new Set(prior?.usedSourceIds??[]),quotes=new Set(prior?.usedQuotes??[]),proofs=[];
  for(const r of list(item.evidence).slice(0,6)){
   const e=events.get(r?.eventId),quote=clean(r?.quote,500);
   if(!e||used.has(e.id)||quote.length<4||quotes.has(norm(quote))||!Number.isFinite(Date.parse(e.time))||!contexts.has(r.context)||!['expression','behavior'].includes(r.kind)||!e.observed?.some(o=>o.actor==='role'&&o.text.includes(quote)))continue;
   // Online text is observed speech, not independent evidence of non-chat acts.
   const kind=e.source==='chat'&&(!['relationship','social'].includes(r.context)||['interest','goal'].includes(category))?'expression':r.kind;
   // Chat with the current partner is one interpersonal setting, even when
   // the discussion concerns a different subject.
   const context=e.source==='chat'&&kind==='behavior'?'relationship':r.context;
   proofs.push({eventId:e.id,time:e.time,source:e.source,...(e.source==='offline'&&e.offlineSceneId?{offlineSceneId:e.offlineSceneId}:{}),quote,kind,context});used.add(e.id);quotes.add(norm(quote));
  }
  if(!proofs.length)continue;
  seen.add(key);result.push({action:item.action,...(create?{category,topic,before,current}:{id:prior.id,...(item.action==='revise'?{current}:{})}),reason,evidence:proofs,recallCues:['challenge','retire'].includes(item.action)?[]:normalizeDevelopmentCues(item.recallCues),beliefIds:[...new Set(list(item.beliefIds).filter(id=>beliefIds.has(id)))].slice(0,4),habitIds:[...new Set(list(item.habitIds).filter(id=>habitIds.has(id)))].slice(0,4)});
 }
 return result;
}
// Engineering guardrails, not validated psychological thresholds.
// A saved offline scene is one independent experience, across reflection batches and wall-clock gaps.
function independentDevelopmentGroups(evidence){
 const sorted=evidence.slice().sort((a,b)=>Date.parse(a.time)-Date.parse(b.time)),groups=[],scenes=new Map();
 let lastOrdinary=null;
 for(const p of sorted){
  const scene=p.source==='offline'&&p.offlineSceneId;
  if(scene){let g=scenes.get(scene);if(!g){g=[];scenes.set(scene,g);groups.push(g)}g.push(p);lastOrdinary=null;continue;}
  if(!lastOrdinary||Date.parse(p.time)-Date.parse(lastOrdinary.at(-1).time)>30*60000){lastOrdinary=[];groups.push(lastOrdinary)}lastOrdinary.push(p);
 }
 return groups;
}
export function developmentStage(category,evidence){
 const groups=independentDevelopmentGroups(evidence);
 const behavior=groups.filter(g=>g.some(p=>p.kind==='behavior')).length;
 if(!behavior)return 'emerging';
 const span=groups.length>1?Date.parse(groups.at(-1)[0].time)-Date.parse(groups[0][0].time):0,core=['trait','value','identity'].includes(category);
 const contextCount=new Set(evidence.filter(p=>p.kind==='behavior').map(p=>p.context)).size;
 if(groups.length>=(core?4:3)&&behavior>=(core?3:2)&&span>=(core?7:2)*86400000&&(!core||contextCount>=2))return 'stable';
 return groups.length>=2&&behavior>=2?'forming':'exploring';
}
export function evolveSelfDevelopment(rows=[],event){
 if(!event.developmentOps?.length)return rows;
 const next=rows.slice();
 for(const [i,op] of event.developmentOps.entries()){
  const create=op.action==='create',index=create?-1:next.findIndex(r=>r.id===op.id),old=next[index];
  if(!create&&!old||old?.stage==='retired'||create&&next.some(r=>r.category===op.category&&norm(r.topic)===norm(op.topic)&&r.stage!=='retired'))continue;
  const used=new Set(old?.usedSourceIds??[]),quotes=new Set(old?.usedQuotes??[]);
  const fresh=list(op.evidence).filter(p=>!used.has(p.eventId)&&!quotes.has(norm(p.quote)));
  if(!fresh.length||op.action==='support'&&old?.stage==='contested')continue;
  const revise=op.action==='revise',negative=['challenge','retire'].includes(op.action);
  const evidence=negative?(old?.evidence??[]):[...(revise?[]:old?.evidence??[]),...fresh];
  const stage=negative?(op.action==='retire'?'retired':'contested'):developmentStage(op.category??old.category,evidence);
  const row={...old,id:old?.id??event.id+':development:'+i,category:op.category??old.category,topic:op.topic??old.topic,before:old?.before??op.before??'',current:op.current??old.current,reason:op.reason,stage,evidence,
   recallCues:negative?list(old?.recallCues):mergeDevelopmentCues(revise?[]:old?.recallCues,op.recallCues),
   verification:revise?[]:list(old?.verification),verificationSince:revise||create?event.time:old.verificationSince??old.updatedAt,
   counterEvidence:revise?[]:[...(old?.counterEvidence??[]),...(negative?fresh:[])],usedSourceIds:[...new Set([...(old?.usedSourceIds??[]),...fresh.map(p=>p.eventId)])],usedQuotes:[...new Set([...(old?.usedQuotes??[]),...fresh.map(p=>norm(p.quote))])],
   beliefIds:[...new Set([...(revise?[]:old?.beliefIds??[]),...list(op.beliefIds)])],habitIds:[...new Set([...(revise?[]:old?.habitIds??[]),...list(op.habitIds)])],
   revisions:[...(old?.revisions??[]),...(old&&(revise||negative||stage!==old.stage)?[{current:old.current,stage:old.stage,reason:old.reason,eventId:old.eventId,time:old.updatedAt,evidenceIds:old.evidence.map(p=>p.eventId),counterEvidenceIds:list(old.counterEvidence).map(p=>p.eventId),verificationIds:list(old.verification).map(p=>p.eventId)}]:[])],eventId:event.id,updatedAt:event.time};
  if(create)next.push(row);else next[index]=row;
 }
 return next;
}
export function developmentPlan(state){
 return list(state.selfDevelopment).filter(r=>r.stage!=='retired').map(r=>({id:r.id,category:r.category,topic:r.topic,current:r.current,stage:r.stage,reason:r.reason,recallCues:r.recallCues??[],usedSourceIds:r.usedSourceIds,usedQuotes:r.usedQuotes,beliefIds:r.beliefIds,habitIds:r.habitIds,verificationSince:r.verificationSince??r.updatedAt,verificationUsedIds:list(r.verification).map(v=>v.eventId),verificationUsedQuotes:list(r.verification).map(v=>norm(v.quote)),verificationSummary:developmentVerificationSummary(r)}));
}
// A challenged linked self-belief is not treated as settled guidance. The
// original developmental evidence remains visible for later reconsideration.
export function developmentNeedsReview(row,state){
 const beliefs=new Map(list(state.beliefs).map(r=>[r.id,r]));
 return list(row.beliefIds).some(id=>['contested','resolved'].includes(beliefs.get(id)?.status))||developmentVerificationSummary(row).needsReview;
}
export function eligibleSelfDevelopment(state){
 return list(state.selfDevelopment).filter(r=>!['retired','contested'].includes(r.stage)&&!developmentNeedsReview(r,state));
}
export function recallSelfDevelopment(state,query,contextQuery='',memoryLink=null){
 const rows=eligibleSelfDevelopment(state);
 const stable=rows.filter(r=>r.stage==='stable').sort((a,b)=>Date.parse(b.updatedAt)-Date.parse(a.updatedAt));
 const ranked=rankDevelopmentMatches(rows,query,contextQuery),matches=new Map(ranked.map(r=>[r.row.id,r.match]));
 // Reserve two contextually relevant slots before filling the stable
 // background. Keep stable rows first so budget pruning cannot evict them
 // in favor of an unformed tendency. No unmatched tentative fallback.
 const reverse=memoryLink?rows.find(r=>r.id===memoryLink.id):null;
 const preferred=[...ranked.slice(0,2).map(r=>r.row),...(reverse?[reverse]:[])];
 const selected=[...new Map([...preferred,...stable.filter(r=>!preferred.some(x=>x.id===r.id)).slice(0,4),...ranked.map(r=>r.row)].map(r=>[r.id,r])).values()].slice(0,6).sort((a,b)=>Number(b.stage==='stable')-Number(a.stage==='stable'));
 const beliefs=new Map(list(state.beliefs).map(r=>[r.id,r])),habits=new Set(list(state.behaviorHabits).map(r=>r.id));
 return selected.map(r=>({id:r.id,category:developmentLabels[r.category],stage:developmentStages[r.stage],current:r.current,reason:r.reason,retrieval:{match:matches.get(r.id)??(reverse?.id===r.id?'memory-evidence':'stable-background'),...(reverse?.id===r.id?{memoryId:memoryLink.memoryId}:{})},meaning:r.stage==='stable'?'目前较稳定的后天倾向，仅在证据所支持的范围内补充原始人格而非固定行为指令':'正在形成的自我认识，不是稳定人格或行动要求',relatedBeliefs:list(r.beliefIds).filter(id=>beliefs.get(id)?.status==='active'),relatedHabits:list(r.habitIds).filter(id=>habits.has(id))}));
}

// Subsequent behavior checks are not a second source of maturity points.
// They test an already recorded tendency against later observed choices.
export const developmentVerificationRule='self_development_checks 可选：[{id,eventId,quote,situationQuote,kind:behavior/expression,result:consistent/inconsistent/mixed,context,reason}]。仅检查 selfDevelopment 中已经存在的倾向在后续实际情境中如何表现；没有真正相关的机会就不输出。须引用本批 observed 中角色 role 的原句；线上还须逐字引用同事件 mask 的情境原话 situationQuote。kind=behavior 只限实际发生的行为（线上是实际交流行为，不把自述做过或想做当行动），expression 是自述或意愿。context 同 self_development_ops。result 说明与当前倾向一致、相反或混合，reason 解释具体情境和实际选择，不将情境例外、沉默、对方满意程度或未表现视为人格反例；无证据省略。该检查只记录行为表现，不证明旧认知导致行为，不要求角色迎合任何倾向；对特定对象的例外或暂时调整不自动推广到其他关系及情境；有明确改变才另外提交 self_development_ops。';
export function parseDevelopmentChecks(raw,plan){
 if(plan.reviewOnly||plan.otherOnly||plan.developmentPolicy!==1)return [];
 const records=new Map(list(plan.selfDevelopment).filter(r=>r.stage!=='retired').map(r=>[r.id,r]));
 const eligible=new Set(list(plan.sourceEventIds));
 const events=new Map(list(plan.events).filter(e=>eligible.has(e.id)&&['chat','offline','offstage'].includes(e.source)&&e.fastAnalysis!=='missing').map(e=>[e.id,e]));
 const seen=new Set(),quotes=new Set(),out=[];
 for(const item of list(raw).slice(0,12)){
  const r=records.get(item?.id),e=events.get(item?.eventId),quote=clean(item?.quote,500),reason=clean(item?.reason),situation=clean(item?.situationQuote,500);
  if(!r||!e||!reason||quote.length<4||!Number.isFinite(Date.parse(r.verificationSince))||!(Date.parse(e.time)>Date.parse(r.verificationSince))||!contexts.has(item.context)||!['behavior','expression'].includes(item.kind)||!['consistent','inconsistent','mixed'].includes(item.result)||!e.observed?.some(o=>o.actor==='role'&&o.text.includes(quote)))continue;
  if(e.source==='chat'&&(situation.length<2||!e.observed.some(o=>o.actor==='mask'&&o.text.includes(situation))))continue;
  const key=r.id+'|'+e.id,qkey=r.id+'|'+norm(quote);
  if(seen.has(key)||quotes.has(qkey)||list(r.verificationUsedIds).includes(e.id)||list(r.verificationUsedQuotes).includes(norm(quote)))continue;
  const kind=e.source==='chat'&&(!['relationship','social'].includes(item.context)||['interest','goal'].includes(r.category))?'expression':item.kind;
  const context=e.source==='chat'&&kind==='behavior'?'relationship':item.context;
  const presented=list(e.presentedSelfDevelopment).some(p=>p.id===r.id&&p.current===r.current);
  seen.add(key);quotes.add(qkey);out.push({id:r.id,current:r.current,since:r.verificationSince,eventId:e.id,time:e.time,source:e.source,...(e.source==='offline'&&e.offlineSceneId?{offlineSceneId:e.offlineSceneId}:{}),quote,...(situation?{situationQuote:situation}:{}),reason,kind,context,result:item.result,presented});
 }
 return out;
}
export function developmentVerificationSummary(row){
 const checks=list(row.verification).filter(p=>p.kind==='behavior'),groups=independentDevelopmentGroups(checks);
 const results=groups.map(g=>g.every(p=>p.result==='consistent')?'consistent':g.every(p=>p.result==='inconsistent')?'inconsistent':'mixed');
 let needsReview=false,negativeRun=0,positiveRun=0;
 for(const r of results){
  negativeRun=r==='inconsistent'?negativeRun+1:0;positiveRun=r==='consistent'?positiveRun+1:0;
  if(negativeRun>=2)needsReview=true;
  if(positiveRun>=2)needsReview=false;
 }
 return {consistent:results.filter(r=>r==='consistent').length,inconsistent:results.filter(r=>r==='inconsistent').length,mixed:results.filter(r=>r==='mixed').length,expressions:list(row.verification).filter(p=>p.kind==='expression').length,provided:list(row.verification).filter(p=>p.presented).length,needsReview};
}
export function applyDevelopmentChecks(rows=[],event){
 if(!event.developmentChecks?.length)return rows;
 const next=rows.slice();
 for(const check of event.developmentChecks){
  const i=next.findIndex(r=>r.id===check.id),r=next[i];
  // A revision in the same reflection supersedes the previous tendency.
  if(!r||r.stage==='retired'||r.current!==check.current||(r.verificationSince??r.updatedAt)!==check.since)continue;
  const old=list(r.verification);
  if(old.some(p=>p.eventId===check.eventId||norm(p.quote)===norm(check.quote)))continue;
  next[i]={...r,verification:[...old,check]};
 }
 return next;
}
