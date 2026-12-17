// Opt-in asynchronous fictional serial; no forced daily article or shared chat request.
const kinds={related:'与你有关',milestone:'人生大事',dramatic:'戏剧事件'};
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
export function parseOffstage(raw){
 const v=JSON.parse(String(raw).trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/gi,''));
 if(!['wait','publish'].includes(v?.action)||typeof v.nextMinutes!=='number'||!Number.isFinite(v.nextMinutes)||v.nextMinutes<=0)throw Error('幕外返回格式无效');
 const minutes=Math.max(15,Math.min(10080,Math.round(v.nextMinutes)));
 if(v.action==='wait')return {minutes};
 const a=v.article??{},title=clean(a.title,80),body=clean(a.body,16000),summary=clean(a.summary,220),thread=clean(a.thread,48),reason=clean(a.reason,180);
 if(!Object.hasOwn(kinds,a.kind)||!title||body.length<180||!summary||!thread||!reason)throw Error('幕外文章缺少标题、正文或推送依据');
 const social=(Array.isArray(a.social)?a.social:[]).slice(0,3).filter(s=>s&&typeof s==='object'&&['meet','interact'].includes(s.action)&&clean(s.evidence,500).length>=4&&body.includes(clean(s.evidence,500))).map(s=>({...s,evidence:clean(s.evidence,500)}));
 return {minutes,article:{title,body,summary,thread,reason,kind:a.kind,social}};
}
export function offstageMessages(context){
 return [{role:'system',content:'你是独立的虚构故事导演。负责角色在用户不在场时的生活连载，不是聊天机器人，也不是日记作者。以角色的人设、当地时间、实际已保存经历、未完成事件和社交网络为基础。只在确实有阅读价值时发布：related=与用户有实质关联，例如和别人谈起用户、受到用户过去真实表达的影响；milestone=角色自身重要人生事件；dramatic=有趣、有戏剧性或值得追更的进展。否则返回 wait。普通上课吃饭不写，不能每次都写朋友调侃恋爱，不用强行安排新人，不捏造用户参与、行为、话语、感情或同意，不强行改变关系。已发生事件不重演为新事件，不泄露尚未公开的秘密计划。允许延续同一故事线，使用以前的 thread 名称。正文是具有场景、动作、自然对话、叙事节奏的完整第三人称小说片段，通常约800至1800字，不总结日程，不写读者指令，角色生活并不总围绕用户。标题不直接泄露高潮。summary 是角色亲身经历的具体事实，供角色以后记忆使用，不能写旁观者未知的秘密。reason 简述为何值得推送。新人物确实在正文中认识才用 meet（name,context,encounter,impression,evidence），已在 personalLife.social.people 中的人复用 id，用 interact（id,encounter,impression,evidence）；已知但不在该列表的人不重复创建。evidence 必须逐字摘录正文至少4字以证明相遇。每次判断可不发布。仅输出 JSON：{"action":"wait","nextMinutes":120} 或 {"action":"publish","nextMinutes":180,"article":{"title":"...","body":"...","summary":"...","thread":"...","kind":"related|milestone|dramatic","reason":"...","social":[]}}。nextMinutes 是下次合理判断的时间，不是强制更新频率，15至10080分钟。不要把未来计划当成已经发生的经历。'},
 {role:'user',content:JSON.stringify(context)}];
}
export function createOffstage({accountId,pairs,validate,ready,prepare,notify,onChange=()=>{},storage=globalThis.localStorage,now=Date.now}){
 const key='be-offstage:'+accountId+':v1',active=new Map();let timer;
 function read(){try{return JSON.parse(storage.getItem(key)||'{}')??{}}catch{return {}}}
 function get(id){return {...{enabled:false,next:0,status:'未开启',readIds:[],favorites:[]},...read()[id]}}
 function patch(id,fields){const data=read();data[id]={...get(id),...fields};storage.setItem(key,JSON.stringify(data));onChange()}
 function toggle(p){const current=get(p.id);if(!current.enabled){const error=validate(p);if(error)throw Error(error)}else active.get(p.id)?.abort();
  patch(p.id,{enabled:!current.enabled,next:now(),status:current.enabled?'已关闭':'等待生活判断'});wake();
 }
 function mark(id,article){const s=get(id);if(!s.readIds.includes(article))patch(id,{readIds:[...s.readIds,article]})}
 function favorite(id,article){const s=get(id);patch(id,{favorites:s.favorites.includes(article)?s.favorites.filter(x=>x!==article):[...s.favorites,article]})}
 async function run(p,manual=false){
  if(active.has(p.id))return false;const initial=get(p.id);
  if(!manual&&(!initial.enabled||initial.next>now()))return false;
  const error=validate(p);if(error){patch(p.id,{status:error,next:now()+30*60000});return false}
  if(!ready()){if(manual)patch(p.id,{status:'当前无法调用模型，请稍后重试'});return false}
  const controller=new AbortController();active.set(p.id,controller);
  try{
   const ctx=prepare(p);if(!ctx){patch(p.id,{status:'当前场景进行中，稍后判断',next:now()+5*60000});return false}
   patch(p.id,{status:'正在构思幕外故事',next:now()+30*60000});
   const raw=await ctx.request(controller.signal);
   if(controller.signal.aborted||!manual&&!get(p.id).enabled)return false;
   const plan=parseOffstage(raw);
   if(!plan.article){patch(p.id,{status:'暂无值得推送的情节',next:now()+plan.minutes*60000});return true}
   const article=await ctx.commit(plan.article,controller.signal);
   if(controller.signal.aborted)return false;
   if(!article){patch(p.id,{status:'情境已变化，稍后重新判断',next:now()+5*60000});return false}
   patch(p.id,{status:'已更新一篇幕外故事',next:now()+plan.minutes*60000});
   notify(p,article);return true;
  }catch(e){if(!controller.signal.aborted)patch(p.id,{status:'幕外判断失败：'+String(e.message??e).slice(0,140),next:now()+30*60000});return false}
  finally{active.delete(p.id);wake()}
 }
 function wake(){
  clearTimeout(timer);timer=setTimeout(wake,30000);
  if(!ready())return;
  for(const p of pairs())if(get(p.id).enabled&&get(p.id).next<=now()&&!active.has(p.id))void run(p);
 }
 document.addEventListener('visibilitychange',wake);window.addEventListener('pageshow',wake);
 return {get,toggle,mark,favorite,run,wake};
}
const el=(tag,value,cls)=>{const e=document.createElement(tag);if(value)e.textContent=value;if(cls)e.className=cls;return e};
const btn=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b};
const date=t=>new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
export function mountOffstage(root,{pairs,getSelection,select,articles,runtime}){
 const list=pairs(),selection=getSelection(),p=list.find(x=>x.id===selection.role)??list[0];
 if(!p){root.append(el('h1','幕外'),el('p','当前面具没有可用角色。'));return}
 const rows=articles(p),settings=runtime.get(p.id),current=rows.find(a=>a.id===selection.article);
 if(current){
  runtime.mark(p.id,current.id);
  const bar=el('div',null,'beOffstageBar');
  const star=btn(settings.favorites.includes(current.id)?'已收藏':'收藏',()=>{runtime.favorite(p.id,current.id);star.textContent=runtime.get(p.id).favorites.includes(current.id)?'已收藏':'收藏'});
  bar.append(btn('‹ 连载',()=>select(p.id,null)),star);
  root.append(bar,el('small',date(current.time)+' · '+current.thread+' · '+kinds[current.kind]),el('h1',current.title),el('article',current.body,'beOffstageProse'),el('small','虚构幕外剧情 · 读者视角，不代表 RP 中的你知道此事。'));return;
 }
 const intro=el('div',null,'beOffstageIntro');intro.append(el('small','OFFSTAGE / PRIVATE SERIAL'),el('h1','幕外.'),el('p','你不在场时，故事也在继续。'));root.append(intro);
 const role=el('select');role.setAttribute('aria-label','选择角色');for(const item of list){const o=el('option',item.label);o.value=item.id;role.append(o)}role.value=p.id;role.onchange=()=>select(role.value,null);root.append(role);
 const tools=el('div',null,'beOffstageBar'),status=el('p',settings.status,'beOffstageStatus');
 tools.append(btn(settings.enabled?'关闭自动连载':'开启自动连载',()=>{try{runtime.toggle(p)}catch(e){status.textContent=e.message}}),btn('现在判断一次',async()=>{await runtime.run(p,true)}));root.append(tools,status);
 if(settings.enabled)root.append(el('small','下次判断 '+date(settings.next)+' · 有值得演绎的情节才更新'));
 root.append(el('small','调用角色文字模型；网页关闭后不能保证继续生成。文章完成后即通知。'));
 const search=el('input');search.type='search';search.placeholder='搜索标题、故事线或正文';search.setAttribute('aria-label','搜索幕外文章');
 const filter=el('select');filter.setAttribute('aria-label','筛选幕外故事线');
 for(const v of ['全部故事线','仅收藏',...new Set(rows.map(a=>a.thread))]){const o=el('option',v);o.value=v;filter.append(o)}
 const content=el('div',null,'beOffstageList');root.append(search,filter,content);
 function paint(){
  const q=search.value.trim().toLowerCase(),f=filter.value;
  const visible=rows.filter(a=>(f==='全部故事线'||f==='仅收藏'&&settings.favorites.includes(a.id)||f===a.thread)&&(!q||[a.title,a.thread,a.body].join(' ').toLowerCase().includes(q)));
  content.replaceChildren();if(!visible.length){content.append(el('p',rows.length?'没有符合条件的故事。':'尚未更新，等待角色生活中的第一篇故事。'));return}
  let last='';
  for(const a of visible){const day=new Date(a.time).toLocaleDateString('zh-CN');if(day!==last){content.append(el('h3',day));last=day}
   const card=btn('',()=>select(p.id,a.id));card.className='beOffstageStory';
   card.append(el('small',date(a.time)+' · '+a.thread+' · '+kinds[a.kind]+(settings.readIds.includes(a.id)?'':' · 未读')),el('strong',a.title),el('p',a.body.replace(/\s+/g,' ').slice(0,80)+'…'));content.append(card)}
 }
 search.oninput=paint;filter.onchange=paint;paint();
}
