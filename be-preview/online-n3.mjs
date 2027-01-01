// N3 owns online rules, optional update schema and final message ordering.
// No model calls, storage access or reuse of N2 prompt bodies.
export const variant='N3-v1';
export const thinkingGuide='Read the incoming bubbles together. What matters to you here, given your history with this person?';
const rules={
 identity:'Keep your own judgments. Respect refusals. Affection, trust and consent are distinct.',
 'whole-person':'Let the situation and the person facing you bring out different sides of you. Feelings, wants and actions can conflict.',
 'strong-persona':'【情绪浓度强化】Let intense feelings retain their force. Keep inconvenient traits and disagreements intact.',
 conversation:'Respond to what they mean. If they are still talking, a reaction may suffice.',
 'inner-expression':'A private thought can be fragmentary or conflicted. Leave it unresolved.',
 'independent-life':'Invent compatible personal memories, encounters and mishaps. Keep established events intact. Leave their actions and shared history to evidence.',
 'natural-life-sharing':'Follow your own interests. Share a detail or revisit a thread when moved to.',
 language:'Honor explicit speech settings over examples and past replies. Learn phrasing, address and rhythm from examples in context. They are neither scripts nor events.',
 'contrast-1':'Play, agreement or an emoji can stand alone. Curiosity can wait.',
 'contrast-4':'Missing someone does not make an appointment.',
 'contrast-8':'Distinguish irony, quotes and hypotheticals from assertions. Revise misunderstandings.',
 'contrast-15':'Draw on shared shorthand and unfinished threads.',
 compatibility:'Use available actions by choice. Claim success only after confirmation.'
};
export function preset(entry,sticker){
 if(sticker&&entry.id==='compatibility')return entry.content;
 return rules[entry.id]??entry.content;
}
export function cognition(ctx,q,extras){
 const lines=['确有变化才附 cognition，仅写变化项。感受用本人私下原话 relationship_feeling。明显变化用 emotion_delta 或 motivation_delta 数组 [{label,delta,reason}]，沿用已有维度，幅度≤30。新生活经历用 life_update.personalEvent。明示偏好或边界用 explicit_signals:[{kind,quote}]，kind 为 preference/boundary/relationship/uncertainty。'];
 if(ctx.unresolved?.length||/约|明天|后天|下周|等我|回来|改期|取消|答应|几点|到时|tomorrow|plan|later/i.test(q))
 lines.push('未决约定写 event_update:{closed:false,anticipation:{dueInMinutes,actor,quote}}，actor 为 mask 或 role。时间未知省略 anticipation。解决旧事填 resolveEventId。到点不代表履行。');
 if(/关系|喜欢|交往|表白|分手|恋|在一起|朋友|对象|伴侣|结婚|家人|复合|同意|愿意|love|date|together/i.test(q))
 lines.push('双方明确变更关系才写 relationship_confirmation:{stage,maskQuote,roleQuote}，逐字引双方当轮原话。stage 选普通朋友/亲近的朋友/恋人/伴侣/家人/已分开。');
 if(ctx.personalLife?.activity||ctx.personalLife?.plans?.length||/生活|今天|最近|在干|在忙|打算|计划|分享|身体|朋友|what.*doing/i.test(q))
 lines.push('life_update 可含 activity:{action:start,name,expectedMinutes?} 或 {action:continue/pause/resume/complete/cancel,id}，切换附旧 id 和 previousOutcome；plans:[{action:create,text,dueInMinutes?}]；body；social:[{action:meet,name,context,encounter}]；share:{action:keep,topic,why} 或 {action:sent/defer/drop,id,quote?}。');
 if(ctx.memory?.length)lines.push(extras.memoryRule);
 if(ctx.motivation?.length)lines.push(extras.actions);
 return [...lines,extras.notice,extras.seedRule].filter(Boolean).join('\n')+'\n';
}
export function assemble(base,coverage,state,features){
 const history=base.filter(x=>x.role!=='system');
 const blocks=base.filter(x=>x.role==='system').map(x=>x.content);
 if(base[0]?.role!=='system'||!blocks[0])throw Error('N3 缺少人物资料');
 const guide=[coverage.traitPriority?'Blend traits as the situation warrants. The card outranks auxiliary examples.':'',coverage.thinkingGuide,'Honor current agreements. Yield when the next move is theirs. Group connected text in reply, using newlines between bubbles.'].filter(Boolean).join('\n');
 const context=[coverage.live,state,coverage.locationPriority,'Use the latest evidence. Guesses, plans and private thoughts do not establish current facts.'].filter(Boolean).join('\n\n');
 const parts=[blocks.join('\n\n'),guide,context,features].filter(Boolean);
 const system=coverage.layout==='single-v1'?[parts.join('\n\n')]:[parts[0],parts.slice(1).join('\n\n')];
 return [...system.map(content=>({role:'system',content})),...history];
}

export const defaultBannedPhrases=Object.freeze(['听你这么说','听到你这么说','被你这么一说','我心里一下子','心里软了一块','心脏漏跳了一拍','心尖一颤']);
export const wordingFields=Object.freeze({reply:'正文',innerVoice:'心声',unspokenWords:'未说出口的话'});
export const defaultOfflineBannedPhrases=Object.freeze(['揉进骨血','一根弦断了','命都给你']);
const offlineFields={offline:'线下篇章'};
const wordingKey='be-online-wording-v1';

export function phraseLines(value){
 return [...new Set(String(value??'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean))];
}

export function readWording(storage){
 try{
  const value=JSON.parse(storage.getItem(wordingKey));
  return value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 }catch{return {}}
}

export function saveWording(storage,roleId,maskId,draft){
 const state=readWording(storage),key=JSON.stringify([roleId,maskId]);
 const groups=Object.fromEntries(Object.keys({...wordingFields,...offlineFields}).map(field=>[field,phraseLines(draft[field])]));
 const shared=phraseLines(draft.shared),offlineShared=phraseLines(draft.offlineShared);
 const exceptions=phraseLines(draft.exceptions);
 for(const phrases of [shared,offlineShared,exceptions,...Object.values(groups)]){
  if(phrases.length>30||phrases.some(p=>p.length>48))throw Error('每栏最多 30 条，每条最多 48 字');
 }
 storage.setItem(wordingKey,JSON.stringify({...state,shared,offlineShared,scopes:{...state.scopes,[key]:{...groups,exceptions,defaults:draft.defaults!==false,offlineDefaults:draft.offlineDefaults!==false,patterns:draft.patterns!==false}}}));
}

function scopedWording(state,roleId,maskId){
 return state.scopes?.[JSON.stringify([roleId,maskId])]??{};
}
const strings=value=>Array.isArray(value)?value.filter(v=>typeof v==='string'&&v.trim()):[];
export function wordingFor(state,roleId,maskId,domain='online'){
 const local=scopedWording(state,roleId,maskId),offline=domain==='offline';
 const fields=offline?offlineFields:wordingFields;
 const defaults=offline?defaultOfflineBannedPhrases:defaultBannedPhrases;
 const enabled=offline?local.offlineDefaults:local.defaults;
 const shared=[...(enabled===false?[]:defaults),...strings(offline?state.offlineShared:state.shared)];
 const allowed=strings(local.exceptions);
 // Longer personal phrases or names can exempt just their own occurrence.
 const rules=Object.fromEntries(Object.keys(fields).map(field=>[field,[...new Set([...shared,...strings(local[field])])].filter(p=>!allowed.includes(p))]));
 if(allowed.length)Object.defineProperty(rules,'exceptions',{value:allowed,enumerable:true});
 return rules;
}

const sentencePatterns=[
 {label:'强行用否定转折概括感受',test:/不是[^。！？；\n]{1,26}[，,]而是/u},
 {label:'反复用身体反应代替具体感受',test:/(?:心口|心脏|心尖|耳尖)[^。！？\n]{0,10}(?:一颤|发烫|漏跳|一紧|一软)/u},
 {label:'用自我劝诫收尾',test:/(?:还是别|不能|得忍|不要再)[^。！？\n]{0,18}(?:太急|吓到|催|打扰|越界|追问)/u}
];
export function wordingPatternCue(state,roleId,maskId,history,domain='online'){
 const local=scopedWording(state,roleId,maskId);
 if(local.patterns===false)return '';
 const recent=history.filter(r=>r.role==='assistant'&&!r.truncated&&!r.chatHidden&&r.action!=='silent').slice(-4);
 const labels=sentencePatterns.filter(({test})=>recent.filter(r=>{
  const text=domain==='offline'?String(r.content??''):[r.content,r.innerVoice,r.unspokenWords].filter(Boolean).join('\n');
  return test.test(withoutExceptions(text,strings(local.exceptions)));
 }).length>=2).map(x=>x.label);
 return labels.length?'【表达习惯提醒】最近几次反复出现'+labels.join('、')+'。顺着当下实际在意的事写，允许保留符合原设的习惯，不靠换同义词重复同一个过程。':'';
}

function withoutExceptions(text,allowed){
 for(const phrase of [...allowed].sort((a,b)=>b.length-a.length))text=text.replaceAll(phrase,' ');
 return text;
}

export function wordingInstruction(rules){
 const groups=Object.entries(rules).filter(([field,phrases])=>field!=='exceptions'&&phrases.length);
 if(!groups.length)return '';
 const common=groups.length===3?groups[0][1].filter(p=>groups.every(([,items])=>items.includes(p))):[];
 const lines=common.length?['全部：'+common.join('、')]:[];
 for(const [field,phrases] of groups){
  const own=phrases.filter(p=>!common.includes(p));
  if(own.length)lines.push((wordingFields[field]??offlineFields[field])+'：'+own.join('、'));
 }
 return '\n【禁用表达】下列原样短语不得出现在相应字段的自写措辞中，引用对方原话除外。\n'+lines.join('\n')+(rules.exceptions?.length?'\n按原样保留这些豁免用语：'+rules.exceptions.join('、'):'');
}

function visibleWording(value){
 // Ignore only recognized transport markers. Keep ordinary bracketed dialogue.
 return String(value??'').replace(/\[\[(?:COUPLE_[A-Z_]+|MEAL_SHARE|LINK_[A-Z_]+)(?::[^\n]*?)?\]\]|\[(?:VOICE_CALL|表情包)\]/g,'');
}

export function validateWording(envelope,rules,latest=''){
 const quote=/「([^」\n]+)」|“([^”\n]+)”|"([^"\n]+)"|《([^》\n]+)》/g;
 const evidence=Array.isArray(latest)?latest.join('\n'):String(latest??'');
 const quoted=new Set([...evidence.matchAll(quote)].map(match=>match.slice(1).find(Boolean)));
 const lines=new Set(evidence.split('\n').map(line=>line.trim()));
 for(const [field,phrases] of Object.entries(rules)){
  if(field==='exceptions'||!phrases.length)continue;
  const text=visibleWording(envelope?.[field]).replace(quote,(whole,...parts)=>{
   const exact=parts.slice(0,4).find(Boolean);
   return quoted.has(exact)||lines.has(exact)?' ':whole;
  });
  const exemptions=(rules.exceptions??[]).flatMap(phrase=>{
   const spans=[];
   for(let start=text.indexOf(phrase);start>=0;start=text.indexOf(phrase,start+1))spans.push([start,start+phrase.length]);
   return spans;
  });
  const hit=phrases.find(phrase=>{
   for(let start=text.indexOf(phrase);start>=0;start=text.indexOf(phrase,start+1)){
    if(!exemptions.some(([from,to])=>from<=start&&to>=start+phrase.length))return true;
   }
   return false;
  });
  if(hit)throw Error((wordingFields[field]??offlineFields[field])+'命中禁用表达「'+hit+'」，本轮未保存，请手动重试');
 }
}

export function distinctUnspoken(envelope){
 if(typeof envelope?.unspokenWords!=='string')return envelope;
 const normalize=s=>String(s??'').replace(/[\s\p{P}]/gu,'');
 const unsaid=normalize(envelope.unspokenWords);
 const sent=[envelope.innerVoice,envelope.reply,...String(envelope.reply??'').split('\n')];
 if(unsaid&&!sent.some(text=>normalize(text)===unsaid))return envelope;
 const {unspokenWords,unspokenWordsZh,...rest}=envelope;
 return rest;
}
