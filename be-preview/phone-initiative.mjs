const minute=60000,day=1440*minute,limit=12;
const usage=(s,now)=>s.calls.filter(t=>t>now-day);
export function due(s,now){
 const calls=usage(s,now);
 return Math.max(s.next,calls.length>=limit?calls[0]+day:0);
}
export function parseInitiative(raw,recent){
 const obj=JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi,''));
 if(!['send','wait'].includes(obj?.action)||!Number.isFinite(obj.nextMinutes)||obj.nextMinutes<=0)throw Error('invalid plan');
 const minutes=Math.min(10080,Math.max(15,Math.round(obj.nextMinutes)));
 if(obj.action==='wait')return ['rest','busy','dnd'].includes(obj.reason)?{minutes,reason:obj.reason}:{minutes};
 const text=typeof obj.message==='string'?obj.message.trim():'';
 if(!text||text.length>800||/^(?:[{[]|<think>|\x60\x60\x60)/i.test(text))throw Error('invalid message');
 const clean=x=>String(x).replace(/[\s\p{P}]/gu,'');
 if(recent.some(x=>x.role==='assistant'&&clean(x.content)===clean(text)))return {minutes};
 const quote=typeof obj.shareQuote==='string'?obj.shareQuote.trim().slice(0,120):'';
 const id=typeof obj.shareId==='string'&&obj.shareId.length<=180?obj.shareId.trim():'';
 const topic=typeof obj.shareTopic==='string'?obj.shareTopic.trim().slice(0,130):'';
 const deliveredShare=quote.length>=4&&text.includes(quote)&&(id||topic)?{action:'sent',...(id?{id}:{topic}),quote}:null;
 const creative=obj.phoneAction?.app==='creative'&&obj.phoneAction.action==='create'?obj.phoneAction:null;
 return {minutes,text,...(deliveredShare?{deliveredShare}:{}),...(creative&&{creative})};
}
export function initiativeDelay(plan){return plan.reason?plan.minutes:Math.min(180,plan.minutes)}
const offline=()=>globalThis.navigator?.onLine===false;
export function createInitiative({prefix,api,canRun,accept,notify}){
 const key=prefix+'initiative-v1';
 let timer,busy=false,paint,controller,target;
 const read=()=>JSON.parse(localStorage.getItem(key)||'[]');
 const get=id=>read().find(x=>x.id===id);
 function put(s){
  localStorage.setItem(key,JSON.stringify([...read().filter(x=>x.id!==s.id),s]));
  paint?.();
 }
 function arm(delay=0){
  clearTimeout(timer);
  if(busy||!canRun())return;
  const now=Date.now(),all=read().filter(x=>x.enabled);
  if(all.length)timer=setTimeout(tick,Math.max(delay,Math.min(...all.map(x=>due(x,now)))-now,50));
 }
 async function tick(){
  if(busy||!canRun())return;
  const now=Date.now();
  const s=read().filter(x=>x.enabled&&due(x,now)<=now).sort((a,b)=>a.next-b.next)[0];
  if(!s)return arm();
  if(offline()){paint?.();return arm(60000)}
  if(!api.ready())return arm(15000);
  busy=true;
  const token=crypto.randomUUID();
  target=s.id;
  controller=new AbortController();
  const current=()=>get(s.id)?.token===token;
  const finish=(status,minutes)=>{if(current())put({...s,status,next:Date.now()+minutes*minute})};
  try{
   const ctx=api.prepare(s.cid,s.mid);
   if(ctx.stop){put({...s,enabled:false,status:ctx.stop});return}
   if(ctx.defer){put({...s,next:now+ctx.defer*minute,status:ctx.status});return}
   // Reserve before awaiting the model, including a backoff if the page is killed.
   Object.assign(s,{protectedUntil:0,token,next:now+30*minute,calls:[...usage(s,now),now],status:'判断中'});
   put(s);
   const raw=await ctx.request(controller.signal);
   if(!current())return;
   if(controller.signal.aborted||!canRun()||!ctx.fresh()||Date.now()-now>3*minute)return finish('情境已变，稍后再判断',15);
   const plan=parseInitiative(raw,ctx.recent);
   if(!plan.text){
    if(plan.reason)s.protectedUntil=Date.now()+plan.minutes*minute;
    return finish(({rest:'休息中',busy:'有安排',dnd:'暂不打扰'})[plan.reason]||'这次没有发消息',initiativeDelay(plan));
   }
   const entry={id:'role-message-'+token,cid:s.cid,mid:s.mid,role:'assistant',content:plan.text,time:new Date().toISOString(),proactive:true,...(plan.deliveredShare?{deliveredShare:plan.deliveredShare}:{})};
   if(await accept(entry,plan.creative)===false)return finish('忙碌中，稍后再判断',15);
   finish('已主动发消息',initiativeDelay(plan));
   await notify(entry,token).catch(()=>{});
  }catch(e){
   const network=offline()||/failed to fetch|network|timeout|load failed|超时|网络/i.test(String(e));
   const status=network?'网络异常，稍后重试':controller.signal.aborted?'播放或任务中断，稍后再判断':e?.code==='BE_TASK_DEFERRED'?'已让出模型，稍后再判断':'判断失败，请检查模型配置或返回格式';
   if(current())finish(status,network||controller.signal.aborted||e?.code==='BE_TASK_DEFERRED'?5:30);
   else if(get(s.id)?.token===s.token)put({...s,next:Date.now()+30*minute,status});
  }finally{busy=false;controller=null;target=null;arm(3000)}
 }
 function wake(){
  if(!canRun()||(target&&!get(target)?.enabled))controller?.abort();
  arm();
 }
 for(const event of ['visibilitychange','resume'])document.addEventListener(event,wake);
 window.addEventListener('pageshow',wake);
 window.addEventListener('online',()=>{paint?.();wake()});
 window.addEventListener('offline',()=>paint?.());
 function nudge(id){
  const s=get(id),now=Date.now();
  if(!s?.enabled||target===id||s.protectedUntil>now||s.status!=='这次没有发消息')return;
  const next=Math.max(now+minute,(s.calls.at(-1)||0)+15*minute);
  if(next<s.next){put({...s,next,status:'有新见闻，稍后考虑分享'});arm()}
 }
 window.addEventListener('storage',e=>{if(e.key===key){paint?.();wake()}});
 function mount(root){
  root.innerHTML='<h3>角色主动消息</h3><select aria-label="选择角色和面具" style="width:100%"></select><p data-plan></p><button type="button"></button><p>由角色决定是否联系和下次考虑的时间。连续两次未获回复会等你开口。每次判断会调用文字模型，每组角色和面具 24 小时至多 12 次。需开启认知中枢并保留网页，后台需保持音频播放。</p>';
  const select=root.querySelector('select'),button=root.querySelector('button'),label=root.querySelector('[data-plan]');
  const pairs=api.pairs();
  for(const p of pairs)select.add(new Option(p.label,p.id,false,p.selected));
  paint=()=>{
   const s=get(select.value);
   button.disabled=!select.value;
   button.textContent=s?.enabled?'关闭主动消息':'开启主动消息';
   label.textContent=!select.value?'请先创建角色和面具':!s?.enabled?s?.status||'未开启':(offline()?'已断网，联网后恢复判断':s.status)+(s.calls.length?' · 上次调用 '+new Date(s.calls.at(-1)).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):'')+' · 近 24 小时 '+usage(s,Date.now()).length+' 次 · 下次判断 '+new Date(due(s,Date.now())).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
  };
  select.onchange=paint;
  button.onclick=()=>{
   const p=pairs.find(x=>x.id===select.value),old=get(p.id);
   const enabled=!old?.enabled;
   if(enabled){
    const warning=api.validate(p.cid,p.mid);
    if(warning){label.textContent=warning;return}
   }
   put({id:p.id,cid:p.cid,mid:p.mid,enabled,calls:old?.calls??[],token:crypto.randomUUID(),status:enabled?'等待首次判断':'已关闭',next:Date.now()+1000});
   if(target===p.id)controller?.abort();
   arm();
  };
  paint();
  root.closest('dialog').addEventListener('close',()=>{paint=null},{once:true});
 }
 return {wake,mount,nudge};
}
