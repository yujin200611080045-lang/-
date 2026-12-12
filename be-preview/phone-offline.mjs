// Offline prose sessions are independent from ordinary chat and scoped to one person and identity.
export const DEFAULT_OFFLINE_RANGE=Object.freeze({min:800,max:1500});
export function validateOfflineRange(min,max){
 if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min<100||max>12000||max<min)throw Error('请输入 100–12000 之间的整数，且最大字数不得小于最小字数');
 return {min,max};
}
export function offlineThread(threads,roleId){
 const t=threads&&Object.hasOwn(threads,roleId)?threads[roleId]:null;
 let range;try{range=validateOfflineRange(t?.range?.min,t?.range?.max)}catch{range={...DEFAULT_OFFLINE_RANGE}}
 return {range,presetId:typeof t?.presetId==='string'?t.presetId:'builtin-natural',messages:Array.isArray(t?.messages)?t.messages.filter(r=>r&&['user','assistant'].includes(r.role)&&typeof r.content==='string'):[]};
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
// Writing presets are deliberately independent of API settings and the ordinary-chat prompt.
export const OFFLINE_PRESET_SCHEMA=1;
export const OFFLINE_POV=Object.freeze({
 first:'叙述以第一人称展开，叙述者只描述自己的感知、行动和所能观察的对方表现。直接对白遵循实际说话人。',
 second:'叙述使用人物姓名或代词描写其行为，以“你”称呼正在与其相处的人。不要混淆人称；直接对白不受旁白人称限制。',
 third:'采用第三人称有限视角，跟随当前人物的感知与行动；对方使用已知姓名或自然称谓，不代写其尚未表露的心理。',
 custom:'遵循预设条目中指定的视角；如未指定，延续本篇已有的叙述视角。'
});
const BASE_RULES=[
 {id:'foundation',name:'叙事基础',group:'基础',phase:'opening',enabled:true,content:'以连贯的小说正文承接此刻相处的经历。人物拥有自己的生活、性格、感受与边界；呈现具体行动、自然对白、环境与可感知的情绪，而非解释设定。'},
 {id:'behavior',name:'人物行为',group:'人物与情节',phase:'writing',enabled:true,content:'让人物依据自身性格、需求、关系和现场条件自然作出选择，也可以主动开始话题、处理自己的事、犹豫、拒绝或保持沉默。通过实际行为与对白体现情绪，不机械回应每一句话。'},
 {id:'style',name:'文风控制',group:'表达',phase:'writing',enabled:true,content:''},
 {id:'plot',name:'剧情推进',group:'人物与情节',phase:'writing',enabled:true,content:'承接这一刻已经发生的动作与话语，推进能够自然发生的后续；不必每篇强行制造冲突、暧昧或转折，日常停顿也可以成立。篇章在自然的可回应处收束，不替对方作决定。'}
];
const STYLES=[
 ['natural','自然小说','文字克制、清楚而有层次。选取与情境相关的细节，以具体动作和有个人特点的对白推进，长短句随场景变化。'],
 ['daily','细腻日常','留意平常生活中有意义的小动作、停顿、物件与习惯。情感从交流的细节显现，语言自然轻盈，不将每次普通接触放大成重大情绪。'],
 ['literary','文学叙事','注重语言的节奏、叙事留白和有来由的意象。细节应属于眼前的生活；比喻少而贴切，允许不把人物的心思讲透。'],
 ['cinema','电影镜头','以可观察的行动、距离、声音、空间与光线组织场景，随人物注意力自然切换。镜头服务于事件，不逐项罗列感官。'],
 ['realist','冷调写实','表达简练明确，着重动作、事实与实际对白。允许平静、迟疑、笨拙和未尽之意，不刻意美化每个瞬间。']
];
export const OFFLINE_DEFAULT_PRESET_ID='builtin-natural';
const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
export function offlineBuiltinPresets(){
 return STYLES.map(([id,name,style])=>({schema:OFFLINE_PRESET_SCHEMA,id:'builtin-'+id,name,builtin:true,pov:'third',povText:'',entries:BASE_RULES.map(e=>({...e,content:e.id==='style'?style:e.content}))}));
}
// Optional original prose excerpts are kept in editable presets, not shipped in built-ins.
export const OFFLINE_EXAMPLE_LIMIT=40;
export const OFFLINE_EXAMPLE_COUNT=5;
export const OFFLINE_EXAMPLE_CHARS=1200;
export function normalizeOfflineExamples(raw){
 const rows=[],seen=new Set();
 for(const item of Array.isArray(raw)?raw.slice(0,OFFLINE_EXAMPLE_LIMIT):[]){
  const content=clean(item?.content,24000),id=clean(item?.id,120),name=clean(item?.name,80);
  if(!id||!name||!content||seen.has(content)||rows.some(r=>r.id===id))continue;
  seen.add(content);rows.push({id,name,content,enabled:item.enabled!==false});
 }
 return rows;
}
export function selectOfflineExamples(raw,random=Math.random){
 const pool=normalizeOfflineExamples(raw).filter(r=>r.enabled),picked=[];
 while(pool.length&&picked.length<OFFLINE_EXAMPLE_COUNT){
  const index=Math.min(pool.length-1,Math.max(0,Math.floor(random()*pool.length)));
  const [row]=pool.splice(index,1);
  // Choose a contiguous excerpt at a paragraph boundary; avoid stitching unrelated fragments.
  const starts=[0,...Array.from(row.content.matchAll(/\r?\n+/g),m=>m.index+m[0].length)].filter(i=>row.content.length-i>=Math.min(500,row.content.length));
  const start=row.content.length<=OFFLINE_EXAMPLE_CHARS?0:(starts[Math.min(starts.length-1,Math.floor(random()*starts.length))]??0);
  let content=row.content.slice(start,start+OFFLINE_EXAMPLE_CHARS);
  if(start+content.length<row.content.length){
   const paragraphEnd=content.lastIndexOf('\n');
   const sentenceEnd=Math.max(content.lastIndexOf('。'),content.lastIndexOf('！'),content.lastIndexOf('？'))+1;
   const end=paragraphEnd>=500?paragraphEnd:sentenceEnd>=500?sentenceEnd:content.length;
   content=content.slice(0,end).trimEnd();
  }
  if(content)picked.push({...row,content});
 }
 return picked;
}
export function normalizeOfflinePreset(raw,{id}={}){
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.entries))throw Error('预设格式不正确');
 const name=clean(raw.name,80);if(!name)throw Error('请填写预设名称');
 const presetId=clean(id??raw.id,120);
 if(!presetId||presetId.startsWith('builtin-'))throw Error('请使用自定义预设编号');
 const seen=new Set(),entries=[];
 for(const row of raw.entries.slice(0,60)){
  if(!row||typeof row!=='object')continue;
  const key=clean(row.id,120);if(!key||seen.has(key))continue;seen.add(key);
  const content=clean(row.content,12000),label=clean(row.name,80);if(!label)continue;
  entries.push({id:key,name:label,group:clean(row.group,60)||'自定义',phase:row.phase==='opening'?'opening':'writing',enabled:row.enabled!==false,content});
 }
 return {schema:OFFLINE_PRESET_SCHEMA,id:presetId,name,builtin:false,pov:Object.hasOwn(OFFLINE_POV,raw.pov)?raw.pov:'third',povText:clean(raw.povText,8000),entries,examplesEnabled:raw.examplesEnabled!==false,examples:normalizeOfflineExamples(raw.examples)};
}
export function offlinePresets(saved){
 const result=offlineBuiltinPresets(),seen=new Set(result.map(p=>p.id));
 for(const item of Array.isArray(saved)?saved.slice(0,120):[]){
  try{const p=normalizeOfflinePreset(item);if(!seen.has(p.id)){seen.add(p.id);result.push(p)}}catch{}
 }
 return result;
}
export function resolveOfflinePreset(saved,id){
 const list=offlinePresets(saved);return list.find(p=>p.id===id)??list[0];
}
export function cloneOfflinePreset(source,id,name){
 return normalizeOfflinePreset({...source,id,name,builtin:false},{id});
}
export function offlinePresetExport(preset){
 const {schema,name,pov,povText,entries}=preset;
 return {schema,name,pov,povText,entries:entries.map(e=>({...e})),examplesEnabled:preset.examplesEnabled!==false,examples:normalizeOfflineExamples(preset.examples)};
}
export function moveOfflineEntry(entries,id,toId){
 const from=entries.findIndex(e=>e.id===id),to=entries.findIndex(e=>e.id===toId);
 if(from<0||to<0||from===to||entries[from].phase!==entries[to].phase)return entries;
 const result=entries.slice();const [entry]=result.splice(from,1);result.splice(to,0,entry);return result;
}
// Keep only existing cognitive facts relevant to acting and continuity. No proposal/audit metadata,
// duplicate source persona, wall-clock metadata or separate numerical output requirements.
export function offlineCognition(context){
 if(!context||typeof context!=='object')return null;
 const out={};
 for(const key of ['personalLife','recentSituations','explicitSignals','selfReviews','otherProfile','behaviorFeedback','behaviorHabits','emotion','mood','motivation','self','memory','unresolved','beliefs','subconscious','aesthetic'])
  if(context[key]!==undefined)out[key]=context[key];
 if(context.personality){const {original,...rest}=context.personality;out.personality=rest}
 if(context.relationships){const {confirmedSetting,...rest}=context.relationships;out.relationships=rest}
 return Object.keys(out).length?out:null;
}
export function offlineSceneAnchor(messages,fallback){
 const first=messages.find(r=>r.role==='user'&&Number.isFinite(Date.parse(r.time)));
 return first?new Date(first.time).toISOString():new Date(fallback).toISOString();
}
export function offlinePrompt({persona='',identity='',worldBefore='',worldAfter='',relationship='',memory='',cognition=null,range=DEFAULT_OFFLINE_RANGE,messages=[],preset,sceneClock='',reroll=false,resolveRule=v=>v,exampleRandom=Math.random}){
 const {min,max}=validateOfflineRange(range.min,range.max);
 const selected=preset??offlineBuiltinPresets()[0],entries=selected.entries??[];
 const rules=phase=>entries.filter(e=>e.enabled&&e.phase===phase&&e.content.trim()).map(e=>'【'+e.name+'】\n'+resolveRule(e.content));
 const sceneOngoing=messages.some(row=>row.role==='assistant');
 const context=offlineCognition(cognition);
 const examples=selected.examplesEnabled===false?[]:selectOfflineExamples(selected.examples,exampleRandom);
 const system=[
  ...rules('opening'),
  worldBefore&&'【世界书（前置）】\n'+worldBefore,persona&&'【人物设定】\n'+persona,worldAfter&&'【世界书（后置）】\n'+worldAfter,
  identity&&'【相处对象】\n'+identity,relationship&&'【当前关系】\n'+relationship,
  !context&&memory&&'【相关长期记忆，仅供理解背景】\n'+memory,
  context&&'【已有认知与相关记忆，仅供理解人物】\n'+JSON.stringify(context)+'\n主观认识、推测与已经确认的事实不同；不得据此替对方决定想法或意愿。',
  '【场景连续性】\n'+(sceneOngoing?'承接已发生的线下篇章中的时间、地点、在场人物、物品与尚未完成的行动；根据实际情节或对方明确提出的时间变化推进。现实时间流逝不自动推进当前场景。':'根据对方给出的场景开篇；没有明确时间时，可自然建立时间与地点，不强行补全未知信息。')+(!sceneOngoing&&sceneClock?'\n开场时间参考（明确的场景设定优先）：'+sceneClock:''),
  ...rules('writing'),
  examples.length&&'【文体例文｜仅供表达参考】\n阅读以下彼此独立的原文片段，体会作者的措辞、节奏、叙述与联想方式，按当前场景自然选择。不继承例文中的人物、情节、设定或原句，不把例文视为已发生的经历；无需解释参考过程。\n'+examples.map((r,i)=>'—— 例文 '+(i+1)+' ——\n'+r.content).join('\n\n')+'\n—— 例文结束 ——',
  '【叙事视角】\n'+(OFFLINE_POV[selected.pov]??OFFLINE_POV.third)+(selected.pov==='custom'&&selected.povText?'\n'+resolveRule(selected.povText):'')+'\n本轮选择的人称为准，旧篇章仅提供已经发生的事实，不要求沿用旧人称。',
  '【篇章要求】\n尊重相处对象的自主性，不代写其未给出的动作、台词、感受或想法；不把猜测当事实，不编造已经确认的关系承诺。保持完整段落。正文目标 '+min+'–'+max+' 字（标题与题头不计入，中文汉字、英文单词计数）；自然展开，不重复填充。'+(reroll?' 本次从同一前文重新构思，采用新的表达与贴合人物的细节。':''),
  '【每篇格式】\n依次输出以下三个独立标记及对应内容，不输出说明或分析：\n【标题】\n简短贴合本篇的标题\n【题头】\n一至三句呼应本篇的文字，可为自创短句、意象、感受或确有出处的引用，不强制引用。\n【正文】\n完整正文，段落之间空行。实际说出口的直接对白统一用中文双引号“……”包裹；叙述、动作与内心描写不使用双引号。不要输出其他格式标记。'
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
