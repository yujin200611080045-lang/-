// Role-perspective social graph. Evidence is stored on existing cognitive events.
// A node/edge does not grant access to another person's private state.
const clip=(v,n=180)=>typeof v==='string'?v.trim().slice(0,n):'';
const norm=v=>clip(v,80).normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,'');
export const networkTypes={family:'亲情',friend:'友情',romance:'恋爱',work:'工作',study:'学习',mentor:'师生',rival:'竞争',acquaintance:'相识',shared:'共同经历',other:'其他'};
export const networkKinds={phone:'查手机消息',configured:'原始设定',reported:'对方转述',observed:'已表达或亲历',subjective:'我的感受',inferred:'暂时推测',simulated:'自主生活记录'};
export const emptyNetwork=()=>({people:[],edges:[]});
const peerPlaceholder=/\{\{\s*user\s*\}\}|<user>/i;
const peerEndpoint=(id,people,peerName)=>id==='peer'||(!!peerName&&norm(people.get(id)?.name??id)===norm(peerName));
const configuredPeer=(edge,people,peerName)=>edge.kind==='configured'&&(peerEndpoint(edge.from,people,peerName)||peerEndpoint(edge.to,people,peerName));
// Descriptions of progress belong to the relationship snapshot, not social identities.
export const isRelationshipIdentity=label=>!!clip(label,100)&&! /^(?:初识|刚认识|刚接触|陌生人|尚待了解|尚不明确|尚未确认|待了解|逐渐了解|探索期|熟悉中|稳定往来|亲近与信任|生活有交集|正在靠近|暧昧中|当前交流对象|私密交流|涉及的人物)(?:[（(·：:，,\s].*)?$/.test(clip(label,100));
export const socialPersonId=(name,context='')=>'person:'+JSON.stringify([norm(name),norm(context)]);
export const networkRule='可选 social_edges 数组（没有新关系信息时省略）。每项 {from,to,type,label,note,action,edgeId,kind,actor,quote,eventId}。from/to 用 self（角色本人）、peer（当前聊天对象），已有 socialNetwork 中真实人物 id，或首次出现的明确姓名；姓名必须逐字出现于引文，不把不同同名人自动合并（可填 fromContext/toContext，必须逐字见于引文；已知人物复用 id）。type 选 family/friend/romance/work/study/mentor/rival/acquaintance/shared/other，label 只描述实际身份或社会联系（如姐姐、同事、竞争对手），不要使用初识、逐渐了解、暧昧中、相处深度等发展状态，note 以我的视角写实际认识。action 选 record/challenge/end，后两者必须提供已有 edgeId；明确修正旧认识而不是自动删除。kind 为 observed/reported/subjective/inferred。actor 为 role 或 mask，quote 必须逐字来自本轮 observed 实际发言；若是同轮已填写 life_update.social 的具体 encounter，可用 actor=life，quote 必须逐字来自该 encounter，标为自主生活记录。反思时 eventId 指本批事件。可记录任意两个人之间的联系，允许单向、多重关系；对方的自述、我的猜测、角色的想象与客观事实区分，不能仅凭称呼、情绪或戏言断言关系，不能凭空创造他人关系。角色自己的生活经历只能作为角色自述，不证明他人的私下行为。';
export const networkSeedRule='初始人物网络尚未建立时，可额外用 kind=configured、actor=setting，quote 逐字引用完整原始人设或有效世界书中的明确现有关系，跳过当前聊天对象及其占位符；不是例句、愿望、未来条件或假定。不要把设定当作聊天中刚发生的事情，不确定则不记录。每次最多8条，后续有新证据才更新。';
export function normalizeNetworkOps(raw,limit=8,maxQuoteLength=300){
 return (Array.isArray(raw)?raw.slice(0,limit):[]).flatMap(r=>{
  if(!r||!Object.hasOwn(networkTypes,r.type)||!['record','challenge','end'].includes(r.action)||!['configured','reported','observed','subjective','inferred'].includes(r.kind))return [];
  const op={from:clip(r.from,180),to:clip(r.to,180),fromContext:clip(r.fromContext,80),toContext:clip(r.toContext,80),type:r.type,label:clip(r.label,60),note:clip(r.note,300),action:r.action,edgeId:clip(r.edgeId,400),kind:r.kind,actor:clip(r.actor,12),quote:clip(r.quote,maxQuoteLength),eventId:clip(r.eventId,120)};
  return op.quote.length>=2&&op.label&&op.note&&op.from&&op.to?[op]:[];
 });
}
export function parseNetworkOps(raw,graph,events,{setting='',allowSetting=false,maxOps=8,allowPhone=false,peerName='',worldBook=[],maxQuoteLength=300}={}){
 const prior=graph??emptyNetwork(),known=new Map(prior.people.map(p=>[p.id,p])),edges=new Map(prior.edges.map(e=>[e.id,e])),out=[],used=new Set();
 for(const r of normalizeNetworkOps(raw,maxOps,maxQuoteLength)){
  const configured=r.kind==='configured';
  const event=configured?null:events.find(e=>(r.eventId?e.id===r.eventId:events.length===1)&&e.observed?.some(o=>o.actor===r.actor&&o.text.includes(r.quote)));
  const claim=event?.observed?.find(o=>o.actor===r.actor&&o.text.includes(r.quote));
  const worldSource=configured&&allowSetting&&!setting.includes(r.quote)?worldBook.find(entry=>entry.body.includes(r.quote)):null;
  if(configured?(!allowSetting||r.actor!=='setting'||(!setting.includes(r.quote)&&!worldSource)||peerPlaceholder.test(r.quote)||configuredPeer(r,known,peerName)):(!['role','mask','life','phone'].includes(r.actor)||!claim||r.actor==='phone'&&(!allowPhone||event?.source!=='inspectphone')))continue;
  if(!isRelationshipIdentity(r.label))continue;
  const mention=r.actor==='phone'?claim?.text??r.quote:r.quote;
  const fresh=[];
  const resolve=(value,context)=>{
   if(value==='self'||value==='peer')return value;
   const existing=known.get(value);
   if(existing){if(!mention.includes(existing.name))return null;if(existing.external&&!fresh.some(p=>p.id===existing.id))fresh.push(existing);return value;}
   if(value.startsWith('person:')||!mention.includes(value)||value.length>48||context&&!mention.includes(context))return null;
   const matches=[...known.values()].filter(p=>norm(p.name)===norm(value)&&(!context||norm(p.context)===norm(context)));
   if(matches.length===1&&(!context||matches[0].context)){if(matches[0].external&&!fresh.some(p=>p.id===matches[0].id))fresh.push(matches[0]);return matches[0].id;}
   if(matches.length||(!context&&[...known.values()].some(p=>norm(p.name)===norm(value))))return null;
   const id=socialPersonId(value,context);
   if(!fresh.some(p=>p.id===id))fresh.push({id,name:value,context});
   return id;
  };
  const from=resolve(r.from,r.fromContext),to=resolve(r.to,r.toContext);
  if(!from||!to||from===to)continue;
  const edgeId=JSON.stringify([from,to,r.type,norm(r.label)]),old=edges.get(r.edgeId||edgeId);
  if(r.action!=='record'&&(!old||old.from!==from||old.to!==to||old.type!==r.type))continue;
  if(r.edgeId&&(!old||old.from!==from||old.to!==to||old.type!==r.type))continue;
  const id=old?.id??edgeId;
  if(used.has(id))continue;
  const kind=configured?'configured':r.kind==='inferred'?'inferred':r.kind==='subjective'&&r.actor==='role'&&from==='self'?'subjective':r.actor==='mask'?'reported':r.actor==='life'?'simulated':r.actor==='phone'?'phone':'observed';
  used.add(id);for(const p of fresh)known.set(p.id,p);
  out.push({id,from,to,type:r.type,label:r.label,note:r.note,action:r.action,kind,people:fresh,evidence:{sourceId:event?.id??'setting',actor:r.actor,quote:r.quote,time:event?.time,kind,...(worldSource?{sourceTitle:worldSource.title}:{})}});
 }
 return out;
}
export function evolveNetwork(graph,event){
 if(!event.networkOps?.length&&!event.networkPeople?.length)return graph??emptyNetwork();
 const prior=graph??emptyNetwork(),people=new Map(prior.people.map(p=>[p.id,p])),edges=new Map(prior.edges.map(e=>[e.id,e]));
 for(const p of event.networkPeople??[])if(!people.has(p.id))people.set(p.id,{...p,firstAt:event.time});
 for(const op of event.networkOps??[]){
  const evidence={...op.evidence,time:op.evidence.time??event.time,recordEventId:event.id};
  const old=edges.get(op.id);
  if(old?.evidence?.some(e=>e.sourceId===evidence.sourceId&&e.quote===evidence.quote&&e.actor===evidence.actor))continue;
  for(const p of op.people??[])if(!people.has(p.id))people.set(p.id,{...p,firstAt:evidence.time});
  const line={id:op.id,from:op.from,to:op.to,type:op.type,label:op.label,note:op.note,kind:op.kind,status:op.action==='end'?'ended':op.action==='challenge'?'contested':'active',updatedAt:evidence.time,firstAt:old?.firstAt??evidence.time};
  // Retain every edge and original evidence; earlier observations cannot override newer conclusions.
  edges.set(op.id,{...(old&&(Date.parse(old.updatedAt)>Date.parse(evidence.time)||op.kind==='configured'&&old.kind!=='configured')?old:line),evidence:[...(old?.evidence??[]),evidence],revisions:old&&Date.parse(old.updatedAt)<=Date.parse(evidence.time)&&!(op.kind==='configured'&&old.kind!=='configured')&&(old.status!==line.status||old.note!==line.note||old.label!==line.label||old.kind!==line.kind)?[...(old.revisions??[]),{status:old.status,note:old.note,label:old.label,kind:old.kind,time:old.updatedAt}]:old?.revisions??[]});
 }
 return {people:[...people.values()],edges:[...edges.values()]};
}
// Only explicit named relationships from a single NPC record can be recovered locally.
const structuredRelationTypes={
 挚友:'friend',知己:'friend',好友:'friend',朋友:'friend',普通朋友:'friend',圈内普通朋友:'friend',
 游戏搭子:'friend',合作伙伴:'work',同事:'work',同学:'study',邻居:'acquaintance',
};
function structuredNpcEdges(source){
 const edges=[];
 let inNpcSection=false;
 for(const line of source.split(/\r?\n/)){
  if(/^npc_setting:[ \t]*(?:#.*)?$/.test(line)){inNpcSection=true;continue}
  if(/^\S/.test(line)){inNpcSection=false;continue}
  if(!inNpcSection||!/^\s+-\s/.test(line))continue;
  const name=/(?:^\s*-\s*|[，,]\s*)本名\s*[:：]\s*([^，,：:\s]{1,48})(?=\s*[，,])/.exec(line);
  const relation=/[，,]\s*亲密度\s*[:：]\s*([^，,；;。\s]+)(?=[，,；;。\s]|$)/.exec(line);
  if(!name||!relation||!Object.hasOwn(structuredRelationTypes,relation[1]))continue;
  const quote=line.slice(Math.min(name.index,relation.index),Math.max(name.index+name[0].length,relation.index+relation[0].length)).trim();
  if(quote.length<=1200)edges.push({from:'self',to:name[1],type:structuredRelationTypes[relation[1]],label:relation[1],note:relation[1],quote});
 }
 return edges;
}

// Baseline evidence must appear in one saved role-card or world-book document.
export function roleNetworkFromSetting(persona,raw,time,id,peerName='',worldBook=[]){
 if(!Array.isArray(raw))throw Error('人设关系提取结果缺少人物关系数组');
 const prepare=rows=>rows.filter(r=>r&&isRelationshipIdentity(r.label)&&!/\{\{|<user>|<char>/i.test([r.from,r.to].join(' '))&&!peerPlaceholder.test(r.quote??'')&&!configuredPeer({...r,kind:'configured'},new Map(),peerName)).map(r=>({...r,note:clip(r.note,300)||clip(r.quote,300),action:'record',kind:'configured',actor:'setting',edgeId:''}));
 const parse=rows=>parseNetworkOps(rows,emptyNetwork(),[],{setting:persona,allowSetting:true,maxOps:64,peerName,worldBook,maxQuoteLength:1200});
 const safe=prepare(raw.map(r=>Array.isArray(r)?{from:r[0],to:r[1],type:r[2],label:r[3],quote:r[4],fromContext:r[5],toContext:r[6]}:r));
 let ops=parse(safe);
 if(!ops.length)ops=parse(prepare([persona,...worldBook.map(entry=>entry.body)].flatMap(structuredNpcEdges)));
 if(safe.length&&!ops.length)throw Object.assign(Error('没有人物关系通过角色卡或专属世界书的原文校验'),{code:'ROLE_FOUNDATION_NETWORK_EVIDENCE'});
 return evolveNetwork(emptyNetwork(),{id,time,networkOps:ops.map(op=>({...op,evidence:{...op.evidence,sourceId:id}}))});
}
// Branch-specific observations (including ended/challenged edges) take
// precedence. The baseline remains immutable and never receives private data.
export function mergeRoleSocialNetwork(baseline,branch,{peerName=''}={}){
 const base=baseline??emptyNetwork(),local=branch??emptyNetwork();
 const people=new Map(base.people.map(p=>[p.id,{...p,external:true}]));
 for(const p of local.people)people.set(p.id,p);
 const edges=new Map(base.edges.filter(e=>!configuredPeer(e,people,peerName)).map(e=>[e.id,e]));
 for(const e of local.edges){if(configuredPeer(e,people,peerName))continue;const old=edges.get(e.id);
  if(!old){edges.set(e.id,e);continue}
  if(e.kind==='configured')continue;
  const evidence=[...(old.evidence??[]),...(e.evidence??[])].filter((p,i,a)=>a.findIndex(q=>q.sourceId===p.sourceId&&q.quote===p.quote&&q.actor===p.actor)===i);
  edges.set(e.id,{...e,evidence});
 }
 const activeEdges=[...edges.values()];
 const referenced=new Set(activeEdges.flatMap(e=>[e.from,e.to]));
 return {people:[...people.values()].filter(p=>!peerEndpoint(p.id,people,peerName)||referenced.has(p.id)),edges:activeEdges};
}
export function networkWithLife(graph,life){
 const g=graph??emptyNetwork(),people=new Map(g.people.map(p=>[p.id,p]));
 for(const p of life?.social?.people??[]){const id=p.networkId&&people.has(p.networkId)?p.networkId:'life:'+p.id;const existing=people.get(id);if(existing)people.set(id,{...existing,lifeId:p.id});else people.set(id,{id,name:p.name,context:p.context,external:true,kind:'life',detail:p.id,lifeId:p.id})}
 return {...g,people:[...people.values()]};
}
export function networkContext(graph,query='',max=10){
 const g=graph??emptyNetwork(),people=new Map(g.people.map(p=>[p.id,p])),q=norm(query);
 const score=e=>[people.get(e.from)?.name,people.get(e.to)?.name,e.label].filter(Boolean).some(n=>q&&q.includes(norm(n)))?1:0;
 const edges=g.edges.filter(e=>isRelationshipIdentity(e.label)).sort((a,b)=>score(b)-score(a)||String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0,max);
 const ids=new Set(edges.flatMap(e=>[e.from,e.to]));
 const extras=g.people.filter(p=>p.external&&!ids.has(p.id)).sort((a,b)=>Number(q.includes(norm(b.name)))-Number(q.includes(norm(a.name)))).slice(0,6);
 return {people:[...g.people.filter(p=>ids.has(p.id)),...extras],edges:edges.map(({id,from,to,type,label,note,kind,status})=>({id,from,to,type,label,note:clip(note,160),kind,status}))};
}
// Existing archives are safe projections, not invented directed social edges.
// Contexts remain separate unless there is explicit evidence of identity.
export function networkView(graph,{role,mask,named=[],life=[],linked=[],relationship,initialRelationship}={}){
 const g=graph??emptyNetwork(),nodes=[{id:'self',name:role?.name??'我',kind:'self'},{id:'peer',name:mask?.name??'当前对象',kind:'mask',detail:mask?.id}];
 const edges=g.edges.filter(e=>isRelationshipIdentity(e.label)).map(e=>({...e}));
 nodes.push(...g.people.map(p=>({...p,kind:p.kind??'person'})));
 if(isRelationshipIdentity(relationship?.confirmed?.stage)&&(initialRelationship===undefined||relationship.confirmed.origin!=='seed'))edges.push({id:'current-identity',from:'self',to:'peer',type:'other',label:relationship.confirmed.stage,status:'active',kind:relationship.confirmed.origin==='seed'?'configured':'observed',note:'已有关系身份档案',evidence:relationship.confirmed.evidence??[]});
 else if(initialRelationship&&!edges.some(e=>e.from==='self'&&e.to==='peer'||e.from==='peer'&&e.to==='self'))edges.push({id:'initial-peer',from:'self',to:'peer',type:'other',label:'起始设定',kind:'configured',status:'active',note:initialRelationship,evidence:[]});
 else if(!edges.some(e=>e.from==='self'&&e.to==='peer'||e.from==='peer'&&e.to==='self'))edges.push({id:'current-peer',from:'self',to:'peer',type:'acquaintance',label:'联系人',status:'active',kind:'scope',note:'尚未确认关系身份',evidence:[]});
 for(const p of named){const id='archive:'+p.name;const match=g.people.filter(n=>norm(n.name)===norm(p.name));if(match.length===1){const n=nodes.find(n=>n.id===match[0].id);if(n)n.archive=p.name;continue}nodes.push({id,name:p.name,kind:'named',detail:p.name});edges.push({id:'archive-edge:'+id,from:'self',to:id,type:'other',label:'认识的人',kind:'archive',status:'active',note:'原有记忆中提到的人物，关系尚未确定',evidence:[]})}
 for(const p of life){const id='life:'+p.id,existing=nodes.filter(n=>n.id!=='self'&&n.id!=='peer'&&norm(n.name)===norm(p.name)&&!!n.context&&norm(n.context)===norm(p.context)),same=nodes.find(n=>n.id===p.networkId)??nodes.find(n=>n.id===id)??(existing.length===1?existing[0]:null);if(same){same.lifeId=p.id;continue}nodes.push({id,name:p.name,kind:'life',detail:p.id,lifeId:p.id,context:p.context});edges.push({id:'life-edge:'+id,from:'self',to:id,type:'acquaintance',label:isRelationshipIdentity(p.context)?p.context:'认识的人',kind:'life',status:'active',note:p.impression??'角色自主生活记录',evidence:[]})}
 for(const p of linked){const id='linked:'+p.key;nodes.push({id,name:p.peerName||'交谈对象',kind:'linked',detail:p.key});edges.push({id:'linked-edge:'+id,from:'self',to:id,type:'acquaintance',label:'联机交流',kind:'linked',status:'active',note:'独立联机档案，不推定私人关系',evidence:[]})}
 return {nodes,edges};
}
