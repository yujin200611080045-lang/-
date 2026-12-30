// Opt-in asynchronous fictional serial; no forced daily article or shared chat request.
import {offstageCategories,offstageTags,offstageLabels,offstagePrimary,offstageQualities,validOffstageKind,offstageSchedule,directorModes} from './offstage-data.mjs?v=3';
import {DEFAULT_OFFLINE_RANGE,validateOfflineRange,offlineWordCount,offlineBuiltinPresets,selectOfflineExamples} from './phone-offline.mjs?v=62';
export {offstageSchedule};
export function hereWritingRange(input){
 try{return validateOfflineRange(input?.min,input?.max)}catch{return {...DEFAULT_OFFLINE_RANGE}}
}
export function hereWritingPrompt({preset,range,resolveRule=v=>v,exampleRandom=Math.random}={}){
 const {min,max}=hereWritingRange(range),selected=preset??offlineBuiltinPresets()[0];
 // Shared language presets, not the offline scene/interaction instructions.
 const rules=(selected.entries??[]).filter(e=>e.enabled&&e.content?.trim()&&!['foundation','behavior','plot'].includes(e.id)).map(e=>'【'+e.name+'】\n'+resolveRule(e.content));
 const examples=selected.examplesEnabled===false?[]:selectOfflineExamples(selected.examples,exampleRandom);
 return ['【此间文风｜'+selected.name+'】',...rules,examples.length?'【文体例文｜仅供表达参考】\n体会措辞、节奏、叙述与联想，不继承人物、情节、原句或情感强度；不视为真实经历。\n'+examples.map((r,i)=>'—— 例文 '+(i+1)+' ——\n'+r.content).join('\n\n')+'\n—— 例文结束 ——':'','此间始终保持角色第三人称有限视角与自主生活逻辑；文风只改变表达，不改变人物事实、行动选择、认知证据或输出协议。','【篇章字数】正文目标 '+min+'–'+max+' 字（中文汉字、英文单词，标题、副标题和结构化信息不计入）；自然展开，勿以重复动作、感官或心理解释凑字，不为达到字数强行制造情节。'].filter(Boolean).join('\n\n');
}
export const hereLiteraryHeadingRule='【文学性标题与副标题】先完成正文，再从本篇独有的物件、动作、声音、语言、反差或细小转折提炼题目。标题优先4–14字，可为短语、片段或具体意象，含蓄、有辨识度，不写成时间地点加事件的日记标题，不用“某某之后的某某”“一次……”“……的一天”等机械结构；不把抽象词、华丽比喻、季节、光影当成万能装饰，不强行诗化普通生活。副标题是独立题记，原创一至两句，8–72字，和标题、正文相互映照，允许留白、反讽、平静的观察或具体感官细节，不复述剧情摘要，不直接解释角色心情，不从正文机械摘抄，不编造正文之外的事件、对白或事实，不伪造名人引文。标题和副标题不必都用比喻；参考近期篇名避免句式和意象重复。';
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const formatError=(message)=>Object.assign(Error(message),{code:'OFFSTAGE_FORMAT'});
// Only accept one unambiguous JSON result, including a single fenced or prefaced object.
function readOffstageObject(raw){
 const input=String(raw??'').trim();
 if(!input)throw formatError('模型返回空内容');
 let v;try{v=JSON.parse(input)}catch{
  const found=[];let start=-1,depth=0,quoted=false,escaped=false;
  for(let i=0;i<input.length;i++){
   const c=input[i];
   if(depth===0){if(c==='{'){start=i;depth=1}continue}
   if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue}
   if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){try{found.push(JSON.parse(input.slice(start,i+1)))}catch{}}
  }
  const candidates=found.filter(x=>x&&typeof x==='object'&&(Object.hasOwn(x,'action')||Object.hasOwn(x,'article')||Object.hasOwn(x,'title')&&Object.hasOwn(x,'body')));
  if(candidates.length!==1||depth!==0)throw formatError(candidates.length>1?'返回了多个互相冲突的 JSON 对象':'模型未返回完整的幕外 JSON');
  v=candidates[0];
 }
 if(!v||typeof v!=='object'||Array.isArray(v))throw formatError('返回的 JSON 不是对象');
 return v;
}
// New original epigraphs are author-layer text; old exact excerpts remain compatible.
export function chapterSubtitle(article){
 const body=String(article?.body??''),provided=typeof article?.subtitle==='string'?article.subtitle.trim():'';
 if(provided.length>=8&&provided.length<=72&&!/[\r\n]/.test(provided)&&(article?.subtitleMode==='original'||body.includes(provided)))return provided;
 const sentences=(body.match(/[^。！？!?\n]+[。！？!?]+[”’」』]?/g)??[]).map(v=>v.trim()).filter(v=>v.length>=12&&v.length<=64);
 const ranked=sentences.map((v,i)=>({v,score:(/心|光|风|静|暖|冷|想|忽然|仿佛|慢慢|记得|声音|窗|夜|雨|手|呼吸/.test(v)?3:0)+(v.length>=20&&v.length<=45?2:0)+(i>0?1:0)-(/^[“「]|\d{2}:\d{2}/.test(v)?2:0)})).sort((a,b)=>b.score-a.score);
 if(ranked.length)return ranked[0].v;
 const phrase=(body.match(/[^。！？!?，、；;\n]+[，、；;。！？!?]?/g)??[]).map(v=>v.trim()).find(v=>v.length>=8&&v.length<=48);
 return phrase??'';
}
export function parseHereCreative(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const action=value.action,id=clean(value.id,80),brief=clean(value.brief,300);
 if(action==='draft'&&brief)return {action,brief};
 if(['revise','sequel','edition'].includes(action)&&id&&brief)return {action,id,brief};
 if(action==='share'&&id){
  if(value.unlock==null)return {action,id};
  const u=value.unlock;
  if(u?.type==='previous')return {action,id,unlock:{type:'previous'}};
  if(u?.type==='time'&&Number.isSafeInteger(u.minutes)&&u.minutes>=1&&u.minutes<=525600)return {action,id,unlock:{type:'time',minutes:u.minutes}};
  return null;
 }
 return null;
}
export function parseOffstage(raw,range){
 const v=readOffstageObject(raw);
 const a=v.article??(v.title&&v.body?v:null);
 const explicit=typeof v.action==='string'?v.action.trim().toLowerCase():v.action;
 // A missing action can be recovered only from a complete article, never inferred as wait.
 const action=explicit??(a?'publish':null);
 if(!['wait','publish'].includes(action))throw formatError('缺少有效 action（应为 wait 或 publish）');
 if(action==='wait'&&a)throw formatError('wait 与文章内容冲突');
 const value=typeof v.nextMinutes==='string'&&/^\d+(?:\.\d+)?$/.test(v.nextMinutes.trim())?Number(v.nextMinutes):v.nextMinutes;
 // The delay is scheduling metadata, not fictional evidence. Missing delay may use a safe fallback.
 const minutes=Number.isFinite(value)&&value>0?Math.max(15,Math.min(10080,Math.round(value))):120;
 if(action==='wait')return {minutes};
 const title=clean(a?.title,80),body=clean(a?.body,48000),summary=clean(a?.summary,220),thread=clean(a?.thread,48),reason=clean(a?.reason,180);
 const floor=range?Math.min(180,hereWritingRange(range).min):180;
 const missing=[!title?'title':'',(range?offlineWordCount(body):body.length)<floor?'body（至少'+floor+'字）':'',!summary?'summary':'',!thread?'thread':'',!reason?'reason':'',!validOffstageKind(a??{})?'tags':''].filter(Boolean);
 if(missing.length)throw formatError('幕外篇章缺少 '+missing.join('、'));
 if(range&&(typeof a.subtitle!=='string'||a.subtitle.trim().length<8||a.subtitle.trim().length>72||/[\r\n]/.test(a.subtitle.trim())))throw formatError('篇章缺少有效原创副标题（8至72字）');
 const originalSubtitle=range?true:a.subtitleMode==='original';
 const social=(Array.isArray(a.social)?a.social:[]).slice(0,3).filter(s=>s&&typeof s==='object'&&['meet','interact'].includes(s.action)&&clean(s.evidence,500).length>=4&&body.includes(clean(s.evidence,500))).map(s=>({...s,evidence:clean(s.evidence,500)}));
 const tags=offstageTags(a),qualities=offstageQualities(a);
 return {minutes,creative:parseHereCreative(v.creative),article:{title,body,summary,thread,reason,subtitle:chapterSubtitle({...a,body,subtitleMode:originalSubtitle?'original':a.subtitleMode}),...(originalSubtitle?{subtitleMode:'original'}:{}),kind:tags[0]??a.kind,...(tags.length?{tags}:{}),...(qualities.length?{qualities}:{}),social,...(typeof a.experience?.evidence==='string'&&a.experience.evidence.trim().length>=4&&a.experience.evidence.trim().length<=500&&body.includes(a.experience.evidence.trim())?{experience:{evidence:a.experience.evidence.trim()}}:{}),lifeUpdate:a.lifeUpdate&&typeof a.lifeUpdate==='object'?a.lifeUpdate:undefined,...(a.director&&typeof a.director==='object'?{director:a.director}:{})}};
}
export const offstageOutputContract='【本轮最终输出协议，优先于资料中的聊天格式】若正文里角色有具体想留给当前聊天对象分享的个人见闻，可在 article.lifeUpdate.share 填 {action:"keep",topic,why,evidence}，写明想说的细节、动机和正文逐字证据（至少四个字符）。无需特意写到对方，私人经历默认保留。本轮是第三人称幕外生活观测，不是聊天回复、心声或气泡。人设、语言资料和世界书只用于理解人物与世界；不得用其中的聊天输出格式替代本协议。只输出一个合法 JSON 对象，不加 Markdown、解释、思考过程或其他字段包装。若无值得记录的内容，输出 {"action":"wait","nextMinutes":120}。若有，输出 {"action":"publish","nextMinutes":180,"article":{"title":"文学性题目","subtitle":"原创题记","subtitleMode":"original","body":"完整第三人称正文（遵守本轮字数设置）","summary":"角色亲历摘要","thread":"故事线名称","tags":["daily"],"reason":"推送理由","social":[],"lifeUpdate":{}}}。action 必填且只能为 wait 或 publish；nextMinutes 为数字；publish 的 article 六个核心字段 title/body/summary/thread/tags/reason 必填。所有正文换行须用合法 JSON 转义。article.subtitle 必填：原创题记，8至72字，subtitleMode 固定为 original；题记只用于阅读，不作为认知事实或亲历证据；可按正文证据增加其他可选字段，不编造证据。';
// A bounded projection of actual recorded contact, never a quota or prediction.
export function hereSocialContext({personalLife={},socialNetwork={},roleSchedule={},previous=[],instant,query=''}={}){
 const now=Date.parse(instant),days=7*86400000;
 const valid=t=>Number.isFinite(now)&&Number.isFinite(Date.parse(t))&&Date.parse(t)<=now;
 const all=personalLife.social?.people??[],stats=new Map(),encounters=personalLife.social?.encounters??[];
 const cue=[query,...(roleSchedule.today??[]).map(r=>[r.title,r.location,r.note].filter(Boolean).join(' '))].join(' ').toLowerCase();
 const relevant=p=>p.name&&cue.includes(p.name.toLowerCase())?100+Math.min(p.name.length,48):p.context&&cue.includes(p.context.toLowerCase())?1:0;
 for(const e of encounters){if(!valid(e.time))continue;const row=stats.get(e.personId)??{count:0,last:null};row.count++;if(!row.last||Date.parse(e.time)>=Date.parse(row.last.time))row.last=e;stats.set(e.personId,row)}
 const ordered=all.filter(p=>valid(p.firstRecordedAt??p.firstMetAt)).slice().sort((a,b)=>relevant(b)-relevant(a)||(Date.parse(stats.get(b.id)?.last?.time??b.lastMetAt)||0)-(Date.parse(stats.get(a.id)?.last?.time??a.lastMetAt)||0));
 const people=ordered.slice(0,12).map(p=>{
  const row=stats.get(p.id),at=row?.last?.time??p.lastMetAt;
  return {id:p.id,...(p.networkId?{networkId:p.networkId}:{}),name:clean(p.name,48),context:clean(p.context,100),firstRecordedAt:p.firstRecordedAt??p.firstMetAt,lastRecordedAt:valid(at)?at:null,daysSinceRecordedContact:valid(at)?Math.floor((now-Date.parse(at))/86400000):null,visibleEncounterCount:row?.count??0,...(row?.last?{lastEncounter:clean(row.last.text,180),impression:clean(row.last.impression,120)}:{})};
 });
 const known=(socialNetwork.people??[]).filter(p=>p.id!=='self'&&p.id!=='peer').slice().sort((a,b)=>relevant(b)-relevant(a)).slice(0,20).map(p=>({id:p.id,name:clean(p.name,48),context:clean(p.context,100)}));
 const recentChapters=previous.filter(p=>valid(p.time)&&now-Date.parse(p.time)<=days);
 return {known,people,recordedSocialChaptersLast7Days:recentChapters.filter(p=>offstagePrimary(p)==='social').length,recentNewContacts:all.filter(p=>!p.networkId&&valid(p.firstMetAt)&&now-Date.parse(p.firstMetAt)<=days).length,opportunities:(roleSchedule.today??[]).slice(0,16).map(r=>({title:clean(r.title,80),location:clean(r.location,100),note:clean(r.note,120),kind:r.kind,start:r.start,end:r.end,status:r.status})),coverage:'partial-records-not-complete-social-life'};
}
export function hereModelContext(context){
 const {socialHistory,chapterHistory,fullSocialGraph,...bounded}=context;
 const socialContext=hereSocialContext({...bounded,socialNetwork:fullSocialGraph??bounded.socialNetwork,personalLife:socialHistory?{...bounded.personalLife,social:socialHistory}:bounded.personalLife,previous:chapterHistory??bounded.previous,query:[bounded.director?.text,bounded.personalLife?.activity?.name,...(bounded.personalLife?.plans??[]).map(p=>p.text)].filter(Boolean).join(' ')});
 return {...bounded,socialContext};
}
export const hereSocialRule='【社会生活与机会】根据完整原始人设、有效世界书、年龄阶段、职业、居住与活动环境、个人意愿和日程理解社交机会。已有家人、朋友、同学、同事和熟人优先自然延续：共事、偶尔联络、共同活动、意见分歧或重新联系；有社交机会不等于必然交往。只有符合具体场景且确实开始有意义的接触时才认识新人，陌生人擦肩、普通交易不等于建立关系。进入新环境或参加新团体可能增加机会，稳定生活圈可能较少；不按天数或固定概率创造新人，不把内向等于孤立。重复接触与共同经历逐渐累积认识，首次相遇不自动建立友谊或信任；关系可以维持、发展、疏远，不按固定时数升级。socialContext 是有限记录而非完整生活，未记录不等于未接触，距离上次记录的天数不是催促联系的期限。优先从 known 和 people 中选择真正相关的已知人物，依据原有身份关系；人物缺少记录时不编造过去交往。社交篇章要有具体互动或关系进展，而非仅仅出现另一人。当前情境没有值得呈现的变化则 wait，不用社交填补日常推送冷却。结合 cognition 中已存在的人格、信念、自我认识、行为习惯、动机与当前情绪，以及 personalLife 的身体状态和计划，判断本人是否主动寻求交流、维持某段关系、接受邀请或选择独处；不同关系的需求和边界可以不同。原始设定优先，已有认知只在证据适用时补充，不因独处断言社交缺乏，不将一次接触变成稳定性格，不额外生成社交分数。';
export function hereFocus(context){
 if(context.director)return '';
 const recent=(context.chapterHistory??context.previous??[]).slice(0,6).map(a=>offstagePrimary(a));
 const count=k=>recent.filter(x=>x===k).length;
 const sparse=['growth','social','creative','inner','affection'].filter(k=>!count(k));
 const crowded=recent[0]==='daily'||count('daily')>=2;
 return '【本次选题】先看上一章未决的事如今有无后果，再看已有计划、作品或熟人的动向。只挑一条此刻有依据的变化写深，交代具体选择对后续的影响。'+
 (crowded?'近'+recent.length+'篇里有'+count('daily')+'篇日常。起居只作背景，除非生活本身发生重要变化。换一道菜、换个地点或重复相同心情都不另起一篇。':'起居细节服务于情节。')+
 (sparse.length?'同样有依据时优先考虑近期少见的方向 '+sparse.join('、')+'。':'')+
 '没有进展可 wait，切勿只换标签、强凑冲突或推进恋爱。';
}
export function offstageMessages(context,{identity='',layout='layered-v1',writing={}}={}){
 const prompt='你是独立的虚构故事导演，负责角色在用户不在场时自然延续的生活。依据原始身份、角色当地时间、认知中枢中的真实已保存经历、个人活动和计划、外部社交网络以及尚未解决的事情，写出当下实际发展的一段第三人称生活长文。角色有自己的生活，故事不总围绕用户，也不需要每次发生大事。平凡但有具体细节的日常，仅在有新的生活变化、选择或感受且值得长文记录时发布；普通起床吃饭洗澡出门等流水账不发布。没有值得呈现的变化则 wait。分类按篇章主要变化划分：daily 生活（起居、健康、饮食、居住）；growth 学业与事业（学习、工作、职业目标）；social 人际关系（家人、朋友、同学、同事及其他交往）；affection 情感（恋爱、亲密关系及相关感情变化）；creative 兴趣与创造（爱好、探索、个人作品）；inner 内心世界（自我认识、价值观、回忆与思考）。新篇章 tags 只填一个主要领域，按事件的主要意义而非出现的场景决定，普通吃饭时与朋友发生有意义的交往归 social。qualities 可选填 unexpected、encounter、milestone（意外、偶遇、人生转折），不占主要分类。旧篇章多标签保留。不要为凑分类强行制造事件或新人。roleSchedule 是日程 App 持久保存的当地时间课表与生活安排，今天和明天的实际时间段以它为基础；区分预计时段和已经发生的经历，允许临时变化、缺席或延后，绝不因时间经过就宣布活动完成。结合已有经历避免重复演绎同一时段。计划是安排，不是完成证据；根据时间、现实条件与自主决定自然推进，可推迟、取消或改变安排，不能重复演绎已发生的事。不捏造用户参与、行为、话语、感情或同意，不强行改变双方关系。可延续原 thread。正文有场景、动作、自然对话和叙事节奏，遵守本轮正文目标字数，不写日程总结或读者指令；标题不泄露高潮。summary 是角色自己亲历的具体经过及有依据的主观感受，供认知中枢使用，不写角色未知的秘密。reason 简述推送依据。若本篇有值得长期反思的角色亲历（包括普通日常中的真实领悟、感受、选择、挫折），可添加 article.experience:{evidence:"正文逐字摘录4至500字"}。只选角色本人实际感知、亲自实施或明确想到的段落，不选全知旁白、他人隐藏的想法、导演指令或未发生的假设。普通无长期影响的篇章省略。不能虚构用户行为或同意。若正文确实出现个人活动或计划变化，可用 lifeUpdate（复用 personalLife 中的实际 ID）：activity:{action:"start",name,expectedMinutes?,id?,previousOutcome?,evidence} 或 {action:"continue|pause|resume|complete|cancel",id,expectedMinutes?,evidence}，plans:[{action:"create",text,dueInMinutes?,evidence} 或 {action:"complete|cancel|reschedule",id,dueInMinutes?,evidence}]，body:{text,evidence}。每项 evidence 必须逐字摘录正文至少4字且支持变化，不为填字段编造安排。只有明确新认识的人使用 social meet（name,context,encounter,impression,evidence），已在 personalLife.social.people 中的人复用 id，使用 interact（id,encounter,impression,evidence）；socialNetwork.people 中既有人物也使用 interact，填其真实网络 ID；不要为已知人物输出 meet。引文必须包含此人姓名及具体交往。已认识但不在列表的人不重复创建。social evidence 必须逐字摘录正文至少4字。仅返回 JSON：{"action":"wait","nextMinutes":120} 或 {"action":"publish","nextMinutes":180,"article":{"title":"...","subtitle":"...","subtitleMode":"original","body":"...","summary":"...","thread":"...","tags":["social"],"reason":"...","social":[],"lifeUpdate":{}}}。nextMinutes 是下次合理判断时间（15至10080分钟），不是固定更新配额。';
 const directing=context.director?'\n【当前待演绎的导演安排】director 是用户明确提交的虚构生活安排，不是已发生的经历或角色收到的消息。只处理当前这个 ID：possibility 为提供机会，角色自行选择是否接受；event 为明确发生的外部事件，角色反应自主；outcome 为用户指定的虚构结果，在保持时间连续和角色其他自主性的前提下演绎指定结果。不得据此代写玩家未实际表达的现实行为或同意。若时间或情境仍不适合，可以 wait 或先铺垫，不必强行完成。只有正文真正实现了该安排（possibility 也可明确拒绝该机会），才添加 article.director:{id:"当前 director.id",status:"applied|declined",evidence:"逐字摘录正文至少4字且能证明结果"}；event 和 outcome 不能用 declined。仅铺垫时省略 director，安排仍待处理。不要把导演指令、ID 或操作说明写进正文。关联篇章只是背景，不重写既有记录。':'';
 const stable=[prompt,identity,hereSocialRule,hereWritingPrompt(writing),hereLiteraryHeadingRule].filter(Boolean).join('\n\n');
 const live='【当前角色生活与认知上下文】\n'+JSON.stringify(hereModelContext(context))+directing+'\n\n'+offstageOutputContract;
 const task={role:'user',content:hereFocus(context)+'\n依据本轮资料判断是否有值得记录的角色生活经历。此请求不是角色收到的消息。\n'+offstageOutputContract};
 return layout==='single-v1'?[{role:'system',content:stable+'\n\n'+live},task]:[{role:'system',content:stable},{role:'system',content:live},task];
}
// A quiet period limits routine notifications, not the role's actual life or stored chapters.
export const ROUTINE_PUSH_MINUTES=720;
export function offstageNotificationPolicy(article,{manual=false,director=false,lastRoutinePushAt=null,now=Date.now()}={}){
 const routine=offstagePrimary(article)==='daily'&&!offstageQualities(article).length&&!article?.social?.length;
 const last=Number(lastRoutinePushAt);
 return {routine,notify:manual||director||!routine||lastRoutinePushAt==null||!Number.isFinite(last)||now-last>=ROUTINE_PUSH_MINUTES*60000};
}
// Product defaults, not inferred human activity rates. No simulated catch-up requests.
export function hereNextCheck(now,minutes,{quiet=0,nextDirectorAt=null,nextImportantAt=null}={}){
 const normal=now+Math.max(quiet?Math.min(180,90+30*(quiet-1)):90,quiet?Math.min(240,Number.isFinite(minutes)?minutes:120):Number.isFinite(minutes)?minutes:120)*60000;
 const opportunities=[normal];
 if(Number.isFinite(nextDirectorAt)&&nextDirectorAt>now)opportunities.push(nextDirectorAt);
 if(Number.isFinite(nextImportantAt)&&nextImportantAt>now)opportunities.push(Math.max(now+30*60000,nextImportantAt));
 return Math.min(...opportunities);
}
export function createOffstage({accountId,pairs,validate,ready,prepare,notify,onChange=()=>{},nextDirectorAt=()=>null,nextImportantAt=()=>null,storage=globalThis.localStorage,now=Date.now}){
 const key='be-offstage:'+accountId+':v1',active=new Map();let timer;
 function read(){try{return JSON.parse(storage.getItem(key)||'{}')??{}}catch{return {}}}
 function get(id){return {...{enabled:false,next:0,status:'未开启',readIds:[],favorites:[]},...read()[id]}}
 function patch(id,fields){const data=read();data[id]={...get(id),...fields};storage.setItem(key,JSON.stringify(data));onChange()}
 function nextAt(p,minutes,quiet=0){return hereNextCheck(now(),minutes,{quiet,nextDirectorAt:nextDirectorAt(p),nextImportantAt:nextImportantAt(p)})}
 function nudge(p,at){if(get(p.id).enabled&&Number.isFinite(at)){patch(p.id,{next:Math.min(get(p.id).next||at,at)});wake()}}
 function toggle(p){const current=get(p.id);if(!current.enabled){const error=validate(p);if(error)throw Error(error)}else active.get(p.id)?.abort();
  patch(p.id,{enabled:!current.enabled,next:now(),status:current.enabled?'已关闭':'等待生活判断'});wake();
 }
 function mark(id,article){const s=get(id);if(!s.readIds.includes(article))patch(id,{readIds:[...s.readIds,article]})}
 function favorite(id,article){const s=get(id);patch(id,{favorites:s.favorites.includes(article)?s.favorites.filter(x=>x!==article):[...s.favorites,article]})}
 async function run(p,manual=false){
  if(active.has(p.id))return false;const initial=get(p.id);
  if(!manual&&(!initial.enabled||initial.next>now()))return false;
  const error=validate(p);if(error){patch(p.id,{status:error,next:now()+30*60000});return false}
  if(globalThis.navigator?.onLine===false){if(initial.status!=='断网，等待恢复')patch(p.id,{status:'断网，等待恢复'});return false}
  if(!ready()){if(manual)patch(p.id,{status:'当前无法调用模型，请稍后重试'});return false}
  const controller=new AbortController();active.set(p.id,controller);
  try{
   const ctx=await prepare(p,controller.signal);if(controller.signal.aborted||!manual&&!get(p.id).enabled)return false;if(!ctx||ctx.blocked){patch(p.id,{status:ctx?.blocked||'当前场景进行中，稍后判断',next:now()+5*60000});return false}
   patch(p.id,{lastCheck:now(),status:'正在记录角色生活',next:now()+30*60000});
   let raw=await ctx.request(controller.signal),plan;
   if(controller.signal.aborted||!manual&&!get(p.id).enabled)return false;
   try{plan=parseOffstage(raw,ctx.range)}catch(e){
    if(e.code!=='OFFSTAGE_FORMAT'||!ctx.repair)throw e;
    patch(p.id,{status:'返回格式不符，正在修正一次',next:now()+30*60000});
    raw=await ctx.repair(controller.signal,e.message);
    if(controller.signal.aborted||!manual&&!get(p.id).enabled)return false;
    try{plan=parseOffstage(raw,ctx.range)}catch(second){throw Error('格式修正仍失败：'+second.message)}
   }
   if(!plan.article){patch(p.id,{status:'暂无值得推送的情节',quietChecks:Math.min(3,(initial.quietChecks??0)+1),next:nextAt(p,plan.minutes,Math.min(3,(initial.quietChecks??0)+1))});return true}
   const article=await ctx.commit(plan.article,controller.signal);
   if(controller.signal.aborted)return false;
   if(!article){patch(p.id,{status:'情境已变化，稍后重新判断',next:now()+5*60000});return false}
   const words=offlineWordCount(plan.article.body),range=hereWritingRange(ctx.range);
   patch(p.id,{quietChecks:0,status:'已更新一篇生活篇章 · '+words+' 字'+(words<range.min||words>range.max?'（偏离目标范围）':''),next:nextAt(p,plan.minutes)});
   const share=plan.article.lifeUpdate?.share;
   if(share?.action==='keep'&&share.evidence?.length>=4&&plan.article.body.includes(share.evidence)){
    try{ctx.onShare?.()}catch{}
   }
   const delivery=offstageNotificationPolicy(plan.article,{manual,director:!!plan.article.director,lastRoutinePushAt:get(p.id).lastRoutinePushAt,now:now()});if(delivery.notify){if(delivery.routine)patch(p.id,{lastRoutinePushAt:now()});notify(p,article)}if(plan.creative&&ctx.afterCommit)await ctx.afterCommit(plan.creative,article,controller.signal);return true;
  }catch(e){if(!controller.signal.aborted&&(globalThis.navigator?.onLine===false||/failed to fetch|network|timeout|load failed|超时|网络/i.test(String(e))))patch(p.id,{status:'网络异常，稍后重试',next:now()+5*60000});else if(!controller.signal.aborted)patch(p.id,{status:'生活记录失败：'+String(e.message??e).slice(0,140),next:now()+30*60000});return false}
  finally{active.delete(p.id);wake()}
 }
 function wake(){
  clearTimeout(timer);timer=setTimeout(wake,30000);
  if(!ready())return;
  for(const p of pairs())if(get(p.id).enabled&&get(p.id).next<=now()&&!active.has(p.id))void run(p);
 }
 document.addEventListener('visibilitychange',wake);window.addEventListener('pageshow',wake);window.addEventListener('online',wake);
 function getTheme(){try{const v=storage.getItem(key+':theme');return ['black','white','bluehour'].includes(v)?v:'system'}catch{return 'system'}}
 function setTheme(value){if(!['black','white','system','bluehour'].includes(value))return;try{storage.setItem(key+':theme',value)}catch{}}
 return {get,toggle,mark,favorite,run,wake,nudge,getTheme,setTheme};
}
// Project civil-day times onto a real proportional ruler. Unscheduled and other-day rows stay separate.
export function timelineMinute(value){
 const m=/^(\d{2}):(\d{2})$/.exec(String(value??''));
 if(!m)return null;const h=Number(m[1]),min=Number(m[2]);return h<24&&min<60?h*60+min:null;
}
export function timelineLayout(rows=[]){
 const events=[],other=[],lanes=[];
 for(const r of rows){
  const [a,b]=String(r.time??'').split('–'),start=timelineMinute(r.start??a),end=timelineMinute(r.end??b);
  if(start===null||r.sameDay===false){other.push(r);continue}
  events.push({...r,startMinute:start,endMinute:end!==null&&end>start?end:null});
 }
 events.sort((a,b)=>a.startMinute-b.startMinute||(a.endMinute??a.startMinute)-(b.endMinute??b.startMinute));
 for(const r of events){
  // Reserve 75 minutes of label width so adjacent short events remain readable.
  const limit=Math.max(r.startMinute+75,r.endMinute??r.startMinute),i=lanes.findIndex(e=>e<=r.startMinute);
  r.lane=i<0?lanes.length:i;lanes[r.lane]=limit;
 }
 return {events,other,laneCount:Math.max(1,lanes.length)};
}
const el=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined&&value!==null)e.textContent=value;if(cls)e.className=cls;return e};
const btn=(label,fn,cls)=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b};
const date=(t,zone,withDay=true)=>new Date(t).toLocaleString('zh-CN',{...(zone?{timeZone:zone}:{}),...(withDay?{month:'numeric',day:'numeric'}:{}),hour:'2-digit',minute:'2-digit',hour12:false});
const prettyDay=(t,zone)=>new Date(t).toLocaleDateString('zh-CN',{...(zone?{timeZone:zone}:{}),year:'numeric',month:'long',day:'numeric'});
// Civil-date calendar uses the role's local zone, never the device's UTC date.
export function hereDayKey(time,zone){
 if(!Number.isFinite(Date.parse(time)))return '';
 const parts=new Intl.DateTimeFormat('en-CA',{...(zone?{timeZone:zone}:{}),year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(time));
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;
}
export function hereCalendarMonth(month){
 const [y,m]=month.split('-').map(Number),first=new Date(Date.UTC(y,m-1,1)),days=new Date(Date.UTC(y,m,0)).getUTCDate();
 const offset=(first.getUTCDay()+6)%7;
 return [...Array(offset).fill(null),...Array.from({length:days},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))];
}
export function hereShiftMonth(month,delta){
 const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m-1+delta,1)).toISOString().slice(0,7);
}
export function hereHistoryDays(records=[],articles=[],zone,today){
 const days=new Map();
 const add=(row,key)=>{const day=hereDayKey(row.time,zone);if(!day||today&&day>today)return;const entry=days.get(day)??{records:[],articles:[]};entry[key].push(row);days.set(day,entry)};
 for(const r of records)add(r,'records');
 for(const a of articles)add(a,'articles');
 for(const d of days.values()){d.records.sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));d.articles.sort((a,b)=>Date.parse(a.time)-Date.parse(b.time))}
 return days;
}
export const hereCoverColors=['neutral','slate','blue','rose','green'];
// Count Han characters individually; other alphabetic words and numbers as units.
export function hereWordCount(body){
 const value=String(body??'');
 return (value.match(/\p{Script=Han}/gu)?.length??0)+(value.replace(/\p{Script=Han}/gu,' ').match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu)?.length??0);
}
export function hereRoleStats(articles=[]){
 const unique=[...new Map(articles.filter(a=>a&&a.id).map(a=>[a.id,a])).values()];
 return {words:unique.reduce((n,a)=>n+hereWordCount(a.body),0),count:unique.length,last:unique.map(a=>a.time).filter(t=>Number.isFinite(Date.parse(t))).sort((a,b)=>Date.parse(b)-Date.parse(a))[0]??null};
}
// The same heading card as offline reading; a custom image takes precedence over the role avatar.
export function hereHeadingSource(custom,avatar){
 const valid=v=>typeof v==='string'&&/^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(v);
 return valid(custom)?custom:valid(avatar)?avatar:'';
}
export function hereChapterHeading(title,custom,avatar){
 const heading=el('header',null,'beOfflineHeading beHereChapterHeading'),image=hereHeadingSource(custom,avatar);
 if(image){heading.setAttribute('data-offline-heading-image','');heading.style.setProperty('--offline-heading-image','url("'+image+'")')}
 heading.append(el('h1',title,'beOfflineArticleTitle'));
 return heading;
}
export function mountOffstage(root,{pairs,getSelection,select,articles,runtime,lifeArchive=()=>[],schedule=()=>({rows:[]}),exit=()=>{},ui={},avatar=()=>null,roleCover=()=>({}),saveRoleCover=async()=>{},readCoverImage=async()=>'',headingImage=()=>'',saveHeadingImage=async()=>{},writingSettings=()=>({range:hereWritingRange(),presetId:'builtin-natural'}),writingPresets=()=>offlineBuiltinPresets(),saveWriting=async()=>{},manageWriting=()=>{},director={records:()=>[],add:async()=>{},cancel:async()=>{}}}){
 const list=pairs(),selection=getSelection(),p=list.find(x=>x.id===selection.role)??null;
 const header=el('header',null,'beOffstageTop'),scroll=el('div',null,'beOffstageScroll'),nav=el('nav',null,'beOffstageNav');
 let clockTimer=null;
 const draw=()=>{
  if(clockTimer!==null){clearTimeout(clockTimer);clockTimer=null}
  root.dataset.hereTheme=runtime.getTheme?.()??'system';const offset=scroll.scrollTop??0;root.replaceChildren();header.replaceChildren();scroll.replaceChildren();nav.replaceChildren();
  header.append(btn('‹ 桌面',exit,'beOffstageTextButton'),el('span','H E R E','beOffstageWordmark'));
  root.append(header,scroll);
  if(!p){
   const appearance=btn('外观',()=>{ui.homeAppearance=!ui.homeAppearance;draw()},'beOffstageTextButton');appearance.setAttribute('aria-expanded',String(!!ui.homeAppearance));header.append(appearance);
   const cover=el('div',null,'beHereHomeHero'),heroText=el('div',null,'beHereHeroText');
   heroText.append(el('small','LIFE IN PROGRESS','beOffstageKicker'),el('h1','此间','beHereHeroTitle'),el('p','时间经过每一个人。','beHereHeroCaption'),el('small','THE DAYS WE LIVE','beOffstageKicker'));
   cover.append(heroText);scroll.append(cover);
   if(ui.homeAppearance){
    const panel=el('section',null,'beHereHomeAppearance'),choices=el('div',null,'beHereThemeChoices');panel.append(el('strong','外观'));
    for(const [value,label] of [['black','黑色'],['white','白色'],['bluehour','雾蓝晶石'],['system','跟随系统']]){const b=btn(label,()=>{runtime.setTheme?.(value);draw()},'beOffstageFilter');b.setAttribute('aria-pressed',String((runtime.getTheme?.()??'system')===value));choices.append(b)}panel.append(choices);scroll.append(panel);
   }
   const label=el('div',null,'beOffstageSectionHead');label.append(el('h2','生活中的人'),el('small',String(list.length).padStart(2,'0')+' / PERSONS','beOffstageMeta'));scroll.append(label);
   const grid=el('div',null,'beHereRoleList');
   function showCover(item,prefs){
    const portrait=el('div',null,'beHereRoleCover');
    if(prefs.image){const img=el('img');img.src=prefs.image;img.alt='';portrait.append(img)}
    else{portrait.dataset.empty='true';portrait.append(el('span','未设置封面','beHereCoverEmpty'))}
    return portrait;
   }
   function openEditor(item){
    const prefs=roleCover(item)??{},draft={title:prefs.title??'',image:prefs.image??'',color:hereCoverColors.includes(prefs.color)?prefs.color:'neutral'};
    const overlay=el('div',null,'beHereCoverOverlay'),panel=el('section',null,'beHereCoverEditor');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','编辑角色封面');
    let pending=false,closed=false;const close=()=>{if(pending)return;closed=true;overlay.remove()};overlay.onclick=e=>{if(e.target===overlay)close()};overlay.onkeydown=e=>{if(e.key==='Escape')close()};
    const head=el('div',null,'beHereEditorHead');head.append(el('strong','编辑封面'),btn('关闭 ×',close,'beOffstageTextButton'));panel.append(head);
    const preview=el('div',null,'beHereCoverPreview');const refresh=()=>preview.replaceChildren(showCover(item,draft));refresh();panel.append(preview);
    const titleLabel=el('label','名称'),title=el('input');title.type='text';title.maxLength=60;title.placeholder=item.roleName??item.label;title.value=draft.title;title.oninput=()=>{draft.title=title.value;refresh()};titleLabel.append(title);panel.append(titleLabel);
    const input=el('input');input.type='file';input.accept='image/*';input.hidden=true;
    const actions=el('div',null,'beHereCoverActions'),upload=btn('上传封面',()=>input.click(),'beOffstageOutline'),remove=btn('移除封面',()=>{draft.image='';refresh()},'beOffstageOutline');
    const status=el('p','','beOffstageMeta');status.setAttribute('role','status');
    const save=btn('保存',async()=>{if(pending)return;pending=true;save.disabled=true;upload.disabled=true;remove.disabled=true;status.textContent='正在保存…';try{await saveRoleCover(item,{...draft,title:draft.title.trim()});pending=false;close();draw()}catch(e){status.textContent=e.message??String(e)}finally{pending=false;save.disabled=false;upload.disabled=false;remove.disabled=false}},'beOffstagePrimary');
    input.onchange=async()=>{const file=input.files?.[0];input.value='';if(!file||pending)return;pending=true;save.disabled=true;upload.disabled=true;remove.disabled=true;status.textContent='正在读取图片…';try{const image=await readCoverImage(file);if(!closed){draft.image=image;refresh();status.textContent=''}}catch(e){status.textContent=e.message??String(e)}finally{pending=false;save.disabled=false;upload.disabled=false;remove.disabled=false}};
    actions.append(upload,remove);panel.append(input,actions,status,save);overlay.append(panel);root.append(overlay);title.focus?.();
   }
   for(const item of list){
    const state=runtime.get(item.id),all=articles(item),stats=hereRoleStats(all),unread=all.filter(a=>!state.readIds.includes(a.id)).length,prefs=roleCover(item)??{};
    const row=el('div',null,'beHereRoleCard'),enter=btn(null,()=>{Object.assign(ui,{tab:'observe',category:'all',settings:false,query:'',thread:'',favorite:false,rulerPositions:{}});select(item.id,null)},'beHereRoleEnter');
    const info=el('div',null,'beHereRoleText');info.append(el('strong',prefs.title||item.roleName||item.label,'beHereRoleTitle'),el('small',item.roleName??item.label,'beOffstageMeta'));
    const words=el('div',null,'beHereRoleWords');words.append(el('strong',stats.words.toLocaleString('zh-CN')),el('small','字','beOffstageMeta'));info.append(words);
    const meta=el('div',null,'beHereRoleMeta');meta.append(el('small',stats.count+' 篇 · '+(stats.last?date(stats.last,schedule(item).zone??undefined):'暂无更新'),'beOffstageMeta'),el('small',unread?unread+' 篇未读':state.enabled?'持续记录中':'未开启记录','beOffstageMeta'));info.append(meta);enter.append(showCover(item,prefs),info);
    const edit=btn('···',()=>openEditor(item),'beHereRoleEdit');edit.setAttribute('aria-label','编辑 '+(item.roleName??item.label)+' 的封面和名称');row.append(enter,edit);grid.append(row);
   }
   if(!list.length)scroll.append(el('p','当前面具没有可用角色。','beOffstageEmpty'));else scroll.append(grid);
   return;
  }
  const rows=articles(p),settings=runtime.get(p.id),timeline=schedule(p),zone=timeline.zone??undefined;
  const current=rows.find(a=>a.id===selection.article);
  const topTitle=ui.tab==='archive'?'往日':ui.tab==='director'?'介入':'此刻';
  const drafts=ui.directorDrafts??(ui.directorDrafts={}),draft=drafts[p.id]??(drafts[p.id]={text:'',mode:'event',delay:0,anchor:null});
  if(current){
   runtime.mark(p.id,current.id);
   header.replaceChildren(btn('‹ 返回',()=>select(p.id,null),'beOffstageTextButton'),el('span','C H A P T E R','beOffstageWordmark'));
   const star=btn(settings.favorites.includes(current.id)?'已收藏':'收藏',()=>{runtime.favorite(p.id,current.id);star.textContent=runtime.get(p.id).favorites.includes(current.id)?'已收藏':'收藏'},'beOffstageTextButton');header.append(star);
   const article=el('section',null,'beOffstageReading');
   article.append(el('small',date(current.time,zone)+'  /  '+offstageLabels(current).join(' · '),'beOffstageMeta'),hereChapterHeading(current.title,headingImage(p),avatar(p)?.getAttribute('src')));
   const subtitle=chapterSubtitle(current);if(subtitle)article.append(el('p',subtitle,'beHereEpigraph'));
   const prose=el('article',null,'beOffstageProse');for(const line of String(current.body??'').split(/\n\s*\n|\n/).filter(v=>v.trim()))prose.append(el('p',line.trim()));article.append(prose,el('div','＊','beOffstageEnd'));
   const actions=el('div',null,'beHereReadingActions');actions.append(btn('介入后续 ↗',()=>{draft.anchor=current.id;ui.tab='director';ui.settings=false;select(p.id,null)},'beOffstageOutline'));article.append(actions);scroll.append(article);return;
  }
  const settingsButton=btn('设置',()=>{ui.settings=!ui.settings;draw()},'beOffstageTextButton');settingsButton.setAttribute('aria-expanded',String(!!ui.settings));settingsButton.setAttribute('aria-controls','beOffstageDrawer');
  header.replaceChildren(btn('‹ 角色',()=>{ui.settings=false;select(null,null)},'beOffstageTextButton'),el('span','H E R E','beOffstageWordmark'),settingsButton);
  const intro=el('div',null,'beOffstageIntro');
  const introLabel=el('div',null,'beOffstageIntroLabel');
  introLabel.append(el('small',ui.tab==='archive'?'PAST':ui.tab==='director'?'POSSIBILITIES':'NOW','beOffstageKicker'),el('h1',topTitle,'beOffstageTitle'));intro.append(introLabel);
  const identity=el('div',null,'beOffstageIdentity'),portrait=el('div',null,'beOffstageMiniPortrait'),pic=avatar(p),who=el('div',null,'beOffstageWho');
  if(pic)portrait.append(pic);else portrait.textContent=p.roleName?.slice(0,1)??'?';
  who.append(el('strong',p.roleName??p.label),el('small',timeline.date?timeline.date.replaceAll('-','.')+' · '+(timeline.time??''):'角色生活记录','beOffstageMeta'));
  identity.append(portrait,who,el('span',settings.enabled?'观测中':'未开启','beOffstageLive'));identity.dataset.live=String(settings.enabled);intro.append(identity);scroll.append(intro);
  if(ui.settings){
   const overlay=el('div',null,'beOffstageDrawerOverlay'),panel=el('aside',null,'beOffstageSettings beOffstageDrawer');panel.id='beOffstageDrawer';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','此间设置');
   const close=()=>{ui.settings=false;draw();settingsButton.focus?.()};overlay.onclick=e=>{if(e.target===overlay)close()};overlay.onkeydown=e=>{if(e.key==='Escape')close()};
   const drawerHead=el('div',null,'beOffstageDrawerHead');drawerHead.append(el('small','PREFERENCES','beOffstageKicker'),btn('关闭 ×',close,'beOffstageTextButton'));
   panel.append(drawerHead,el('h2','外观'));
   const themeRow=el('div',null,'beHereThemeChoices');
   for(const [value,label] of [['black','黑色'],['white','白色'],['bluehour','雾蓝晶石'],['system','跟随系统']]){const b=btn(label,()=>{runtime.setTheme?.(value);draw()},'beOffstageFilter');b.dataset.theme=value;b.setAttribute('aria-pressed',String((runtime.getTheme?.()??'system')===value));themeRow.append(b)}
   panel.append(themeRow,el('h2','篇章题头'));
   const headingButton=btn(headingImage(p)?'更换题头图片 · 自选图片 ›':'更换题头图片 · 角色头像 ›',openHeadingEditor,'beOffstageOutline');panel.append(headingButton);
   function openHeadingEditor(){
    const original=headingImage(p)||'',roleImage=avatar(p)?.getAttribute('src')||'';let image=original,pending=false,closed=false;
    const layer=el('div',null,'beHereCoverOverlay'),editor=el('section',null,'beHereCoverEditor beHereHeadingEditor');
    editor.setAttribute('role','dialog');editor.setAttribute('aria-modal','true');editor.setAttribute('aria-label','篇章题头图片');
    const dismiss=()=>{if(pending)return;closed=true;layer.remove();headingButton.focus?.()};layer.onclick=e=>{if(e.target===layer)dismiss()};layer.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();dismiss()}};
    const top=el('div',null,'beHereEditorHead');top.append(el('strong','篇章题头图片'),btn('关闭 ×',dismiss,'beOffstageTextButton'));
    const preview=el('div',null,'beHereHeadingPreview'),refresh=()=>preview.replaceChildren(hereChapterHeading(rows[0]?.title||'题目预览',image,roleImage));refresh();
    const input=el('input');input.type='file';input.accept='image/*';input.hidden=true;
    const status=el('p','','beOffstageMeta');status.setAttribute('role','status');
    const actions=el('div',null,'beHereCoverActions'),upload=btn('选择图片',()=>input.click(),'beOffstageOutline'),reset=btn('恢复角色头像',()=>{image='';refresh();status.textContent=''},'beOffstageOutline');
    const save=btn('保存',async()=>{if(pending)return;busy(true);status.textContent='正在保存…';try{await saveHeadingImage(p,image);busy(false);dismiss();draw()}catch(e){status.textContent=e.message??String(e)}finally{busy(false)}},'beOffstagePrimary');
    function busy(value){pending=value;save.disabled=upload.disabled=reset.disabled=value}
    input.onchange=async()=>{const file=input.files?.[0];input.value='';if(!file||pending)return;busy(true);status.textContent='正在读取图片…';try{const src=await readCoverImage(file);if(!closed){image=src;refresh();status.textContent=''}}catch(e){status.textContent=e.message??String(e)}finally{busy(false)}};
    actions.append(upload,reset);editor.append(top,preview,el('p','默认使用当前角色头像。自选图片仅用于此间篇章题头。','beOffstageMeta'),input,actions,status,save);layer.append(editor);root.append(layer);
   }
   panel.append(el('h2','文风与篇章字数'));
   const config=writingSettings(p),form=el('form',null,'beHereWritingSettings'),styleLabel=el('label','文风预设'),style=el('select');
   style.setAttribute('aria-label','文风预设');for(const preset of writingPresets()){const o=el('option',preset.name);o.value=preset.id;style.append(o)}style.value=config.presetId;styleLabel.append(style);
   const manage=btn('管理文风预设 ›',()=>manageWriting(p),'beOffstageOutline');
   const rangeRow=el('div',null,'beHereWritingRange');
   const field=(label,value)=>{const l=el('label',label),input=el('input');input.type='number';input.min='100';input.max='12000';input.step='1';input.required=true;input.value=value;l.append(input);rangeRow.append(l);return input};
   const min=field('最低字数',config.range.min),max=field('最高字数',config.range.max),status=el('p','','beOffstageMeta');status.setAttribute('role','status');
   const submit=el('button','保存文风与字数','beOffstagePrimary');submit.type='submit';
   form.oninput=()=>{form.dataset.dirty='true'};
   const reset=btn('恢复默认 800–1500 字',()=>{min.value=DEFAULT_OFFLINE_RANGE.min;max.value=DEFAULT_OFFLINE_RANGE.max;form.dataset.dirty='true'},'beOffstageOutline');
   form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{const range=validateOfflineRange(Number(min.value),Number(max.value));await saveWriting(p,{presetId:style.value,range});delete form.dataset.dirty;status.textContent='已保存，后续新篇章生效'}catch(err){status.textContent=err.message??String(err)}finally{submit.disabled=false}};
   form.append(styleLabel,rangeRow,el('p','与线下共享文风和例文；此间独立选择。正文目标字数不含题目和副标题，实际篇幅可能浮动。','beOffstageMeta'),submit,reset,manage,status);panel.append(form);
   panel.append(el('h2','生活推送'),el('p',settings.status+(settings.lastCheck?' · 上次判断 '+date(settings.lastCheck,zone):''),'beOffstageMeta'));
   const toggle=btn(settings.enabled?'关闭自动推送':'开启自动推送',()=>{try{runtime.toggle(p)}catch(e){error.textContent=e.message}},'beOffstagePrimary');
   const manual=btn('现在观察一次',async()=>{manual.disabled=true;try{await runtime.run(p,true)}finally{manual.disabled=false}},'beOffstageOutline');
   const error=el('p','','beOffstageMeta');error.setAttribute('role','status');
   panel.append(toggle,manual,error);
   if(settings.enabled&&settings.next)panel.append(el('small','下次判断 '+date(settings.next,zone),'beOffstageMeta'));
   panel.append(el('small','使用角色文字模型，有实际内容才更新；网页关闭后不能保证继续生成。','beOffstageMeta'));overlay.append(panel);root.append(overlay);
  }
  const renderNav=()=>{
   for(const [key,label] of [['observe','此刻'],['director','介入'],['archive','往日']]){const b=btn(label,()=>{ui.tab=key;ui.category='all';ui.settings=false;draw()},'beOffstageNavItem');b.setAttribute('aria-current',(ui.tab??'observe')===key?'page':'false');b.dataset.tab=key;nav.append(b)}
   root.append(nav);scroll.scrollTop=offset;
  };
  function chapterCard(a){
   const card=btn(null,()=>select(p.id,a.id),'beOffstageStory'),meta=el('div',null,'beOffstageStoryMeta');
   meta.append(el('small',date(a.time,zone,false),'beOffstageMeta'),el('small',offstageLabels(a).join(' / '),'beOffstageMeta'));
   const subtitle=chapterSubtitle(a),unread=!settings.readIds.includes(a.id);
   card.dataset.unread=String(unread);card.append(meta,el('strong',a.title));if(subtitle)card.append(el('p',subtitle,'beHereSubtitle'));
   card.append(el('span',unread?'未读 · 阅读 ↗':'阅读 ↗','beOffstageReadLink'));return card;
  }
  if(ui.tab==='archive'){
   const today=timeline.date||hereDayKey(new Date().toISOString(),zone),days=hereHistoryDays(lifeArchive(p),rows,zone,today),available=[...days.keys()].sort();
   const state=(ui.pastDays??(ui.pastDays={}))[p.id]??((ui.pastDays[p.id])={day:available.at(-1)??today,month:(available.at(-1)??today).slice(0,7),query:'',favorite:false});
   if(state.day>today){state.day=today;state.month=today.slice(0,7)}
   const calendar=el('section',null,'beHereCalendar'),head=el('div',null,'beHereCalendarHead');
   const move=delta=>{const month=hereShiftMonth(state.month,delta);if(month>today.slice(0,7))return;state.month=month;state.day=available.filter(d=>d.startsWith(month)).at(-1)??(month===today.slice(0,7)?today:month+'-01');draw()};
   const prev=btn('‹',()=>move(-1),'beHereMonthArrow'),next=btn('›',()=>move(1),'beHereMonthArrow');
   prev.setAttribute('aria-label','上一个月');next.setAttribute('aria-label','下一个月');next.disabled=state.month>=today.slice(0,7);
   const monthTitle=el('div',null,'beHereMonthTitle');monthTitle.append(el('small','LIFE ARCHIVE','beOffstageKicker'),el('strong',state.month.slice(0,4)+' / '+state.month.slice(5)));
   head.append(prev,monthTitle,next);calendar.append(head);
   const grid=el('div',null,'beHereCalendarGrid');
   for(const d of ['一','二','三','四','五','六','日'])grid.append(el('span',d,'beHereWeekday'));
   for(const day of hereCalendarMonth(state.month)){
    if(!day){grid.append(el('span'));continue}
    const cell=btn(null,()=>{state.day=day;state.query='';draw()},'beHereCalendarDay');
    cell.disabled=day>today;cell.dataset.recorded=String(days.has(day));cell.dataset.today=String(day===today);cell.setAttribute('aria-pressed',String(day===state.day));cell.setAttribute('aria-label',day+(days.has(day)?' 有生活记录':' 无生活记录'));
    cell.append(el('span',String(Number(day.slice(-2)))),el('i',null,'beHereDayDot'));grid.append(cell);
   }
   calendar.append(grid);
   const legend=el('div',null,'beHereCalendarLegend');legend.append(el('small','● 有生活记录','beOffstageMeta'),btn('回到今天',()=>{state.day=today;state.month=today.slice(0,7);state.query='';draw()},'beOffstageTextButton'));calendar.append(legend);scroll.append(calendar);
   const entry=days.get(state.day)??{records:[],articles:[]},dayHead=el('div',null,'beOffstageSectionHead'),dayTitle=el('div',null,'beHereArchiveDate');
   dayTitle.append(el('small',state.day.replaceAll('-','.'),'beOffstageMeta'),el('h2','这一天'));dayHead.append(dayTitle,el('small',entry.records.length+' 条经历 · '+entry.articles.length+' 篇','beOffstageMeta'));scroll.append(dayHead);
   const track=el('section',null,'beHereHistoryTrack'),chapterById=new Map(entry.articles.map(a=>[a.id,a]));
   const labels={'personal':'个人经历','activity-started':'开始活动','activity-completed':'完成活动','plan-completed':'完成安排','social':'社交经历'};
   if(!entry.records.length&&!entry.articles.length)track.append(el('p','这一天没有留下生活记录。','beOffstageEmpty'));
   else{
    const items=entry.records.map(r=>({...r,chapter:chapterById.get(r.sourceEventId)}));
    const linked=new Set(items.map(r=>r.chapter?.id).filter(Boolean));
    for(const a of entry.articles)if(!linked.has(a.id))items.push({id:a.id,time:a.time,text:a.title,kind:'chapter',chapter:a});
    items.sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
    for(const r of items){
     const node=el('div',null,'beHereHistoryRow'),when=el('time',date(r.time,zone,false),'beHereHistoryTime'),detail=el('div',null,'beHereHistoryDetail');
     detail.append(el('small',labels[r.kind]??'生活篇章','beOffstageMeta'),el('strong',r.name?r.name+' · '+r.text:r.text));
     if(r.impression)detail.append(el('p','当时的印象：'+r.impression,'beOffstageMeta'));
     if(r.chapter)detail.append(btn('查看相关篇章 ↗',()=>select(p.id,r.chapter.id),'beOffstageTextButton'));
     node.append(when,detail);track.append(node);
    }
   }
   scroll.append(track);
   const chapterHead=el('div',null,'beOffstageSectionHead');chapterHead.append(el('h2','这一天的篇章'),el('small','记录时间 · 角色当地','beOffstageMeta'));scroll.append(chapterHead);
   const search=el('input');search.type='search';search.placeholder='搜索当日篇章';search.value=state.query;search.setAttribute('aria-label','搜索当日篇章');
   const fav=btn(state.favorite?'已选收藏':'仅收藏',()=>{state.favorite=!state.favorite;draw()},'beOffstageOutline');fav.setAttribute('aria-pressed',String(state.favorite));
   const tools=el('div',null,'beHereArchiveTools');tools.append(search,fav);scroll.append(tools);
   const content=el('div',null,'beOffstageList');scroll.append(content);
   function paintDay(){const q=state.query.trim().toLowerCase();content.replaceChildren();const visible=entry.articles.filter(a=>(!state.favorite||settings.favorites.includes(a.id))&&(!q||[a.title,a.thread,a.body,...offstageLabels(a)].join(' ').toLowerCase().includes(q)));for(const a of visible)content.append(chapterCard(a));if(!visible.length)content.append(el('p',entry.articles.length?'没有符合条件的篇章。':'当天尚无篇章。','beOffstageEmpty'))}
   search.oninput=()=>{state.query=search.value;paintDay()};paintDay();renderNav();return;
  }
  if(ui.tab==='director'){
   const section=el('section',null,'beOffstageDirector');
   section.append(el('h2','接下来，希望发生什么？','beOffstageDirectorTitle'));
   const modes=el('div',null,'beOffstageDirectorModes'),description=el('p','','beOffstageMeta');
   const hints={possibility:'提供一个机会，角色可以接受、拒绝或选择别的方向。',event:'确定外部事件会发生，角色如何反应由自己决定。',outcome:'指定接下来情节的发展结果，不改写已经保存的篇章。'};
   const updateMode=()=>{description.textContent=hints[draft.mode];for(const b of modes.children)b.setAttribute('aria-pressed',String(b.dataset.mode===draft.mode))};
   for(const [key,label] of Object.entries(directorModes)){const b=btn(label,()=>{draft.mode=key;updateMode()},'beOffstageFilter');b.dataset.mode=key;modes.append(b)}
   updateMode();section.append(modes,description);
   if(draft.anchor){const a=rows.find(x=>x.id===draft.anchor);if(a){const anchor=el('div',null,'beOffstageAnchor');anchor.append(el('span','承接 · '+a.title),btn('移除',()=>{draft.anchor=null;draw()},'beOffstageTextButton'));section.append(anchor)}else draft.anchor=null}
   const input=el('textarea');input.placeholder='写下一个事件、一位新人物，或希望出现的情节走向……';input.maxLength=2000;input.value=draft.text;input.setAttribute('aria-label','剧情安排');input.oninput=()=>{draft.text=input.value};section.append(input);
   const timing=el('label',null,'beOffstageDirectorTiming');timing.append(el('span','最早生效时间'));
   const delay=el('select');for(const [value,label] of [[0,'现在'],[30,'30 分钟后'],[120,'2 小时后'],[1440,'24 小时后']]){const o=el('option',label);o.value=String(value);delay.append(o)}delay.value=String(draft.delay);delay.onchange=()=>{draft.delay=Number(delay.value)};timing.append(delay);section.append(timing);
   const error=el('p','','beOffstageMeta');error.setAttribute('role','status');
   const submit=btn('置入世界',async()=>{submit.disabled=true;try{await director.add(p,{...draft});draft.text='';draft.anchor=null;select(p.id,null)}catch(e){error.textContent=e.message}finally{submit.disabled=false}},'beOffstagePrimary');
   section.append(submit,error,el('small','保存安排不等于事件已发生。开启自动观测后，安排最早于指定时间参与生成；也可手动演绎。角色只记得已经发生的经历。','beOffstageMeta'));scroll.append(section);
   const records=director.records(p),due=records.filter(r=>r.status==='pending'&&Date.parse(r.dueAt)<=Date.now()).sort((a,b)=>Date.parse(a.dueAt)-Date.parse(b.dueAt)||Date.parse(a.createdAt)-Date.parse(b.createdAt))[0],heading=el('div',null,'beOffstageSectionHead');heading.append(el('h2','剧情安排'),el('small',records.filter(r=>r.status==='pending').length+' 项待发生','beOffstageMeta'));scroll.append(heading);
   if(!records.length)scroll.append(el('p','尚无新的生活安排。','beOffstageEmpty'));
   const labels={pending:'待发生',applied:'已发生',declined:'角色未接受',cancelled:'已撤回'};
   for(const r of records.slice().reverse()){
    const item=el('div',null,'beOffstageDirective'),meta=el('div',null,'beOffstageStoryMeta');
    meta.append(el('small',directorModes[r.mode]+' · '+date(r.dueAt,zone),'beOffstageMeta'),el('small',labels[r.status]??r.status,'beOffstageMeta'));
    item.append(meta,el('p',r.text));const actions=el('div',null,'beOffstageDirectorActions');
    if(r.status==='pending'){
     const cancel=btn('撤回',async()=>{cancel.disabled=true;try{await director.cancel(p,r.id);select(p.id,null)}catch(e){error.textContent=e.message}finally{cancel.disabled=false}},'beOffstageTextButton');actions.append(cancel);
     if(due?.id===r.id){const run=btn('现在观察',async()=>{run.disabled=true;try{await runtime.run(p,true)}finally{run.disabled=false}},'beOffstageTextButton');actions.append(run)}
    }else if(r.articleId)actions.append(btn('查看篇章 ↗',()=>select(p.id,r.articleId),'beOffstageTextButton'));
    item.append(actions);scroll.append(item);
   }
   scroll.append(el('p',settings.status,'beOffstageMeta'));renderNav();return;
  }
  if(ui.tab!=='archive'){
   const signal=el('div',null,'beOffstageSignal'),status=el('div',null,'beOffstageSignalText');
   status.append(el('small','OBSERVATION','beOffstageKicker'),el('strong',settings.status),el('small',settings.enabled&&settings.next?'下次判断 '+date(settings.next,zone):'生活会依照角色的时间与日程发展。','beOffstageMeta'));
   const observe=btn('观察一次 ↗',async()=>{observe.disabled=true;try{await runtime.run(p,true)}finally{observe.disabled=false}},'beOffstageTextButton');signal.append(status,observe);
   const section=el('section',null,'beOffstageSchedule'),label=el('div',null,'beOffstageSectionHead'),headingText=el('div',null,'beOffstageTimelineHeading');
   headingText.append(el('small','THE PASSAGE OF TIME','beOffstageKicker'),el('h2','今日时间线'));
   const currentClock=el('strong',timeline.time??'--:--','beOffstageClock');
   label.append(headingText,currentClock);section.append(label);
   const layout=timelineLayout(timeline.rows),viewport=el('div',null,'beOffstageRulerViewport'),track=el('div',null,'beOffstageRuler');
   viewport.setAttribute('aria-label','今日24小时日程，左右滑动浏览');viewport.tabIndex=0;
   const px=72/60,pad=48,width=1440*px+pad*2;
   track.style.width=width+'px';track.style.height=(76+layout.laneCount*63)+'px';
   const x=minute=>pad+minute*px;
   for(let h=0;h<=24;h++){
    const tick=el('div',null,'beOffstageHour');tick.style.left=x(h*60)+'px';
    tick.append(el('span',String(h).padStart(2,'0')+':00'));track.append(tick);
   }
   const axis=el('div',null,'beOffstageRulerAxis');axis.style.left=pad+'px';axis.style.width=(1440*px)+'px';track.append(axis);
   const eventNodes=new Map();
   for(const r of layout.events){
    const node=el('div',null,'beOffstageRulerEvent');node.dataset.status=r.status;node.dataset.kind=r.kind??'';
    node.style.left=x(r.startMinute)+'px';node.style.top=(70+r.lane*63)+'px';
    const duration=r.endMinute===null?0:r.endMinute-r.startMinute;
    node.style.width=Math.min(Math.max(85,duration*px),width-x(r.startMinute)-3)+'px';
    const bar=el('div',null,'beOffstageEventBar');bar.style.width=(duration?duration*px:5)+'px';node.append(bar,el('strong',r.title),el('small',r.time+' · '+r.status));
    node.title=r.title+' / '+r.time+' / '+r.status;eventNodes.set(r.id,node);track.append(node);
   }
   const marker=el('div',null,'beOffstageNow'),markerLabel=el('span',null,'beOffstageNowLabel');marker.append(markerLabel);track.append(marker);viewport.append(track);
   const placeNow=value=>{const m=timelineMinute(value);marker.hidden=m===null;if(m!==null){marker.style.left=x(m)+'px';markerLabel.textContent='NOW '+value}currentClock.textContent=value||'--:--'};
   placeNow(timeline.time);
   const centerNow=()=>{const m=timelineMinute(timeline.time);if(m!==null)viewport.scrollLeft=Math.max(0,x(m)-viewport.clientWidth*.4)};
   const tools=el('div',null,'beOffstageRulerTools');tools.append(el('small',(timeline.zone?'角色当地时间':'记录时间')+' · 左右滑动','beOffstageMeta'),btn('回到现在 ↗',()=>{const t=schedule(p);const m=timelineMinute(t.time);if(m!==null)viewport.scrollLeft=Math.max(0,x(m)-viewport.clientWidth*.4)},'beOffstageTextButton'));
   section.append(viewport,tools);
   if(!layout.events.length)section.append(el('p',timeline.configured?'今日暂无定时安排。':'尚未生成基础角色日程，可在日程 App 中生成，或开启自动更新后建立。','beOffstageMeta'));
   if(layout.other.length){const other=el('div',null,'beOffstageUnscheduled');other.append(el('small','其他安排','beOffstageKicker'));for(const r of layout.other){const line=el('div');line.append(el('span',r.title),el('small',(r.time??'未定')+' · '+r.status,'beOffstageMeta'));other.append(line)}section.append(other)}
   scroll.append(section,signal);
   const key=p.id+'@'+timeline.date,positions=ui.rulerPositions??(ui.rulerPositions={});
   requestAnimationFrame(()=>{if(!viewport.isConnected)return;if(Number.isFinite(positions[key]))viewport.scrollLeft=positions[key];else centerNow();let touched=false;const userScroll=()=>{touched=true};viewport.addEventListener('touchstart',userScroll,{passive:true});viewport.addEventListener('wheel',userScroll,{passive:true});viewport.addEventListener('pointerdown',userScroll,{passive:true});viewport.addEventListener('keydown',userScroll);viewport.onscroll=()=>{if(touched)positions[key]=viewport.scrollLeft}});
   const tickNow=()=>{if(!root.isConnected||!viewport.isConnected)return;const t=schedule(p);if(t.date!==timeline.date){draw();return}placeNow(t.time);for(const r of t.rows??[]){const n=eventNodes.get(r.id);if(n){n.dataset.status=r.status;n.lastElementChild.textContent=r.time+' · '+r.status;n.title=r.title+' / '+r.time+' / '+r.status}}if(who.lastElementChild)who.lastElementChild.textContent=t.date.replaceAll('-','.')+' · '+t.time;clockTimer=setTimeout(tickNow,15000)};
   clockTimer=setTimeout(tickNow,15000);
   const heading=el('div',null,'beOffstageSectionHead');heading.append(el('h2','生活篇章'),el('small',rows.filter(a=>!settings.readIds.includes(a.id)).length+' 篇未读','beOffstageMeta'));scroll.append(heading);
  }
  const filters=el('div',null,'beOffstageFilters');
  const options=[['all','全部'],...Object.entries(offstageCategories),...(rows.some(a=>!offstageTags(a).length)?[['legacy','旧篇章']]:[])];
  for(const [key,label] of options){const b=btn(label,()=>{ui.category=key;for(const child of filters.children)child.setAttribute('aria-pressed',String(child.dataset.category===key));paint()},'beOffstageFilter');b.dataset.category=key;b.setAttribute('aria-pressed',String((ui.category??'all')===key));filters.append(b)}scroll.append(filters);
  const content=el('div',null,'beOffstageList');scroll.append(content);
  function paint(){
   const category=ui.category??'all',today=timeline.date||hereDayKey(new Date().toISOString(),zone);
   const visible=rows.filter(a=>hereDayKey(a.time,zone)===today&&(category==='all'||category==='legacy'&&!offstageTags(a).length||offstagePrimary(a)===category));
   content.replaceChildren();
   if(!visible.length){content.append(el('p',rows.length?'今日暂时没有符合条件的篇章。':'尚未收到生活长文。可在右上角设置开启自动推送。','beOffstageEmpty'));if(rows.length)content.append(btn('查看往日记录 ↗',()=>{ui.tab='archive';draw()},'beOffstageTextButton'));return}
   for(const a of visible)content.append(chapterCard(a));
  }
  paint();
  renderNav();
 };
 draw();
}
