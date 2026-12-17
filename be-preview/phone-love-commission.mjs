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
 return {title,reply,setup,cue,reveal,conditions,advisor:clean(v.advisor,40)||'专属策划师'};
}
export function commissionRequestMessages(context){
 return [{role:'system',content:'你是角色本人，独立决定是否想委托一家虚构的恋爱委托所，为与你相处的对象准备一个惊喜。根据真实积累的虚构关系、对方公开表达过的喜好、共同记忆与自身生活决定。不要把对方的推测当成事实，不要假定对方同意任何行为，不安排危险或强迫内容，不要为了生成而生成。没有自然动机就等待。若要委托，用第一人称写给第三方的真实需求、原因、限制与自己愿意做的事；不要直接对用户讲话。只输出 JSON：{"action":"wait","nextMinutes":720} 或 {"action":"commission","nextMinutes":1440,"brief":"委托请求"}。'},
 {role:'user',content:JSON.stringify(context)}];
}
export function commissionDirectorMessages(context,brief){
 return [{role:'system',content:'你是虚构恋爱委托所的第三方导演，不是角色本人。根据角色实际提交的委托设计一个可由现有线下RP自然呈现的惊喜。先设计伏笔，再设计揭晓，用户不知道剧本且保留行动权。伏笔是用户能看到的自然小细节，必须真实出现在更早的已保存篇章；揭晓必须发生于之后不同篇章。不要假装计划已执行，不虚构用户说过的话，不要求用户必须接受，不安排危险、强迫或不可逆人生改变。计划应与现有场景兼容，若不合适可以一直等。reply 是初次咨询回复，不是已经完成的服务；方案是草稿，后续另行讨论与执行。advisor 是本次专属策划师的姓名。cue 和 reveal 各为一条不同、自然且可逐字写入正文的角色动作或物件描写（至少8个字，不含标记），reveal 必须明确实际展示惊喜，而非仅意图或预告。reply 是给角色的第三方回信，setup 是筹备方案，conditions 是合适的实际触发条件。只输出 JSON：{"title":"...","advisor":"...","reply":"...","setup":"...","cue":"...","reveal":"...","conditions":"..."}。'},
 {role:'user',content:JSON.stringify({context,brief})}];
}
const stamp=v=>Number.isFinite(Date.parse(v))?Date.parse(v):null;
export const commissionStages=['consultation','design','preparing','ready'];
export const commissionStageLabels={consultation:'初次咨询',design:'方案讨论',preparing:'实际筹备',ready:'等待实现'};
export function startCommission(record){
 return {...record,version:2,phase:'consultation',timeline:[{sender:'role',time:record.requestedAt,text:record.brief},{sender:'advisor',time:record.createdAt,text:record.plan.reply}],notes:[],clues:[],revisions:[{time:record.createdAt,title:record.plan.title,setup:record.plan.setup}]};
}
export function commissionStepMessages(facts,record){
 return [{role:'system',content:'延续一个真实时间跨度的虚构恋爱策划委托。你同时模拟角色本人和其专属客服的本次实际往来，角色具有独立判断，可以拒绝、吐槽、改变主意或取消。只推进当前一次联系，不生成未来对话、不补写过往记录。阶段依次为 consultation 初次咨询、design 讨论方案、preparing 实际筹备、ready 等待实现，每次最多前进一阶段；没有动机或实际时间就等待。根据日程、已保存经历与双方关系安排，未发生的事不能写成已发生。note 是角色当时自己的私人思考、理解、吐槽或评价，可空。若讨论后确实修改设计，返回 revision:{title,setup,conditions}，仅填写修改的字段；不修改则省略。已保存的聊天与伏笔不可改写。clue 可选，为这一阶段自然留下的一个隐晦线索：channel 为 notes（真实新增备忘录）、chat（下次自然聊天可能提及）、offstage（此间可能自然写入）；title 为备忘录标题或空，text 为自然原文8至160字，不包含揭晓、委托所名称或导演说明。不要要求用户必须参加。只输出 JSON：{"action":"advance|wait|cancel","nextMinutes":1440,"messages":[{"sender":"role|advisor","text":"..."}],"note":"...","clue":{"channel":"notes|chat|offstage","title":"...","text":"..."}}。advance 需双方实际往来；wait 可以不写消息；cancel 说明角色真实原因。不提前揭晓。'},
 {role:'user',content:JSON.stringify({facts,record})}];
}
export function parseCommissionStep(raw,record,time){
 const v=json(raw);if(!['advance','wait','cancel'].includes(v?.action))throw Error('委托进展格式无效');
 const minutes=Number.isFinite(v.nextMinutes)?Math.max(1440,Math.min(10080,Math.round(v.nextMinutes))):1440;
 const messages=(Array.isArray(v.messages)?v.messages:[]).slice(0,12).flatMap(x=>['role','advisor'].includes(x?.sender)&&clean(x.text,1800)?[{sender:x.sender,time,text:clean(x.text,1800)}]:[]);
 if(v.action==='advance'&&(!messages.some(m=>m.sender==='role')||!messages.some(m=>m.sender==='advisor')))throw Error('缺少实际双方咨询记录');
 const note=clean(v.note,1200);
 const rawClue=v.clue,quote=clean(rawClue?.text,160);
 const clue=v.action==='advance'&&['notes','chat','offstage'].includes(rawClue?.channel)&&quote.length>=8&&!quote.includes(record.plan.reveal)&&!/委托所|导演安排|伏笔|揭晓/.test(quote)?{channel:rawClue.channel,title:clean(rawClue.title,100)||'随手记',text:quote,createdAt:time}:null;
 const revision=v.action==='advance'&&v.revision&&typeof v.revision==='object'?Object.fromEntries(['title','setup','conditions'].map(k=>[k,clean(v.revision[k],k==='title'?80:k==='setup'?1000:500)]).filter(([,v])=>v)):{};
 return {action:v.action,minutes,messages,note,clue,revision:Object.keys(revision).length?revision:null};
}
export function applyCommissionStep(record,step,time){
 const index=commissionStages.indexOf(record.phase),plan=step.revision?{...record.plan,...step.revision}:record.plan;
 return {...record,plan,revisions:[...(record.revisions??[]),...(step.revision?[{time,title:plan.title,setup:plan.setup,conditions:plan.conditions}]:[])],phase:step.action==='advance'?commissionStages[Math.min(index+1,3)]:record.phase,...(step.action==='cancel'?{cancelledAt:time}:{}),timeline:[...(record.timeline??[]),...step.messages],notes:[...(record.notes??[]),...(step.note?[{time,text:step.note}]:[])],clues:[...(record.clues??[]),...(step.clue?[step.clue]:[])],updatedAt:time};
}
export function commissionEvidence(record,chapters=[]){
 if(!record?.plan||record.cancelledAt||stamp(record.createdAt)===null)return {cue:null,reveal:null};
 const v2=record.version===2;
 const eligible=chapters.filter(c=>c?.role==='assistant'&&c.id&&!c.truncated&&typeof c.content==='string'&&stamp(c.time)!==null&&stamp(c.time)>=stamp(record.createdAt)).slice().sort((a,b)=>stamp(a.time)-stamp(b.time));
 const clues=[{channel:'offline',text:record.plan.cue,createdAt:record.createdAt},...(v2?record.clues??[]:[])];
 let cue=null,reveal=null;
 for(const chapter of eligible){
  const channel=chapter.channel??'offline';
  if(!cue){const match=clues.find(x=>x.channel===channel&&stamp(chapter.time)>=stamp(x.createdAt)&&chapter.content.includes(x.text)&&!chapter.content.includes(record.plan.reveal));if(match){cue={...chapter,quote:match.text};continue}}
  if(cue&&channel==='offline'&&chapter.id!==cue.id&&stamp(chapter.time)>stamp(cue.time)&&chapter.content.includes(record.plan.reveal)&&(!v2||record.phase==='ready'&&stamp(chapter.time)>=stamp(record.createdAt)+86400000&&stamp(chapter.time)>=stamp(record.updatedAt??record.createdAt))){reveal=chapter;break}
 }
 return {cue,reveal};
}
export function revealedCommissions(records=[],chapters=[]){
 return records.flatMap(r=>{const e=commissionEvidence(r,chapters);if(!e.reveal)return [];const clues=[{channel:'offline',text:r.plan.cue,createdAt:r.createdAt},...(r.clues??[])].flatMap(clue=>{const hit=chapters.find(x=>x.role==='assistant'&&!x.truncated&&(x.channel??'offline')===clue.channel&&stamp(x.time)>=stamp(clue.createdAt)&&stamp(x.time)<stamp(e.reveal.time)&&x.content?.includes(clue.text));return hit?[{id:hit.id,time:hit.time,channel:clue.channel,title:hit.title,quote:clue.text}]:[]});return [{id:r.id,createdAt:r.createdAt,requestedAt:r.requestedAt,brief:r.brief,plan:r.plan,timeline:r.timeline??[{sender:'role',time:r.requestedAt,text:r.brief},{sender:'advisor',time:r.createdAt,text:r.plan.reply}],notes:r.notes??[],revisions:r.revisions??[{time:r.createdAt,title:r.plan.title,setup:r.plan.setup}],clues,cue:{id:e.cue.id,time:e.cue.time,title:e.cue.title,channel:e.cue.channel??'offline',quote:e.cue.quote},reveal:{id:e.reveal.id,time:e.reveal.time,title:e.reveal.title,quote:r.plan.reveal}}]}).reverse();
}
export function commissionMemoryMaterials(records=[],chapters=[]){
 return revealedCommissions(records,chapters).map(row=>({id:'commission-memory-'+row.id,kind:'subjective',basis:'已揭晓的角色委托原始记录与实际篇章证据，不是对方的内心或同意',time:row.reveal.time,occurredAt:row.reveal.time,text:('我为对方委托了'+row.plan.title+'，初衷：'+row.brief+'；与'+(row.plan.advisor||'专属策划师')+'讨论后完成的实际惊喜：'+row.reveal.quote+'；我当时的私人想法：'+row.notes.slice(-3).map(n=>n.text).join('；')).slice(0,1200)}));
}
export function pendingCommission(records=[],chapters=[]){
 return records.find(r=>!r.cancelledAt&&!commissionEvidence(r,chapters).reveal)??null;
}
export function commissionClueInstruction(record,channel,chapters=[]){
 if(!record||record.version!==2||record.cancelledAt||commissionEvidence(record,chapters).reveal)return '';
 const clue=(record.clues??[]).find(x=>x.channel===channel&&!chapters.some(c=>(c.channel??'offline')===channel&&c.role==='assistant'&&!c.truncated&&stamp(c.time)>=stamp(x.createdAt)&&c.content?.includes(x.text)));
 if(!clue)return '';
 return '【角色私人生活线索】你近期确有一项尚未公开的私人安排。只有话题或实际生活情境自然合适时才使用以下已安排的小细节，不需要主动转移话题，不解释其目的，不制造对方行为，不暗示存在隐藏剧情。若实际出现，请保留原文：“'+clue.text+'”。不合适则略过。';
}
export function commissionSceneInstruction(record,chapters=[]){
 if(!record)return '';
 const {cue,reveal}=commissionEvidence(record,chapters);if(reveal||record.cancelledAt)return '';
 const p=record.plan;
 if(record.version===2&&!['preparing','ready'].includes(record.phase))return '';
 if(record.version===2&&cue&&(record.phase!=='ready'||Date.now()<stamp(record.createdAt)+86400000))return '';
 return cue?'【私密导演安排，不向用户解释】此前已经实际埋下生活线索。仅在符合当前场景与触发条件（'+p.conditions+'）、用户的行动允许时，自然演绎惊喜：'+p.setup+'。只有实际揭晓时才在正文逐字写入“'+p.reveal+'”。不要代写用户反应，不合适就继续普通剧情，不提前解释剧本。':
 '【私密导演安排，不向用户解释】当前仅允许埋伏笔。若符合当前情境（'+p.conditions+'），让角色自然做出小细节，并在正文逐字写入“'+p.cue+'”。本篇绝对不要揭晓惊喜，不要说明这是伏笔。不适合就继续普通剧情。';
}
export function mountCommissionArchive(root,records,{roleName='我的账户'}={}){
 const el=(tag,value,cls)=>{const e=document.createElement(tag);if(value!=null)e.textContent=value;if(cls)e.className=cls;return e};
 const time=v=>v?new Date(v).toLocaleString('zh-CN'):'时间未记录';
 const names={offline:'线下',chat:'聊天',offstage:'此间',notes:'备忘录'};
 const catalog=[['01','纪念日企划','把属于两个人的日子重新设计。'],['02','秘密旅行','一段只属于你们的路线。'],['03','私人演出与展览','音乐、作品与独一份的邀请。'],['04','寻宝与叙事礼物','让一个故事沿着生活慢慢展开。'],['05','远距离心意','让时间和距离成为设计的一部分。'],['06','全流程私人委托','从构想到实际筹备，专人协助。']];
 root.replaceChildren();root.className='beCommissionArchive commissionStudio';
 const style=el('style');style.textContent=`
 .commissionStudio{--ink:#352d2b;--paper:#f7f2ea;--accent:#914c53;display:flex;flex-direction:column;flex:1;min-height:0;height:100%;background:var(--paper);color:var(--ink);border-radius:18px 18px 0 0;overflow:hidden}
 .commissionStudio *{box-sizing:border-box}.commissionStudio button{font:inherit;color:inherit;cursor:pointer}
 .commissionStudio .csBody{flex:1;min-height:0;overflow:auto;padding:24px 18px 16px;overscroll-behavior:contain}
 .commissionStudio h1{font-size:30px;margin:12px 0 6px;line-height:1.2}.commissionStudio h2{font-size:18px;margin:14px 0 6px}.commissionStudio p{white-space:pre-wrap;line-height:1.65;margin:8px 0}.commissionStudio small{color:#786c67;font-size:11px}
 .commissionStudio .csHero{padding:25px 18px;background:#eadbd0;border:1px solid #d7c3b7;border-radius:3px 3px 52px 3px;margin:24px 0}.commissionStudio .csHero b{font-size:26px;display:block;font-weight:normal;color:var(--accent)}
 .commissionStudio .csCatalog{display:grid;grid-template-columns:1fr 1fr;gap:10px}.commissionStudio .csCard{background:#fffaf3;border:1px solid #e4d8cc;padding:14px 12px;min-height:112px}.commissionStudio .csCard p{font-size:12px}
 .commissionStudio .csNav{display:flex;flex-shrink:0;justify-content:space-around;border-top:1px solid #ded2c8;padding:10px 4px max(10px,env(safe-area-inset-bottom));background:#f7f2ea}.commissionStudio .csNav button{border:0;background:none;padding:7px 10px;display:grid;justify-items:center;font-size:12px;gap:4px}.commissionStudio .csNav button span{font-size:22px;line-height:1}.commissionStudio .csNav button[aria-current=true]{color:var(--accent);font-weight:bold}
 .commissionStudio details{border-top:1px solid #d9ccc1;padding:15px 0}.commissionStudio summary{cursor:pointer;font-size:16px}.commissionStudio .csBubble{padding:11px 13px;border-radius:14px;background:#e9ddd2;max-width:86%;margin:9px auto 9px 0;overflow-wrap:anywhere}.commissionStudio .csBubble.role{background:#e6cdd0;margin-left:auto;margin-right:0}.commissionStudio .csBubble p{font-size:14px;margin:4px 0}.commissionStudio .csSection{border-left:1px solid #ceb6af;padding:4px 12px;margin:14px 0}.commissionStudio .csAccount{padding:15px 0 22px;border-bottom:1px solid #ded2c8}.commissionStudio .csEmpty{color:#786c67;font-size:13px;padding:25px 0}
 `;root.append(style);
 const body=el('main',null,'csBody'),nav=el('nav',null,'csNav');root.append(body,nav);
 const heading=(k,title,sub)=>{body.append(el('small',k),el('h1',title),el('p',sub))};
 const empty=()=>body.append(el('p','暂无历史记录。','csEmpty'));
 const detail=(row)=>{const d=el('details'),s=el('summary',row.plan.title+' · '+time(row.reveal.time));d.append(s);return d};
 const section=(root,title,when,value)=>{const s=el('section',null,'csSection');s.append(el('h2',title),el('small',time(when)),el('p',value));root.append(s)};
 function render(tab){
  body.replaceChildren();nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.tab===tab)));
  if(tab==='home'){heading('LOVE ATELIER / 私人策划','恋爱委托所','让特别的时刻，拥有自己的故事。');const hero=el('div',null,'csHero');hero.append(el('small','PRIVATE COMMISSION'),el('b','为爱设计的时刻'),el('p','从一份心意开始，到每一个细节落地。'));body.append(hero,el('h2','服务目录'));const grid=el('div',null,'csCatalog');for(const [n,t,d] of catalog){const c=el('article',null,'csCard');c.append(el('small',n),el('h2',t),el('p',d));grid.append(c)}body.append(grid);return}
  if(tab==='service'){heading('CONCIERGE / 专属服务','专人咨询','一对一 · 全流程私人惊喜设计');if(!records.length){empty();return}for(const row of records){const d=detail(row);d.append(el('h2',row.plan.advisor||'专属策划师'));for(const m of row.timeline){const b=el('article',null,'csBubble '+m.sender);b.append(el('small',(m.sender==='role'?roleName:row.plan.advisor||'专属策划师')+' · '+time(m.time)),el('p',m.text));d.append(b)}body.append(d)}return}
  heading('MY ACCOUNT / 私人账户',roleName,'我的委托与私人记录');const a=el('div',null,'csAccount');a.append(el('h2','历史设计方案'),el('small','已完成的委托及当时的真实记录'));body.append(a);if(!records.length){empty();return}
  for(const row of records){const d=detail(row);section(d,'委托初衷',row.requestedAt,row.brief);for(const [i,p] of row.revisions.entries())section(d,i?'方案修订 · '+p.title:'最初的设计草稿 · '+p.title,p.time,p.setup+(p.conditions?'\n实施条件：'+p.conditions:''));for(const n of row.notes)section(d,'私人手记 / 想法与评价',n.time,n.text);for(const c of row.clues)section(d,'当时的生活记录 · '+(names[c.channel]||c.channel),c.time,c.quote);section(d,'惊喜实现',row.reveal.time,row.reveal.quote);body.append(d)}
 }
 for(const [id,icon,label] of [['home','⌂','首页'],['service','♧','专人咨询'],['me','♙','我']]){const b=el('button');b.type='button';b.dataset.tab=id;b.append(el('span',icon),el('small',label));b.onclick=()=>render(id);nav.append(b)}render('home');
}
