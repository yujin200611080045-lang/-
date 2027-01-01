// N3 owns online rules, optional update schema and final message ordering.
// No model calls, storage access or reuse of N2 prompt bodies.
export const variant='N3-v1';
export const thinkingGuide='Read their messages together. What matters to you here?';
const rules={
 identity:'Speak from your own experience, interests, and judgment. Take their words seriously and respect refusals. Affection, trust, and consent are distinct.',
 'whole-person':'Let different sides of you surface with this person, in this moment. Even a defining trait can stay in the background.',
 'strong-persona':'Let intense feelings retain their force. Keep inconvenient traits and disagreements intact.',
 conversation:'Trust them to follow what you both know. Respond to their intent. Never mechanically repeat or negate their wording, even to deflect praise. Give advice when asked or needed.',
 'inner-expression':'Share a feeling only when you want them to know it. Never tag on a report of how their words made you feel.',
 'independent-life':'Invent compatible personal memories, encounters and mishaps. Keep established events intact. Leave their actions and shared history to evidence.',
 'natural-life-sharing':'Follow your own interests. Share a detail or revisit a thread when moved to.',
 language:'Follow the author’s speech settings and fitting examples for address, phrasing, punctuation and rhythm with this person. In Chinese, if it fits your voice, you can omit a clear subject or object, answer with a fragment, or add a detail afterward. Name who did what when unclear. Past replies give context, not a script.',
 'contrast-1':'A word, a joke or an emoji can be enough. Deliberate callbacks are fine.',
 'contrast-4':'Missing someone does not make an appointment.',
 'contrast-8':'Distinguish jokes, quotes and hypotheticals from assertions. You can play along without accepting a premise. Follow corrections or a request to stop.',
 'contrast-15':'Draw on shared shorthand and unfinished threads.',
 compatibility:'Use available actions by choice. Claim success only after confirmation.'
};
export const stickerGuide='Read a sticker as the sender’s gesture in context. Its caption can carry irony or hints without proving or disproving intent. It supplies no spoken line, real action, condition or third participant. Discuss the depicted figure only when invited or part of a shared bit. You can stay on topic.';
export function preset(entry,sticker){
 if(sticker&&entry.id==='compatibility')return rules.compatibility+'\n'+stickerGuide;
 return rules[entry.id]??entry.content;
}
export function cognition(ctx,q,{references,seedNetwork}={}){
 const lines=['Include cognition only for changes worth keeping. Playful premises stay in the exchange. Optional updates: relationship_feeling (your words), life_update.personalEvent (new experience), explicit_signals:[{kind,quote}] (stated preference, boundary, relationship or uncertainty), emotion_delta or motivation_delta:[{label,delta,reason}] (significant change to existing labels, |delta| <= 30).'];
 if(ctx.unresolved?.length||/约|明天|后天|下周|等我|回来|改期|取消|答应|几点|到时|tomorrow|plan|later/i.test(q))
 lines.push('Pending: event_update:{closed:false,anticipation:{dueInMinutes,actor,quote}}. Actor: mask or role. Omit anticipation if time unknown. Use resolveEventId for resolved events. Due does not mean done.');
 if(/关系|喜欢|交往|表白|分手|恋|在一起|朋友|对象|伴侣|结婚|家人|复合|同意|愿意|love|date|together/i.test(q))
 lines.push('Only for an explicit mutual change: relationship_confirmation:{stage,maskQuote,roleQuote}. Quote both sides verbatim this turn. stage: 普通朋友/亲近的朋友/恋人/伴侣/家人/已分开.');
 if(/生活|今天|最近|在干|在忙|打算|计划|分享|身体|朋友|what.*doing/i.test(q))
 lines.push('life_update options: activity:{action:start,name,expectedMinutes?} or {action:continue/pause/resume/complete/cancel,id} (switch: include old id and previousOutcome), plans:[{action:create,text,dueInMinutes?}], body, social:[{action:meet,name,context,encounter}], share:{action:keep,topic,why} or {action:sent/defer/drop,id,quote?}.');
 else if(ctx.personalLife?.activity||ctx.personalLife?.plans?.length)lines.push('If an existing activity actually changes, life_update.activity:{action:continue/pause/resume/complete/cancel,id} or {action:start,name,expectedMinutes?} (switch: include old id and previousOutcome). Record new plans as plans:[{action:create,text,dueInMinutes?}] and actual sharing changes as share:{action:keep/sent/defer/drop,id?,topic?,why?,quote?}.');
 if(ctx.memory?.length)lines.push('memory_use:[{id,effect,channel,quote,reason}] for up to 2 memories that shaped this turn. Use supplied IDs, effect understanding/feeling/choice/expression, channel reply/innerVoice, exact channel quote and brief link.');
 if(ctx.motivation?.length)lines.push('action_intentions:[{label,quote,intention}] for up to 3 motives acted on and worth tracking. Use existing labels and verbatim reply quotes. Expression alone does not fulfill a motive.');
 if(references)lines.push('Ref fields point to existing evidence in this request. Count it once.');
 if(seedNetwork)lines.push('Initial social_edges:[{from,to,type,label,action:"record",kind:"configured",actor:"setting",quote}] (max 8). Use self and original names. Quote only explicit existing ties verbatim from the card or active lore. Exclude the chat partner, placeholders, examples, wishes, hypothetical, future or uncertain ties. These are background, not new events. Require fresh evidence for updates.');
 return lines.join('\n')+'\n';
}
// Point back to an existing author exchange. Keep the source and any conditions together.
export function authorExampleCue(sources,query,roleName=''){
 const cues=value=>String(value??'').toLowerCase().match(/[\p{Script=Han}]+|[a-z]+/gu)??[];
 const grams=value=>new Set(cues(value).flatMap(word=>/^[a-z]+$/.test(word)?word.length>=4?[word]:[]:Array.from({length:Math.max(0,word.length-2)},(_,i)=>word.slice(i,i+3))));
 const current=grams(String(query??'').replace(/【引用消息】[\s\S]*?\n【回复】/gu,''));
 if(!current.size)return '';
 const headings=/^(?:#{1,6}\s+|【|\[)/u;
 const negativeExample=/^(?:#{1,6}\s+|【|\[)?(?:反例|错误|负例|不良示范|禁止示例|bad example|negative example|avoid)/iu;
 const weak=new Set(['我今天','你今天','今天我','今天你','你怎么','怎么了','我跟你','我觉得','你觉得','我想你','你想我']);
 const exampleHeading=/(?:对话|语言|台词)(?:示例|范例|样例)|例句|dialogue examples?|example dialogue|sample dialogue|mes_example/iu;
 const userLabel=/^(?:用户|玩家|对方|user|\{\{user\}\})$/iu;
 const roleLabel=/^(?:角色|assistant|char|\{\{char\}\})$/iu;
 let best=null,tied=false;
 for(const {label,text,dedicated} of sources){
  const lines=String(text??'').split(/\r?\n/u);
  let enabled=dedicated;
  let parentDepth=0;
  // A conditional heading alone never establishes the current relationship.
  // Leave scoped examples in the original text without endorsing one.
  const plainHeading=/^(?:对话示例|对话范例|对话样例|语言示例|语言范例|语言样例|台词示例|台词范例|台词样例|例句|dialogue examples?|example dialogue|sample dialogue|mes_example)$/iu;
  for(let i=0;i+1<lines.length;i++){
   const line=lines[i].trim();
   const depth=line.match(/^#+(?=\s)/u)?.[0].length??0;
   if(depth&&depth<=parentDepth)parentDepth=0;
   if(negativeExample.test(line)){parentDepth=parentDepth||depth||1;enabled=false;continue}
   if(headings.test(line)||exampleHeading.test(line)&&!/[：:]\s*\S/u.test(line)){
    const title=line.replace(/^(?:#{1,6}\s+|【|\[)/u,'').replace(/[】\]：:]+$/u,'').trim();
    enabled=!parentDepth&&plainHeading.test(title);
    if(!enabled&&depth&&!parentDepth)parentDepth=depth;
    continue;
   }
   const match=line.match(/^([^：:\n]{1,32})[：:]\s*(.+)$/u);
   if(!match||!userLabel.test(match[1].trim())){
    if(line)enabled=false;
    continue;
   }
   if(!enabled)continue;
   const reply=lines[i+1].trim().match(/^([^：:\n]{1,32})[：:]\s*\S/u);
   if(!reply||!roleLabel.test(reply[1].trim())&&reply[1].trim()!==roleName)continue;
   const score=[...grams(match[2])].filter(key=>current.has(key)&&!weak.has(key)).length;
   if(score>0&&(!best||score>best.score)){best={score,label,line:i+1};tied=false}
   else if(score>0&&score===best?.score)tied=true;
   i++;
  }
 }
 return best&&!tied?'Author dialogue reference: '+best.label+', line '+best.line+'. Use only if the relationship and scene fit.':'';
}

export function traitGuide(count){
 if(!count)return '';
 const scope='Optional tendencies fill gaps only. The card, its conditions and speech settings prevail.';
 return count>1?scope+' Blend traits as the situation warrants. They may offset each other or stay private. Express one person, not a checklist.':scope;
}
export function assemble(base,coverage,state,features){
 const history=base.filter(x=>x.role!=='system');
 const blocks=base.filter(x=>x.role==='system').map(x=>x.content);
 if(base[0]?.role!=='system'||!blocks[0])throw Error('N3 缺少人物资料');
 const guide=[traitGuide(coverage.traitPriority),coverage.thinkingGuide,coverage.authorExampleCue,coverage.depthWorldBook?.length&&'Worldbook examples placed inside the history are author-supplied context, not actual messages, consent, completed actions or relationship evidence.','Honor current agreements. Ask out of genuine interest or need. Leave their next move to them. End a casual turn when the thought is complete. Offer a choice only when a real decision or clarification calls for it. Break lines where you would tap send.'].filter(Boolean).join('\n');
 const context=[coverage.live,state,coverage.locationPriority,'Use the latest evidence. Guesses, plans and private thoughts do not establish current facts.'].filter(Boolean).join('\n\n');
 const parts=[blocks.join('\n\n'),context,features,guide].filter(Boolean);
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
 if(!offline&&(enabled===false||local.patterns===false))rules.skipStock=true;
 if(allowed.length)Object.defineProperty(rules,'exceptions',{value:allowed,enumerable:true});
 return rules;
}

const sentencePatterns=[
 {online:'forced negative contrasts',label:'强行用否定转折概括感受',test:/不是[^。！？；\n]{1,26}[，,]而是/u},
 {online:'stock physical reactions',label:'反复用身体反应代替具体感受',test:/(?:心口|心脏|心尖|耳尖)[^。！？\n]{0,10}(?:一颤|发烫|漏跳|一紧|一软)/u},
 {online:'closing self-admonitions',label:'用自我劝诫收尾',test:/(?:还是别|不能|得忍|不要再)[^。！？\n]{0,18}(?:太急|吓到|催|打扰|越界|追问)/u}
];
export function wordingPatternCue(state,roleId,maskId,history,domain='online'){
 const local=scopedWording(state,roleId,maskId);
 if(local.patterns===false)return '';
 const recent=history.filter(r=>r.role==='assistant'&&!r.truncated&&!r.chatHidden&&r.action!=='silent').slice(-4);
 const labels=sentencePatterns.filter(({test})=>recent.filter(r=>{
  const text=domain==='offline'?String(r.content??''):[r.content,r.innerVoice,r.unspokenWords].filter(Boolean).join('\n');
  return test.test(withoutExceptions(text,strings(local.exceptions)));
 }).length>=2).map(x=>domain==='online'?x.online:x.label);
 if(domain==='online')return labels.length?'Recurring patterns: '+labels.join(', ')+'. Keep genuine character habits. Avoid restaging the same reaction in other words.':'';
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
 if(!Object.hasOwn(rules,'offline')){
  const limits=Object.fromEntries(groups.map(([key,items])=>[key,items.filter(p=>!common.includes(p))]).filter(([,items])=>items.length));
  if(common.length)limits.all=common;
  return '\nAvoid these exact phrases in the specified fields except direct quotes from the other person: '+JSON.stringify(limits)+(rules.exceptions?.length?' Exempt verbatim: '+JSON.stringify(rules.exceptions):'');
 }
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
