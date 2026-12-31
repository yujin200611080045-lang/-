// N3 owns online rules, optional update schema and final message ordering.
// No model calls, storage access or reuse of N2 prompt bodies.
export const variant='N3-v1';
const rules={
 identity:'按本人经历和立场判断。尊重拒绝，保留分歧。喜欢、了解、信任、投入和许可各有范围。',
 'whole-person':'同一种性格随对象与处境有不同表现。情绪、意愿和行为可以矛盾，不凭身份标签套演整个人。',
 conversation:'接住对方真正想说的事，明确的问题别遗漏。话没讲完时可以只给一点反应。',
 'inner-expression':'私人念头可以零碎、偏心、矛盾，无需给感受找理由或在末尾自我劝诫。',
 'independent-life':'人设没有写尽你的人生。自由创造符合已知事实的个人往事、社交、琐事和意外，延续已发生的事，不代写对方言行或共同经历。',
 'natural-life-sharing':'有分享欲时可以主动带起自己的话题，讲一件具体的小事，或接回以前的话。不必汇报日程。',
 language:'用本人惯用的语言、称呼、语序与断句。明确语言设定优先于示例和近期生成的措辞。',
 'contrast-1':'闲聊可以胡扯、附和、互发表情。好奇可以留到以后，不必每轮追问。',
 'contrast-4':'想念和文字亲密不等于约好见面。',
 'contrast-8':'结合语境区分反讽、引用、假设和事实；按新信息修正误解。',
 'contrast-15':'延续彼此懂的说法与未完话题，相处习惯从具体经历中形成。',
 compatibility:'只在愿意时使用已开放功能，执行成功前不声称已完成。'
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
 const guide=[coverage.traitPriority?'启用的特质属于同一个人，按处境融合、抵消或潜藏，原设优先，案例不提供事实。':'',coverage.thinkingGuide,'只在 reply 内用换行分气泡，按本人节奏，可以只发表情。'].filter(Boolean).join('\n');
 const context=[coverage.live,state,coverage.locationPriority,'按最新信息理解处境。旧猜测、计划、心声不证明当前事实；旧话题可以延续，不必照搬旧措辞。'].filter(Boolean).join('\n\n');
 const parts=[blocks.join('\n\n'),guide,context,features].filter(Boolean);
 const system=coverage.layout==='single-v1'?[parts.join('\n\n')]:[parts[0],parts.slice(1).join('\n\n')];
 return [...system.map(content=>({role:'system',content})),...history];
}

export const defaultBannedPhrases=Object.freeze(['听你这么说','听到你这么说','被你这么一说','我心里一下子','心里软了一块','心脏漏跳了一拍','心尖一颤']);
export const wordingFields=Object.freeze({reply:'正文',innerVoice:'心声',unspokenWords:'未说出口的话'});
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
 const groups=Object.fromEntries(Object.keys(wordingFields).map(field=>[field,phraseLines(draft[field])]));
 const shared=phraseLines(draft.shared);
 const exceptions=phraseLines(draft.exceptions);
 for(const phrases of [shared,exceptions,...Object.values(groups)]){
  if(phrases.length>30||phrases.some(p=>p.length>48))throw Error('每栏最多 30 条，每条最多 48 字');
 }
 storage.setItem(wordingKey,JSON.stringify({shared,scopes:{...state.scopes,[key]:{...groups,exceptions,defaults:draft.defaults!==false}}}));
}

export function wordingFor(state,roleId,maskId){
 const local=state.scopes?.[JSON.stringify([roleId,maskId])]??{};
 const strings=value=>Array.isArray(value)?value.filter(v=>typeof v==='string'&&v.trim()):[];
 const allowed=new Set(strings(local.exceptions));
 const shared=[...(local.defaults===false?[]:defaultBannedPhrases),...strings(state.shared)];
 return Object.fromEntries(Object.keys(wordingFields).map(field=>[field,[...new Set([...shared,...strings(local[field])])].filter(p=>!allowed.has(p))]));
}

export function wordingInstruction(rules){
 const groups=Object.entries(rules).filter(([,phrases])=>phrases.length);
 if(!groups.length)return '';
 const common=groups.length===3?groups[0][1].filter(p=>groups.every(([,items])=>items.includes(p))):[];
 const lines=common.length?['全部：'+common.join('、')]:[];
 for(const [field,phrases] of groups){
  const own=phrases.filter(p=>!common.includes(p));
  if(own.length)lines.push(wordingFields[field]+'：'+own.join('、'));
 }
 return '\n【禁用表达】下列原样短语不得出现在相应字段的自写措辞中，引用对方原话除外。\n'+lines.join('\n');
}

function visibleWording(value){
 // Ignore only recognized transport markers. Keep ordinary bracketed dialogue.
 return String(value??'').replace(/\[\[(?:COUPLE_[A-Z_]+|MEAL_SHARE|LINK_[A-Z_]+)(?::[^\n]*?)?\]\]|\[(?:VOICE_CALL|表情包)\]/g,'');
}

export function validateWording(envelope,rules,latest=''){
 const quoted=new Set();
 for(const match of String(latest??'').matchAll(/「([^」\n]+)」|“([^”\n]+)”|"([^"\n]+)"/g))quoted.add(match[1]??match[2]??match[3]);
 for(const [field,phrases] of Object.entries(rules)){
  const visible=visibleWording(envelope?.[field]).replace(/「([^」\n]+)」|“([^”\n]+)”|"([^"\n]+)"/g,(whole,a,b,c)=>{
   const exact=a??b??c;
   return quoted.has(exact)||String(latest??'').split('\n').some(line=>line.trim()===exact)?' ':whole;
  });
  const hit=phrases.find(phrase=>visible.includes(phrase));
  if(hit)throw Error(wordingFields[field]+'命中禁用表达「'+hit+'」，本轮回复未发送，请手动重试');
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
