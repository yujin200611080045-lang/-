import {networkView,mergeRoleSocialNetwork} from './cognitive-social-network.mjs?v=5';
import {mountRelationshipNetwork} from './cognitive-network-view.mjs?v=5';
import {mountRelationshipGrowth} from './relationship-growth.mjs?v=1';
import {archiveVoiceKey,archiveVoiceText,archiveVoiceEntries} from './cognitive-archive-voice.mjs?v=1';
import {archiveChronology,archiveFormatter,groupArchiveRows,socialArchiveGroups,growthRecords,peerRecords,linkedSocialPeerGroups,mergeExperienceRows} from './cognitive-archive-view.mjs?v=4';
import {eventMemoryCandidates} from './cognitive-memory.mjs?v=20';
import {lifeContext} from './cognitive-life.mjs?v=11';
import {otherCategories} from './cognitive-other.mjs?v=6';
import {editableCollections,correctionHistory} from './cognitive-editor.mjs?v=4';
import {buildPersonaIndex,personaApplicability,personaSituationEvidence} from './cognitive-persona-index.mjs?v=7';
import {CognitiveCore} from './cognitive-core.mjs?v=228';
import {experienceLabel} from './phone-offline.mjs?v=76';
import {eventExperienceSource,experienceSourceKey} from './cognitive-experience-source.mjs?v=3';
import {developmentLabels,developmentStages,developmentNeedsReview,developmentVerificationSummary} from './cognitive-self-development.mjs?v=4';

const modules=[
 ['personality','人格','◈'],['memory','记忆','◇'],['emotion','情绪','∿'],['relationships','关系','∞'],['other','他人认知','◉'],
 ['life','个人生活','☼'],['motivation','动机','↗'],['self','自我认知','◎'],['subconscious','潜在认知','◐'],['corrections','修订历史','↺'],['log','认知日志','≡'],
];
const titles={fast:'快速认知',consolidate:'经历整合候选',reflect:'深层反思候选'};
const kinds={fact:'已确认事实',subjective:'角色主观认知',inference:'推测',unknown:'未知'};
const stateLabels={selfDevelopment:'人格演化',personalLife:"个人生活",memoryRecall:'记忆调用',personality:'人格',emotion:'情绪',mood:'心境',relationships:'关系',motivation:'动机',self:'自我认知',
 otherProfile:'他人认知',behaviorHabits:'行为习惯演化',motivationIntentions:'动机意图与结果',memory:'记忆',unresolved:'未解决事件',subconscious:'潜在认知'};
const date=value=>value?new Date(value).toLocaleString('zh-CN'):'尚未形成';
const empty='尚未形成';
function node(tag,value,className){
 const el=document.createElement(tag);
 if(value)el.textContent=value;
 if(className)el.className=className;
 return el;
}
function button(value,fn){
 const el=node('button',value);el.type='button';el.onclick=fn;return el;
}
function picker(label,rows,value,fn){
 const wrap=node('label',label),select=node('select');
 for(const row of rows)select.add(new Option(row.name,row.id,false,row.id===value));
 select.onchange=()=>fn(select.value);
 wrap.append(select);return wrap;
}
function block(label,content){
 const section=node('section',null,'beCogCard');
 section.append(node('h3',label),...(typeof content==='string'?[node('p',content)]:content));
 return section;
}
function entries(rows,format){
 return rows.length?rows.slice().reverse().map(format):[node('p',empty)];
}
function evidence(row){
 return node('small',[kinds[row.kind],row.basis?'依据：'+row.basis:'',row.evidence?.length?'资料 '+row.evidence.map(e=>typeof e==='string'?e:e.eventId??'未知').join(' · '):'',
  row.eventId?'事件 '+row.eventId:''].filter(Boolean).join(' · '));
}
function detail(row,summary){
 const item=node('article',null,'beCogEntry');
 item.append(node('strong',row.text),evidence(row));
 if(summary)item.append(node('p',summary));
 return item;
}
function axes(rows){
 return entries(rows,row=>{
  const item=node('article',null,'beCogEntry');
  item.append(node('strong',row.label+' · '+(row.value==null?'数值未知':(row.value>0?'+':'')+row.value)),
   node('p',row.text),evidence({...row,basis:row.reason??row.basis}));
  return item;
 });
}
function rawDetails(label,value){
 const item=node('details',null,'beCogEntry');
 const pre=node('pre',typeof value==='string'?value:JSON.stringify(value,null,2),'beCogRaw');
 item.append(node('summary',label),pre);
 return item;
}
const readable=value=>value==null?'未知':typeof value==='object'?JSON.stringify(value):String(value);

const moduleCollections={personality:['personality','habits'],memory:['memory'],relationships:['relationshipProfile'],other:['otherProfile'],self:['self','beliefs'],subconscious:['subconscious']};
function humanEntry(value,meta='',original=''){
 const item=node('article',null,'beCogReadingEntry');
 item.append(node('p',value||empty));
 if(meta)item.append(node('small',meta));
 if(original){const more=node('details');more.append(node('summary','查看原始记录'),node('p',original));item.append(more)}
 return item;
}
function archiveList(label,rows,formatter,{searchable=false,emptyText=empty}={}){
 const list=node('div',null,'beCogArchiveList'),wrap=block(label,[]),count=node('small'),more=button('加载更多',()=>{limit+=30;render()});
 wrap.classList.add('beCogArchivePanel');more.className='beCogArchiveMore';let limit=30; if(!rows.length&&emptyText===empty)wrap.emptyCategory=label;
 const search=node('input');search.type='search';search.placeholder='搜索记录';search.setAttribute('aria-label','搜索'+label);
 function render(){
  const q=(search.value??'').trim().toLowerCase(),matching=rows.filter(r=>!q||[r.text,r.title,r.meta,r.original,formatter.full(r.time)].join(' ').toLowerCase().includes(q));
  const {groups,total}=groupArchiveRows(matching,formatter,limit);count.textContent=total+' 条记录';
  list.replaceChildren(...(groups.length?groups.map(g=>{const day=node('section',null,'beCogArchiveDay');day.append(node('h4',g.day));for(const r of g.rows){
   const meta=[r.meta,r.occurredFrom&&r.occurredFrom!==r.occurredAt?'经历范围 '+formatter.full(r.occurredFrom)+' — '+formatter.full(r.occurredAt):'',r.occurredAt&&r.recorded&&r.recorded!==r.occurredAt?'整理于 '+formatter.full(r.recorded):'',r.corrected?'修订于 '+formatter.full(r.corrected):''].filter(Boolean).join(' · ');
   const entry=humanEntry(r.text,meta.includes('待确认')?'此认识尚待确认':r.meta?.startsWith('对方原话')?'对方原话':'',r.original);if(r.time)entry.prepend(node('div',(r.occurredAt?'经历 ':r.timeLabel??'记录 ')+formatter.hour(r.time),'beCogArchiveTime'));
   const extras=[r.title?'主题：'+r.title:'',meta,typeof r.value==='number'?'状态数值：'+r.value:'',...(r.details??[])].filter(Boolean);
   if(extras.length){const details=node('details');details.append(node('summary','细节与来源'),...extras.map(t=>node('p',t)));entry.append(details)}
   day.append(entry);
  }return day}):[(() => {const state=node('div',null,'beCogEmpty');state.append(node('span','◇','beCogEmptyMark'),node('p',rows.length?'没有符合条件的记录':emptyText));return state})()]));more.hidden=total<=limit;
 }
 search.oninput=()=>{limit=30;render()};
 if(rows.length&&(searchable||rows.length>30)){const tools=node('div',null,'beCogArchiveTools');tools.append(search,count);wrap.append(tools)}
 wrap.append(list,more);render();return wrap;
}
function personaIndexPanel(role,books,formatter,view){
 const index=buildPersonaIndex({persona:role.prompt,language:role.languageExamples,books});
 const titles=new Map(index.sources.map(source=>[source.id,source.title]));
 const labels={description:'原设描述',stable:'原设人格与习惯',conditional:'带适用条件',temporary:'原设中的暂时状态',example:'示例'};
 const situation=personaSituationEvidence(view,new Date().toISOString());
 const rows=index.entries.map(row=>{
  const status=personaApplicability(row,situation);
  const note=status?.status==='met'?(status.origins.includes('activity')?'符合已有原话支持的情境':status.origins.includes('seed')?'符合设定的起始关系':'符合有原话依据的当前关系'):
   status?.status==='not-established'?'现有依据与该条件不同':status?.status==='duration-not-established'?'现有记录尚不能证明达到原设时长':status?'适用条件待核对':'';
  return {
   text:row.text,
   title:[titles.get(row.sourceId),...row.headings].join(' / '),
   meta:[labels[row.kind],note,'原文第 '+row.line+' 行',...row.conditions.filter(condition=>condition!==row.text)].filter(Boolean).join(' · '),
   details:status?[
    ...(status.knownSince?['本分支可核对的持续记录起点 · '+formatter.full(status.knownSince)]:[]),
    ...(status.proofs??[]).map(proof=>(proof.actor==='role'?'角色原话':'对方原话')+' · '+formatter.full(proof.time)+' · '+proof.quote),
   ]:undefined,
  };
 });
 const panel=archiveList('人物资料索引',rows,formatter,{searchable:true,emptyText:'保存人设后可查看原文索引。'});
 if(index.sources.length){
  const originals=node('details',null,'beCogWaiting');
  originals.append(node('summary','查看完整原文'));
  for(const source of index.sources){
   const quote=node('p',source.text);
   quote.style.whiteSpace='pre-wrap';
   originals.append(node('h4',source.title),quote);
  }
  panel.append(originals);
 }
 return panel;
}
const voiceText=(view,type,id,text)=>archiveVoiceText(view?.archiveVoice,archiveVoiceKey(type,id,text),text);
const voiceOriginal=(view,type,id,text)=>voiceText(view,type,id,text)!==text?text:'';
const memorySourceLabels={chat:'线上交流',offline:'线下相处',offstage:'此间 · 个人生活',inspectphone:'查手机',reflection:'经历整合',homestead:'家园'};
function archiveMemoryRows(records,summaries,timing,view){
 const events=new Map((view.events??[]).map(e=>[e.id,e]));
 return [...records.filter(r=>r.collection==='memory').map(r=>{
  const row=r.row,sourceIds=[...new Set([row.eventId,...(row.sourceIds??[])].filter(Boolean))],sources=[...new Set(sourceIds.map(id=>memorySourceLabels[events.get(id)?.source]).filter(Boolean))];
  const source=sources.filter(x=>x!=='经历整合').join(' / ')||memorySourceLabels[row.source]||sources.join(' / ');
  const details=[row.basis?'依据：'+row.basis:'',row.person?'涉及人物：'+row.person:'',row.quote?'原话：'+row.quote:'',row.memoryMeta?.subjectiveFeeling?'当时感受：'+row.memoryMeta.subjectiveFeeling:'',row.memoryMeta?.whyRemembered?'记住的原因：'+row.memoryMeta.whyRemembered:'',row.memoryMeta?.emotionTags?.length?'情绪：'+row.memoryMeta.emotionTags.join('、'):'',row.consolidatedInto?.length?'此原始经历已被整合，仍保留可查。':''].filter(Boolean);
  return {text:r.correction?r.text:voiceText(view,'record',r.key,r.text),rawText:r.original??row.text,sourceIds,meta:[source,r.correction?'玩家修订':kinds[row.kind],row.consolidatedInto?.length?'原始经历 · 已整合':'经历记忆'].filter(Boolean).join(' · '),original:r.correction?r.original:voiceOriginal(view,'record',r.key,r.text),details,...timing(row,{experience:true,correction:r.correction})};
 }),...summaries.map(r=>({text:voiceText(view,'summary',r.id,r.text),rawText:r.text,sourceIds:r.sourceIds??[],original:voiceOriginal(view,'summary',r.id,r.text),meta:[r.pinned?'已置顶':'','长期记忆摘要',r.basis].filter(Boolean).join(' · '),...timing(r,{experience:true})}))];
}
function allMemoryRows(records,summaries,view,lifeArchive){
 const timing=archiveChronology(view),now=Date.now(),invalid=new Set((view.history??[]).filter(r=>r.invalidated||r.discarded||r.applied===false).map(r=>r.eventId));
 for(const e of view.events??[])if(e.audit?.commit==='skipped')invalid.add(e.id);
 const life=view.state.personalLife??{},people=new Map((life.social?.people??[]).map(p=>[p.id,p]));
 // The replayed archive supplies older records; the saved state covers legacy
 // records that predate the replayable event log. IDs are scoped to this role.
 const stored=[...(life.events??[]),...(life.social?.encounters??[]).map(r=>({...r,kind:'social',name:people.get(r.personId)?.name}))];
 const unique=new Map();
 for(const row of [...stored,...lifeArchive])if(row?.id&&row.text&&Number.isFinite(Date.parse(row.time))&&Date.parse(row.time)<=now&&!invalid.has(row.sourceEventId))unique.set(row.id,row);
 const lifeRows=[...unique.values()].map(r=>({
  id:r.id,text:r.text,sourceIds:r.sourceEventId?[r.sourceEventId]:[],meta:({personal:'个人生活经历',social:'社交经历','activity-started':'个人生活 · 已开始的活动','activity-completed':'个人生活 · 已完成的活动','plan-completed':'个人生活 · 已完成的计划'})[r.kind]??'个人生活经历',
  details:[r.name?'涉及人物：'+r.name:'',r.impression?'当时的认识：'+r.impression:''].filter(Boolean),
  ...timing({...r,occurredAt:r.time},{experience:true})
 }));
 return mergeExperienceRows(archiveMemoryRows(records,summaries,timing,view),lifeRows);
}
function readingRows(records,view){
 const timing=archiveChronology(view);
 return records.map(r=>{
  const row=r.row,details=[row.basis?'依据：'+row.basis:'',...(row.evidence??[]).flatMap(e=>typeof e==='object'&&e?.quote?['原话：'+e.quote]:[]),...(row.revisions??[]).map(v=>'此前的认识：'+v.text)].filter(Boolean);
  const kind=({reported:'对方自述',observed:'可观察表达',inferred:'暂时推测'})[row.kind]??kinds[row.kind];
  return {text:r.correction?r.text:voiceText(view,'record',r.key,r.text),title:row.topic??'',meta:[r.collection==='memory'?'经历记忆':'',r.correction?'玩家修订':'',kind,row.status==='contested'?'待确认':''].filter(Boolean).join(' · '),original:r.correction?r.original:voiceOriginal(view,'record',r.key,r.text),details,...timing(row,{experience:r.collection==='memory',correction:r.correction})};
 });
}
function selfArchive(view,role,records){
 const state=view.state,timing=archiveChronology(view),formatter=archiveFormatter(role.timeZone);
 const growth=growthRecords(records,view.initialization);
 const rows=[...(state.selfDevelopment??[]).map(r=>({text:r.current,title:r.topic,meta:[developmentLabels[r.category],developmentStages[r.stage],developmentNeedsReview(r,state)?'当前倾向待重新评估':''].filter(Boolean).join(' · '),details:[r.before?'此前倾向（角色整理）：'+r.before:'',r.reason?'变化的意义：'+r.reason:'',...(r.evidence??[]).map(p=>'经历依据：'+formatter.full(p.time)+' · '+p.quote),...(r.counterEvidence??[]).map(p=>'反向依据：'+formatter.full(p.time)+' · '+p.quote),...((r.verification??[]).length?[(()=>{const s=developmentVerificationSummary(r);return '后续行为：'+s.consistent+' 次一致、'+s.inconsistent+' 次相反、'+s.mixed+' 次混合；另有 '+s.expressions+' 条自述（按独立情境统计）'})()]:[]),...(r.verification??[]).slice(-12).map(v=>'后续检验 · '+formatter.full(v.time)+' · '+({consistent:'一致',inconsistent:'相反',mixed:'混合'})[v.result]+' · '+(v.kind==='behavior'?'实际表现':'自述')+'：'+v.quote+'（'+v.reason+'）'+(v.presented?' · 当轮认知资料中已提供此倾向':'')),...(r.revisions??[]).map(v=>'曾经：'+v.current+' · '+(developmentStages[v.stage]??v.stage))].filter(Boolean),...timing(r)})),...readingRows(growth,view).map((r,i)=>({...r,meta:[({personality:'人格演化',habits:'认知与习惯变化',self:'自我认识',beliefs:'经验信念'})[growth[i].collection],r.meta].filter(Boolean).join(' · ')})),
  ...(state.selfReviews??[]).filter(r=>['learning','conflict'].includes(r.assessment)&&r.insight).map(r=>({text:voiceText(view,'review',r.eventId,r.insight),original:voiceOriginal(view,'review',r.eventId,r.insight),meta:'自我反思',details:r.nextAction?['接下来：'+r.nextAction]:[],...timing(r)})),
  ...(state.behaviorHabits??[]).filter(r=>r.episodes>=3&&r.trigger).map(r=>({text:r.trigger,meta:'行为习惯演化 · 多次经历形成',details:[...(r.strategies??[]).map(s=>'已记录的应对方式：'+s.label),r.nextAdjustment?'后续调整：'+r.nextAdjustment:'',...(r.attempts??[]).slice(-3).flatMap(a=>[a.userQuote?'交流原话：'+a.userQuote:'',a.roleQuote?'角色原话：'+a.roleQuote:''])].filter(Boolean),...timing(r)}))];
 return archiveList('我的成长与变化',rows,formatter,{searchable:true,emptyText:'有经历支持的新想法、习惯和信念会留在这里。'});
}
function relationshipOverview(view,role,mask){
 const r=CognitiveCore.relationshipSummary(view.state),initialSetting=role.initialRelationships?.[mask.id]?.trim(),confirmed=r.confirmed?.origin==='seed'?null:r.confirmed,formatter=archiveFormatter(role.timeZone),wrap=block('我与 '+mask.name+' · 现在',[]);
 wrap.classList.add('beCogRelationshipOverview');
 const header=node('div',null,'beCogRelationshipStage');
 header.append(node('small','当前关系身份'),node('strong',confirmed?.stage||(initialSetting?'按角色卡设定起步':'尚未确认')));
 if(confirmed)header.append(node('small',confirmed.origin==='seed'?'起始设定':confirmed.origin==='turn'?'双方本轮确认':'双方表达 · '+formatter.full(confirmed.time)));
 if(initialSetting)header.append(node('p',initialSetting),node('small','角色卡 · 起始关系'));
 if(r.development?.phase&&r.development.phase!=='unknown')header.append(node('small','相处深度 · '+r.developmentView.phase+(r.development?.direction&&r.development.direction!=='unknown'?' · '+r.developmentView.direction:'')));else header.append(node('small','相处深度尚未评估，不代表关系身份未确认'));
 if(r.development?.origin==='seed')header.append(node('small','起始相处设定'));
 else if(r.development?.time)header.append(node('small','根据相处经历整理 · '+formatter.full(r.development.time)));
 wrap.append(header);
 if(r.development?.insight)wrap.append(node('p',r.development.insight));
 if(r.development?.background&&r.development.origin==='seed')wrap.append(node('small','已有经历'),node('p',r.development.background));
 if(r.perceivedStage)wrap.append(node('small','我最近对这段关系的想法'),node('p',r.perceivedStage));
 if(r.feeling){wrap.append(node('p',r.feeling,'beCogRelationshipFeeling'));wrap.append(node('small',(r.feelingOrigin==='seed'?'起始感受 · 玩家设定':'感受记录')+(r.feelingTime?' · '+formatter.full(r.feelingTime):'')))}
 else if(!view.initialization&&!view.peerBaseline){wrap.append(node('p','尚未提取初始认知，不代表角色没有感情。'));}
 else {wrap.append(node('p','尚无独立的当前感受记录，请参考下方初始认知。'));const recent=(view.state.relationships??[]).filter(a=>a.eventId!==view.relationshipSeed?.id&&a.reason).at(-1);if(recent)wrap.append(node('small','最近的已有关系记录'),node('p',voiceText(view,'relationship',recent.eventId+':'+recent.label,recent.reason)))}
 if(view.peerBaseline){
  wrap.append(node('small','补提的初始感受 · '+date(view.peerBaseline.time)),...CognitiveCore.initialPeerRows(view.peerBaseline).map(row=>node('p',row.text)));
 }
 if(view.initialization){
  const baseline=view.initialization.data??{},section=node('div',null,'beCogRelationshipQualities');section.append(node('h3','初始认知 · 人设与已有经历'),node('small','独立于当前关系身份；数值为模拟估计，不代表双方确认。'));
  let count=0;
  for(const [key,label] of [['relationshipProfile','主观感受'],['relationships','关系维度'],['emotion','初始情绪'],['mood','初始心境'],['motivation','初始动机'],['self','自我认知'],['memory','已有经历']]){
   const rows=(baseline[key]??[]).filter(r=>r.kind!=='unknown'&&r.evidence?.length&&r.evidence.every(id=>view.initialization.sources.some(source=>source.id===id&&!source.invalidated)));
   if(!rows.length)continue;count+=rows.length;section.append(node('small',label));for(const row of rows)section.append(node('p',(row.label&&Number.isFinite(row.value)?row.label+' · '+row.value+'　':'')+row.text));
  }
  if(!count&&!view.peerBaseline)section.append(node('p','资料中尚无可确认的初始情感条目。'));
  wrap.append(section);
 }
 const confirmation=node('div',null,'beCogRelationshipConfirmed');
 if(confirmed?.evidence?.length){const details=node('details');details.append(node('summary','确认依据'),...confirmed.evidence.map(e=>node('p',(e.actor==='role'?role.name:mask.name)+'：“'+e.quote+'”')));confirmation.append(details)}
 if(confirmed?.evidence?.length)wrap.append(confirmation);
 const facets=r.developmentView.facets;
 if(facets.length){
  const section=node('div',null,'beCogRelationshipQualities');section.append(node('h3','相处中的变化'));
  for(const f of facets){
   const item=node('article',null,'beCogRelationshipQuality');item.append(node('small',f.label),node('strong',f.level),node('p',f.note));
   if(f.evidence?.length){const d=node('details');d.append(node('summary','形成依据'),...f.evidence.map(e=>node('p',formatter.full(e.time)+' · '+(e.actor==='role'?role.name:mask.name)+'：“'+e.quote+'”')));item.append(d)}
   section.append(item);
  }wrap.append(section);
 }
 if(r.development?.evidence?.length){const d=node('details');d.append(node('summary','关系阶段形成依据'),...r.development.evidence.map(e=>node('p',formatter.full(e.time)+' · '+(e.actor==='role'?role.name:mask.name)+'：“'+e.quote+'”')));wrap.append(d)}
 if(r.stageTime)wrap.append(node('small','主观想法更新 · '+formatter.full(r.stageTime)));
 return wrap;
}
function peerArchiveRows(view,role,records,summaries){
 const timing=archiveChronology(view),state=view.state,activeIds=new Set(view.history.filter(h=>!h.invalidated&&!h.discarded&&h.applied!==false).map(h=>h.eventId));
 const rows=[...readingRows(peerRecords(records,view.initialization),view),
  ...(view.events??[]).filter(e=>activeIds.has(e.id)&&e.relationshipDevelopment?.insight).map(e=>{const d=e.relationshipDevelopment;return {text:d.insight,time:d.time??e.time,meta:'关系转折',title:[CognitiveCore.relationshipPhases.find(p=>p.id===d.phase)?.label,CognitiveCore.relationshipDirections.find(p=>p.id===d.direction)?.label].filter(Boolean).join(' · '),details:(d.evidence??[]).map(p=>'原话：'+p.quote)}}),
  ...(view.events??[]).filter(e=>activeIds.has(e.id)).flatMap(e=>(e.relationshipSnapshot?.perceivedStage||e.relationshipStage||e.relationshipSnapshot?.confirmed)?[{text:e.relationshipSnapshot?.feeling||e.relationshipFeeling||e.relationshipSnapshot?.perceivedStage||e.relationshipStage||'双方确认了关系身份：'+e.relationshipSnapshot.confirmed.stage,meta:e.relationshipSnapshot?.confirmed?'关系确认':'我对关系的认识',title:e.relationshipSnapshot?.perceivedStage||e.relationshipStage||e.relationshipSnapshot?.confirmed?.stage,time:e.relationshipSnapshot?.time??e.time,...(e.relationshipSnapshot?.confirmed?{details:['双方确认：'+e.relationshipSnapshot.confirmed.stage]}:{})}]:[]),
  ...(state.explicitSignals??[]).map(r=>({text:'“'+r.quote+'”',meta:'对方原话 · '+(({relationship:'关系表达',boundary:'边界',preference:'偏好',uncertainty:'待确认'})[r.kind]??''),...timing(r)})),
  ...(state.relationships??[]).filter(r=>r.eventId!==view.relationshipSeed?.id&&(r.eventId!==view.initialization?.id||!view.initialization?.id)).filter(r=>r.reason||r.text).map(r=>({text:voiceText(view,'relationship',r.eventId+':'+r.label,r.reason??r.text),original:voiceOriginal(view,'relationship',r.eventId+':'+r.label,r.reason??r.text),meta:'关系变化 · '+r.label,value:r.value,...timing(r)})),
  ...archiveMemoryRows([],summaries,timing,view)];
 return rows;
}
function peerArchive(view,role,mask,records,summaries){
 return archiveList('我与 '+mask.name,peerArchiveRows(view,role,records,summaries),archiveFormatter(role.timeZone),{searchable:true,emptyText:'尚未形成有依据的相处记录。'});
}
function linkedPeerArchive(row,role){
 const rows=[...(row.otherProfile??[]).filter(r=>r.status!=='resolved').map(r=>({title:r.topic,text:r.text,meta:({reported:'对方自述',observed:'可观察表达',inferred:'暂时推测'})[r.kind],time:r.updatedAt??r.createdAt,details:[...(r.evidence??[]).map(e=>'原话：'+e.quote),...(r.revisions??[]).map(v=>'此前的认识：'+v.text)]})),
  ...(row.memories??[]).map(r=>({text:r.text,time:r.time,meta:'经历记忆',details:r.quote?['原话：'+r.quote]:[]})),
  ...(row.events??[]).flatMap(e=>(e.changes??[]).map(c=>({text:c.reason,meta:'关系变化 · '+(c.axis==='trust'?'信任':'好感'),time:e.time,details:c.quote?['原话：'+c.quote]:[]})))];
 return archiveList('我与 '+(row.peerName||'交谈对象'),rows,archiveFormatter(role.timeZone),{searchable:true});
}
function linkedPersonArchive(group,role){
 const root=node('section');root.append(node('h2',group.peerName||'交谈对象'),node('p','同一联机身份 · '+group.rooms.length+' 个会话。各会话的原始依据与关系认知独立保留，不跨会话发送给模型。'));
 for(const [index,entry] of group.rooms.entries()){
  const room=node('section');room.append(node('h3','会话 '+(index+1)),node('small','会话编号：'+(entry.row.roomId??'未记录')),linkedPeerArchive(entry.row,role));root.append(room);
 }
 return root;
}
// Use the original prompt projection, not today's edited memory content.
export function memoryFeedbackRows(view){
 const live=new Set((view.history??[]).filter(r=>!r.invalidated&&!r.discarded&&r.applied!==false).map(r=>r.eventId));
 const labels={understanding:'理解',feeling:'感受',choice:'选择',expression:'表达'};
 const out=[];
 for(let i=(view.events??[]).length-1;i>=0&&out.length<12;i--){
  const e=view.events[i];
  if(e.source!=='chat'||!live.has(e.id)||e.audit?.commit==='skipped'||e.audit?.replay)continue;
  const memory=e.audit?.context?.memory??[];
  if(!memory.length&&!e.memorySelection?.length)continue;
  const selected=new Map((e.memorySelection??[]).map(r=>[r.id,r]));
  const verified=memory.filter(r=>selected.get(r.id)?.mode==='same-call-evidenced');
  const details=memory.map(r=>{
   const use=selected.get(r.id),description=r.text||r.textRef||'旧记录';
   return (use?.mode==='same-call-evidenced'?'有对应原句的自述':use?'旧式/未核验报告':'仅提供，未报告使用')+'：'+description+
    (use?.mode==='same-call-evidenced'?'\n影响 '+(labels[use.effect]??use.effect)+' · '+use.reason+'\n'+(use.channel==='innerVoice'?'心声':'回复')+'原句：“'+use.quote+'”':'');
  });
  out.push({text:verified.length?'角色报告了 '+verified.length+' 条记忆的影响':'没有可核验的使用报告',time:e.time,meta:'提供 '+memory.length+' 条 · 原句匹配 '+verified.length+' 条 · 模型自述，非因果证明',details});
 }
 return out;
}
function displaySections(module,view,role,mask,records,summaries,lifeArchive=[]){
 const state=view.state,timing=archiveChronology(view),formatter=archiveFormatter(role.timeZone);
 const from=(collection,filter=()=>true)=>records.filter(r=>r.collection===collection&&filter(r.row)).map(r=>({text:r.text,meta:[r.correction?'玩家修订':({reported:'对方自述',observed:'可观察表达',inferred:'暂时推测'})[r.row.kind]??kinds[r.row.kind],r.row.topic,r.row.status==='contested'?'待确认':''].filter(Boolean).join(' · '),original:r.correction?r.original:'',...timing(r.row,{correction:r.correction})}));
 const show=(label,rows,options)=>archiveList(label,rows,formatter,options);
 const numbers=(label,rows)=>show(label,rows.map(r=>({text:r.label,meta:r.reason??r.text??'',value:r.value,...timing(r),timeLabel:'更新 '})));
 const entry=(r,value,meta='',opts={})=>({text:value,meta,...timing(r,opts)});
 if(module==='timeline'){
  const live=new Set(view.history.filter(r=>!r.invalidated&&!r.discarded&&r.applied!==false).map(r=>r.eventId));
  const rows=view.events.filter(e=>live.has(e.id)&&e.audit?.commit!=='skipped').flatMap(e=>{
   const source=({chat:'线上交流',offline:'线下相处',reflection:'认知反思',homestead:'家园'})[e.source]??e.source;
   return [e.understanding?entry(e,e.understanding,source):null,...eventMemoryCandidates(e).map(r=>entry({...r,eventId:e.id,time:e.time},r.text,'经历记忆 · '+source,{experience:true})),e.selfReview?.insight?entry(e,e.selfReview.insight,'自我反思'):null,...(e.otherOps??[]).filter(r=>['create','revise'].includes(r.action)&&r.text).map(r=>entry(e,r.text,'他人认知 · '+(r.topic??''))),...(e.beliefOps??[]).filter(r=>['create','revise'].includes(r.action)&&r.text).map(r=>entry(e,r.text,'经验信念'))].filter(Boolean);
  });
  return [show('全部认知记录',rows,{searchable:true})];
 }
 if(module==='memory')return [show('记忆档案',allMemoryRows(records,summaries,view,lifeArchive),{searchable:true,emptyText:'尚未保存有效经历记忆。'})];
 if(module==='emotion')return [numbers('即时情绪',state.emotion),numbers('持续心境',state.mood),block('身体状态',typeof state.body==='string'?state.body:state.body?.text??empty)];
 if(module==='relationships')return [show('对 '+mask.name+' 的关系认知',from('relationshipProfile')),numbers('关系状态',state.relationships),show('对方明确表达',(state.explicitSignals??[]).map(r=>entry(r,r.quote,({relationship:'关系身份',boundary:'边界',preference:'偏好',uncertainty:'待确认'})[r.kind])))];
 if(module==='other')return Object.entries(otherCategories).map(([key,label])=>show(label,from('otherProfile',r=>r.category===key)));
 if(module==='life'){
  const life=lifeContext(state.personalLife,new Date().toISOString(),{full:true}),labels={active:'进行中',paused:'暂停',completed:'已完成',cancelled:'已取消',planned:'计划中'};
  const status=r=>r.timing==='awaiting-confirmation'?'待确认':labels[r.status];return [show('最近活动',life.activity?[entry(life.activity,[status(life.activity),life.activity.name].filter(Boolean).join(' · '))]:[]),show('个人计划',(life.plans??[]).map(r=>entry(r,[status(r),r.text].filter(Boolean).join(' · ')))),show('个人经历',(life.events??[]).map(r=>entry(r,r.text,'个人经历',{experience:true}))),show('身体感受',life.body?[entry(life.body,life.body.text)]:[])];
 }
 if(module==='motivation')return [numbers('需求与动机',state.motivation),show('行为意图与结果',(state.motivationIntentions??[]).map(r=>entry(r,r.intention,({pending:'等待结果',deferred:'暂缓',satisfied:'已满足',blocked:'未实现'})[r.status])))];
 if(module==='self')return [show('自我认知',from('self')),show('经验形成的信念',from('beliefs')),show('行为习惯演化',(state.behaviorHabits??[]).map(r=>entry(r,r.trigger,(r.strategies??[]).map(s=>s.label).join(' · ')))),show('自我反思',(state.selfReviews??[]).map(r=>entry(r,r.insight,'反思')) )];
 if(module==='subconscious')return [show('潜在认知',from('subconscious')),show('已转化或放下的认知',(state.subconscious??[]).filter(r=>['converted','retired'].includes(r.status)||r.converted).map(r=>entry(r,r.text,r.status==='retired'?'已放下':'已转化')))];
 return [];
}

export function mountCognitiveHub(root,{roles,masks,selected,scopeFor,read,readSettings=()=>undefined,readExperiences=()=>[],legacy,toggle,configure,initialize,pending,recompute,recomputeError,exportExperiment,reflect,reflectionPlan,reflectionStatus,initializeRoleFoundation,supplementPeer,foundationWorldBookCount=()=>0,reviseRecord,editMemory,openSocial,readMemoryVersion=()=>null,readSocial=()=>null,previewArchiveVoice,saveArchiveVoice,clearArchiveVoice,readClock,readMaskId,avatarFor=()=>null,onRoleView=()=>{}}){
 const locked=typeof readMaskId==='function';
 const avatar=(person,cls='beCogAvatar')=>{const a=node('span',null,cls),src=avatarFor(person);if(src){const img=node('img');img.src=src;img.alt='';img.loading='lazy';a.append(img)}else a.textContent=(person?.name||'？').slice(0,1);return a};
 function chooseRole(id){Object.assign(selected,{roleId:id,module:'now',layer:'display',peer:null});paint();root.scrollTo?.({top:0,behavior:'instant'})}
 function syncMask(){if(!locked)return false;const id=readMaskId();if(selected.maskId===id)return false;selected.maskId=id;selected.peer=null;return true}
 let voicePreview=null,voicePreviewScope=null;
 let updateClock;let running=false,reflectionRefresh=null,lastBranch,lastMemory,lastFoundation,lastSocial,lastHub;
 const timer=setInterval(()=>{
  if(!root.isConnected){clearInterval(timer);return}
  if(document.hidden||root.contains?.(document.activeElement)&&['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;
  if(!running&&syncMask()){paint();return}
  if(!running&&selected.layer==='display'){
   const role=roles.find(r=>r.id===selected.roleId),mask=masks.find(r=>r.id===selected.maskId);
   if(role&&mask){const scope=scopeFor(role,mask),hub=read(),branch=hub?.branches?.[JSON.stringify([scope.roleId,scope.maskId,scope.branchId])],foundation=hub?.roleFoundations?.[scope.roleId],memory=readMemoryVersion(scope);
    if(branch!==lastBranch||foundation!==lastFoundation||memory!==lastMemory||readSocial()!==lastSocial||(selected.module==='social'&&hub!==lastHub)){const top=root.scrollTop;paint();if(typeof top==='number')root.scrollTop=top;return}}
  }
  updateClock?.();reflectionRefresh?.();
 },3000);
 let partialNotice='';
 async function action(work,status){
  if(running)return;
  running=true;
  const controls=[...root.querySelectorAll('button,select,input,textarea')].filter(element=>!element.disabled);
  for(const element of controls)element.disabled=true;
  try{await work();if(root.isConnected)paint()}
  catch(error){status.textContent=error.message;for(const element of controls)element.disabled=false}
  finally{running=false}
 }
 function statusLine(){const status=node('p',null,'beCogStatus');status.setAttribute('role','status');return status}
 function paint(){updateClock=null;
  reflectionRefresh=null;
  syncMask();
  const role=roles.find(item=>item.id===selected.roleId)??(locked?null:roles[0]);
  const mask=masks.find(item=>item.id===selected.maskId)??(locked?null:masks[0]);
  root.classList.add('beCogLayers');if(locked)root.classList.add('beCogModern');onRoleView(role);
  if(locked&&!role){selected.roleId=null;const intro=node('section',null,'beCogChooserIntro');intro.append(node('h1','选择角色'),node('p','查看角色的认知、关系与经历'));const grid=node('div',null,'beCogRoleGrid');for(const r of roles){const card=button('',()=>chooseRole(r.id));card.className='beCogRoleCard';card.setAttribute('aria-label','查看 '+r.name+' 的认知');card.append(avatar(r),node('strong',r.name),node('span','›','beCogChevron'));grid.append(card)}if(!roles.length)grid.append(node('p','请先在角色卡中添加角色。'));const identity=node('div',null,'beCogMaskLine');identity.append(avatar(mask),node('span',mask?'当前聊天面具 · '+mask.name:'请先在聊天中选择面具'));root.replaceChildren(intro,identity,grid);return}
  if(!role||!mask){root.replaceChildren(block('认知中枢','尚无可查看的角色或面具。'));return}
  const scope=scopeFor(role,mask),hub=read(),settings=readSettings(role,mask),view=CognitiveCore.view(hub,scope,role.prompt??'',settings);
  const scopeId=JSON.stringify(scope);if(voicePreviewScope!==scopeId){voicePreview=null;voicePreviewScope=scopeId}
  lastBranch=hub?.branches?.[JSON.stringify([scope.roleId,scope.maskId,scope.branchId])];lastFoundation=hub?.roleFoundations?.[scope.roleId];lastMemory=readMemoryVersion(scope);lastSocial=readSocial();lastHub=hub;
  root.classList.add('beCogLayers');
  selected.layer=selected.layer==='edit'?'edit':'display';
  const navigate=(layer,module='')=>{selected.layer=layer;selected.module=module;selected.peer=null;paint();root.scrollTo?.({top:0,behavior:'instant'})};
  const head=node('div',null,'beCogPickers');
  if(locked){head.className='beCogProfile';const identity=node('div',null,'beCogIdentity');identity.append(node('h1',role.name),node('small',view.state.updatedAt?'当地更新 · '+archiveFormatter(role.timeZone).full(view.state.updatedAt):'尚未形成新的认知'));const row=node('div',null,'beCogProfileRow');row.append(avatar(role),identity);const maskLine=node('div',null,'beCogMaskLine');maskLine.append(avatar(mask),node('span','当前聊天面具 · '+mask.name));head.append(row,maskLine)}else head.append(picker('角色',roles,role.id,id=>{selected.roleId=id;selected.module='';selected.peer=null;paint()}),picker('私密经历分支',masks,mask.id,id=>{selected.maskId=id;selected.peer=null;paint()}));
  const tabs=node('nav',null,'beCogTabs');tabs.setAttribute('aria-label','认知中枢视图');
  if(selected.layer==='display'){
   const pages={now:'此刻',self:'自我',inner:'内心',life:'生活',social:'关系',memory:'经历与记忆',reflect:'反思'};
   const relations={social:'人物关系',growth:'关系变化',peerInfo:'对面具的认知'};
   const active=Object.hasOwn(relations,selected.module)?'social':selected.module==='timeline'?'memory':selected.module;
   if(!Object.hasOwn(pages,active))selected.module='now';
   tabs.classList.add('beCogReaderTabs','beCogCategories');
   function links(parent,items,key){
    for(const [id,label] of Object.entries(items)){
     const tab=button(label,()=>navigate('display',id));
     tab.setAttribute('aria-pressed',String(id===key));parent.append(tab);
    }
   }
   links(tabs,pages,Object.hasOwn(pages,active)?active:'now');
   tabs.append(button('编辑',()=>navigate('edit')));
   if(active==='social'){
    const sub=node('div',null,'beCogRelationNav');links(sub,relations,selected.module);tabs.append(sub);
   }
  }else{
   for(const [key,label] of [['display','认知档案'],['edit','编辑']]){
    const tab=button(label,()=>navigate(key));tab.setAttribute('aria-pressed',String(selected.layer===key));tabs.append(tab);
   }
  }
  const defaultChatOn=!CognitiveCore.hasBranch(hub,scope),currentRow=view.history.findLast(r=>r.replyId&&!r.invalidated&&!r.discarded),currentEvent=currentRow&&view.events.find(e=>e.id===currentRow.eventId),rstatus=reflectionStatus?.(scope);
  const runningStatus=node('div',null,'beCogRunStatus'),runText=node('small',defaultChatOn?'尚未建立认知 · 可先初始化':!view.enabled?'认知已关闭':currentRow?.applied===false?'最近一轮认知未更新':view.state.updatedAt?(locked?'认知已开启':'最近更新 · '+date(view.state.updatedAt)):'认知已开启 · 等待新消息');
  const toggleStatus=statusLine();runningStatus.append(runText,button(defaultChatOn||view.enabled?'关闭':'开启',()=>action(()=>toggle(scope,!(defaultChatOn||view.enabled)),toggleStatus)));
  if(rstatus?.pending)runningStatus.append(node('small','待整理 '+rstatus.pending+' 个事件'));
  if(currentRow?.applied===false)runningStatus.append(node('small',currentEvent?.audit?.error||'本轮未返回有效认知数据'));
  if(!view.initialization&&!view.history.some(r=>r.applied!==false&&!r.invalidated&&!r.discarded))runningStatus.append(button('初始化认知',()=>action(()=>initialize(scope),toggleStatus)));
  runningStatus.append(toggleStatus);head.append(runningStatus);
  if(initializeRoleFoundation&&selected.layer==='display'&&selected.module==='now'){
   const foundation=view.roleFoundation,worldCount=foundationWorldBookCount(role),status=statusLine();
   const ready=foundation?.status==='ready'&&foundation.selfExtracted!==false;
   const extract=button(ready?'重新提取角色资料':'提取角色资料',()=>action(async()=>{
    status.textContent='正在提取角色资料…';
    try{await initializeRoleFoundation(scope)}catch(error){
     if(read()===hub)throw error;
     partialNotice=error.message;
    }
   },status));
   extract.disabled=!role.prompt?.trim()&&!worldCount;
   const feelings=CognitiveCore.initialPeerRows(view.initialization).length?view.initialization:view.peerBaseline;
   const canRepair=!!supplementPeer&&!feelings&&(defaultChatOn||view.enabled);
   const repair=canRepair?button('补提初始情感',()=>action(async()=>{
    status.textContent='正在从原始设定补提初始情感…';
    await supplementPeer(scope);
   },status)):null;
   if(partialNotice){status.textContent=partialNotice;partialNotice=''}
   head.append(block('角色资料提取',[
    node('p','角色自身档案 · '+(ready?'已提取':foundation?.status==='stale'?'原设已变更，需重新提取':'未提取')),
    node('small','人物关系网 · '+(foundation?.networkWarning?'需重新提取':foundation?.socialNetwork?'已提取（'+(foundation.socialNetwork.edges??[]).length+' 条）':'未提取')),
    node('small',mask.name+' · 初始认知 · '+(view.initialization?(Object.values(view.initialization.data??{}).some(rows=>rows.some(r=>r.kind!=='unknown'))?'已提取':'暂无有效条目'):'未初始化')),
    node('small','对当前面具的初始感受 · '+(feelings?'已提取 · '+date(feelings.time):'暂无有效条目')),
    ...(feelings?CognitiveCore.initialPeerRows(feelings).map(row=>node('p',row.text)):[]),
    ...(repair?[node('small','仅从原始设定补提，调用一次模型，保留当前感受和相处记录。'),repair]:[]),
    node('p',extract.disabled?'先保存角色设定或绑定专属世界书，再回来提取。':'将从已保存的角色卡和 '+worldCount+' 条已启用的专属世界书提取自身档案与人物关系。'),
    ...(foundation?.time?[node('small','上次提取 · '+date(foundation.time))]:[]),
    ...(foundation?.networkWarning?[node('p','自身档案已保存。'+foundation.networkWarning+'，可重新提取。')]:[]),extract,status
   ]));
  }
  const records=CognitiveCore.editableRecords(hub,scope,undefined,settings),summaries=legacy(scope);
  if(selected.layer==='display'){
   const hero=node('section',null,'beCogOverview');
   hero.append(node('h1',role.name),node('small',view.state.updatedAt?'最近更新 · '+archiveFormatter(role.timeZone).full(view.state.updatedAt):'尚未形成新的认知'));
   const sections=id=>displaySections(id,view,role,mask,records,summaries);
   const show=(...cards)=>{
    const absent=cards.filter(c=>c.emptyCategory).map(c=>c.emptyCategory);
    const visible=cards.filter(c=>!c.emptyCategory);
    if(absent.length){
     const folded=node('details',null,'beCogWaiting');
     folded.append(node('summary','暂无记录 · '+absent.length+' 项'),node('p',absent.join('　/　')));
     visible.push(folded);
    }
    root.replaceChildren(head,tabs,...visible);
   };
   const state=view.state,format=archiveFormatter(role.timeZone);
   const liveEvents=()=>{
    const ids=new Set(view.history.filter(r=>!r.invalidated&&!r.discarded&&!r.needsRecompute&&r.applied!==false).map(r=>r.eventId));
    return view.events.filter(e=>ids.has(e.id)&&e.audit?.commit!=='skipped');
   };
   if(selected.module==='now'){
    const clock=node('p');let minute;
    updateClock=()=>{
     const next=Math.floor(Date.now()/60000);if(minute===next)return;minute=next;
     const local=role.timeEnabled===false?null:readClock?readClock(role,mask):CognitiveCore.localRoleTime(new Date(),role.timeZone||CognitiveCore.deviceRoleZone());
     clock.textContent=local?[local.date,local.time,local.zone].filter(Boolean).join('  '):'未启用时间感知';
    };
    updateClock();
    const last=liveEvents().findLast(e=>typeof e.audit?.innerVoice==='string'&&e.audit.innerVoice.trim());
    const life=lifeContext(state.personalLife,new Date().toISOString(),{full:true});
    const current=life.activity?.status==='active'&&!life.activity.timing?life.activity.name:null;
    const snapshot=[clock,...[current,life.body?.text].filter(Boolean).map(t=>node('p',t))];
    const metrics=node('section',null,'beCogPulse');
    for(const [label,rows] of [['即时情绪',state.emotion],['持续心境',state.mood],['需求与动机',state.motivation]]){
     const line=node('div');line.append(node('h3',label));
     for(const r of rows){const item=node('span',r.label);item.append(node('strong',String(r.value)));line.append(item)}
     if(!rows.length)line.append(node('small','暂无记录'));metrics.append(line);
    }
    const voice=block('最近一次心声',last?[node('p',last.audit.innerVoice),node('small',format.full(last.time))]:'还没有保存过心声');
    voice.classList.add('beCogVoice');
    const local=block('角色当地时间',snapshot);local.classList.add('beCogLocal');
    show(local,voice,metrics);return;


   }
   if(selected.module==='life'){
    const life=sections('life');
    const recent=liveEvents().filter(e=>e.source==='chat'&&e.audit?.capture!=='role-message').slice(-20);
    const updates=recent.filter(e=>e.lifeUpdate);
    const note=node('details',null,'beCogWaiting');
    const changed=updates.filter(e=>e.audit?.changes?.some(c=>c.key==='personalLife'));
    const unknown=updates.filter(e=>!Array.isArray(e.audit?.changes)).length;
    const unchanged=updates.length-changed.length-unknown;
    note.append(node('summary',recent.length?'近期生活变化 · '+changed.length+' / '+recent.length+' 轮有记录':'生活记录来源'),
     node('p',recent.length?'最近 '+recent.length+' 条有效聊天事件中，'+updates.length+' 条带有通过校验的生活更新，'+changed.length+' 条有状态变化记录。':'暂无有效聊天事件。'));
    if(unchanged)note.append(node('p',unchanged+' 条更新没有改变状态，可能涉及重复计划或活动编号不匹配。'));
    if(unknown)note.append(node('p',unknown+' 条缺少变更明细，无法核实。'));
    if(changed.length)note.append(node('p','最近变化 · '+format.full(changed.at(-1).time)));
    note.append(node('p','生活变化也包括身体感受和分享意愿。只有聊天文字、没有有效的结构化更新时，不会据此推断活动。'));
    show(...life,note);return;
   }
   if(selected.module==='inner'){
    const labels={pending:'想说',deferred:'暂搁',sent:'已分享'},now=Date.now();
    const shares=(state.personalLife?.shares??[]).filter(r=>{
     const age=now-Date.parse(r.updatedAt);return age>=0&&age<14*86400000&&Object.hasOwn(labels,r.status);
    }).map(r=>({text:labels[r.status]+' · '+r.topic,time:r.updatedAt,details:[r.why,r.quote,r.feedback].filter(t=>typeof t==='string'&&t)}));
    show(archiveList('想分享的事 · 近两周',shares,format),...sections('emotion'),...sections('motivation'),...sections('subconscious'));return;
   }
   if(selected.module==='reflect'){
    const events=liveEvents(),index=new Map(events.map(e=>[e.id,e]));
    const rows=events.filter(e=>e.source==='reflection'&&e.understanding).map(e=>({
     time:e.time,text:e.understanding,details:[...new Set([...(e.sourceEventIds??[]),...(e.reviewEventIds??[])])].map(id=>index.get(id)?.understanding).filter(Boolean)
    }));
    const insights=(state.selfReviews??[]).filter(r=>r.insight&&(!r.eventId||index.has(r.eventId))).map(r=>({text:r.insight,time:r.time}));
    show(archiveList('反思记录',rows,format,{searchable:true}),archiveList('自我回顾',insights,format),button('进入编辑与整理',()=>navigate('edit')));return;
   }
   if(selected.module==='self'){
    show(...(locked?[]:[hero]),personaIndexPanel(role,settings?.foundationBooks??[],format,view),selfArchive(view,role,records));return;
   }
   if(selected.module==='growth'){
    root.replaceChildren(head,tabs,mountRelationshipGrowth(peerArchiveRows(view,role,records,summaries),{roleName:role.name,peerName:mask.name,formatTime:archiveFormatter(role.timeZone).full}),relationshipOverview(view,role,mask));return;
   }
   if(selected.module==='memory'||selected.module==='timeline'){
    const memory=selected.module==='memory';
    const life=memory?CognitiveCore.lifeArchive(hub,scope):[];
    const storedIds=new Set(life.map(row=>row.sourceEventId));
    const storedSources=new Set(memory?liveEvents().filter(e=>storedIds.has(e.id)).map(e=>experienceSourceKey(e.provenance??eventExperienceSource(e,scope))):[]);
    const applications=memory?readExperiences(role,mask).filter(row=>!row.provenance||!storedSources.has(experienceSourceKey(row.provenance))).map(row=>({
     text:row.knownText,time:row.time,meta:experienceLabel(row.source),
     details:[row.provenance?.recordedAt&&row.provenance.recordedAt!==row.time?'记录时间 '+format.full(row.provenance.recordedAt):''].filter(Boolean),
    })):[];
    show(...displaySections(selected.module,view,role,mask,records,summaries,life),
     ...(applications.length?[archiveList('功能经历',applications,format,{searchable:true})]:[]),
     button(memory?'查看认知时间线':'查看全部记忆',()=>navigate('display',memory?'timeline':'memory')));
    return;
   }
   const peers=socialArchiveGroups(records),linkedPeers=linkedSocialPeerGroups(lastSocial,role.id),lifeSocial=lifeContext(view.state.personalLife,new Date().toISOString(),{full:true}).social;
   const lifePeers=lifeSocial?.people??[];
   const graph=networkView(mergeRoleSocialNetwork(view.roleFoundation?.socialNetwork,view.state.socialNetwork,{peerName:mask.name}),{role,mask,named:peers,life:lifePeers,linked:linkedPeers,relationship:CognitiveCore.relationshipSummary(view.state),initialRelationship:role.initialRelationships?.[mask.id]??''});
   const phoneThreads=CognitiveCore.phoneSocialThreads(hub,scope);
   const personArchive=p=>{
    const edges=graph.edges.filter(e=>e.from===p.id||e.to===p.id),rows=[],seen=new Set();
    const named=peers.find(x=>x.name===(p.archive??(p.kind==='named'?p.detail:null)));
    if(named)rows.push(...readingRows(named.records,view));
    for(const t of phoneThreads.filter(t=>t.personId===p.id))for(const m of t.messages)rows.push({text:(m.sender==='role'?'我':t.name)+'：'+m.text,time:m.time,meta:'查手机 · 已保存的社交消息'});
    for(const e of (lifeSocial?.encounters??[]).filter(e=>e.personId===(p.lifeId??(p.kind==='life'?p.detail:null))))rows.push({text:e.text,time:e.time,meta:'自主生活',details:e.impression?['当时的认识：'+e.impression]:[]});
    for(const e of edges)for(const proof of e.evidence??[]){const key=proof.sourceId+'|'+proof.quote;if(!proof.quote||seen.has(key))continue;seen.add(key);
     if(proof.actor==='phone'&&phoneThreads.some(t=>t.personId===p.id&&t.messages.some(m=>m.eventId===proof.sourceId)))continue;
     rows.push({text:proof.quote,time:proof.time??e.updatedAt,meta:proof.actor==='setting'?(proof.sourceTitle?'世界书 · '+proof.sourceTitle:'原始人设'):proof.actor==='phone'?'查手机 · 关系依据':proof.actor==='life'?'自主生活':proof.actor==='role'?'角色聊天中分享':'聊天中获知',title:e.label,details:e.note&&e.note!==proof.quote?[e.note]:[]});
    }
    const active=new Set((view.history??[]).filter(h=>!h.invalidated&&!h.discarded&&h.applied!==false).map(h=>h.eventId));
    if(p.name.length>1&&graph.nodes.filter(n=>n.name===p.name).length===1)for(const event of view.events??[]){if(!active.has(event.id)||event.source==='inspectphone')continue;for(const o of event.observed??[]){if(o.actor!=='role'||!o.text?.includes(p.name)||rows.some(r=>r.text===o.text&&r.time===event.time))continue;rows.push({text:o.text,time:event.time,meta:'角色聊天中分享'});}}
    const current=edges.filter(e=>e.status!=='ended'),top=block(p.name,[...(p.context?[node('small',p.context)]:[]),...current.map(e=>{const other=graph.nodes.find(n=>n.id===(e.from===p.id?e.to:e.from));return node('p',(other?.name??'其他人物')+' · '+e.label+(e.status==='contested'?'（待核实）':''))})]);
    const linked=p.kind==='linked'?linkedPeers.find(x=>x.key===p.detail):null;
    return [top,archiveList('认识与经历',rows,archiveFormatter(role.timeZone),{searchable:true,emptyText:'已有人物档案，尚无查手机、聊天分享或自主生活记录。'}),...(linked?[linkedPersonArchive(linked,role)]:[])];
   };
   if(selected.peer){
    const bar=node('div',null,'beCogDetailHead');bar.append(button('‹ 社交',()=>navigate('display','social')));
    if(previewArchiveVoice&&selected.peer.type!=='linked')bar.append(button('整理旧记录表达',()=>navigate('edit','voice')));
    const peer=selected.peer;
    if(peer.type==='graph'){const person=graph.nodes.find(n=>n.id===peer.id);root.replaceChildren(head,tabs,bar,...(person?personArchive(person):[block('暂无档案',empty)]));return}
    const item=peer.type==='named'?peers.find(x=>x.name===peer.id):peer.type==='linked'?linkedPeers.find(g=>g.key===peer.id||g.rooms.some(r=>r.sourceKey===peer.id)):peer.type==='life'?lifePeers.find(p=>p.id===peer.id):null;
    const section=peer.type==='mask'?peerArchive(view,role,mask,records,summaries):peer.type==='named'&&item?archiveList('我对 '+item.name+' 的认识与经历',readingRows(item.records,view),archiveFormatter(role.timeZone),{searchable:true}):peer.type==='linked'&&item?linkedPersonArchive(item,role):peer.type==='life'&&item?archiveList('我与 '+item.name+' · 社交经历',(lifeSocial.encounters??[]).filter(e=>e.personId===item.id).map(e=>({text:e.text,time:e.time,meta:'角色自主生活 · 个人经历',details:e.impression?['当时的认识：'+e.impression]:[]})),archiveFormatter(role.timeZone),{searchable:true}):block('暂无档案',empty);
    root.replaceChildren(head,tabs,bar,...(peer.type==='mask'?[relationshipOverview(view,role,mask)]:peer.type==='life'&&item?[block('我对 '+item.name+' 的认识',[node('p',item.context),node('p',item.impression||'尚未形成明确印象'),node('small','角色自主生活 · 当前经历分支')])]:[]),section);return;
   }
   const list=node('div',null,'beCogSocialList');
   const addPeer=(name,meta,fn,person)=>{const b=button('',fn);const text=node('div');text.append(node('strong',name),node('small',meta));b.append(avatar(person??{name},'beCogPeerAvatar'),text,node('span','›','beCogChevron'));list.append(b)};
   for(const m of (locked?[mask]:masks)){
    const target=scopeFor(role,m),branch=hub?.branches?.[JSON.stringify([target.roleId,target.maskId,target.branchId])];
    if(m.id!==mask.id&&!branch?.history?.length&&!branch?.initialization&&!branch?.relationshipSeed&&!readMemoryVersion(target)?.length)continue;
    addPeer(m.name,(graph.edges.find(e=>e.from==='self'&&e.to==='peer')?.label||'联系人')+' · '+(branch?.state?.updatedAt?archiveFormatter(role.timeZone).day(branch.state.updatedAt):'尚未形成认知'),()=>{selected.maskId=m.id;selected.peer={type:'mask',id:m.id};paint()},m);
   }
   for(const p of graph.nodes.filter(n=>n.id!=='self'&&n.id!=='peer')){const e=graph.edges.find(e=>e.status!=='ended'&&((e.from==='self'&&e.to===p.id)||(e.to==='self'&&e.from===p.id)));const thread=phoneThreads.find(t=>t.personId===p.id);addPeer(p.name,[e?.label??p.context??'人物档案',thread?'查手机 · '+thread.messages.length+' 条消息':p.lifeId?'自主生活':p.archive?'聊天经历':p.kind==='linked'?'联机':'原始关系'].filter(Boolean).join(' · '),()=>{selected.peer={type:'graph',id:p.id};paint()})}
   const network=mountRelationshipNetwork(graph,{avatarFor:n=>n.id==='self'?avatarFor(role):n.id==='peer'?avatarFor(mask):null,onPerson:n=>{if(n.kind==='mask'){selected.peer={type:'mask',id:mask.id};paint()}else {selected.peer={type:'graph',id:n.id};paint()}}});
   const seedStatus=statusLine(),seedTools=node('div',null,'beCogMaskLine');const ready=!!view.roleFoundation?.socialNetwork;
   if(ready)seedTools.append(node('span','人设关系 · '+view.roleFoundation.socialNetwork.edges.length+' 条联系'));
   root.replaceChildren(head,tabs,...(locked?[]:[hero]),...(seedTools.children.length?[seedTools,seedStatus]:[]),network,block('人物档案', [list]),...(openSocial&&linkedPeers.length?[button('管理联机认知',()=>openSocial(role.id))]:[]));return;
  }
  if(selected.module){
   const label=selected.module==='voice'?'整理旧记录表达':selected.module==='all'?'全部记录':selected.module==='timeline'?'认知时间线':selected.module==='memory-feedback'?'记忆调用诊断':modules.find(([key])=>key===selected.module)?.[1]??'认知管理';
   const bar=node('div',null,'beCogDetailHead');
   bar.append(button('‹ 返回',()=>navigate(selected.layer)),node('h2',label));
   if(selected.module==='voice'&&previewArchiveVoice&&saveArchiveVoice){
    const status=statusLine(),count=archiveVoiceEntries(view,records,summaries).length;
    const items=[node('p','只整理当前角色及私密经历分支的旧记录文风，每次最多12条，使用当前角色的模型。原始记录、情感数值和模型记忆不变。先预览，再确认保存。已手动修订或过长的摘要不自动改写。'),node('small','待整理 '+count+' 条')];
    if(voicePreview){
     const checks=[];
     for(const row of voicePreview){const d=node('details',null,'beCogEditRecord');d.open=true;const check=node('input');check.type='checkbox';check.checked=true;const label=node('label',' 使用此版本');label.prepend(check);checks.push({row,check});d.append(node('summary',row.text),node('small','原始记录'),node('p',row.original),label);items.push(d)}
     items.push(button('应用选中阅读文风',()=>action(async()=>{const chosen=checks.filter(x=>x.check.checked).map(x=>x.row);if(!chosen.length)throw Error('至少选择一条记录');await saveArchiveVoice(scope,chosen);voicePreview=null},status)),button('放弃本批',()=>{voicePreview=null;paint()}));
    }else{
     const run=button('生成预览（最多12条）',()=>action(async()=>{voicePreview=await previewArchiveVoice(scope);if(!voicePreview.length){voicePreview=null;throw Error('没有有效整理结果')}} ,status));run.disabled=!count;items.push(run);
     if(clearArchiveVoice&&Object.keys(view.archiveVoice??{}).length)items.push(button('恢复原始展示',()=>{if(confirm('恢复本分支原始文本展示？已生成的阅读版本将清除，原始认知不受影响。'))return action(()=>clearArchiveVoice(scope),status)}));
    }
    root.replaceChildren(head,tabs,bar,block('文风整理',items),status);return;
   }else if(selected.module==='corrections'){
    root.replaceChildren(head,tabs,bar,correctionHistoryPanel(view,records));
   }else if(selected.module==='memory-feedback'){
    root.replaceChildren(head,tabs,bar,block('报告说明','此处是技术诊断。没有可核验的报告不代表没有提供或使用记忆；原句匹配也不是因果证明。'),archiveList('近期记忆调用反馈',memoryFeedbackRows(view),archiveFormatter(role.timeZone),{emptyText:'暂时没有记忆调用反馈。'}));
   }else if(selected.module==='log'){
    root.replaceChildren(head,tabs,bar,...sections('log',view,role,mask,scope));
   }else{
    root.replaceChildren(head,tabs,bar,...editorSections(selected.module,view,scope,records,summaries,role.timeZone));
   }
   return;
  }
  const status=statusLine();
  const download=button('导出认知实验',()=>action(()=>exportExperiment(scope),status));
  const toggleButton=button(defaultChatOn||view.enabled?'关闭认知':'开启认知',()=>action(()=>toggle(scope,!(defaultChatOn||view.enabled)),status));
  toggleButton.setAttribute('aria-pressed',String(defaultChatOn||view.enabled));
  const init=view.initialization;
  const setup=init?node('p','已初始化 · '+date(init.time)):view.history.some(r=>r.applied!==false&&!r.invalidated&&!r.discarded)?node('p','已有有效认知记录；请使用经验反思或整理自身档案。'):button('初始化认知',()=>action(async()=>{
   status.textContent='正在根据所选分支的资料初始化…';
   await initialize(scope);
  },status));
  const halfLife=node('input');halfLife.type='number';halfLife.min='0';halfLife.max='10080';halfLife.value=String(view.settings.emotionHalfLife);
  const timeLabel=node('label','即时情绪半衰期（分钟，0 关闭）');timeLabel.append(halfLife);
  const saveTime=button('保存时间设置',()=>action(()=>configure(scope,halfLife.value===''?NaN:Number(halfLife.value)),status));
  const setting=block('N2 认知实验',[node('p','初始化会读取所选角色分支和面具的已有资料，调用一次 API。开启实验后的普通聊天沿用同一次回复请求。'),
   setup,toggleButton,timeLabel,saveTime,status]);
  const reflection=block('经验反思',[]);
  reflection.classList.add('beCogReflection');
  const badge=node('strong',null,'beCogReflectionState'),desc=node('p'),stats=node('p',null,'beCogReflectionStats'),last=node('div',null,'beCogReflectionLast');
  const feedback=node('p',null,'beCogStatus');
  const run=button('立即反思',()=>action(async()=>{feedback.textContent='正在提交反思请求…';await reflect(scope)},feedback));
  reflection.append(badge,desc,stats,last,run,feedback);
  let rendered='';
  reflectionRefresh=()=>{
   const r=reflectionStatus?.(scope);
   if(!r)return;
   const remaining=Math.max(0,Math.ceil(((r.waitUntil??0)-Date.now())/1000));
   let state='等待经历',message='暂无新的有效事件。',tone='idle';
   if(r.runtime?.state==='running'){
    state='正在反思';message='正在整合 '+r.runtime.count+' 个事件，等待模型返回…';tone='running';
   }else if(r.runtime?.state==='deferred'&&r.enabled&&r.pending){
    state='自动反思已暂缓';message='已让位给当前操作，原经历保留；可手动反思或等待下一次空闲检查。';
   }else if(r.runtime?.state==='failed'){
    state='反思未完成';message=(r.runtime.error||'请求失败')+' · 可重试';tone='error';
   }else if(!r.enabled){state='认知实验已关闭';message='开启后可继续反思。'}
   else if(r.invalid){state='等待历史重算';message='聊天曾修改，请先完成受影响认知的重新计算。'}
   else if(r.reviewOnly){state='待补审历史评价';message='补齐遗漏的自我及行为评价，不重复累计长期状态。'}
   else if(r.otherOnly){state='待建立他人认知';message='可继续从未整理的既有聊天提取他人认知，不改变现有情感状态。'}
   else if(r.pending){
    state=r.latest?'已完成一批 · 待整合':r.autoReady?'等待自动反思':'待整合';
    message=r.autoReady?(remaining?'约 '+remaining+' 秒后满足空闲条件，随后自动检查。':'已满足触发条件，正在等待空闲检查。'):'已积累有效事件，可手动立即反思，或等待自动触发条件。';
   }else if(r.latest){state='反思已完成';message='当前有效经历已全部整合，且无待补审评价。';tone='done'}
   if(r.busy&&r.runtime?.state!=='running')message+=' 另有反思正在运行。';
   const fingerprint=JSON.stringify([state,message,tone,r.pending,r.processed,r.repairPending,r.missingFast,r.fastRecovered,r.recovered,r.completed,r.latest,r.busy,r.batch,running]);
   if(fingerprint===rendered)return;rendered=fingerprint;
   badge.textContent=state;badge.dataset.state=tone;desc.textContent=message;
   stats.textContent='已完成 '+r.completed+' 次 · 已整合 '+r.processed+' 个事件 · 待处理 '+r.pending+' 个 · 待补审 '+(r.repairPending??0)+' 个 · 即时认知缺失 '+(r.missingFast??0)+' 个 · 即时补算成功 '+(r.fastRecovered??0)+' 个（历史缺失已补整合 '+(r.recovered??0)+' 个）';
   last.replaceChildren();
   if(r.latest){
    last.append(node('small','最近一次成功 · '+date(r.latest.time)),node('p','处理 '+r.latest.count+' 个事件 · 提交 '+r.latest.operations+' 项认知操作'));
    if(r.latest.summary)last.append(node('p',r.latest.summary));
    if(r.latest.coverage&&(r.latest.coverage.missingSelf||r.latest.coverage.missingBehaviorIds?.length))last.append(node('small','本批有效整合已保留；缺失评价将单独补审，不重复更新关系与心境。'));
    if(r.latest.selfReview)last.append(node('small','自我反思 · '+r.latest.selfReview.insight));
    last.append(node('small',r.latest.memory?'已产生整合记忆':'本次没有新增整合记忆'));
   }else last.append(node('small','尚无成功反思记录'));
   run.textContent=r.otherOnly?'整理既有他人认知':'立即反思';
   run.disabled=r.busy||!r.batch||running;
  };
  reflectionRefresh();
  const links=node('nav',null,'beCogEditList');
  const all=button('全部记录 · 搜索与管理',()=>navigate('edit','all'));links.append(all);if(previewArchiveVoice&&saveArchiveVoice)links.append(button('整理旧记录表达',()=>navigate('edit','voice')));
  for(const [key,label] of modules.filter(([key])=>['personality','memory','relationships','other','self','subconscious','corrections','log'].includes(key))){
   const count=key==='memory'?records.filter(r=>r.collection==='memory').length+summaries.length:records.filter(r=>(moduleCollections[key]??[]).includes(r.collection)).length;
   const item=button('',()=>navigate('edit',key));
   item.append(node('span',label),node('small',key==='log'?'请求记录及补算':key==='corrections'?(view.userCorrections??[]).length+' 项':count+' 项'),node('span','›','beCogChevron'));links.append(item);
  }
  links.append(button('记忆调用诊断',()=>navigate('edit','memory-feedback')));
  const foundation=view.roleFoundation;
  const foundationPanel=block('认知归属',[node('p','角色自身档案与当前面具的聊天经历分开保存。可在「此刻」提取角色资料。'),node('p',foundation?.status==='ready'?'角色资料最近整理于 '+date(foundation.time):'待提取角色资料')]);
  const aesthetic=view.aesthetic;
  const fashion=block('生活审美',aesthetic?[node('p','控制方式：'+({auto:'自主',recommend:'推荐',manual:'手动'}[aesthetic.mode]??'手动')),node('p','常用搭配：'+Object.entries(aesthetic.frequency??{}).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([id,n])=>id+' × '+n).join('、')),...(aesthetic.history??[]).slice(-3).reverse().map(r=>node('p',r.reason)),...(aesthetic.sharedExperiences??[]).slice(-3).reverse().map(e=>node('p','共同经历 · '+e.action+' · '+new Date(e.ended).toLocaleString()))]:[node('p','角色卡展柜中可设置穿搭控制方式；生活偏好不影响面具。')]);
  const maintenance=node('details',null,'beCogMaintenance');maintenance.append(node('summary','认知运行与维护'),foundationPanel,reflection,setting,fashion,download);
  root.replaceChildren(head,tabs,block('认知与记忆编辑',[node('p','修订内容与原始经历分开保存；数值、原始事件与证据不直接修改。'),links]),maintenance);
 }
 function correctionHistoryPanel(view,records){
  const history=correctionHistory(view,new Date().toISOString(),records);
  const wrap=node('section',null,'beCogEditor');
  const search=node('input');search.type='search';search.placeholder='搜索修订历史';search.setAttribute('aria-label','搜索修订历史');
  const list=node('div',null,'beCogEditor'),more=button('加载更多',()=>{limit+=30;render()});
  const count=node('small');let limit=30;
  const labels={active:'当前有效',restored:'已恢复原文',superseded:'已被后续修订替换',unavailable:'原记录已失效'};
  function render(){
   const q=search.value?.trim().toLowerCase()??'';
   const matching=history.filter(r=>!q||[r.original,r.text,editableCollections[r.collection],labels[r.status]].join(' ').toLowerCase().includes(q));
   count.textContent=matching.length+' 条修订';
   const shown=matching.slice(0,limit).map(r=>{
    const item=node('details',null,'beCogEditRecord');
    item.append(node('summary',r.text??'恢复原始认知'),node('small',[editableCollections[r.collection]??r.collection,labels[r.status],date(r.time)].join(' · ')),node('p','原始记录：'+r.original));
    return item;
   });
   list.replaceChildren(...(shown.length?shown:[node('p',history.length?'没有符合条件的修订':'还没有修订记录')]));
   more.hidden=matching.length<=limit;
  }
  search.oninput=()=>{limit=30;render()};
  wrap.append(search,count,list,more);render();return wrap;
 }
 function editorSections(module,view,scope,records,summaries,zone){
  const status=statusLine(),wrap=node('div',null,'beCogEditor');
  const rows=records.filter(r=>module==='all'||(moduleCollections[module]??[]).includes(r.collection)).slice().reverse();
  const createEditor=(r,isSummary=false,timeLabel='')=>{
   const item=node('details',null,'beCogEditRecord');
   item.append(node('summary',(timeLabel?timeLabel+' · ':'')+r.text));
   const input=node('textarea');input.value=r.text;input.rows=4;input.maxLength=isSummary?50000:600;input.setAttribute('aria-label','编辑'+(isSummary?'长期记忆':editableCollections[r.collection]));
   const actions=node('div',null,'beCogEditActions');
   const local=statusLine();
   const save=button('保存修订',()=>action(()=>isSummary?editMemory(scope,r.id,{text:input.value,expectedText:r.text}):reviseRecord(scope,r.key,r.text,input.value),local));
   actions.append(save);
   if(isSummary)actions.append(button('删除摘要',()=>{if(confirm('删除这条摘要？原始经历仍保留。'))return action(()=>editMemory(scope,r.id,{delete:true,expectedText:r.text}),local)}),button(r.pinned?'取消置顶':'置顶',()=>action(()=>editMemory(scope,r.id,{pinned:!r.pinned,expectedText:r.text}),local)));
   else if(r.correction)actions.append(button('恢复原始认知',()=>action(()=>reviseRecord(scope,r.key,r.text,null),local)));
   item.append(node('small',isSummary?'长期记忆摘要'+(r.pinned?' · 已置顶':''):editableCollections[r.collection]+(r.correction?' · 玩家修订':'')),input,actions,local);
   if(r.correction)item.append(node('p','原始记录：'+r.original));
   return item;
  };
  const search=node('input');search.type='search';search.placeholder='搜索记录';search.setAttribute('aria-label','搜索认知记录');
  const timing=archiveChronology(view),formatter=archiveFormatter(zone);
  const entries=[...rows.map(r=>({r,isSummary:false,...timing(r.row,{experience:r.collection==='memory',correction:r.correction})})),...(['all','memory'].includes(module)?summaries.map(r=>({r,isSummary:true,...timing(r,{experience:true})})):[])];
  const list=node('div',null,'beCogArchiveList'),more=button('加载更多',()=>{limit+=30;render()});let limit=30;
  function render(){
   const query=(search.value??'').trim().toLowerCase(),matching=entries.filter(({r})=>!query||((r.text+' '+(r.original??'')).toLowerCase().includes(query)));
   const {groups,total}=groupArchiveRows(matching,formatter,limit);
   list.replaceChildren(...(groups.length?groups.map(g=>{const day=node('section',null,'beCogArchiveDay');day.append(node('h4',g.day),...g.rows.map(({r,isSummary,time})=>createEditor(r,isSummary,formatter.hour(time))));return day}):[node('p',entries.length?'没有符合条件的记录':empty)]));
   more.hidden=total<=limit;
  }
  search.oninput=()=>{limit=30;render()};
  if(module==='subconscious')wrap.append(node('small','未被角色察觉的潜在认知仍保持隐性；修订仅在对应认知被察觉后参与对话。'));
  wrap.append(search,list,more);render();
  return [wrap,status];
 }
 function sections(module,view,role,mask,scope){
  const {state}=view;
  if(module==='personality')return [block('当前分支核心人格与价值观',entries(state.personality,row=>detail(row))),
   block('深层认知与行为习惯',entries(state.habits,row=>detail(row)))];
  if(module==='memory')return [block('事件关联记忆（经历与主观感受分开）',entries(state.memory,row=>rawDetails(row.text+' · 重要性 '+(row.memoryMeta?.importance??'未知'),row))),block('近期记忆调用（模型选择，不等于因果已证实）',entries(view.events.filter(e=>e.memorySelection?.length&&view.history.some(r=>r.eventId===e.id&&!r.invalidated)).slice(-12),e=>rawDetails(date(e.time)+' · '+e.memorySelection.length+' 项',e.memorySelection))),
   block('既有长期记忆',entries(legacy(scope),row=>node('p',row.text)))];
  if(module==='life'){
   const life=lifeContext(state.personalLife,new Date().toISOString(),{full:true});
   const status={active:'进行中',paused:'暂停',completed:'已完成',cancelled:'已取消',planned:'计划中'};
   const label=r=>r.timing==='awaiting-confirmation'?'预计时间已过 · 待确认':status[r.status];
   return [block('独立生活','记录当前角色的独立生活、个人计划与亲历事件，与双方共同经历分开归档。'),block('最近活动',life.activity?[rawDetails(life.activity.name+' · '+label(life.activity),life.activity)]:empty),block('个人计划',entries(life.plans??[],r=>rawDetails(r.text+' · '+label(r),r))),block('个人经历',entries(life.events??[],r=>rawDetails(r.text+' · '+date(r.time),r))),block('最近身体感受',life.body?[rawDetails(life.body.text+' · '+date(life.body.time),life.body)]:empty)];
  }
  if(module==='emotion')return [block('数值语义','即时情绪表示体验强度；持续心境、关系与动机分别保存，不相互换算。仅复用明确等价的情绪标签及书写差异，既有不同维度不自动合并。'),block('即时情绪',axes(state.emotion)),block('持续心境',axes(state.mood)),block('身体状态',state.body||empty)];
  if(module==='relationships')return [block('当前对象 · '+mask.name,entries(state.relationshipProfile,row=>detail(row))),block('关系状态',axes(state.relationships)),block('对方明确表达的事实与边界',entries(state.explicitSignals??[],row=>rawDetails(({relationship:'关系身份',boundary:'边界',uncertainty:'犹豫／待确认',preference:'偏好'})[row.kind]+' · '+row.quote,row)))];
  if(module==='other'){
   const rows=state.otherProfile??[],active=rows.filter(r=>r.status!=='resolved');
   const kind={reported:'对方自述',observed:'可观察表达',inferred:'暂时推测'},statusLine={active:'目前认识',contested:'受到质疑',resolved:'已撤销'};
   return [block('他人认知 · '+mask.name,[node('p','已整理 '+(state.otherReviewedEventIds??[]).length+' 个经历 · 认识 '+active.length+' 项 · 已覆盖 '+new Set(active.map(r=>r.category)).size+' / '+Object.keys(otherCategories).length+' 类'),node('small','置信度反映角色对这一项认识的信心，不是对一个人的了解百分比。未知保持未知；自述和推测不是客观事实。'),...(!state.otherProfileScanned?[node('p','还未整理既有经历，可在首页点击立即反思 / 整理既有他人认知。')]:[])]),
    ...Object.entries(otherCategories).map(([key,label])=>block(label,entries(active.filter(row=>row.category===key),row=>rawDetails(row.topic+' · '+row.text+' · '+kind[row.kind]+' · '+statusLine[row.status]+' · 置信 '+row.confidence,row)))),
    block('已撤销或修正的认识',entries(rows.filter(row=>row.status==='resolved'||row.revisions?.length),row=>rawDetails(row.topic+' · '+statusLine[row.status],row)))];
  }
  if(module==='motivation')return [block('需求与动机（最近保存状态）',axes(state.motivation)),block('个性化基础需求',entries(state.motivation.filter(r=>r.horizon==='need'),row=>rawDetails(row.label+' · 当前 '+row.value+' · 平衡基线 '+row.needBaseline+' · 回归 '+row.needHalfLife+' 分钟',row))),block('动机演化','基础需求按自身参数回归平衡基线；即时动机半衰期8小时，持续动机7天，长期目标不自动消失。时间演化不代表实际完成活动。'),block('最近动机权衡',entries(view.events.filter(e=>e.behaviorDecision?.needConflict&&view.history.some(r=>r.eventId===e.id&&!r.invalidated)).slice(-12),e=>rawDetails(date(e.time)+' · '+e.behaviorDecision.needConflict.reason,e.behaviorDecision.needConflict))),block('行为意图与实际反馈',entries(state.motivationIntentions??[],row=>rawDetails(row.label+' · '+({pending:'等待结果',deferred:'暂缓',satisfied:'已满足',blocked:'未实现'})[row.status]+' · '+row.intention,row)))];
  if(module==='self')return [block('自我认知 · 原始设定',entries(state.self.filter(row=>!row.originBeliefId),row=>detail(row))),block('自我认知 · 从经历形成',entries(state.self.filter(row=>row.originBeliefId),row=>rawDetails(row.text+' · 主观推测 · 置信 '+row.confidence,row))),block('经验形成的认知（角色自述不是独立旁证）',entries(state.beliefs??[],row=>rawDetails(row.text+' · '+row.scope+' · 置信 '+row.confidence,row))),block('行为习惯演化（依据真实互动）',[node('small','重复出现的情境与应对方式逐步沉淀；少于3次分开的互动经历只是候选。使用次数不代表正确性，后续回应与策略评价分别记录。'),...entries(state.behaviorHabits??[],row=>rawDetails(row.trigger+' · '+(row.episodes>=3?'重复行为倾向':'初步观察')+' · '+row.episodes+' 次经验 · '+row.strategies.map(s=>s.label+'（'+s.uses+'次）').join(' / '),row))]),block('事前情境评估与实际理解',[node('small','观察原文与主观解释分开；临时情绪与动机只参与当轮决策，来源与最终提交对照可展开查看。检索材料仅作为候选依据，实际回复可修订判断。'),...entries(view.events.filter(e=>e.behaviorDecision?.situation&&view.history.some(h=>h.eventId===e.id&&!h.invalidated)).slice(-12),e=>rawDetails((e.behaviorDecision.situation.status==='observed'?'已记录观察':'评估不可核实')+' · '+(e.behaviorDecision.situation.interpretation||'未形成评估')+' · '+date(e.time),{situation:e.behaviorDecision.situation,recalledExperiences:e.behaviorDecision.recalledExperiences,action:e.behaviorDecision.action,provisional:e.behaviorDecision.provisional,appraisalComparison:e.audit?.appraisalComparison,dimensionResolution:e.audit?.dimensionResolution,priorInfluencePaths:e.audit?.context?.influencePaths,actualAppraisal:e.understanding,revision:e.appraisalRevision}))]),block('行为决策与执行反馈',entries((state.behaviorFeedback??[]).slice(-20).reverse(),row=>rawDetails(({aligned:'符合决策',partial:'部分执行',diverged:'行为偏离',unclear:'证据不足'})[row.assessment]+' · '+(row.strategyAssessment==='misread'?'策略误读 · ':'')+row.observation,row))),block('最近行为决策',entries(view.events.filter(e=>e.behaviorDecision&&view.history.some(h=>h.eventId===e.id&&!h.invalidated)).slice(-10).reverse(),row=>rawDetails((row.behaviorDecision.status==='planned'?row.behaviorDecision.intention+({verified:' · 依据已核实',partial:' · 部分依据未核实',unverified:' · 无有效依据',none:' · 无引用'}[row.behaviorDecision.evidenceValidation]??''):'决策未生成')+' · '+date(row.time),row.behaviorDecision))),block('自我反思记录',entries(state.selfReviews??[],row=>rawDetails(({conflict:'价值观／行为冲突',learning:'新认识',consistent:'未发现明显冲突',insufficient:'证据不足'})[row.assessment]+' · '+row.insight,row)))];
  if(module==='subconscious')return [block('潜在认知（可察觉、质疑、转化为主观信念；原始人格不变）',entries(state.subconscious,row=>rawDetails(row.text+' · '+
   '强度 '+readable(row.strength)+' · 置信 '+readable(row.confidence)+' · 自我察觉 '+readable(row.awareness)+' · '+({candidate:'候选',contested:'待质疑',aware:'已察觉（仍为推测）',converted:'已转入主观信念',retired:'已放下'}[row.status]??(row.converted?'已转化':'候选')),row)))];
  const index=new Map(view.events.map(event=>[event.id,event]));
  const count=pending(scope),status=statusLine(),init=view.initialization;
  const initial=init?[block('认知初始化',[node('p',date(init.time)+' · 事件 '+init.id+' · API '+init.apiCalls+' 次'),
   rawDetails('资料、有效引用及模型返回',init)])]:[];
  const replayError=count?recomputeError?.(scope):'';
  const queue=count?[block('待重新计算的认知',[node('p','按保留的线上与线下经历顺序重新计算。原始文字不变；实际请求次数取决于待补算的经历。'),...(replayError?[node('small',replayError)]:[]),
   button('重新计算 '+count+' 轮',()=>action(()=>recompute(scope,msg=>{status.textContent=msg}),status)),status])]:[];
  const errors=view.attempts.length?[block('未提交的请求',entries(view.attempts,row=>
   rawDetails(row.kind+' · '+date(row.time)+' · API '+row.apiCalls+' 次 · '+row.error,row)))]:[];
  return [block('活跃 / 未解决事件',entries(state.unresolved.map(id=>state.initialEvents.find(row=>row.id===id)??{
   text:index.get(id)?.understanding||index.get(id)?.observed.map(row=>row.text).join(' · ')||id,eventId:id,kind:'subjective',
  }),row=>detail(row))),...queue,...initial,...errors,
   block('事件与版本',entries(view.history,row=>{
    const e=index.get(row.eventId);
    if(!e)return node('p','事件档案不可用');
    const item=node('details',null,'beCogEntry');
    const changes=[['情绪',e.emotion],['心境',e.mood],['关系',e.relationship],['动机',e.motivation]]
     .flatMap(([label,rows])=>rows.map(change=>node('p',label+' · '+change.label+' '+(change.delta>0?'+':'')+change.delta+' · '+change.reason)));
    const audit=e.audit;
    const status=row.needsRecompute?' · 待重新计算':row.replacedBy?' · 已重算':row.invalidated?' · 已撤销':audit?.commit==='skipped'?' · 状态未更新':'';
    item.append(node('summary','V'+row.version+' · '+(e.source==='chat'?'聊天':e.source==='reflection'?'经验反思':e.source==='offline'?'线下相处':e.source)+' · '+date(e.time)+status),
     node('p','事件 '+e.id+(e.closed?' · 已结束':' · 进行中')),
     ...e.observed.map(fact=>node('p',(fact.actor==='role'?role.name:fact.actor==='mask'?mask.name:'转述')+'：'+fact.text)),
     node('p','主观理解：'+(e.understanding||empty)),
     ...(audit?audit.changes.map(change=>node('p',(stateLabels[change.key]??change.key)+' · '+(change.label?change.label+' · ':'')+
      readable(change.before)+' → '+readable(change.after)+(change.reason?' · '+change.reason:''))):changes),
     ...(e.selfCandidate?[detail({...e.selfCandidate,eventId:e.id},'自我认知候选')]:[]),
     ...eventMemoryCandidates(e).map(r=>detail({...r,eventId:e.id},'记忆候选')),
     ...(e.subconscious?[detail({...e.subconscious,eventId:e.id},'潜在认知候选')]:[]),
     ...(e.memory?[node('small','关联记忆 '+e.memory)]:[]),
     ...(e.importance!==null?[node('small','重要程度 '+e.importance)]:[]),
     node('small','关联消息：'+(e.messageIds.join(' · ')||'无')+' · 调度：'+row.queues.map(key=>titles[key]).join(' / ')));
    if(audit){
     const context=audit.context;
     item.append(node('p','角色心声：'+(audit.innerVoice||'无')),
      node('p','参与模块：'+((context?.modules??[]).map(key=>stateLabels[key]??key).join(' · ')||'暂无已形成状态')),
      node('p','唤起的记忆：'+((context?.memory??[]).map(row=>row.text).join(' · ')||'无')),
      node('p','API '+audit.apiCalls+' 次 · 解析 '+(audit.parse==='ok'?'成功':audit.error||'失败')+' · 提交 '+(audit.commit==='applied'?'已保存':'保留上一有效状态')),
      ...(audit.replay?[node('small','历史认知重新分析 · '+date(audit.recordedAt))]:[]),
      rawDetails(audit.contextProjection?'本轮认知资料摘要（保留选中记忆，非完整请求）':'本轮实际读取的认知上下文',context),rawDetails('原始结构化数据、提交及状态差异',audit));
    }
    return item;
   }))];
 }
 paint();
}
