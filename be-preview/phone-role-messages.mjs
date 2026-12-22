import {createInitiative} from './phone-initiative.mjs?v=1';
import {createBackgroundAudio} from './phone-background-audio.mjs?v=5';
import {createLockPlayer} from './phone-lock-player.mjs?v=2';
const deploySource='https://github.com/yujin200611080045-lang/be-role-messages-worker';
const deployUrl='https://deploy.workers.cloudflare.com/?url='+encodeURIComponent(deploySource);
const validKey=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const newKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');

export function personalWorkerOrigin(value){
 const input=value.trim();
 const url=new URL(input.includes('://')?input:'https://'+input);
 if(url.protocol!=='https:'||url.username||url.password||url.port||url.pathname!=='/'||url.search||url.hash||
   !/^[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(url.hostname)){
  throw Error('请输入 Cloudflare 显示的 Worker 地址，例如 be-role-messages.你的子域名.workers.dev');
 }
 return url.origin;
}

function readConnection(value){
 try{
  const {url,key}=JSON.parse(value);
  return validKey(key)?{url:personalWorkerOrigin(url),key}:null;
 }catch{return null}
}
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

export function createRoleMessages({accountId,accept,onOpen}){
 const prefix='be-role-messages:'+accountId+':';
 const connectionKey=prefix+'personal-worker-v1';
 let connection=readConnection(localStorage.getItem(connectionKey));
 const dataKey=(name,worker=connection)=>prefix+worker.url+':'+name;
 let refreshDialog,localTimer,delivering=false;
 const localKey=prefix+'local-reminders';
 const bannerKey=prefix+'banner-enabled',previewKey=prefix+'banner-preview';
 const enabled=()=>localStorage.getItem(bannerKey)!=='false';
 const preview=()=>localStorage.getItem(previewKey)!=='false';
 const queue=[];let banner=null,bannerTimer=0;
 function dismissBanner(){clearTimeout(bannerTimer);const old=banner;if(!old)return;old.style.transform='translateY(-150%)';setTimeout(()=>{old.remove();if(banner===old)banner=null;nextBanner()},220)}
 function nextBanner(){
  if(banner||!queue.length||!enabled()||document.hidden)return;
  const item=queue.shift();
  const el=document.createElement('button');banner=el;el.type='button';el.setAttribute('aria-label','打开'+item.name+'的消息');
  Object.assign(el.style,{position:'fixed',top:'calc(env(safe-area-inset-top, 0px) + 8px)',left:'12px',right:'12px',width:'calc(100% - 24px)',maxWidth:'460px',margin:'0 auto',zIndex:'2147483647',border:'1px solid rgba(128,128,128,.18)',borderRadius:'24px',padding:'12px',display:'flex',alignItems:'center',gap:'12px',textAlign:'left',fontFamily:'-apple-system,BlinkMacSystemFont,sans-serif',background:'rgba(248,248,248,.96)',color:'#161616',boxShadow:'0 6px 24px rgba(0,0,0,.18)',backdropFilter:'blur(20px)',webkitBackdropFilter:'blur(20px)',transform:'translateY(-150%)',transition:'transform .22s ease',touchAction:'pan-x'});
  const avatar=document.createElement('span');Object.assign(avatar.style,{width:'44px',height:'44px',borderRadius:'50%',overflow:'hidden',flex:'0 0 44px',display:'grid',placeItems:'center',background:'#dedede',fontSize:'20px'});avatar.textContent=item.name.slice(0,1);
  if(item.avatar){const img=document.createElement('img');img.src=item.avatar;img.alt='';Object.assign(img.style,{width:'100%',height:'100%',objectFit:'cover'});img.onerror=()=>img.remove();avatar.append(img)}
  const body=document.createElement('span');Object.assign(body.style,{flex:'1',minWidth:'0',display:'block'});
  const heading=document.createElement('span');Object.assign(heading.style,{display:'flex',justifyContent:'space-between',gap:'8px'});const name=document.createElement('strong');name.textContent=item.name;name.style.fontSize='15px';const time=document.createElement('span');time.textContent='现在';Object.assign(time.style,{fontSize:'12px',opacity:'.55',whiteSpace:'nowrap'});heading.append(name,time);
  const content=document.createElement('span');content.textContent=preview()?item.content:'发来了一条新消息';Object.assign(content.style,{display:'-webkit-box',webkitLineClamp:'3',webkitBoxOrient:'vertical',overflow:'hidden',fontSize:'14px',lineHeight:'1.35',marginTop:'3px',overflowWrap:'anywhere'});body.append(heading,content);el.append(avatar,body);
  let startY=0;el.addEventListener('touchstart',e=>{startY=e.touches[0].clientY},{passive:true});el.addEventListener('touchend',e=>{if(startY-e.changedTouches[0].clientY>24)dismissBanner()},{passive:true});
  el.onclick=()=>{queue.splice(0,queue.length,...queue.filter(x=>x.id!==item.id));dismissBanner();void onOpen(item.id)};
  document.body.append(el);requestAnimationFrame(()=>{el.style.transform='translateY(0)'});bannerTimer=setTimeout(dismissBanner,5000);
 }
 function showBanner(entry){if(!enabled()||document.hidden)return;const detail=window.__beRoleNoticeDetails?.(entry);if(!detail||detail.active)return;for(const content of detail.bubbles)queue.push({id:entry.id,name:detail.name||'角色',avatar:detail.avatar,content});nextBanner()}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){queue.length=0;dismissBanner()}else nextBanner()});

 const lockPlayer=createLockPlayer(prefix);
 let initiative;
 const audio=createBackgroundAudio(()=>{
  initiative?.wake();
  refreshDialog?.();
  wake();
 },lockPlayer,{storage:localStorage,preferenceKey:prefix+'silent-loop-enabled-v1',defaultEnabled:true});
 if(window.__beInitiative){
  initiative=createInitiative({prefix,api:window.__beInitiative,canRun:()=>!document.hidden||audio.active(),accept,notify:async(entry,id)=>{
   if(document.hidden){
    if(globalThis.Notification?.permission==='granted'){
     const reg=await registration();
     await reg.showNotification('小手机',{body:'你收到了一条角色消息',tag:'be-role-'+id,data:{id}});
    }
    return;
   }
   // Foreground banners are emitted only after the inbox entry is persisted.
  }});
  initiative.wake();
 }
 const available=()=>!!connection||audio.enabled();
 function localJobs(){
  return JSON.parse(localStorage.getItem(localKey)||'[]');
 }
 function removeLocal(id){
  localStorage.setItem(localKey,JSON.stringify(localJobs().filter(job=>job.id!==id)));
 }
 function armLocal(){
  clearTimeout(localTimer);
  if(delivering||document.hidden&&!audio.active())return;
  const next=localJobs()[0];
  if(next)localTimer=setTimeout(deliverLocal,Math.max(0,next.dueAt-Date.now()));
 }
 async function deliverLocal(){
  if(delivering||document.hidden&&!audio.active())return;
  const job=localJobs()[0];
  if(!job||job.dueAt>Date.now())return armLocal();
  delivering=true;
  let retry=false;
  try{
   const saved=await accept(roleInboxEntry({...job,sentAt:Date.now()}));
   if(saved===false){retry=true;return}
   removeLocal(job.id);
   refreshDialog?.(true);
   if(document.hidden&&globalThis.Notification?.permission==='granted'){
    const reg=await registration();
    await reg.showNotification('小手机',{body:'你收到了一条角色消息',tag:'be-role-'+job.id,data:{id:job.id}});
   }
  }catch{retry=true}
  finally{
   delivering=false;
   if(retry)localTimer=setTimeout(armLocal,3000);
   else armLocal();
  }
 }
 function scheduleLocal(entry,plan){
  const jobs=localJobs();
  const existing=jobs.find(job=>job.id===entry.id);
  if(existing)return existing;
  const job={id:entry.id,cid:entry.cid,mid:entry.mid,content:plan.content,dueAt:Date.now()+plan.delayMs,local:true};
  jobs.push(job);
  localStorage.setItem(localKey,JSON.stringify(jobs.sort((a,b)=>a.dueAt-b.dueAt)));
  armLocal();
  return job;
 }
 let syncing,timer,earliestDue=Infinity;
 let target=new URL(location.href).searchParams.get('roleMessage');
 async function call(path,payload,worker=connection){
  if(!worker)throw Error('先在设置 → 后台消息部署并绑定自己的 Worker');
  const headers={};
  if(path!=='/health')headers.Authorization='Bearer '+worker.key;
  if(payload)headers['Content-Type']='application/json';
  const response=await fetch(worker.url+path,{method:payload?'POST':'GET',headers,body:payload?JSON.stringify(payload):undefined,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)}).catch(()=>{throw Error('无法连接 Worker，请检查地址和部署状态')});
  const result=await response.json().catch(()=>null);
  if(!response.ok||!result)throw Object.assign(Error(result?.error||'消息服务暂时不可用'),{status:response.status});
  return result;
 }

 function wake(){
  clearTimeout(timer);
  armLocal();
  if(!connection&&target&&!document.hidden)void openTarget().catch(()=>{});
  if(!connection||document.hidden&&!audio.active())return;
  void sync().catch(()=>{});
  const untilDue=earliestDue-Date.now();
  if(untilDue<=0)earliestDue=Infinity;
  timer=setTimeout(wake,untilDue>0?Math.min(60000,untilDue+1000):60000);
 }

 async function notifyChatReply(entry,roleName,bubbles){
  if(globalThis.Notification?.permission!=='granted'||!bubbles.length)return;
  try{
   const reg=await registration();
   const id='reply-'+entry.id;
   for(let index=0;index<bubbles.length;index++){
    const body=bubbles.length===1?'发来一条消息':'发来一条消息（'+(index+1)+'/'+bubbles.length+'）';
    await reg.showNotification(roleName||'小手机',{body,tag:id+'-'+index,data:{id}}).catch(()=>{});
   }
  }catch{}
 }

 async function notifyLinked(id,roleName,sender,content){
  if(globalThis.Notification?.permission!=='granted')return;
  try{const reg=await registration();await reg.showNotification(roleName+' · 关联账号',{body:sender+' 发来新消息：'+String(content).slice(0,70),tag:id,data:{id:'reply-'+id}})}catch{}
 }
 async function notifyOffstage(id,roleName,title){
  if(globalThis.Notification?.permission!=='granted')return;
  try{const reg=await registration();await reg.showNotification(roleName+' · 此间',{body:title,tag:id,data:{id:'reply-'+id}})}catch{}
 }
 async function openTarget(){
  const id=target;
  if(id&&await onOpen(id.startsWith('reply-')?id.slice(6):'role-message-'+id)&&target===id){
   target=null;
   const url=new URL(location.href);
   url.searchParams.delete('roleMessage');
   history.replaceState(history.state,'',url);
  }
 }

 function sync(){
  if(syncing)return syncing;
  const worker=connection;
  syncing=(async()=>{
   let after=Number(localStorage.getItem(dataKey('cursor',worker))||0);
   let more;
   do{
    const {messages}=await call('/inbox?after='+after,undefined,worker);
    if(worker!==connection)return;
    for(const item of messages){
     if(await accept(roleInboxEntry(item))===false)return;
     after=item.seq;
     localStorage.setItem(dataKey('cursor',worker),String(after));
    }
    more=messages.length===50;
   }while(more);
   if(target&&!document.hidden)await openTarget();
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
  if(!available())throw Error('先在设置 → 后台消息部署并绑定自己的 Worker');
  if(!connection)return scheduleLocal(entry,plan);
  const payload={id:entry.id,cid:entry.cid,mid:entry.mid,...plan};
  let result;
  try{result=await call('/schedule',payload)}
  catch(first){
   if(first.status&&first.status<500)throw first;
   result=await call('/schedule',payload);
  }
  earliestDue=Math.min(earliestDue,result.dueAt);
  wake();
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

 async function preparePush(){
  const reg=await registration();
  const {publicKey}=await call('/push');
  const key=Uint8Array.from(atob(publicKey.replaceAll('-','+').replaceAll('_','/')),ch=>ch.charCodeAt(0));
  const existing=await reg.pushManager.getSubscription();
  if(existing&&String(new Uint8Array(existing.options.applicationServerKey))!==String(key))await existing.unsubscribe();
  return {reg,key};
 }

 async function enablePush({reg,key}){
  if(Notification.permission==='denied')throw Error('请在手机系统设置中开启小手机通知');
  const subscription=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  let id=localStorage.getItem(dataKey('device'));
  if(!id){id=crypto.randomUUID();localStorage.setItem(dataKey('device'),id)}
  await call('/push',{id,subscription:subscription.toJSON()});
  wake();
 }

 async function disablePush(){
  if(!connection)return;
  const id=localStorage.getItem(dataKey('device'));
  if(!id)return;
  const reg=await navigator.serviceWorker?.getRegistration(new URL('./lab.html',location.href));
  const subscription=await reg?.pushManager.getSubscription();
  if(subscription)await subscription.unsubscribe();
  await call('/push',{id,subscription:null}).catch(()=>{});
  localStorage.removeItem(dataKey('device'));
 }

 function openSettings(roleName,currentPair,currentRole){
  const dialog=document.createElement('dialog');
  dialog.className='phone-panel';
  dialog.innerHTML=`<h2>后台消息</h2>
   <section data-initiative></section>
   <h3>主动消息通知</h3>
   <label style="display:flex;justify-content:space-between;align-items:center">显示主动消息弹窗<input type="checkbox" data-banner-enabled></label>
   <label style="display:flex;justify-content:space-between;align-items:center">显示消息预览<input type="checkbox" data-banner-preview></label>
   <p>每个消息气泡独立显示，关闭预览只隐藏正文，不影响消息接收。</p>
   <h3>本机后台播放 · 实验</h3>
   <button type="button" data-loop>开启静音循环</button>
   <p data-audio></p>
   <button type="button" data-lock-editor>美化锁屏陪伴栏</button>
   <p>进入小手机时自动恢复，手动关闭后保持关闭。音乐优先；若系统限制自动播放，轻触任意页面即可恢复。锁屏后系统可能暂停计时，回到小手机会补收。本机模式需要保留网页。</p>
   <button type="button" data-permission>允许本机通知</button>
   <p>离开小手机后收到的聊天回复，每个气泡各发一条系统通知。通知只显示角色名与条数。</p>
   <button type="button" data-local-test>15 秒后发送本机测试消息</button>
   <p>绑定个人后端后，关掉网页也可以接收云端定时消息。</p>
   <details data-deploy><summary>部署或更换 Worker</summary>
    <p>复制配对密钥，在 Cloudflare 部署表单的 PAIRING_KEY 中粘贴。部署完成后，填入 Worker 地址并绑定。</p>
    <label>配对密钥<input type="password" data-key spellcheck="false" autocapitalize="off" autocomplete="off"></label>
    <button type="button" data-copy>复制配对密钥</button>
    <p><a data-cloud target="_blank" rel="noopener noreferrer">在 Cloudflare 部署</a></p>
    <label>Worker 地址<input type="url" data-url spellcheck="false" autocapitalize="off" placeholder="https://be-role-messages.你的子域名.workers.dev"></label>
    <button type="button" data-connect>验证并绑定</button>
   </details>
   <p role="status"></p>
   <section data-connected hidden>
    <button type="button" data-enable>开启系统通知</button>
    <button type="button" data-disable>关闭本机系统通知</button>
    <button type="button" data-test>15 秒后发送测试消息</button>
   </section>
   <h3>待发送</h3><div data-jobs></div>
   <form method="dialog"><button>关闭</button></form>`;
  const status=dialog.querySelector('[role="status"]'),list=dialog.querySelector('[data-jobs]');
  const enable=dialog.querySelector('[data-enable]');
  let pushSetup;
  const controls=dialog.querySelector('[data-connected]'),input=dialog.querySelector('[data-key]'),address=dialog.querySelector('[data-url]');
  const draftKey=prefix+'pairing-draft';
  let draft=localStorage.getItem(draftKey);
  if(!validKey(draft)){draft=newKey();localStorage.setItem(draftKey,draft)}
  input.value=connection?.key||draft;
  address.value=connection?.url||'';
  dialog.querySelector('[data-cloud]').href=deployUrl;
  initiative?.mount(dialog.querySelector('[data-initiative]'));
  const bannerToggle=dialog.querySelector('[data-banner-enabled]'),previewToggle=dialog.querySelector('[data-banner-preview]');
  bannerToggle.checked=enabled();previewToggle.checked=preview();
  bannerToggle.onchange=()=>{localStorage.setItem(bannerKey,String(bannerToggle.checked));if(!bannerToggle.checked){queue.length=0;dismissBanner()}};
  previewToggle.onchange=()=>{localStorage.setItem(previewKey,String(previewToggle.checked));if(!previewToggle.checked)dismissBanner()};
  const loop=dialog.querySelector('[data-loop]');
  refreshDialog=changed=>{
   loop.textContent=audio.enabled()?'关闭静音循环':'开启静音循环';
   loop.setAttribute('aria-pressed',String(audio.enabled()));
   dialog.querySelector('[data-audio]').textContent=audio.describe();
   if(changed)void paint().catch(e=>{status.textContent=e.message});
  };
  refreshDialog();
  loop.onclick=audio.toggle;
  dialog.querySelector('[data-lock-editor]').onclick=()=>lockPlayer.edit(currentRole);
  dialog.querySelector('[data-permission]').onclick=e=>run(e.currentTarget,async()=>{
   if(!globalThis.Notification||!navigator.serviceWorker)throw Error('请从主屏幕打开小手机并允许通知');
   if(await Notification.requestPermission()!=='granted')throw Error('请在系统设置中允许通知');
   await registration();
   return '已允许本机通知';
  });
  dialog.querySelector('[data-local-test]').onclick=e=>run(e.currentTarget,async()=>{
   if(!audio.enabled())throw Error('请先开启静音循环');
   const pair=currentPair();
   if(!pair?.cid||!pair.mid)throw Error('请先建立角色和面具');
   const result=scheduleLocal({...pair,id:crypto.randomUUID()},{delayMs:15000,content:'这是一条本机后台消息测试。'});
   await paint();
   return '本机测试预计 '+new Date(result.dueAt).toLocaleTimeString()+' 发送';
  });
  controls.hidden=!connection;
  if(connection)refreshPush();
  status.textContent=connection?'已绑定 '+new URL(connection.url).hostname:'尚未绑定 Worker';
  dialog.querySelector('[data-copy]').onclick=e=>run(e.currentTarget,async()=>{
   if(!validKey(input.value.trim()))throw Error('请输入 64 位配对密钥');
   await navigator.clipboard.writeText(input.value.trim());
   return '配对密钥已复制';
  });
  dialog.querySelector('[data-connect]').onclick=e=>run(e.currentTarget,async()=>{
   const worker={url:personalWorkerOrigin(address.value),key:input.value.trim()};
   if(!validKey(worker.key))throw Error('请输入部署时使用的 64 位配对密钥');
   const health=await call('/health',undefined,worker);
   if(health.service!=='be-personal-role-messages'||health.version!==1)throw Error('这个地址没有运行兼容的小手机消息服务');
   if(!health.configured)throw Error('部署尚未设置 PAIRING_KEY，请在 Cloudflare 添加配对密钥');
   await call('/push',undefined,worker);
   if(connection&&connection.url!==worker.url)await disablePush();
   localStorage.setItem(connectionKey,JSON.stringify(worker));
   localStorage.removeItem(draftKey);
   connection=worker;
   earliestDue=Infinity;
   controls.hidden=false;
   refreshPush();
   dialog.querySelector('[data-deploy]').open=false;
   wake();
   await paint();
   return '已绑定 '+new URL(worker.url).hostname;
  });
  async function paint(){
   const jobs=localJobs();
   let problem;
   if(connection){
    try{jobs.push(...(await call('/pending')).jobs)}
    catch(e){problem=e}
   }
   list.replaceChildren();
   if(!jobs.length)list.textContent=problem?'云端任务暂时无法读取':'暂无待发送消息';
   for(const job of jobs){
    const row=document.createElement('p'),cancel=document.createElement('button');
    row.textContent=(job.local?'本机 · ':'云端 · ')+(roleName(job.cid)||'角色')+' · '+new Date(job.dueAt).toLocaleString()+' · '+job.content+' ';
    cancel.textContent='取消';cancel.type='button';
    cancel.onclick=()=>run(cancel,async()=>{
     if(job.local){removeLocal(job.id);armLocal()}
     else await call('/cancel',{id:job.id});
     await paint();return '已取消';
    });
    row.append(cancel);list.append(row);
   }
  }
  async function run(button,action){
   button.disabled=true;
   try{status.textContent=await action()}
   catch(e){status.textContent=e.message}
   finally{button.disabled=false}
  }
  function refreshPush(){
   const worker=connection;
   pushSetup=null;
   enable.disabled=true;
   enable.textContent='正在准备系统通知…';
   void preparePush().then(setup=>{
    if(worker!==connection)return;
    pushSetup=setup;
    enable.textContent='开启系统通知';
   }).catch(()=>{
    if(worker!==connection)return;
    enable.textContent='重试准备系统通知';
   }).finally(()=>{if(worker===connection)enable.disabled=false});
  }
  enable.onclick=e=>{
   if(!pushSetup){
    if(!globalThis.Notification||!globalThis.PushManager)status.textContent='请从主屏幕打开小手机，再开启系统通知';
    else refreshPush();
    return;
   }
   void run(e.currentTarget,async()=>{await enablePush(pushSetup);return '已开启系统通知'});
  };
  dialog.querySelector('[data-test]').onclick=e=>run(e.currentTarget,async()=>{
   const pair=currentPair();
   if(!pair?.cid||!pair?.mid)throw Error('请先建立角色和面具');
   const result=await schedule({...pair,id:crypto.randomUUID()},{delayMs:15000,content:'这是一条后台消息测试。'});
   await paint();
   return '测试消息将于 '+new Date(result.dueAt).toLocaleTimeString('zh-CN',{hour12:false})+' 发送，现在可以锁屏。';
  });
  dialog.querySelector('[data-disable]').onclick=e=>run(e.currentTarget,async()=>{await disablePush();return '已关闭本机系统通知'});
  document.body.append(dialog);
  dialog.addEventListener('close',()=>{refreshDialog=null;dialog.remove()},{once:true});
  dialog.showModal();
  void paint().catch(e=>{status.textContent=e.message});
 }

 return {showBanner,schedule,wake,openSettings,disablePush,available,notifyChatReply,notifyOffstage,notifyLinked,backgroundActive:()=>audio.active(),restoreAudio:audio.restore};
}
