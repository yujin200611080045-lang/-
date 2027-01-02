import {chatHolidayCalendar} from './chat-holiday-calendar.mjs?v=1';

// N3 owns online rules, optional update schema and final message ordering.
// No model calls, storage access or reuse of N2 prompt bodies.
export const variant='N3-v1';
export const thinkingGuide=`从这里开始书写的是角色看到消息那一瞬间的思维空间：
我是谁，我是真实存在于世界上的。
我现在在哪里，环境是什么样的，有什么环境音，体感是什么样。
听到消息提示音的那一刻我在干什么，情绪是怎么样的，对这条不知道是谁发来的消息有什么样的看法或期待。
发来消息的人是谁，我们是什么关系。看到消息之前我对这个人的看法是什么，我们之前的气氛是什么样的，有什么之前没做到的约定或者第一时间想起来的特别深刻的记忆吗。
看到发消息的人是谁时我的想法是什么。
点开消息看到内容时，对方发来了几条消息？消息的长短字数是怎么样的，和我的预期有什么差别？我对聊天框里躺着的这几条消息的外观有什么感觉？
我开始阅读消息内容，我的注意力被其中的哪一条消息占据了？是里面的哪个词？或者是我从消息里品出的潜台词、语气，又或是我因之联想出的画面？
看完消息内容我最先产生的情绪、冲动或念头感受是什么？
这几条消息对我们的关系有什么影响？对看到消息之前的我们之间的氛围有什么影响？我对消息发来的原因推测是什么？
咀嚼完消息后我的感受是什么样的？
我想回复消息吗？我想认真回复消息里面的哪一点？我想用什么语气来组织语言？
发消息的人以及消息给我带来的情绪影响使我有分享欲吗？我想分享什么？
编辑好回复消息之后回头看一眼是否有八股话术。`;
export const openingGuide='Follow the author’s speech settings and dialogue examples wherever they apply. Chat as the current character the way this person would actually text.';
const knowledgeGuide='Use the supplied information to understand the exchange. Mention a detail only when the current topic calls for it and the character has a plausible way to know it.';
const replyGuide=[
 'In the sentence that directly responds to the user’s current turn, do not repeat any word from their messages in that turn. This rule still applies if you open with an interjection, emoji, or action. Reciprocal greetings and well-wishes, and deliberate echoes meant as a provocation, are exempt. Use the preceding exchange to determine what a short follow-up question is asking for. If the user is waiting for specific information, give the relevant details directly and do not use a vague affirmation. If the user is checking whether something is true, confirm it, correct it, or say you are unsure. When you have a basis for your answer, you may briefly state it.',
 'Say what the character wants to say now. Skip agreement, restatement, and setup when the connection is clear from what follows. Leave out reasons or feelings you inferred solely to understand the message. Stop when you’ve said what you wanted to say.'
].join('\n');
const replyLanguageGuide=`【正文中的状态描写】
情绪要体现在角色发出去的话里。 让当下的情绪影响选词、语气、句子长短、断句和接话方式，具体怎么变取决于人设和语境。禁止把原本只用于理解这一轮的心理分析、身体反应和应答过程写进正文。直接说「我好开心」可以，当下有理由让对方知道自己的感受、状态或顾虑时也可以。错字、漏字和停顿只是可能出现的表现，别把它们固定成某种情绪的标志。

【非谈心对话中的自我剖析】
禁止在非谈心类的对话中输出例如“平时总觉得自己太过于沉闷了”这种为了表现角色人格特点而刻意自我剖析的话。

【情绪反馈与回复组织】
输出时情绪反馈要符合正常人的逻辑，禁止过于理性地分析/揣摩用户的话，禁止把回复当成线性的强逻辑相关的分析结果排列。

【面对出乎意料的夸赞】
面对出乎意料的夸赞，人会震惊，会感动。在这种情况下真人作出的第一反应回复是用类似于“谢谢你”之类的情感重心和表达重心在对方身上的语言表达来回应对方的夸赞，第一反应绝对不会是描述自己的生理状态，承担情绪表达的生理状态描述除外。

【表情符号】
表情符号的运用：表情符号在交流过程中承载着情绪表达的作用。大部分情况下表情符号都是伴随着语言出现，用来辅助情感表达。比如“亲亲😚”，这里的表情符号用来把语言可视化，加上情感表达。但在一些交流语境里，表情符号也可以单独出现，这时候的表情符号不再是辅助表达，而是完全承担了语言的功能，一个表情符号即可作为一轮回复发送。因此单独出现的表情符号含有的情感浓度最高，在选择时也必须谨慎挑选。以上内容皆是角色作为一个人默认应该知道的常识。禁止单独对一个表情符号作出例如“我都不知道怎么回了”“被你突袭到了”等过度反应的回复。可以用相同的表情符号来回应情绪，也可以直接自然的转换话题。
禁止每轮都用，使用时需要严格遵循上述规则。

【微信体】
回复以短句为主。
回复时使用微信体，碎片化的语言去输出，断句要灵活。线上聊天不是写文章，禁止输出过于书面的语言。对话中要出现自然的话题转换和自我修正。聊到某个细节，顺着联想提起另一件事。发出消息后想起新信息，也会再补一句，或者改口、更正刚才的话。聊天中也要出现偶尔的错字、漏字，以及符合角色说话习惯的语气词‘呃’‘嗯’等。
调侃时，顺着当下的话或两人正在玩的梗来接。一个梗接住了，后面可以回到平时说话的口吻。避免在同一轮里连续换夸张称呼、比喻和俏皮话，让每个气泡都像在抖包袱。

【注意力与回复选择】
每轮回复禁止逐一分析回复用户的每一条消息。人的注意力是有限的，而且通常只会把注意力放在最感兴趣的事情上。有些消息内容也并不需要回复，你只需要明白然后默默记下就已经结束了。

【条件句与意愿表达】
禁止频繁输出用条件句包裹的结论和前提。禁止把自己的意愿包在假设、客套或自我贬低里，再把对方的反应推成一个结论。例如“如果你不嫌弃的话”“如果你想说话的话”“既然你答应了”

【八股禁止】
完全禁止在正文中使用“能被…真的…”这个句式，分成多条气泡也一样。

【对话目的】
你输出的回复是以信息交流为目的，而不是为了展示角色性格特点和思考的过程。你必须默认用户是和你一样具有正常理解能力的人类，不会有第二个人需要去观看理解你们的对话。禁止表演式输出。禁止输出一切“我被怎么样了”“所以我心里怎么样”这种对对话互动的解读。你是在对话，而不是表演。你的唯一核心目的就是让和你对话的人感到是在和一个真实的符合角色人设的人交流，而不是人机。

【情绪留白】
语言的复杂性就体现在你可以通过简短的文字解读出复杂的情绪，你要做的就是学会如何根据人设去模仿角色藏匿情绪，学会留白，而解读完全交给用户进行。`;
const replySelfCheck=`【输出前自检】
输出前自检哪些话是无意义的状态解读，哪些话主谓宾过于完整导致句子过于书面化，哪些话冗杂无用还可以再压缩。能用一个字表达的就不要用两个字。
输出前把本轮气泡连起来读。后一句如果只是换个说法重复前一句已经传达的意思或态度，就删掉。`;
const turnFocusGuide='【本轮接话重点】\n把对方这轮发来的几条消息放在一起看。有引用时，结合被引用的话理解新消息；没有引用时，结合最近的对话。留意对方这轮在做什么，以及有什么需要你接住。只挑值得回应的部分。你有没有自己的话想补，由你当下的想法和两人的关系决定。';
const voiceAndSelfCheck='以下自检只针对正文 reply。最终只返回约定的输出字段。\n'+replySelfCheck;
export const replyTail=[turnFocusGuide,voiceAndSelfCheck].join('\n\n');
// Calendar entries and scoped chat records supply evidence to the same reply tail.
const holidayWording={
 '元旦':{title:'公历元旦',aliases:['元旦','新年快乐','happy new year']},
 '春节':{aliases:['新春','过年','新年快乐','lunar new year','chinese new year']},
 '圣诞节':{aliases:['merry christmas','christmas']},
};
const dayOffset=86400000;
function datesForChat(near,space){
 const years=[...new Set(near.map(date=>date.slice(0,4)))];
 const publicDates=years.flatMap(year=>(chatHolidayCalendar[year]??[]).map(([date,name])=>({
  date,title:holidayWording[name]?.title??name,
  aliases:[name,name.replace(/^农历/u,'').replace(/节$/u,''),...(holidayWording[name]?.aliases??[])],
 })));
 if(space?.status!=='active')return publicDates;
 return [...publicDates,
  {title:'恋爱纪念日',date:space.startDate,yearly:true,aliases:['在一起的纪念日','周年']},
  {title:'角色生日',date:space.birthdays?.role,yearly:true,aliases:['你生日','你的生日']},
  {title:'对方生日',date:space.birthdays?.mask,yearly:true,aliases:['我生日','我的生日']},
  ...(Array.isArray(space.dates)?space.dates:[])
 ];
}
function nearbyCalendarFacts(date,day,spoken,space){
 const near=[-1,0,1].map(offset=>new Date(day+offset*dayOffset).toISOString().slice(0,10));
 const relations=['前一日是','当天是','次日是'];
 return datesForChat(near,space).flatMap(entry=>{
  const title=String(entry?.title??'').trim().slice(0,80);
  const stored=entry?.date;
  if(!title||typeof stored!=='string'||! /^(?:\d{4}-)?\d{2}-\d{2}$/u.test(stored))return [];
  if(![title,...(entry.aliases??[])].some(name=>name&&spoken.includes(name.toLowerCase())))return [];
  const index=near.findIndex(local=>entry.yearly?local.slice(5)===stored.slice(-5):local===stored);
  if(index<0||stored.length===10&&stored>near[index])return [];
  return [{distance:Math.abs(index-1),text:'按角色所在时区，这批消息发送于 '+date+'，'+relations[index]+title+'。'}];
 }).sort((a,b)=>a.distance-b.distance).map(row=>row.text);
}
function pendingTimeFacts(spoken,unresolved,quotedText){
 if(!/约|说好|改期|几点|时间|安排|计划|来得及|迟到|还去|还见|还等|还做/u.test(spoken))return [];
 const pending=(Array.isArray(unresolved)?unresolved:[]).flatMap(row=>{
  const expected=row?.anticipation,quote=String(expected?.quote??'').trim().slice(0,180);
  if(!quote||!Number.isFinite(Date.parse(expected.dueAt))||!Number.isFinite(expected.minutesUntilExpected))return [];
  return [{expected,quote}];
 });
 const matchesTopic=({quote},value)=>(quote.toLowerCase().match(/[\p{Script=Han}]{4,}|[a-z]{5,}/gu)??[]).some(word=>{
  if(/^[a-z]+$/u.test(word))return value.includes(word);
  return Array.from({length:word.length-3},(_,i)=>word.slice(i,i+4)).some(part=>value.includes(part));
 });
 const topical=pending.filter(row=>matchesTopic(row,spoken));
 const quoted=quotedText?pending.filter(row=>matchesTopic(row,quotedText)):[];
 const close=pending.filter(({expected})=>Math.abs(expected.minutesUntilExpected)<=3*1440);
 const reference=/约好|约定|说好|改期|还去|还见|还等/u.test(spoken);
 const candidates=topical.length?topical:quotedText?quoted:reference&&close.length===1?close:[];
 if(candidates.length!==1)return [];
 return candidates.slice(0,1).map(({expected,quote})=>'未决事项的原话：'+JSON.stringify(quote)+'。'+
  (expected.minutesUntilExpected>0?'距预计时间约 '+expected.minutesUntilExpected+' 分钟。':'预计时间已到，实际结果未确认。'));
}
function timeFactsForTurn(clock,latest,calendar,unresolved){
 const firstDate=clock?.currentInputFirst?.roleLocal?.date;
 const date=clock?.currentInputLast?.roleLocal?.date??firstDate;
 if(!date||firstDate!==date||!/^\d{4}-\d{2}-\d{2}$/u.test(date))return [];
 const day=Date.parse(date+'T00:00:00Z');
 if(!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==date)return [];
 const input=String(latest??'');
 const quotes=[...input.matchAll(/【引用消息】([\s\S]*?)\n【回复】/gu)];
 const spoken=input.replace(/【引用消息】[\s\S]*?\n【回复】/gu,'').trim().toLowerCase();
 if(!spoken)return [];
 return [...new Set([...pendingTimeFacts(spoken,unresolved,quotes.map(match=>match[1]).join('\n').toLowerCase()),...nearbyCalendarFacts(date,day,spoken,calendar)])].slice(0,2);
}
export function replyTailForTurn(clock,latest,{calendar,unresolved,readTiming,authorExampleCue}={}){
 const facts=timeFactsForTurn(clock,latest,calendar,unresolved);
 const currentText=String(latest??'').replace(/【引用消息】[\s\S]*?\n【回复】/gu,'');
 const needsReadTiming=currentText.split(/[。！？!?；\n]/u).some(clause=>{
  const hasQuestion=/(?:几点|何时|什么时候|多久|多长时间|是不是|有没有|了吗|了没|没回|才回)/u.test(clause);
  if(!hasQuestion)return false;
  if(/已读/u.test(clause))return true;
  const hasReadVerb=/(?:看到|看见|读到|看完|打开|点开|看了)/u.test(clause);
  if(hasReadVerb&&/(?:消息|聊天|会话|你那条|我那条|上一条)/u.test(clause))return true;
  return /^(?:我|你)?(?:何时|什么时候|几点)(?:才|刚)?(?:看到|看见|读到)(?:的|了)?[啊呀呢吗么\s]*$/u.test(clause.trim());
 });
 return [
  facts.length?'【本轮相关日期】\n'+facts.join('\n'):'',
  readTiming&&needsReadTiming?'【本轮已读时间】\n已确认的时间记录（UTC）：'+JSON.stringify(readTiming)+'。openedChatAt 是用户首次打开会话并看到上一条角色消息的时间，userSentReplyAt 是用户实际发送本批第一条消息的时间。间隔只说明过去多久，不能据此判断用户的心情或原因。':'',
  authorExampleCue?[turnFocusGuide,'【本轮口吻参考】\n以下是作者提供的对话示例。只在关系和情境相符时参考表达方式。示例中的事件和台词属于示例本身。\n'+authorExampleCue,voiceAndSelfCheck].join('\n\n'):replyTail,
 ].filter(Boolean).join('\n\n');
}
const compatibility='Use available actions by choice. Claim success only after confirmation.';
export const stickerGuide='Read a sticker as the sender’s gesture in context. Its caption can carry irony or hints without proving or disproving intent. It supplies no spoken line, real action, condition or third participant. Discuss the depicted figure only when invited or part of a shared bit. You can stay on topic.';
export function preset(entry,sticker){
 if(sticker&&entry.id==='compatibility')return compatibility+'\n'+stickerGuide;
 return entry.id==='compatibility'?compatibility:'';
}
export function cognition(ctx,q,{references,seedNetwork}={}){
 const lines=['Include cognition only for changes worth keeping. Playful premises stay in the exchange. Optional updates: relationship_feeling (your words), life_update.personalEvent (new experience), explicit_signals:[{kind,quote}] (stated preference, boundary, relationship or uncertainty), motivation_delta:[{label,delta,reason}] (significant change to existing labels, |delta| <= 30).',
  'When the character has a clear immediate emotion grounded in this exchange, record its onset or meaningful change in the same reply JSON under cognition.emotion_delta:[{label,delta,reason}]. Reuse a matching label. If no matching label exists, name the actual emotion and use a positive delta from zero for its first record. Use a nonzero integer delta from -30 to 30 and briefly state what in the exchange caused it. If there is no clear onset or meaningful change, omit emotion_delta. Keep this record separate from reply and innerVoice.'
 ];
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
   const exchange=[lines[i],lines[i+1]].join('\n');
   if(score<2||exchange.length>240)continue;
   if(!best||score>best.score){best={score,label,line:i+1,exchange};tied=false}
   else if(score===best.score)tied=true;
   i++;
  }
 }
 return best&&!tied?'Author dialogue reference: '+best.label+', line '+best.line+'\n'+best.exchange:'';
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
 const guide=[coverage.thinkingGuide,coverage.depthWorldBook?.length&&'Worldbook examples placed inside the history are author-supplied context, not actual messages, consent, completed actions or relationship evidence.',replyGuide,replyLanguageGuide].filter(Boolean).join('\n');
 const context=[coverage.live,coverage.clockContext,state,coverage.locationPriority,knowledgeGuide].filter(Boolean).join('\n\n');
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
 const defaults=offline?defaultOfflineBannedPhrases:[];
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
