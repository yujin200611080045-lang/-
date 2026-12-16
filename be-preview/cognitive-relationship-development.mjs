import {quoteEvidence,evidenceEpisodes} from './cognitive-evidence.mjs?v=1';

// Product-level qualitative anchors inspired by interpersonal relationship
// development, responsiveness, and trajectories research. Not a clinical scale,
// probability, diagnostic instrument, progression ladder, or score conversion.
export const relationshipPhases=[
 {id:'unknown',label:'尚不明确',description:'关系背景不清楚，先从后续相处中了解。'},
 {id:'initial',label:'初识',description:'刚接触，对彼此还了解不多。'},
 {id:'exploring',label:'逐渐了解',description:'开始互相认识，探索共同话题和相处方式。'},
 {id:'familiar',label:'稳定往来',description:'已经有持续交往和熟悉的互动方式。'},
 {id:'close',label:'亲近与信任',description:'能较自在地交流重要感受，有较深的相处基础。'},
 {id:'interwoven',label:'生活有交集',description:'持续参与彼此的日常、共同安排或承担实际责任。'},
];
export const relationshipDirections=[
 {id:'unknown',label:'走向尚不明确'},
 {id:'approaching',label:'正在靠近'},
 {id:'maintaining',label:'维持现有关系'},
 {id:'strained',label:'出现摩擦或不确定'},
 {id:'distancing',label:'正在拉开距离'},
 {id:'repairing',label:'正在重新靠近'},
 {id:'disconnected',label:'联系中断'},
];
export const relationshipFacets=[
 {id:'knowledge',label:'彼此了解',levels:['了解有限','了解日常','了解重要经历与价值观']},
 {id:'openness',label:'情感开放',levels:['有所保留','愿意分享感受','能表达脆弱和真实需要']},
 {id:'reliability',label:'信任与可靠',levels:['尚待验证','有守信或尊重边界的经历','有长期可靠的经历','信任受到挑战']},
 {id:'reciprocity',label:'互动与回应',levels:['互动尚少','有来有往','双方主动且能回应彼此','互动不对等']},
 {id:'sharedLife',label:'共同经历',levels:['相处经验有限','有共同活动','持续参与彼此生活','共同安排与责任']},
 {id:'commitment',label:'承诺与投入',levels:['没有明确约定','已有具体约定','持续践行承诺','承诺受到挑战']},
 {id:'romanticInterest',label:'恋爱倾向',levels:['没有恋爱倾向','产生吸引或心动','明确恋爱意愿','感受矛盾或变化']},
];
const clean=(v,max=240)=>typeof v==='string'?v.trim().slice(0,max):'';
const valid=(list,id)=>list.some(r=>r.id===id);
export function normalizeDevelopmentSeed(input){
 if(!input||!valid(relationshipPhases,input.phase)||!valid(relationshipDirections,input.direction))throw Error('请选择有效的相处起点');
 return {phase:input.phase,direction:input.direction,background:clean(input.background,500)};
}
export function developmentFromSeed(data,time,id){
 return {...data,time,eventId:id,origin:'seed',facets:{}};
}
export function developmentLabel(dev){
 const phase=relationshipPhases.find(r=>r.id===dev?.phase),direction=relationshipDirections.find(r=>r.id===dev?.direction);
 return {phase:phase?.label??'尚待了解',direction:direction?.label??'',facets:relationshipFacets.flatMap(f=>dev?.facets?.[f.id]?[{...f,...dev.facets[f.id]}]:[])};
}
export function developmentContext(dev){
 if(!dev)return null;
 const labels=developmentLabel(dev);
 return {phase:labels.phase,direction:labels.direction,background:dev.background,insight:dev.insight,facets:labels.facets.map(({label,level,note})=>({label,level,note}))};
}
export const relationshipDevelopmentRule='relationship_development 可选：{phase,direction,insight,evidence:[{actor,eventId,quote}],facets:[{id,level,note,evidence:[{actor,eventId,quote}]}]}。这不是升级阶梯，关系身份、好感数值和关系深度独立。phase 选 initial/exploring/familiar/close/interwoven；unknown 仅在确实未知时可省略。direction 选 approaching/maintaining/strained/distancing/repairing/disconnected。'+relationshipPhases.filter(x=>x.id!=='unknown').map(x=>x.id+'='+x.description).join('；')+'。'+relationshipDirections.map(x=>x.id+'='+x.label).join('；')+'。insight、note 用角色自己的第一人称、符合角色语言及实际经历。facets 的 id 和 level 只能选择以下锚点：'+relationshipFacets.map(x=>x.id+'('+x.label+'): '+x.levels.join('/')).join('；')+'。每批最多选五个有新证据的维度。未形成的新认识不要填；恋爱倾向仅在角色自己有相关感受或明确表达时记录，不把普通朋友、家人、同事的亲近自动当恋爱。承诺与好感、身份分开；不能从亲属、恋人、暧昧称呼或数值推断信任。阶段或走向改变要结合实际双方相处证据；进入或离开 familiar/close/interwoven 的阶段变化必须有跨独立情境的证据；一次冲突优先改变走向，不抹去已有了解。引用本批 events 以及 relationshipEvidence 中逐字原文，至少一个本批新证据；稳定阶段需前后不同相处情境及双方表达。单次心声、玩笑、沉默、久未联系或热烈表达不能证明阶段改变。新的重大转折可以改变方向（如冲突、修复、明确断联），不强制改变关系深度。能保持现状，不要为了记录而推动关系。';
export function parseRelationshipDevelopment(value,plan){
 if(!value||plan.reviewOnly||plan.otherOnly)return null;
 const current=new Set(plan.sourceEventIds??[]),all=[...(plan.relationshipEvidence??[]),...(plan.events??[])].filter(e=>['chat','offline'].includes(e.source));
 const events=new Map(all.map(e=>[e.id,e]));
 const prior=plan.prior?.relationshipSnapshot?.development??{},proofs=raw=>quoteEvidence(raw,events).filter(p=>['role','mask'].includes(p.actor));
 const hasNew=items=>items.some(p=>current.has(p.eventId));
 const both=items=>items.some(p=>p.actor==='role')&&items.some(p=>p.actor==='mask');
 const evidence=proofs(value.evidence),insight=clean(value.insight);
 let phase=null,direction=null;
 if(insight&&hasNew(evidence)&&both(evidence)){
  if(valid(relationshipPhases,value.phase)&&value.phase!=='unknown'&&value.phase!==prior.phase){
   const stable=['familiar','close','interwoven'].includes(value.phase)||['familiar','close','interwoven'].includes(prior.phase);
   // Lasting depth cannot be established by a single exchange, even if intimate.
   if(!stable||evidenceEpisodes(evidence)>=2)phase=value.phase;
  }
  if(valid(relationshipDirections,value.direction)&&value.direction!=='unknown'&&value.direction!==prior.direction)direction=value.direction;
 }
 const facets=[];const seen=new Set();
 for(const f of Array.isArray(value.facets)?value.facets.slice(0,5):[]){
  const definition=relationshipFacets.find(x=>x.id===f?.id),note=clean(f?.note),p=proofs(f?.evidence);
  if(!definition||seen.has(f.id)||!definition.levels.includes(f.level)||!note||!hasNew(p))continue;
  if(prior.facets?.[f.id]?.level===f.level&&prior.facets?.[f.id]?.note===note)continue;
  // Interpersonal conclusions require both participants; sustained reliability,
  // reciprocity and shared life also require separated occurrences.
  const strong=['有长期可靠的经历','双方主动且能回应彼此','持续参与彼此生活','共同安排与责任','持续践行承诺'].includes(f.level);
  if(['reliability','reciprocity','sharedLife','commitment'].includes(f.id)&&!both(p))continue;
  if(strong&&evidenceEpisodes(p)<2)continue;
  if(f.id==='romanticInterest'&&!p.some(x=>x.actor==='role'))continue;
  seen.add(f.id);facets.push({id:f.id,level:f.level,note,evidence:p,time:p.map(x=>x.time).sort().at(-1)});
 }
 if(!phase&&!direction&&!facets.length)return null;
 return {phase,direction,insight:phase||direction?insight:null,evidence:phase||direction?evidence:[],time:(phase||direction?evidence:facets.flatMap(f=>f.evidence)).map(p=>p.time).sort().at(-1),facets};
}
export function evolveRelationshipDevelopment(previous,change,eventId){
 const old=previous??{phase:'unknown',direction:'unknown',facets:{}},next={...old,facets:{...old.facets}};
 if((change.phase||change.direction)&&(!old.time||Date.parse(change.time)>=Date.parse(old.time))){
  Object.assign(next,{phase:change.phase??old.phase,direction:change.direction??old.direction,insight:change.insight,evidence:change.evidence,time:change.time,eventId,origin:'reflection'});
 }
 for(const f of change.facets){
  const past=next.facets[f.id];
  if(!past?.time||Date.parse(f.time)>=Date.parse(past.time))next.facets[f.id]={...f,eventId};
 }
 return next;
}
