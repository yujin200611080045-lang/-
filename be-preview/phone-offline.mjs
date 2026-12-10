// Offline fiction sessions are independent from ordinary chat and scoped to one role and mask.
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
 const system=['【线下长文会话】这是虚构角色的独立叙事会话，而非手机短消息聊天。结合当前用户给出的场景、动作及前文，以自然连贯的长篇正文叙写角色的行为、环境、对话与可表达的情绪。尊重用户对其自身角色的控制，不擅自决定其未给出的动作、台词或想法；不要把虚构叙事当作现实发生的事。允许角色根据自身性格主动表达、犹豫、拒绝或改变主意。保持已有角色设定与场景连续性；不添加无依据的共同经历或关系承诺。不要机械复述设定、不要生成分析过程、JSON、聊天气泡或者逐句换行。使用完整段落，直接输出正文。'+
  '\n【本次篇幅】正文目标 '+min+'–'+max+' 字（中文汉字计字，英文按单词计，不计标点和空白）。在范围内自然展开，不用重复填充，不要突然截断；完整性优先。若前文有更旧的长度要求，以本次设置为准。',
  worldBefore&&'【世界书参考】\n'+worldBefore,persona&&'【角色设定】\n'+persona,worldAfter&&'【世界书参考】\n'+worldAfter,
  identity&&'【公开交谈对象】\n'+identity,relationship&&'【当前关系】\n'+relationship,memory&&'【已发生普通聊天的长期记忆，仅作背景】\n'+memory,
  cognition&&'【角色已有认知状态，仅作背景】\n'+JSON.stringify(cognition)+'\n注意自述、推测和事实不同，不将角色认知当作对方真实想法。'
 ].filter(Boolean).join('\n\n');
 return [{role:'system',content:system},...offlineHistory(messages)];
}
export function offlineResult(text,range,finishReason){
 const content=typeof text==='string'?text.trim():'';
 if(!content)throw Error('模型未返回正文');
 const words=offlineWordCount(content);
 return {content,words,outOfRange:words<range.min||words>range.max,truncated:finishReason==='length'};
}
