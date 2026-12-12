// Offline prose sessions are independent from ordinary chat and scoped to one person and identity.
export const DEFAULT_OFFLINE_RANGE=Object.freeze({min:800,max:1500});
export function validateOfflineRange(min,max){
 if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min<100||max>12000||max<min)throw Error('请输入 100–12000 之间的整数，且最大字数不得小于最小字数');
 return {min,max};
}
export function offlineThread(threads,roleId){
 const t=threads&&Object.hasOwn(threads,roleId)?threads[roleId]:null;
 let range;try{range=validateOfflineRange(t?.range?.min,t?.range?.max)}catch{range={...DEFAULT_OFFLINE_RANGE}}
 return {range,messages:Array.isArray(t?.messages)?t.messages.filter(r=>r&&['user','assistant'].includes(r.role)&&typeof r.content==='string'):[]};
}
// CJK characters are counted individually; other scripts/digit sequences count as words.
export function offlineWordCount(text){
 const cjk=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
 const value=String(text??''),chars=value.match(cjk)?.length??0;
 return chars+(value.replace(cjk,' ').match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)?.length??0);
}
export function offlineHistory(messages,maxChars=60000){
 const out=[];let size=0;
 for(const row of messages.slice(-30).reverse()){
  if(out.length&&size+row.content.length>maxChars)break;
  out.unshift({role:row.role,content:row.content});size+=row.content.length;
 }
 return out;
}
export function offlinePrompt({persona='',identity='',worldBefore='',worldAfter='',relationship='',memory='',cognition=null,range=DEFAULT_OFFLINE_RANGE,messages=[]}){
 const {min,max}=validateOfflineRange(range.min,range.max);
 const system=['【线下长文】以自然连贯的文学散文叙写此刻相处的经历，呈现人物的行动、环境、直接对白与可感知的情绪。每个人都有自己的生活、性格、感受和边界，可以主动表达、犹豫、拒绝或改变主意。尊重对方的自主性，不替对方决定未给出的动作、台词、感受或想法。不编造没有依据的共同经历或关系承诺；保持前文、人物性格与情境连续。采用完整段落，不输出说明、分析、聊天气泡或元叙事。'+
  '\n【每篇格式】每次必须依次输出以下三部分，每个标记独占一行：\n【标题】\n简短且贴合当下情境的标题\n【题头】\n一至三句与本篇呼应的文字，可以是自然意象、短句、感受或确有出处的引用，不强制引用，不虚构出处。\n【正文】\n完整正文，段落之间空行。人物实际说出口的直接对白统一用中文双引号“……”包裹，叙述、动作和内心描写不使用双引号。不要添加其他格式标记。'+
  '\n【本次篇幅】正文目标 '+min+'–'+max+' 字（中文汉字计字，英文按单词计，不计标点和空白，标题与题头不计入）。在范围内自然展开，不重复填充，不突然截断；完整性优先。若前文有更旧的长度要求，以本次设置为准。',
  worldBefore&&'【世界书参考】\n'+worldBefore,persona&&'【人物设定】\n'+persona,worldAfter&&'【世界书参考】\n'+worldAfter,
  identity&&'【公开交谈对象】\n'+identity,relationship&&'【当前关系】\n'+relationship,memory&&'【已发生普通聊天的长期记忆，仅作背景】\n'+memory,
  cognition&&'【已有认知状态，仅作背景】\n'+JSON.stringify(cognition)+'\n注意自述、推测和事实不同，不将自己的推测当作对方真实想法。'
 ].filter(Boolean).join('\n\n');
 return [{role:'system',content:system},...offlineHistory(messages)];
}
// Strictly validate the three sections so a malformed answer never appears as a finished chapter.
export function offlineResult(text,range,finishReason){
 const raw=typeof text==='string'?text.trim():'';
 if(!raw)throw Error('没有收到正文，请稍后再试');
 const match=raw.match(/^【标题】[ \t]*\r?\n?([\s\S]+?)\r?\n【题头】[ \t]*\r?\n?([\s\S]+?)\r?\n【正文】[ \t]*\r?\n?([\s\S]+)$/);
 if(!match||!match.slice(1).every(part=>part.trim()))throw Error('本篇缺少标题、题头或正文，请重试');
 const [,title,epigraph,content]=match.map(part=>part.trim());
 const words=offlineWordCount(content);
 return {title,epigraph,content,words,outOfRange:words<range.min||words>range.max,truncated:finishReason==='length'};
}
// Keep punctuation and text intact; only direct dialogue gets a separate font.
export function offlineProse(text){
 return String(text??'').trim().split(/\r?\n+/).map(p=>p.trim()).filter(Boolean).map(p=>p.split(/(“[^”]*”|「[^」]*」|『[^』]*』|"[^"\n]*")/g).filter(Boolean).map(value=>({text:value,dialogue:/^(?:“[^”]*”|「[^」]*」|『[^』]*』|"[^"\n]*")$/.test(value)})));
}
