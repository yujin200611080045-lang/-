// Fictional private commissions. The reader never receives unrevealed plans.
const clean=(v,max=1000)=>typeof v==='string'?v.trim().slice(0,max):'';
const json=raw=>JSON.parse(String(raw).trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/gi,''));
export function parseCommissionRequest(raw){
 const v=json(raw);
 if(!['wait','commission'].includes(v?.action))throw Error('委托判断格式无效');
 const minutes=Number.isFinite(v.nextMinutes)?Math.max(60,Math.min(10080,Math.round(v.nextMinutes))):720;
 if(v.action==='wait')return {minutes};
 const brief=clean(v.brief,1200);if(brief.length<20)throw Error('委托内容不完整');
 return {minutes,brief};
}
const advisorRoster=[
 {id:'atelier-lin',name:'林序',specialty:'叙事与纪念企划',style:'细致、克制，擅长从真实共同经历中提炼设计，不催促客户，注重隐私和可执行性。'},
 {id:'atelier-wen',name:'温予',specialty:'私人礼物与生活美学',style:'亲切而有分寸，善于讨论材质、气氛和日常细节，尊重客户自己的审美与预算。'},
 {id:'atelier-shen',name:'沈舟',specialty:'行程与现场体验',style:'务实、耐心，注重时间、场地和备用方案，主动指出不切实际的设想。'}
];
export function commissionAdvisorFor(scope,records=[]){
 // Reuse a recorded assignment; legacy commissions retain their original display names.
 const saved=records.find(r=>r?.plan?.advisorProfile?.id)?.plan.advisorProfile;
 if(saved&&advisorRoster.some(a=>a.id===saved.id))return {...advisorRoster.find(a=>a.id===saved.id)};
 const hash=Array.from(String(scope??'')).reduce((n,c)=>(Math.imul(n,31)+c.codePointAt(0))>>>0,0);
 return {...advisorRoster[hash%advisorRoster.length]};
}
const deliveryChannels=['offline','chat','space'];
const cueChannels=[...deliveryChannels,'offstage'];
const cueChannel=plan=>cueChannels.includes(plan?.cueChannel)?plan.cueChannel:'offline';
const revealChannel=plan=>deliveryChannels.includes(plan?.revealChannel)?plan.revealChannel:'offline';
const baseClue=record=>({channel:cueChannel(record.plan),text:record.plan.cue,createdAt:record.createdAt});
export const commissionWorkTypes={letter:'私人信件',poems:'原创诗集',invitation:'私人邀请函',album:'文字纪念册'};
const workKind=v=>typeof v==='string'&&Object.hasOwn(commissionWorkTypes,v)?v:null;
function parseCommissionWork(value,kind,time){
 if(!value||!kind||typeof value!=='object'||Array.isArray(value))return null;
 const title=clean(value.title,100),dedication=clean(value.dedication,180);
 const sections=Array.isArray(value.sections)?value.sections.slice(0,12).flatMap(s=>{
  const body=clean(s?.body,2400);return body?[{heading:clean(s?.heading,100),body}]:[];
 }):[];
 if(!title||!sections.length||sections.reduce((n,s)=>n+s.body.length,0)<30)return null;
 return {kind,title,dedication,sections,time};
}
export function commissionWorkText(work){
 if(!work||!workKind(work.kind)||!Array.isArray(work.sections))return '';
 return [work.title,work.dedication,...work.sections.map(s=>[s.heading,s.body].filter(Boolean).join('\n'))].filter(Boolean).join('\n\n');
}
export function parseCommissionPlan(raw,assignedAdvisor=null){
 const v=json(raw),title=clean(v.title,80),reply=clean(v.reply,2400),setup=clean(v.setup,1000),cue=clean(v.cue,160),reveal=clean(v.reveal,160),conditions=clean(v.conditions,500);
 if(!title||!reply||!setup||!conditions||cue.length<8||reveal.length<8||cue.includes(reveal)||reveal.includes(cue))throw Error('导演计划缺少可验证的伏笔或揭晓依据');
 if(v.cueChannel!=null&&!cueChannels.includes(v.cueChannel)||v.revealChannel!=null&&!deliveryChannels.includes(v.revealChannel))throw Error('不支持的委托渠道');
 if(v.workKind!=null&&!workKind(v.workKind))throw Error('不支持的作品类型');
 return {title,reply,setup,cue,reveal,conditions,cueChannel:cueChannel(v),revealChannel:revealChannel(v),...(workKind(v.workKind)?{workKind:v.workKind}:{}),advisor:assignedAdvisor?.name||clean(v.advisor,40)||'专属策划师',...(assignedAdvisor?{advisorProfile:{...assignedAdvisor}}:{})};
}
export function commissionRequestMessages(context){
 return [{role:'system',content:'你是角色本人，独立决定是否想委托一家虚构的恋爱委托所，为与你相处的对象准备一个惊喜。根据真实积累的虚构关系、对方公开表达过的喜好、共同记忆与自身生活决定。不要把对方的推测当成事实，不要假定对方同意任何行为，不安排危险或强迫内容，不要为了生成而生成。没有自然动机就等待。若要委托，用第一人称写给第三方的真实需求、原因、限制与自己愿意做的事；不要直接对用户讲话。只输出 JSON：{"action":"wait","nextMinutes":720} 或 {"action":"commission","nextMinutes":1440,"brief":"委托请求"}。'},
 {role:'user',content:JSON.stringify(context)}];
}
export function commissionDirectorMessages(context,brief,advisor=null){
 return [{role:'system',content:'你是虚构恋爱委托所的第三方导演，不是角色本人。根据角色实际提交的委托设计一个能在现有功能中实际实现的惊喜。按角色生活处境及双方交流方式选择揭晓渠道：offline 线下共同剧情、chat 直接发给对方的文字（如实际信件正文、原创短诗）、space 情侣空间新发布的文字动态（如专属纪念文字）。线上不声称已经发送现实物品、文件、图片或完成现实行动；不把未来计划当作已经交付的惊喜。先设计伏笔，再设计揭晓，用户不知道剧本且保留行动权。伏笔是用户能看到的自然小细节，必须真实出现在更早的已保存篇章；揭晓必须发生于之后不同篇章。不要假装计划已执行，不虚构用户说过的话，不要求用户必须接受，不安排危险、强迫或不可逆人生改变。计划应与现有场景兼容，若不合适可以一直等。reply 是初次咨询回复，不是已经完成的服务；方案是草稿，后续另行讨论与执行。advisor 是本次专属策划师的姓名；如果输入已分配策划师，严格沿用该姓名、专业和交流习惯，不擅自更换身份。cueChannel 可为 offline、chat、space、offstage（此间），revealChannel 只能为 offline、chat、space。cue 和 reveal 各为至少8字的不同自然原文，不含标记；线上必须是角色自然发送的文字或真实发布的动态正文片段，而非动作旁白，且 reveal 本身应展示惊喜的一部分而非仅预告。如适合做一份能在委托档案中直接阅读保存的原创文字作品，可选 workKind 为 letter 私人信件、poems 原创诗集、invitation 私人邀请函、album 文字纪念册。作品正文将在之后实际筹备阶段逐步写作，不在初次方案中生成。若选择作品，reveal 应是角色自然交付这份已完成电子作品的明确文字，用户可在揭晓后打开委托所历史作品阅读；不要承诺真实照片、音频、实体物品或已订好现实行程。不适合文字作品则省略 workKind。reply 是给角色的第三方回信，setup 是筹备方案，conditions 是合适的实际触发条件。只输出 JSON：{"title":"...","advisor":"...","reply":"...","setup":"...","cueChannel":"chat","cue":"...","revealChannel":"chat","reveal":"...","conditions":"..."}。'},
 {role:'user',content:JSON.stringify({context,brief,advisor})}];
}
const stamp=v=>Number.isFinite(Date.parse(v))?Date.parse(v):null;
export const commissionStages=['consultation','design','preparing','ready'];
export const commissionStageLabels={consultation:'初次咨询',design:'方案讨论',preparing:'实际筹备',ready:'等待实现'};
export function startCommission(record){
 return {...record,version:2,phase:'consultation',timeline:[{sender:'role',time:record.requestedAt,text:record.brief},{sender:'advisor',time:record.createdAt,text:record.plan.reply}],notes:[],clues:[],revisions:[{time:record.createdAt,title:record.plan.title,setup:record.plan.setup}]};
}
// Planned clues are not experiences until matching, saved evidence exists.
export function commissionClueStatus(record,chapters=[]){
 const clues=[baseClue(record),...(record.clues??[])];
 return clues.map(clue=>{
  const hit=chapters.filter(c=>c?.role==='assistant'&&!c.truncated&&c.id&&(c.channel??'offline')===clue.channel&&stamp(c.time)!==null&&stamp(c.time)>=stamp(clue.createdAt)&&typeof c.content==='string'&&c.content.includes(clue.text)&&!c.content.includes(record.plan.reveal)).sort((a,b)=>stamp(a.time)-stamp(b.time))[0];
  return {channel:clue.channel,text:clue.text,createdAt:clue.createdAt,status:hit?'observed':'planned',...(hit?{evidenceId:hit.id,observedAt:hit.time}:{})};
 });
}
export function commissionStepMessages(facts,record,chapters=[]){
 return [{role:'system',content:'延续一个真实时间跨度的虚构恋爱策划委托。你同时模拟角色本人和其专属客服的本次实际往来，客服沿用 record.plan 中原有的姓名与专业风格，不更换身份，不替角色作决定；角色具有独立判断，可以拒绝、吐槽、改变主意或取消。只推进当前一次联系，不生成未来对话、不补写过往记录。阶段依次为 consultation 初次咨询、design 讨论方案、preparing 实际筹备、ready 等待实现，每次最多前进一阶段。可以用 discuss 留在当前阶段继续真实往来、修订方案或筹备细节；只有本阶段实际完成才 advance。ready 后只能 discuss、wait 或 cancel，不必重复宣布准备完毕。没有动机或实际时间就 wait。clueStatus 中 observed 才是已保存的实际生活线索，planned 不代表出现过；不要重复安排同一线索，不为推进而假定对方看见过某件事。根据日程、已保存经历与双方关系安排，未发生的事不能写成已发生。note 是角色当时自己的私人思考、理解、吐槽或评价，可空。若 discuss 或 advance 的讨论后确实修改设计，返回 revision:{title,setup,conditions}，仅填写修改的字段；不修改则省略。已保存的聊天与伏笔不可改写。如果 record.plan.workKind 已指定，可以在 discuss 或 advance 时提交 workDraft:{title,dedication,sections:[{heading,body}]}，必须是本次真实写成的完整可读原创稿件，不是创作计划或内容简介；可根据此前稿件修订，保留历史版本。信件写完整正文；诗集写原创诗；邀请函写明已知的虚构安排，未知时间地点保留待定；文字纪念册根据真实已保存的共同经历写章节，不虚构合照、图片或用户感受。进入 ready 前必须已有完整稿件，进入 ready 后冻结正文，不再修改。没有创作意愿就继续等待。clue 可选，为这一阶段自然留下的一个隐晦线索：channel 为 notes（真实新增备忘录）、chat（下次自然聊天可能提及）、offstage（此间可能自然写入）、space（实际发布的情侣空间文字动态）；title 为备忘录标题或空，text 为自然原文8至160字，不包含揭晓、委托所名称或导演说明。不要要求用户必须参加。只输出 JSON：{"action":"advance|discuss|wait|cancel","nextMinutes":1440,"messages":[{"sender":"role|advisor","text":"..."}],"note":"...","clue":{"channel":"notes|chat|offstage|space","title":"...","text":"..."}}。advance 与 discuss 需双方实际往来；wait 可以不写消息且不改变方案；cancel 说明角色真实原因。阶段推进后至少隔一天再联系，阶段内讨论或等待可依实际安排设定下次联系时间，不能凭空补写中间经历。不提前揭晓。'},
 {role:'user',content:JSON.stringify({facts,record,clueStatus:commissionClueStatus(record,chapters)})}];
}
export function parseCommissionStep(raw,record,time){
 const v=json(raw);if(!['advance','discuss','wait','cancel'].includes(v?.action))throw Error('委托进展格式无效');
 const action=record.phase==='ready'&&v.action==='advance'?'discuss':v.action;
 const minimum=action==='advance'?1440:60;
 const minutes=Number.isFinite(v.nextMinutes)?Math.max(minimum,Math.min(10080,Math.round(v.nextMinutes))):1440;
 const messages=(Array.isArray(v.messages)?v.messages:[]).slice(0,12).flatMap(x=>['role','advisor'].includes(x?.sender)&&clean(x.text,1800)?[{sender:x.sender,time,text:clean(x.text,1800)}]:[]);
 const discussing=['advance','discuss'].includes(action);
 if(discussing&&(!messages.some(m=>m.sender==='role')||!messages.some(m=>m.sender==='advisor')))throw Error('缺少实际双方咨询记录');
 const note=clean(v.note,1200);
 const rawClue=v.clue,quote=clean(rawClue?.text,160);
 const clue=discussing&&['notes','chat','offstage','space'].includes(rawClue?.channel)&&quote.length>=8&&![record.plan.cue,...(record.clues??[]).map(c=>c.text)].includes(quote)&&!quote.includes(record.plan.reveal)&&!/委托所|导演安排|伏笔|揭晓/.test(quote)?{channel:rawClue.channel,title:clean(rawClue.title,100)||'随手记',text:quote,createdAt:time}:null;
 const revision=discussing&&v.revision&&typeof v.revision==='object'?Object.fromEntries(['title','setup','conditions'].map(k=>[k,clean(v.revision[k],k==='title'?80:k==='setup'?1000:500)]).filter(([,v])=>v)):{};
 const kind=workKind(record.plan?.workKind),draft=discussing&&record.phase!=='ready'&&kind?parseCommissionWork(v.workDraft,kind,time):null;
 if(discussing&&v.workDraft&&kind&&record.phase!=='ready'&&!draft)throw Error('作品稿件不完整');
 const previous=record.workDrafts?.at(-1),workDraft=draft&&commissionWorkText(draft)!==commissionWorkText(previous)?draft:null;
 if(action==='advance'&&record.phase==='preparing'&&kind&&!workDraft&&!previous)throw Error('作品尚未写完，不能进入等待实现阶段');
 return {action,minutes,messages,note,clue,revision:Object.keys(revision).length?revision:null,workDraft};
}
export function applyCommissionStep(record,step,time){
 const index=commissionStages.indexOf(record.phase),plan=step.revision?{...record.plan,...step.revision}:record.plan;
 const drafts=[...(record.workDrafts??[]),...(step.workDraft&&record.phase!=='ready'?[step.workDraft]:[])];
 const phase=step.action==='advance'?commissionStages[Math.min(index+1,3)]:record.phase;
 const finalWork=record.finalWork??(phase==='ready'&&workKind(plan.workKind)?drafts.at(-1):null);
 // Preserve the moment preparation became ready, including legacy ready records.
 const readyAt=phase==='ready'?(record.readyAt??(record.phase==='ready'?record.updatedAt??record.createdAt:time)):undefined;
 return {...record,plan,...(drafts.length?{workDrafts:drafts}:{}),...(finalWork?{finalWork}:{}),...(readyAt?{readyAt}:{}),revisions:[...(record.revisions??[]),...(step.revision?[{time,title:plan.title,setup:plan.setup,conditions:plan.conditions}]:[])],phase,...(step.action==='cancel'?{cancelledAt:time}:{}),timeline:[...(record.timeline??[]),...step.messages],notes:[...(record.notes??[]),...(step.note?[{time,text:step.note}]:[])],clues:[...(record.clues??[]),...(step.clue?[step.clue]:[])],updatedAt:time};
}
export function commissionEvidence(record,chapters=[]){
 if(!record?.plan||record.cancelledAt||stamp(record.createdAt)===null)return {cue:null,reveal:null};
 const v2=record.version===2;
 const eligible=chapters.filter(c=>c?.role==='assistant'&&c.id&&!c.truncated&&typeof c.content==='string'&&stamp(c.time)!==null&&stamp(c.time)>=stamp(record.createdAt)).slice().sort((a,b)=>stamp(a.time)-stamp(b.time));
 const clues=[baseClue(record),...(v2?record.clues??[]:[])];
 let cue=null,reveal=null;
 for(const chapter of eligible){
  const channel=chapter.channel??'offline';
  if(!cue){const match=clues.find(x=>x.channel===channel&&stamp(chapter.time)>=stamp(x.createdAt)&&chapter.content.includes(x.text)&&!chapter.content.includes(record.plan.reveal));if(match){cue={...chapter,quote:match.text};continue}}
  if(cue&&(!workKind(record.plan.workKind)||record.finalWork&&stamp(record.finalWork.time)!==null&&stamp(chapter.time)>=stamp(record.finalWork.time))&&channel===revealChannel(record.plan)&&(chapter.id!==cue.id||channel!==(cue.channel??'offline'))&&stamp(chapter.time)>stamp(cue.time)&&chapter.content.includes(record.plan.reveal)&&(!v2||record.phase==='ready'&&stamp(chapter.time)>=stamp(record.createdAt)+86400000&&stamp(chapter.time)>=stamp(record.readyAt??record.updatedAt??record.createdAt))){reveal=chapter;break}
 }
 return {cue,reveal};
}
export function revealedCommissions(records=[],chapters=[]){
 return records.flatMap(r=>{const e=commissionEvidence(r,chapters);if(!e.reveal)return [];const clues=[baseClue(r),...(r.clues??[])].flatMap(clue=>{const hit=chapters.find(x=>x.role==='assistant'&&!x.truncated&&(x.channel??'offline')===clue.channel&&stamp(x.time)>=stamp(clue.createdAt)&&stamp(x.time)<stamp(e.reveal.time)&&x.content?.includes(clue.text));return hit?[{id:hit.id,time:hit.time,channel:clue.channel,title:hit.title,quote:clue.text}]:[]});return [{id:r.id,createdAt:r.createdAt,requestedAt:r.requestedAt,brief:r.brief,plan:r.plan,...(r.finalWork?{work:r.finalWork,workDrafts:(r.workDrafts??[]).filter(d=>stamp(d.time)<=stamp(e.reveal.time))}:{}),timeline:r.timeline??[{sender:'role',time:r.requestedAt,text:r.brief},{sender:'advisor',time:r.createdAt,text:r.plan.reply}],notes:r.notes??[],revisions:r.revisions??[{time:r.createdAt,title:r.plan.title,setup:r.plan.setup}],clues,cue:{id:e.cue.id,time:e.cue.time,title:e.cue.title,channel:e.cue.channel??'offline',quote:e.cue.quote},reveal:{id:e.reveal.id,time:e.reveal.time,title:e.reveal.title,channel:e.reveal.channel??'offline',quote:r.plan.reveal}}]}).reverse();
}
export function commissionMemoryMaterials(records=[],chapters=[]){
 return revealedCommissions(records,chapters).map(row=>({id:'commission-memory-'+row.id,kind:'subjective',basis:'已揭晓的角色委托原始记录与实际篇章证据，不是对方的内心或同意',time:row.reveal.time,occurredAt:row.reveal.time,text:('我为对方委托了'+row.plan.title+'，初衷：'+row.brief+'；与'+(row.plan.advisor||'专属策划师')+'讨论后完成的实际惊喜：'+row.reveal.quote+'；我当时的私人想法：'+row.notes.slice(-3).map(n=>n.text).join('；')).slice(0,1200)}));
}
export function pendingCommission(records=[],chapters=[]){
 return records.find(r=>!r.cancelledAt&&!commissionEvidence(r,chapters).reveal)??null;
}
export function commissionClueInstruction(record,channel,chapters=[],n3=false){
 if(!record||record.version!==2||record.cancelledAt||commissionEvidence(record,chapters).reveal)return '';
 const clue=(record.clues??[]).find(x=>x.channel===channel&&!chapters.some(c=>(c.channel??'offline')===channel&&c.role==='assistant'&&!c.truncated&&stamp(c.time)>=stamp(x.createdAt)&&c.content?.includes(x.text)));
 if(!clue)return '';
 if(n3)return 'Private '+channel+' detail. Use verbatim only if natural. Keep its purpose private and leave their actions to them: '+JSON.stringify(clue.text);
 return '【角色私人生活线索】你近期确有一项尚未公开的私人安排。只有话题或实际生活情境自然合适时才使用以下已安排的小细节，不需要主动转移话题，不解释其目的，不制造对方行为，不暗示存在隐藏剧情。若实际出现，请保留原文：“'+clue.text+'”。不合适则略过。';
}
// Confirm delivery using persisted user-facing evidence, not a plan or tool intent.
export function commissionDeliveryInstruction(record,channel,chapters=[],now=Date.now(),n3=false){
 if(!record?.plan||record.cancelledAt)return '';
 const {cue,reveal}=commissionEvidence(record,chapters);if(reveal)return '';
 const p=record.plan,v2=record.version===2;
 if(v2&&!['preparing','ready'].includes(record.phase))return commissionClueInstruction(record,channel,chapters,n3);
 const format=channel==='chat'?'用自己的口吻直接发送实际内容，不写动作旁白、系统提示或计划说明。':channel==='space'?'只有实际发布新的情侣空间日常动态才算实现：使用现有 post 操作，caption 必须包含原文并且本身就是用户能阅读的惊喜。不要使用编辑旧动态、餐食、图片描述或口头承诺代替发布。':'用自然的第三人称正文呈现，不代写用户反应。';
 if(cue&&(!workKind(p.workKind)||record.finalWork)&&channel===revealChannel(p)&&(!v2||record.phase==='ready'&&now>=Math.max(stamp(record.createdAt)+86400000,stamp(record.readyAt??record.updatedAt??record.createdAt)))){
  if(n3)return 'Private plan. Prior clue delivered. Only if willing, conditions hold and their choice is respected, use reveal verbatim on delivery. Otherwise wait. Keep the plan private. '+JSON.stringify({conditions:p.conditions,setup:p.setup,reveal:p.reveal})+(channel==='space'?' Only a new post with the full reveal in caption counts.':' Send the actual content in your own voice without narration.')+(record.finalWork?' After delivery tell them '+JSON.stringify(record.finalWork.title)+' unlocks in 恋爱委托所 → 我 → 已交付作品. Do not claim a file was sent.':'');
  return '【私密导演安排，不向用户解释】此前已经实际留下生活线索。仅在当前真实情境符合触发条件（'+p.conditions+'）、不侵犯对方选择且你确实愿意时，按方案自然实现：'+p.setup+'。实际交付时才逐字使用“'+p.reveal+'”。'+format+(record.finalWork?' 这份原创电子作品《'+record.finalWork.title+'》已完成并保存，实际交付后会在恋爱委托所的“我 / 已交付作品”中解锁正文。自然明确告知对方作品可以在那里阅读；不要声称已经发送文件或现实物品，不必将全文塞进聊天。':'')+'不合适就正常交流或等待，不提前解释剧本，不宣称未执行的行为已完成。';
 }
 if(!cue&&channel===cueChannel(p)){
  if(n3)return 'Optional private clue only. If appropriate use verbatim '+(channel==='space'?'in a new space post':'in chat without narration')+'. Do not explain or reveal the plan: '+JSON.stringify(p.cue);
  return '【角色私人生活线索】当前仅允许自然留下一个小细节。若符合实际情境，可在当前渠道逐字使用“'+p.cue+'”。'+(channel==='space'?'仅可通过新的 post 文字动态发布。':channel==='chat'?'只作为自然聊天内容，不写动作旁白。':'')+'不要说明目的，不提前揭晓，不合适则略过。';
 }
 return commissionClueInstruction(record,channel,chapters,n3);
}
export function commissionSceneInstruction(record,chapters=[]){
 return commissionDeliveryInstruction(record,'offline',chapters);
}
// Only the already-revealed archive DTO may be used here; do not accept pending records.
export function commissionArchiveTimeline(row){
 if(!row?.reveal?.id||!row?.reveal?.time||!row?.cue?.id)return [];
 const end=stamp(row.reveal.time);
 if(end===null)return [];
 const items=[];
 const add=(kind,time,title,text,extra={})=>{
  if(stamp(time)===null||stamp(time)>end||typeof text!=='string'||!text.trim())return;
  items.push({kind,time,title,text,...extra});
 };
 for(const m of row.timeline??[])add('message',m.time,m.sender==='role'?'委托人':'策划师',m.text,{sender:m.sender});
 for(const [i,p] of (row.revisions??[]).entries())add('revision',p.time,i?'方案修订 · '+p.title:'初版方案 · '+p.title,p.setup+(p.conditions?'\n实施条件：'+p.conditions:''));
 for(const n of row.notes??[])add('note',n.time,'私人手记',n.text);
 for(const [i,w] of (row.workDrafts??[]).entries())add('work',w.time,'作品稿件 · 第 '+(i+1)+' 版',commissionWorkText(w));
 const channels={offline:'线下',chat:'聊天',offstage:'此间',notes:'备忘录',space:'情侣空间'};
 const seen=new Set();
 for(const c of [...(row.clues??[]),row.cue]){if(!c?.id||seen.has(c.id+'|'+c.quote))continue;seen.add(c.id+'|'+c.quote);add('clue',c.time,'生活线索 · '+(channels[c.channel]||'线下'),c.quote,{evidenceId:c.id});}
 add('reveal',row.reveal.time,'惊喜实现 · '+(channels[row.reveal.channel]||'线下'),row.reveal.quote,{evidenceId:row.reveal.id});
 return items.sort((a,b)=>stamp(a.time)-stamp(b.time)||(a.kind==='reveal'?1:0)-(b.kind==='reveal'?1:0));
}
export function mountCommissionArchive(root,records,{roleName='我的账户',back=()=>{}}={}){
 records=(Array.isArray(records)?records:[]).filter(row=>row?.reveal?.id&&row?.reveal?.time&&row?.cue?.id);
 const el=(tag,value,cls)=>{const e=document.createElement(tag);if(value!=null)e.textContent=value;if(cls)e.className=cls;return e};
 const time=v=>v?new Date(v).toLocaleString('zh-CN'):'时间未记录';
 const catalog=[['01','纪念日企划','把属于两个人的日子重新设计。'],['02','秘密旅行','一段只属于你们的路线。'],['03','私人演出与展览','音乐、作品与独一份的邀请。'],['04','寻宝与叙事礼物','让一个故事沿着生活慢慢展开。'],['05','远距离心意','让时间和距离成为设计的一部分。'],['06','全流程私人委托','从构想到实际筹备，专人协助。']];
 root.replaceChildren();root.className='commissionStudio';
 const style=el('style');style.textContent=`
 #shell:has(>.commissionStudio){padding:0!important;overflow:hidden!important;background:#f7f2ea;color:#352d2b}
 #shell .commissionStudio{--ink:#352d2b;--paper:#f7f2ea;--accent:#914c53;--cs-safe-top:max(44px,var(--be-safe-top,0px),env(safe-area-inset-top,0px));--cs-safe-bottom:max(12px,var(--be-safe-bottom,0px),env(safe-area-inset-bottom,0px));--cs-nav-height:64px;position:absolute;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;display:grid;grid-template-rows:minmax(0,1fr) auto;isolation:isolate;min-height:0;background:var(--paper);color:var(--ink);border-radius:0;overflow:hidden;touch-action:pan-y}
 #shell .commissionStudio *{box-sizing:border-box}
 #shell .commissionStudio .csBody{position:relative;inset:auto;display:block;width:100%;height:auto;min-height:0;overflow-y:auto;overflow-x:hidden;padding:calc(var(--cs-safe-top) + 18px) max(20px,var(--be-safe-right,0px)) 78px max(20px,var(--be-safe-left,0px));overscroll-behavior:contain;touch-action:pan-y;text-align:left;-webkit-overflow-scrolling:touch}
 #shell .commissionStudio .csBodyInner{width:100%;max-width:560px;margin:0 auto}
 #shell .commissionStudio h1{font-size:30px;font-weight:400;margin:8px 0 8px;line-height:1.2;text-align:left}#shell .commissionStudio h2{font-size:17px;font-weight:500;margin:10px 0 6px;text-align:left}#shell .commissionStudio p{white-space:pre-wrap;line-height:1.65;margin:8px 0;text-align:left;overflow-wrap:anywhere}#shell .commissionStudio small{color:#786c67;font-size:11px}
 #shell .commissionStudio .csHero{padding:25px 18px;background:#eadbd0;border:1px solid #d7c3b7;border-radius:3px 3px 42px 3px;margin:24px 0}#shell .commissionStudio .csHero b{font-size:26px;display:block;font-weight:normal;color:var(--accent);line-height:1.3}
 #shell .commissionStudio .csCatalog{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}#shell .commissionStudio .csCard{background:#fffaf3;border:1px solid #e4d8cc;padding:14px 12px;min-height:112px}#shell .commissionStudio .csCard p{font-size:12px}
 #shell .commissionStudio .csNav{position:relative;inset:auto;z-index:3;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:center;width:100%;height:calc(var(--cs-nav-height) + var(--cs-safe-bottom));min-height:0;margin:0;padding:6px max(10px,var(--be-safe-right,0px)) var(--cs-safe-bottom) max(10px,var(--be-safe-left,0px));border-top:1px solid #ded2c8;background:#f7f2eaf5;backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border-radius:0}
 #shell .commissionStudio .csNav button{appearance:none;-webkit-appearance:none;border:0;background:transparent;color:#786c67;box-shadow:none;border-radius:0;padding:5px 4px;margin:0;min-width:0;width:100%;height:52px;display:grid;justify-items:center;align-content:center;gap:4px;font:inherit;cursor:pointer}
 #shell .commissionStudio .csNav button small{color:inherit;font-size:11px;opacity:1}#shell .commissionStudio .csNav button[aria-current=page]{color:var(--accent)}#shell .commissionStudio .csIcon{display:block;width:23px;height:23px;max-width:none;flex:none}
 #shell .commissionStudio button.csBack{position:absolute;z-index:4;bottom:calc(var(--cs-nav-height) + var(--cs-safe-bottom) + 12px);right:max(18px,calc(var(--be-safe-right,0px) + 12px));width:54px;height:54px;display:grid;place-items:center;margin:0;padding:0;appearance:none;-webkit-appearance:none;border:1px solid #c7a5a955;border-radius:50%;background:#f7f2eac9;color:var(--accent);box-shadow:0 5px 18px #50302b14;backdrop-filter:blur(13px) saturate(130%);-webkit-backdrop-filter:blur(13px) saturate(130%);cursor:pointer}
 #shell .commissionStudio button.csBack .csIcon{width:30px;height:30px}
 .commissionStudio .csAdvisor{display:flex;align-items:center;gap:12px;padding:16px 0;border-bottom:1px solid #ded2c8}.commissionStudio .csAvatar{display:grid;place-items:center;width:46px;height:46px;flex:0 0 46px;border-radius:50%;background:#e6cdd0;color:#914c53;font-size:21px}.commissionStudio .csAdvisor h2{margin:0 0 4px}.commissionStudio .csDate{text-align:center!important;font-size:11px;color:#786c67;margin:20px 0 9px!important}.commissionStudio .csTimeline{margin-top:15px;padding-left:9px;border-left:1px solid #d9ccc1}.commissionStudio .csTimeline .csSection{position:relative;border:0;margin:0;padding:12px 8px 20px 15px}.commissionStudio .csTimeline .csSection:before{content:'';position:absolute;left:-13px;top:21px;width:7px;height:7px;border-radius:50%;background:#914c53}.commissionStudio .csTimeline .csSection h2{font-size:15px;margin-top:0}.commissionStudio .csTimeline .csSection p{font-size:14px}.commissionStudio .csMeta{font-size:12px;color:#786c67}
 .commissionStudio .csWorks{display:grid;gap:14px;margin:12px 0 28px}.commissionStudio .csWork{background:#fffaf3;border:1px solid #d9ccc1;padding:18px;border-radius:2px 2px 22px 2px}.commissionStudio .csWork summary{list-style:none}.commissionStudio .csWork summary h2{font-size:21px;line-height:1.45;margin:9px 0}.commissionStudio .csWorkPaper{margin:18px 0;padding:18px 10px;border-top:1px solid #e4d8cc}.commissionStudio .csWorkPaper p{font-size:15px;line-height:1.9}.commissionStudio .csWorkPaper h2{font-size:16px;margin-top:20px}.commissionStudio .csWork button{display:block;background:transparent;color:#914c53;border:1px solid #c7a5a9;border-radius:20px;margin:14px 0 0;padding:9px 16px;font:inherit;cursor:pointer}
 .commissionStudio details{border-top:1px solid #d9ccc1;padding:15px 0}.commissionStudio summary{cursor:pointer;font-size:16px}.commissionStudio .csBubble{padding:11px 13px;border-radius:14px;background:#e9ddd2;max-width:86%;margin:9px auto 9px 0;overflow-wrap:anywhere}.commissionStudio .csBubble.role{background:#e6cdd0;margin-left:auto;margin-right:0}.commissionStudio .csBubble p{font-size:14px;margin:4px 0}.commissionStudio .csSection{border-left:1px solid #ceb6af;padding:4px 12px;margin:14px 0}.commissionStudio .csAccount{padding:15px 0 22px;border-bottom:1px solid #ded2c8}.commissionStudio .csEmpty{color:#786c67;font-size:13px;padding:25px 0}
 `;root.append(style);
 const scroll=el('div',null,'csBody'),body=el('div',null,'csBodyInner'),nav=el('div',null,'csNav');scroll.append(body);nav.setAttribute('role','navigation');nav.setAttribute('aria-label','恋爱委托所导航');root.append(scroll,nav);
 const icon=path=>{const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','csIcon');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.65');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',path);svg.append(p);return svg};
 const exit=el('button',null,'csBack');exit.type='button';exit.setAttribute('aria-label','返回角色手机桌面');exit.append(icon('M12 20.5S3 15.2 3 9.2C3 4.5 8.9 3.2 12 7.6 15.1 3.2 21 4.5 21 9.2c0 6-9 11.3-9 11.3z'));exit.onclick=back;root.append(exit);
 const heading=(k,title,sub)=>{body.append(el('small',k),el('h1',title),el('p',sub))};
 const empty=()=>body.append(el('p','暂无已完成的历史记录。','csEmpty'));
 const detail=(row)=>{const d=el('details'),s=el('summary',row.plan.title+' · '+time(row.reveal.time));d.append(s);return d};
 const section=(root,title,when,value)=>{const s=el('section',null,'csSection');s.append(el('small',time(when)),el('h2',title),el('p',value));root.append(s)};
 const advisorCard=row=>{const a=el('div',null,'csAdvisor'),meta=el('div'),name=row.plan.advisor||'专属策划师';a.append(el('span',name.slice(0,1),'csAvatar'),meta);meta.append(el('h2',name),el('small',row.plan.advisorProfile?.specialty||'专属策划师'));return a};
 const workCard=row=>{
  const w=row.work,d=el('details',null,'csWork'),summary=el('summary'),paper=el('div',null,'csWorkPaper');
  summary.append(el('small',commissionWorkTypes[w.kind]||'私人作品'),el('h2',w.title),el('small',roleName+' · '+time(row.reveal.time)));
  if(w.dedication)paper.append(el('p',w.dedication));
  for(const s of w.sections??[]){if(s.heading)paper.append(el('h2',s.heading));paper.append(el('p',s.body))}
  const copy=el('button','复制作品全文');copy.type='button';
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(commissionWorkText(w));copy.textContent='已复制'}catch{copy.textContent='复制失败，请长按正文选择文字'}};
  paper.append(copy);d.append(summary,paper);return d;
 };
 const day=v=>new Date(v).toLocaleDateString('zh-CN');
 const messageBubble=(row,m)=>{const b=el('article',null,'csBubble '+m.sender);b.append(el('small',(m.sender==='role'?roleName:row.plan.advisor||'专属策划师')+' · '+time(m.time)),el('p',m.text));return b};
 function render(tab){
  body.replaceChildren();scroll.scrollTop=0;nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false'));
  if(tab==='home'){heading('LOVE ATELIER / 私人策划','恋爱委托所','让特别的时刻，拥有自己的故事。');const hero=el('div',null,'csHero');hero.append(el('small','PRIVATE COMMISSION'),el('b','为爱设计的时刻'),el('p','从一份心意开始，到每一个细节落地。'));body.append(hero,el('h2','服务目录'));const grid=el('div',null,'csCatalog');for(const [n,t,d] of catalog){const c=el('article',null,'csCard');c.append(el('small',n),el('h2',t),el('p',d));grid.append(c)}body.append(grid);return}
  if(tab==='service'){heading('CONCIERGE / 专属服务','专人咨询','一对一 · 全流程私人惊喜设计');if(!records.length){empty();return}for(const row of records){const d=detail(row);d.append(advisorCard(row));let lastDay='';for(const m of commissionArchiveTimeline(row).filter(x=>x.kind==='message')){const date=day(m.time);if(date!==lastDay){d.append(el('p',date,'csDate'));lastDay=date}d.append(messageBubble(row,m))}body.append(d)}return}
  heading('MY ACCOUNT / 私人账户',roleName,'我的委托与私人记录');const a=el('div',null,'csAccount');a.append(el('h2','历史设计方案'),el('small','已完成的委托及当时的真实记录'));body.append(a);if(!records.length){empty();return}
  const works=records.filter(row=>row.work&&commissionWorkText(row.work));if(works.length){body.append(el('h2','已交付作品'));const shelf=el('div',null,'csWorks');for(const row of works)shelf.append(workCard(row));body.append(shelf,el('h2','筹备档案'))}
  for(const row of records){const d=detail(row),timeline=el('div',null,'csTimeline'),days=Math.max(1,Math.floor((stamp(row.reveal.time)-stamp(row.requestedAt??row.createdAt))/86400000)+1);d.append(advisorCard(row),el('p','筹备历时 '+days+' 天 · '+(row.revisions?.length??0)+' 版方案','csMeta'));for(const item of commissionArchiveTimeline(row)){const title=item.kind==='message'?(item.sender==='role'?roleName:row.plan.advisor||'专属策划师')+' · 咨询记录':item.title;section(timeline,title,item.time,item.text)}d.append(timeline);body.append(d)}
 }
 for(const [id,path,label] of [['home','M3 10l9-7 9 7v10h-6v-6H9v6H3z','首页'],['service','M3 13v-2a9 9 0 0 1 18 0v2m-18 0v4a2 2 0 0 0 2 2h2v-8H5a2 2 0 0 0-2 2zm18 0v4a2 2 0 0 1-2 2h-2v-8h2a2 2 0 0 1 2 2zM17 19c0 2-2 3-5 3','专人咨询'],['me','M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8','我']]){const b=el('button');b.type='button';b.dataset.tab=id;b.append(icon(path),el('small',label));b.onclick=()=>render(id);nav.append(b)}render('home');
}
