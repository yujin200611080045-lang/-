const legacyEndpoint='https://be-phone-sync.honeyorchid2.chatgpt.site';
const authorizedEndpoint='https://be-account-service-test.yujinai.workers.dev';
const legacyKey='be-phone-session-v1',authorizedKey='be-phone-authorized-session-v1',modeKey='be-phone-account-mode-v1';
const unpackRoot=value=>value?.format==='be-pool-v1'?value.data:value;

export async function startPhoneAccount(shell,prepareApp) {
 const sharedCode=location.hash.match(/^#activate=([A-HJ-NP-Z2-9]{8})$/i)?.[1];
 const selected=localStorage.getItem(modeKey);
 let mode=sharedCode?'authorized':selected==='legacy'||selected==='authorized'?selected:localStorage.getItem(authorizedKey)?'authorized':localStorage.getItem(legacyKey)?'legacy':'authorized';
 const key=()=>mode==='legacy'?legacyKey:authorizedKey;
 let token=localStorage.getItem(key());
 let registering=!!sharedCode;
 async function api(path,{method='GET',payload,raw,revision,timeout=path==='/snapshot'?90000:35000}={}){
  const headers={};if(token)headers.Authorization='Bearer '+token;
  if(payload||raw!==undefined)headers['Content-Type']='application/json';
  if(revision!==undefined)headers['X-Be-Revision']=String(revision);
  // No private save or device key traffic to staging. New accounts currently save locally.
  if(mode==='authorized'&&!['/register','/login','/session','/logout','/health','/account/legacy-link'].includes(path)&&!path.startsWith('/social/'))throw Error('当前账号暂未开放此接口');
  let response;
  try{response=await fetch((mode==='legacy'?legacyEndpoint:authorizedEndpoint)+path,{
   method,headers,credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(timeout),
   body:raw??(payload?JSON.stringify(payload):undefined),
  });}catch(err){
   const message=err?.name==='TimeoutError'||err?.name==='AbortError'?'账号服务响应超时，存档仍在本机':'账号服务连接失败，可能是服务端或连接线路异常';
   const e=Error(message+'；可稍后重试，无需重新登录');e.transient=true;throw e
  }
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data){const e=Error(data?.error||('账号服务返回异常（HTTP '+response.status+'）'));e.status=response.status;e.transient=response.status>=500||response.status===429||!data;throw e}
  return data;
 }
 function setToken(value){token=value;if(value)localStorage.setItem(key(),value);else localStorage.removeItem(key())}
 function finish(user){if(mode==='authorized'&&!/^\d{8}$/.test(user.uid||''))throw Error('购买授权服务尚未完成 UID 升级');localStorage.setItem(modeKey,mode);return {user,api,setToken,mode,localOnly:mode==='authorized',getToken:()=>token}}
 if(token&&!sharedCode){
  prepareApp?.();
  while(token){
   try{return finish(await api('/session'))}
   catch(e){
    if(e.status===401&&!e.transient){setToken(null);break}
    // An unreachable server is not a logged-out account. Retain the token
    // and retry server validation; never authorize from an unverified cache.
    await new Promise(resolve=>{
     shell.replaceChildren();
     const message=document.createElement('p');message.textContent=e.message+'。已保留原登录凭证。';
     const retry=document.createElement('button');retry.type='button';retry.textContent='重试连接（无需重新输入密码）';
     const other=document.createElement('button');other.type='button';other.textContent='切换账号登录';
     retry.onclick=()=>resolve();other.onclick=()=>resolve('switch');
     shell.append(message,retry,other);
    }).then(choice=>{if(choice==='switch')token=null});
    if(!token)return showGate();
   }
  }
 }
 return showGate();

 function showGate(initial=''){
  shell.innerHTML=`<section class="phone-login" aria-labelledby="phone-title">
   <h1 id="phone-title">小手机</h1>
   <p class="phone-mode-note"></p><form>
    <label>用户名<input name="username" autocomplete="username" autocapitalize="none" required maxlength="32"></label>
    <label>密码<input name="password" type="password" autocomplete="current-password" required maxlength="128"></label>
    <label class="phone-invite" hidden>购买激活码<input name="invite" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="8" disabled></label>
    <p role="status"></p><button type="submit">登录</button>
    <button type="button" class="phone-switch">使用购买激活码注册</button>
    <button type="button" class="phone-legacy">旧版账号登录（仅已有用户）</button>
   </form></section>`;
  const form=shell.querySelector('form'),submit=form.querySelector('[type=submit]'),toggle=form.querySelector('.phone-switch'),switchMode=form.querySelector('.phone-legacy'),invite=form.elements.invite,status=form.querySelector('[role=status]'),note=shell.querySelector('.phone-mode-note');
  function paint(){
   const old=mode==='legacy';
   if(old)registering=false;
   form.querySelector('.phone-invite').hidden=!registering;
   invite.disabled=!registering;invite.required=registering;
   form.elements.password.autocomplete=registering?'new-password':'current-password';
   form.elements.password.minLength=old?0:8;
   submit.textContent=registering?'注册并登录':'登录';
   toggle.hidden=old;toggle.style.display=old?'none':'';
   toggle.textContent=registering?'已有账号，去登录':'使用购买激活码注册';
   switchMode.textContent=old?'返回购买账号登录':'旧版账号登录（仅已有用户）';
   note.textContent=old?'旧账号及其云存档保持原状，暂未迁移到新购买授权系统。':'购买账号登录一次即可使用联机大厅。当前新账号的私人存档仅保存在本机。';
  }
  toggle.onclick=()=>{registering=!registering;paint();status.textContent=''};
  switchMode.onclick=()=>{mode=mode==='legacy'?'authorized':'legacy';token=localStorage.getItem(key());registering=false;form.elements.password.value='';invite.value='';status.textContent='';paint()};
  paint();status.textContent=initial;
  if(sharedCode){invite.value=sharedCode.toUpperCase();history.replaceState(history.state,'',location.pathname+location.search)}
  return new Promise(resolve=>{
   form.onsubmit=async e=>{
    e.preventDefault();submit.disabled=toggle.disabled=switchMode.disabled=true;
    status.textContent=registering?'正在注册…':'正在登录…';
    try{
     if(mode==='authorized'){const health=await api('/health');if(health.version<13||health.publicUid!==true)throw Error('购买授权服务正在升级，暂不消耗激活码，请稍后重试')}
     const data=Object.fromEntries(new FormData(form));data.username=data.username.trim();
     const user=await api(registering?'/register':'/login',{method:'POST',payload:data});
     if(!user.id||!user.token||mode==='authorized'&&!/^\d{8}$/.test(user.uid||''))throw Error('账号服务尚未完成统一账号升级，请稍后重试');
     setToken(user.token);delete user.token;form.elements.password.value='';invite.value='';
     resolve(finish(user));
    }catch(err){status.textContent=err.message}
    finally{submit.disabled=toggle.disabled=switchMode.disabled=false}
   };
  });
 }
}


 // Old credentials go only to the old phone server, not the purchase service.
 export async function openLegacyForImport(username,password){
  let token;
  const call=async(path,method='GET',payload)=>{
   const headers={};if(token)headers.Authorization='Bearer '+token;
   if(payload)headers['Content-Type']='application/json';
   let res;try{res=await fetch(legacyEndpoint+path,{method,headers,credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(25000),body:payload?JSON.stringify(payload):undefined})}catch{throw Error('旧账号服务暂时无法连接')}
   const data=await res.json().catch(()=>null);
   if(!res.ok||!data)throw Error(data?.error||'旧账号验证失败');return data;
  };
  const user=await call('/login','POST',{username:username.trim(),password});
  if(!user?.id||!user.token)throw Error('无法验证旧账号身份');
  token=user.token;delete user.token;
  return {user,snapshot:()=>call('/snapshot'),link:api=>api('/account/legacy-link',{method:'POST',payload:{proof:token}}),close:async()=>{if(token){try{await call('/logout','POST')}catch{}finally{token=null}}}};
 }

 // Optional permanent link: prove control of both accounts, without moving any saves.
 export async function requestLegacyLink(api){
  const current=await api('/account/legacy-link');
  if(current.linked){alert('当前购买账号已绑定旧账号，绑定不会随退款或昵称修改而改变。');return}
  const dialog=document.createElement('dialog');dialog.className='phone-panel';
  dialog.innerHTML=`<form><h2>绑定旧账号</h2><p>绑定后记录两套账号属于同一位用户，不会合并好友记录或转移存档。旧密码仅发送原服务；验证时新服务会短暂使用旧登录凭证核实身份，不保存凭证。每个旧账号只能绑定一个购买账号。</p><label>旧用户名<input name="username" autocomplete="username" required maxlength="32"></label><label>旧密码<input name="password" type="password" autocomplete="current-password" required></label><p role="status"></p><button type="submit">验证并绑定</button><button type="button" data-close>取消</button></form>`;
  document.body.append(dialog);const form=dialog.querySelector('form'),status=form.querySelector('[role=status]'),submit=form.querySelector('[type=submit]'),close=form.querySelector('[data-close]');
  let running=false;close.onclick=()=>dialog.close();dialog.addEventListener('cancel',e=>{if(running)e.preventDefault()});dialog.addEventListener('close',()=>{form.elements.password.value='';dialog.remove()},{once:true});
  form.onsubmit=async e=>{
   e.preventDefault();if(running||!confirm('确认将这个旧账号永久绑定到当前购买账号？'))return;
   running=true;submit.disabled=close.disabled=true;status.textContent='正在验证…';let old;
   try{old=await openLegacyForImport(form.elements.username.value,form.elements.password.value);form.elements.password.value='';const result=await old.link(api);if(!result.linked)throw Error('绑定未完成');status.textContent='绑定成功，原存档和旧账号保持不变。';submit.hidden=true}
   catch(err){status.textContent=err.message}
   finally{form.elements.password.value='';if(old)await old.close();running=false;submit.disabled=close.disabled=false}
  };dialog.showModal();
 }
 // Explicitly select a source and confirm before any new-account storage is replaced.
 export function requestLegacyImport({readLocal,applyImport}){
  const dialog=document.createElement('dialog');dialog.className='phone-panel';
  dialog.innerHTML=`<form><h2>导入旧账号存档</h2><p>先验证旧账号。旧密码只发给原账号服务器，原存档不会删除，新服务器不会收到私人存档。</p><label>旧用户名<input name="username" autocomplete="username" required maxlength="32"></label><label>旧密码<input name="password" type="password" autocomplete="current-password" required></label><p role="status"></p><button type="submit">验证并查看可导入存档</button><button type="button" data-close>取消</button></form>`;
  document.body.append(dialog);const form=dialog.querySelector('form'),status=form.querySelector('[role=status]'),submit=form.querySelector('[type=submit]');
  const close=form.querySelector('[data-close]');close.onclick=()=>dialog.close();let running=false;
  dialog.addEventListener('cancel',e=>{if(running)e.preventDefault()});dialog.addEventListener('close',()=>{form.elements.password&&(form.elements.password.value='');dialog.remove()},{once:true});
  form.onsubmit=async e=>{
   e.preventDefault();if(running)return;running=true;submit.disabled=close.disabled=true;status.textContent='正在验证旧账号…';let session;
   try{
    session=await openLegacyForImport(form.elements.username.value,form.elements.password.value);
    form.elements.password.value='';
    const local=await readLocal(session.user.id);
    let remote=null,remoteError='';
    try{remote=await session.snapshot()}catch(err){remoteError=err.message}
    const valid=x=>typeof x==='string'&&x.length>0;
    if(!valid(local?.raw)&&!valid(remote?.raw))throw Error(remoteError||'没有找到可导入的旧存档');
    const choices=[];
    if(valid(local?.raw))choices.push({name:'本机旧存档'+(local.dirty?'（含未同步修改）':''),raw:local.raw});
    if(valid(remote?.raw)&&remote.raw!==local?.raw)choices.push({name:'旧账号云端存档',raw:copyDeviceKeys(remote.raw,local?.raw)});
    const selection=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent='选择导入来源（不会合并两份记录）';selection.append(legend);
    for(const [i,item] of choices.entries()){const label=document.createElement('label'),radio=document.createElement('input');radio.type='radio';radio.name='source';radio.value=String(i);radio.checked=i===0;label.append(radio,document.createTextNode(item.name));selection.append(label)}
    const warning=document.createElement('p');warning.textContent=(remoteError?'旧云端暂不可读取。':'')+'导入会替换当前新账号的主存档，先保留本机备份。旧账号及云端原件保持不变。独立存储的音乐、阅读或其他外部数据可能不会一并迁移。';
    const apply=document.createElement('button');apply.type='button';apply.textContent='确认导入到当前账号';
    form.replaceChildren(selection,warning,status,apply,close);
    status.textContent='已验证旧账号：'+session.user.username;
    apply.onclick=async()=>{if(running)return;const choice=choices[Number(form.querySelector('[name=source]:checked')?.value)];if(!choice)return;if(!confirm('确认替换当前账号的主存档？原旧账号不受影响。'))return;running=true;apply.disabled=close.disabled=true;try{await applyImport(choice.raw);dialog.close()}catch(err){status.textContent=err.message}finally{running=false;apply.disabled=close.disabled=false}};
   }catch(err){status.textContent=err.message}
   finally{if(session)await session.close();running=false;submit.disabled=close.disabled=false}
  };
  dialog.showModal();
 }

// API keys remain in the account's local device cache.
export function cloudCopy(raw){
 const value=JSON.parse(raw);
 for(const preset of unpackRoot(value).presets){delete preset.savedKey;delete preset.rememberKey}
 return JSON.stringify(value);
}
export function copyDeviceKeys(remote,local){
 if(!local)return remote;
 const value=JSON.parse(remote);
 const byId=new Map(unpackRoot(JSON.parse(local)).presets.map(p=>[p.id,p]));
 for(const preset of unpackRoot(value).presets){
  const old=byId.get(preset.id);
  if(old?.rememberKey&&old.savedKey){preset.rememberKey=true;preset.savedKey=old.savedKey;}
 }
 return JSON.stringify(value);
}

export function requestOwnerUpgrade(username,upgrade,legacyId){
 const dialog=document.createElement('dialog');dialog.className='phone-panel';
 dialog.innerHTML=`<form><h2>升级为新版账号</h2><p>保留本机完整主存档与旧版独立存储标识。原账号、本机原存档和旧云存档都不会被删除。新版暂时仅支持本机存档，尚不能跨设备云同步；联网音乐可能需要重新授权。请尽量先导出备份。无需购买激活码。</p><fieldset><legend>选择迁移来源</legend><label><input type="radio" name="source" value="local" checked>直接保留本机完整存档（推荐，适合超过云同步上限）</label><label><input type="radio" name="source" value="synced">先完成旧账号云同步，再迁移</label></fieldset><p>直接迁移不会上传、合并或覆盖旧云存档。</p><label>新版用户名<input name="username" required maxlength="32" autocomplete="username"></label><label>设置新版密码<input name="password" type="password" required minlength="8" maxlength="128" autocomplete="new-password"></label><label>确认密码<input name="repeat" type="password" required minlength="8" maxlength="128" autocomplete="new-password"></label><details><summary>旧账号服务不可连接？使用管理员迁移凭证</summary><p>如果服务器之间连接失败，可以在管理后台签发绑定本机旧账号的限时凭证。此操作不需要旧云同步。</p><button type="button" data-ticket>打开管理后台签发凭证</button><label>迁移凭证（可选）<input name="ticket" autocomplete="off" autocapitalize="none" maxlength="32"></label></details><p role="status"></p><button type="submit">保留数据并升级</button><button type="button" data-close>取消</button></form>`;
 document.body.append(dialog);const form=dialog.querySelector('form'),status=form.querySelector('[role=status]'),submit=form.querySelector('[type=submit]'),close=form.querySelector('[data-close]');form.elements.username.value=username||'';
 dialog.querySelector('[data-ticket]').onclick=()=>window.open('https://be-account-service-test.yujinai.workers.dev/admin/owner-migration#'+encodeURIComponent(legacyId),'_blank','noopener');
 let busy=false;close.onclick=()=>dialog.close();dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()});dialog.addEventListener('close',()=>{form.elements.password.value=form.elements.repeat.value='';dialog.remove()},{once:true});
 form.onsubmit=async e=>{e.preventDefault();if(busy)return;if(form.elements.password.value!==form.elements.repeat.value){status.textContent='两次输入的密码不一致';return}const source=form.elements.source.value;if(!confirm(source==='local'?'确认使用这台设备当前的完整存档升级？不上传旧云端、不合并另一台设备的数据，旧账号和两份原存档均保留。':'确认先同步旧账号再升级？新账号暂时仅使用本机存档。'))return;busy=true;submit.disabled=close.disabled=true;status.textContent='正在验证账号与备份存档…';try{await upgrade(form.elements.username.value.trim(),form.elements.password.value,source,form.elements.ticket.value.trim().toLowerCase());dialog.close()}catch(err){status.textContent=err.message}finally{form.elements.password.value=form.elements.repeat.value='';busy=false;submit.disabled=close.disabled=false}};dialog.showModal();
}
export function mountAccountPanel({user,api,signOut,sync,resolveConflict,importLegacy,localOnly=false,importOldAccount,exportBackup,exportMainBackup,restoreBackup,exportPreviousBackup,upgradeOwner}){
 const dialog=document.createElement('dialog');
 dialog.className='phone-panel';
 dialog.innerHTML=`<h2>账号与同步</h2><p class="phone-user"></p>
  <p class="phone-status" role="status"></p>
  <button type="button" data-action="sync">${localOnly?'检查购买授权':'立即同步'}</button>
  <button type="button" data-action="resolve" hidden>处理两台设备的更新</button>
  <button type="button" data-action="uid" ${user.uid?'':'hidden'}>复制我的 UID</button><button type="button" data-action="invite" ${user.owner&&!localOnly?'':'hidden'}>生成一次性邀请码</button>
  <input aria-label="本次生成的邀请码" class="phone-code" readonly hidden>
  <button type="button" data-action="import" ${importLegacy?'':'hidden'}>导入本机旧存档</button>
  <button type="button" data-action="link-legacy" ${localOnly?'':'hidden'}>绑定旧账号</button>
  <button type="button" data-action="old-account" ${importOldAccount?'':'hidden'}>导入旧账号存档</button>
  <button type="button" data-action="backup" ${exportBackup?'':'hidden'}>导出本机档案备份</button>
  <button type="button" data-action="main-backup" ${exportMainBackup?'':'hidden'}>仅导出主存档（较小）</button>
  <button type="button" data-action="restore-backup" ${restoreBackup?'':'hidden'}>从备份恢复</button><input type="file" accept=".json,application/json" data-backup-file hidden>
  <button type="button" data-action="previous-backup" ${exportPreviousBackup?'':'hidden'}>导出上次被替换的主存档</button>
  <p class="meta">备份含主存档及独立请求、人格和语料档案；不含 API Key、登录凭证、独立家园相册及设备模型。</p>
  <button type="button" data-action="upgrade-owner" ${upgradeOwner?'':'hidden'}>保留数据，升级新版账号</button>
  <button type="button" data-action="logout">退出登录</button>
  <form method="dialog"><button type="submit">关闭</button></form>`;
 document.body.append(dialog);
 dialog.querySelector('.phone-user').textContent=user.username+(user.uid?' · UID '+user.uid:'')+(localOnly?' · 私人存档仅本机':'');
 const status=dialog.querySelector('.phone-status'), code=dialog.querySelector('.phone-code');
 const backupFile=dialog.querySelector('[data-backup-file]');
 if(backupFile)backupFile.onchange=async()=>{const file=backupFile.files?.[0];backupFile.value='';if(!file||!restoreBackup)return;try{await restoreBackup(file)}catch(e){status.textContent=e.message}};
 const resolve=dialog.querySelector('[data-action="resolve"]');
 const update=(message,conflict=false)=>{status.textContent=message;resolve.hidden=!conflict};
 dialog.onclick=async e=>{
  const button=e.target.closest('[data-action]');
  if(!button||button.disabled)return;
  button.disabled=true;
  try{
   switch(button.dataset.action){
    case 'sync': await sync();break;
    case 'uid': try{await navigator.clipboard.writeText(user.uid);status.textContent='UID 已复制'}catch{code.value=user.uid;code.hidden=false;code.focus();code.select();status.textContent='请复制 UID'}break;
    case 'resolve': await resolveConflict();break;
    case 'invite':
     code.value=(await api('/invite',{method:'POST'})).invite;
     code.hidden=false;code.focus();code.select();
     break;
    case 'import': await importLegacy();break;
    case 'link-legacy': await requestLegacyLink(api);break;
    case 'old-account': dialog.close();importOldAccount();break;
    case 'backup': await exportBackup();break;
    case 'main-backup': await exportMainBackup();break;
    case 'restore-backup': backupFile.click();break;
    case 'previous-backup': await exportPreviousBackup();break;
    case 'upgrade-owner': dialog.close();requestOwnerUpgrade(user.username,upgradeOwner,user.id);break;
    case 'logout': await signOut();break;
   }
  }catch(err){status.textContent=err.message}
  finally{button.disabled=false}
 };
 return {update,open(){if(!dialog.open)dialog.showModal()}};
}
