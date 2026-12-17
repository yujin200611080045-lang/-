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
export function parseCommissionPlan(raw){
 const v=json(raw),title=clean(v.title,80),reply=clean(v.reply,2400),setup=clean(v.setup,1000),cue=clean(v.cue,160),reveal=clean(v.reveal,160),conditions=clean(v.conditions,500);
 if(!title||!reply||!setup||!conditions||cue.length<8||reveal.length<8||cue.includes(reveal)||reveal.includes(cue))throw Error('导演计划缺少可验证的伏笔或揭晓依据');
 return {title,reply,setup,cue,reveal,conditions};
}
export function commissionRequestMessages(context){
 return [{role:'system',content:'你是角色本人，独立决定是否想委托一家虚构的恋爱委托所，为与你相处的对象准备一个惊喜。根据真实积累的虚构关系、对方公开表达过的喜好、共同记忆与自身生活决定。不要把对方的推测当成事实，不要假定对方同意任何行为，不安排危险或强迫内容，不要为了生成而生成。没有自然动机就等待。若要委托，用第一人称写给第三方的真实需求、原因、限制与自己愿意做的事；不要直接对用户讲话。只输出 JSON：{"action":"wait","nextMinutes":720} 或 {"action":"commission","nextMinutes":1440,"brief":"委托请求"}。'},
 {role:'user',content:JSON.stringify(context)}];
}
export function commissionDirectorMessages(context,brief){
 return [{role:'system',content:'你是虚构恋爱委托所的第三方导演，不是角色本人。根据角色实际提交的委托设计一个可由现有线下RP自然呈现的惊喜。先设计伏笔，再设计揭晓，用户不知道剧本且保留行动权。伏笔是用户能看到的自然小细节，必须真实出现在更早的已保存篇章；揭晓必须发生于之后不同篇章。不要假装计划已执行，不虚构用户说过的话，不要求用户必须接受，不安排危险、强迫或不可逆人生改变。计划应与现有场景兼容，若不合适可以一直等。cue 和 reveal 各为一条不同、自然且可逐字写入正文的角色动作或物件描写（至少8个字，不含标记），reveal 必须明确实际展示惊喜，而非仅意图或预告。reply 是给角色的第三方回信，setup 是筹备方案，conditions 是合适的实际触发条件。只输出 JSON：{"title":"...","reply":"...","setup":"...","cue":"...","reveal":"...","conditions":"..."}。'},
 {role:'user',content:JSON.stringify({context,brief})}];
}
const stamp=v=>Number.isFinite(Date.parse(v))?Date.parse(v):null;
export function commissionEvidence(record,chapters=[]){
 if(!record?.plan||stamp(record.createdAt)===null)return {cue:null,reveal:null};
 const eligible=chapters.filter(c=>c?.role==='assistant'&&c.id&&!c.truncated&&typeof c.content==='string'&&stamp(c.time)!==null&&stamp(c.time)>=stamp(record.createdAt));
 let cue=null,reveal=null;
 for(const chapter of eligible){
  if(!cue&&chapter.content.includes(record.plan.cue)&&!chapter.content.includes(record.plan.reveal)){cue=chapter;continue}
  if(cue&&chapter.id!==cue.id&&stamp(chapter.time)>stamp(cue.time)&&chapter.content.includes(record.plan.reveal)){reveal=chapter;break}
 }
 return {cue,reveal};
}
export function revealedCommissions(records=[],chapters=[]){
 return records.flatMap(r=>{const e=commissionEvidence(r,chapters);return e.reveal?[{id:r.id,createdAt:r.createdAt,requestedAt:r.requestedAt,brief:r.brief,plan:r.plan,cue:{id:e.cue.id,time:e.cue.time,title:e.cue.title,quote:r.plan.cue},reveal:{id:e.reveal.id,time:e.reveal.time,title:e.reveal.title,quote:r.plan.reveal}}]:[]}).reverse();
}
export function pendingCommission(records=[],chapters=[]){
 return records.find(r=>!commissionEvidence(r,chapters).reveal)??null;
}
export function commissionSceneInstruction(record,chapters=[]){
 if(!record)return '';
 const {cue,reveal}=commissionEvidence(record,chapters);if(reveal)return '';
 const p=record.plan;
 return cue?'【私密导演安排，不向用户解释】此前篇章已实际埋下伏笔“'+p.cue+'”。仅在符合当前场景与触发条件（'+p.conditions+'）、用户的行动允许时，自然演绎惊喜：'+p.setup+'。只有实际揭晓时才在正文逐字写入“'+p.reveal+'”。不要代写用户反应，不合适就继续普通剧情，不提前解释剧本。':
 '【私密导演安排，不向用户解释】当前仅允许埋伏笔。若符合当前情境（'+p.conditions+'），让角色自然做出小细节，并在正文逐字写入“'+p.cue+'”。本篇绝对不要揭晓惊喜，不要说明这是伏笔。不适合就继续普通剧情。';
}
export function mountCommissionArchive(root,records){
 const el=(tag,value)=>{const e=document.createElement(tag);if(value)e.textContent=value;return e};
 const time=v=>v?new Date(v).toLocaleString('zh-CN'):'时间未记录';
 root.replaceChildren();
 if(!records.length){root.append(el('p','尚未解锁。'));return}
 root.append(el('h1','恋爱委托所'),el('p','已经揭晓的委托 · 原始筹备记录'));
 for(const row of records){
  const details=el('details'),summary=el('summary',row.plan.title+' · '+time(row.reveal.time));details.append(summary);
  for(const [title,when,value] of [['角色的委托',row.requestedAt,row.brief],['第三方回信',row.createdAt,row.plan.reply],['当时的筹备方案',row.createdAt,row.plan.setup],['实际埋下的伏笔',row.cue.time,'《'+(row.cue.title||'线下篇章')+'》\n'+row.cue.quote],['实际揭晓',row.reveal.time,'《'+(row.reveal.title||'线下篇章')+'》\n'+row.reveal.quote]]){
   const section=el('section');section.append(el('h3',title),el('small',time(when)),el('p',value));details.append(section);
  }root.append(details)
 }
}
