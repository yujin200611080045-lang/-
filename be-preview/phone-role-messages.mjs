const service='https://be-role-messages.yujinai.workers.dev';
const numberPattern='[0-9０-９零一二两三四五六七八九十百]+';

function amount(value){
 const digits='零一二三四五六七八九';
 const normalized=value.normalize('NFKC').replaceAll('两','二');
 if(/^\d+$/.test(normalized))return Number(normalized);
 const match=normalized.match(/^([一二三四五六七八九]百)?(零?[一二三四五六七八九]?十)?(零?[一二三四五六七八九])?$/);
 if(!match||!normalized)return NaN;
 const [,hundreds,tens,units]=match;
 return (hundreds?digits.indexOf(hundreds[0])*100:0)+(tens?(digits.indexOf(tens.at(-2))>0?digits.indexOf(tens.at(-2)):1)*10:0)+(units?digits.indexOf(units.at(-1)):0);
}

export function roleMessageRequest(text){
 const match=text.trim().match(new RegExp('^(?:请(?:你)?\\s*|你\\s*)?(?:在\\s*|过\\s*)?('+numberPattern+')\\s*(分钟|分|秒钟|秒|小时)\\s*(?:之?后|以后)?[，,\\s]*(?:再\\s*)?(给我发(?:一?条)?(?:消息)?|发(?:一?条)?消息给我|发消息|提醒我|叫我|跟我说)([：:，,\\s]*.*)$','u'));
 if(!match)return null;
 const delay=amount(match[1])*({分钟:60,分:60,秒钟:1,秒:1,小时:3600}[match[2]]);
 if(!Number.isSafeInteger(delay)||delay<10||delay>604800)return {error:'定时消息可设置为 10 秒到 7 天后'};
 const tail=match[4].trim().replace(/^[：:，,\s]+/,'');
 if(/[？?]$/.test(text)&&/(是什么|怎么办|好不好|可以吗|行吗)/.test(tail))return null;
 const explicit=tail.replace(/^(?:说[：:\s]+|说(?=[“「『"']))/,'').replace(/^[“「『"']|[”」』"']$/g,'').trim();
 const reminder=['提醒我','叫我'].includes(match[3]);
 const content=(explicit?reminder?'到时间啦，'+explicit.replace(/[。！!？?]+$/,'')+'。':explicit:'我来啦。').slice(0,500);
 return {delayMs:delay*1000,content};
}

export function roleInboxEntry(item){
 return {id:'role-message-'+item.id,cid:item.cid,mid:item.mid,role:'assistant',content:item.content,time:new Date(item.sentAt).toISOString(),scheduled:true};
}

export function createRoleMessages({getToken,accountId,accept,onOpen}){
 const prefix='be-role-messages:'+accountId+':';
 const available=()=>!!getToken();
 let active=localStorage.getItem(prefix+'active')==='1';
 let syncing,timer,earliestDue=Infinity;
 let target=new URL(location.href).searchParams.get('roleMessage');
 async function call(path,payload){
  const headers={Authorization:'Bearer '+getToken()};
  if(payload)headers['Content-Type']='application/json';
  const response=await fetch(service+path,{method:payload?'POST':'GET',headers,body:payload?JSON.stringify(payload):undefined,cache:'no-store',signal:AbortSignal.timeout(8000)});
  const result=await response.json().catch(()=>null);
  if(!response.ok||!result)throw Object.assign(Error(result?.error||'消息服务暂时不可用'),{status:response.status});
  return result;
 }

 function activate(){
  active=true;
  localStorage.setItem(prefix+'active','1');
  wake();
 }

 function wake(){
  clearTimeout(timer);
  if(!active||!available()||document.hidden)return;
  void sync().catch(()=>{});
  const untilDue=earliestDue-Date.now();
  if(untilDue<=0)earliestDue=Infinity;
  timer=setTimeout(wake,untilDue>0?Math.min(60000,untilDue+1000):60000);
 }

 function sync(){
  if(syncing)return syncing;
  syncing=(async()=>{
   let after=Number(localStorage.getItem(prefix+'cursor')||0);
   let more;
   do{
    const {messages}=await call('/inbox?after='+after);
    for(const item of messages){
     if(await accept(roleInboxEntry(item))===false)return;
     after=item.seq;
     localStorage.setItem(prefix+'cursor',String(after));
    }
    more=messages.length===50;
   }while(more);
   if(target&&await onOpen('role-message-'+target)){
    target=null;
    const url=new URL(location.href);url.searchParams.delete('roleMessage');history.replaceState(history.state,'',url);
   }
  })().finally(()=>{syncing=null});
  return syncing;
 }

 addEventListener('online',wake);
 addEventListener('focus',wake);
 addEventListener('pageshow',wake);
 document.addEventListener('visibilitychange',wake);
 navigator.serviceWorker?.addEventListener('message',event=>{
  if(event.data?.type!=='be-role-notification')return;
  if(event.data.open)target=event.data.id;
  wake();
 });

 async function schedule(entry,plan){
  if(!available())throw Error('请使用购买账号设置定时消息');
  const payload={id:entry.id,cid:entry.cid,mid:entry.mid,...plan};
  let result;
  try{result=await call('/schedule',payload)}
  catch(first){
   if(first.status&&first.status<500)throw first;
   result=await call('/schedule',payload);
  }
  earliestDue=Math.min(earliestDue,result.dueAt);
  activate();
  return result;
 }

 async function registration(){
  if(!navigator.serviceWorker||!globalThis.PushManager||!globalThis.Notification)throw Error('此设备需要通过主屏幕上的小手机开启通知');
  const reg=await navigator.serviceWorker.register('./role-message-sw.js',{scope:'./lab.html'});
  if(reg.active)return reg;
  const worker=reg.installing||reg.waiting;
  if(!worker)throw Error('通知组件未启动，请刷新重试');
  await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>finish(Error('通知组件启动超时，请刷新重试')),6000);
   const finish=err=>{clearTimeout(timeout);worker.removeEventListener('statechange',change);err?reject(err):resolve()};
   function change(){if(worker.state==='activated')finish();else if(worker.state==='redundant')finish(Error('通知组件启动失败'))}
   worker.addEventListener('statechange',change);change();
  });
  return reg;
 }

 async function enablePush(){
  if(!globalThis.Notification||!globalThis.PushManager)throw Error('请从主屏幕打开小手机，再开启系统通知');
  if(await Notification.requestPermission()!=='granted')throw Error('通知权限未开启');
  const {publicKey}=await call('/push');
  if(!publicKey)throw Error('系统通知服务尚未配置');
  const reg=await registration();
  let subscription=await reg.pushManager.getSubscription();
  const key=Uint8Array.from(atob(publicKey.replaceAll('-','+').replaceAll('_','/')),ch=>ch.charCodeAt(0));
  if(subscription&&String(new Uint8Array(subscription.options.applicationServerKey))!==String(key)){
   await subscription.unsubscribe();subscription=null;
  }
  subscription??=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  let id=localStorage.getItem(prefix+'device');
  if(!id){id=crypto.randomUUID();localStorage.setItem(prefix+'device',id)}
  await call('/push',{id,subscription:subscription.toJSON()});
  activate();
 }

 async function disablePush(){
  const id=localStorage.getItem(prefix+'device');
  if(!id)return;
  const reg=await navigator.serviceWorker?.getRegistration(new URL('./lab.html',location.href));
  const subscription=await reg?.pushManager.getSubscription();
  if(subscription)await subscription.unsubscribe();
  await call('/push',{id,subscription:null});
  localStorage.removeItem(prefix+'device');
 }

 function openSettings(roleName){
  const dialog=document.createElement('dialog');
  dialog.className='phone-panel';
  dialog.innerHTML='<h2>角色消息</h2><p role="status"></p><button type="button" data-enable>开启系统通知</button><button type="button" data-disable>关闭本机系统通知</button><h3>待发送</h3><div data-jobs></div><form method="dialog"><button>关闭</button></form>';
  const status=dialog.querySelector('[role="status"]'),list=dialog.querySelector('[data-jobs]');
  async function paint(){
   const {jobs}=await call('/pending');
   list.replaceChildren();
   if(!jobs.length)list.textContent='暂无待发送消息';
   for(const job of jobs){
    const row=document.createElement('p'),cancel=document.createElement('button');
    row.textContent=(roleName(job.cid)||'角色')+' · '+new Date(job.dueAt).toLocaleString()+' · '+job.content+' ';
    cancel.textContent='取消';cancel.type='button';
    cancel.onclick=()=>run(cancel,async()=>{await call('/cancel',{id:job.id});await paint();return '已取消'});
    row.append(cancel);list.append(row);
   }
  }
  async function run(button,action){
   button.disabled=true;
   try{status.textContent=await action()}
   catch(e){status.textContent=e.message}
   finally{button.disabled=false}
  }
  dialog.querySelector('[data-enable]').onclick=e=>run(e.currentTarget,async()=>{await enablePush();return '已开启系统通知'});
  dialog.querySelector('[data-disable]').onclick=e=>run(e.currentTarget,async()=>{await disablePush();return '已关闭本机系统通知'});
  document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.showModal();
  void paint().catch(e=>{status.textContent=e.message});
 }

 return {schedule,wake,openSettings,disablePush};
}
