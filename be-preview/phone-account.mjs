const legacyEndpoint='https://be-phone-sync.honeyorchid2.chatgpt.site';
const authorizedEndpoint='https://be-account-service-test.yujinai.workers.dev';
const legacyKey='be-phone-session-v1',authorizedKey='be-phone-authorized-session-v1',modeKey='be-phone-account-mode-v1';
const unpackRoot=value=>value?.format==='be-pool-v1'?value.data:value;

export async function startPhoneAccount(shell) {
 const sharedCode=location.hash.match(/^#activate=([A-HJ-NP-Z2-9]{8})$/i)?.[1];
 const selected=localStorage.getItem(modeKey);
 let mode=sharedCode?'authorized':selected==='legacy'||selected==='authorized'?selected:localStorage.getItem(authorizedKey)?'authorized':localStorage.getItem(legacyKey)?'legacy':'authorized';
 const key=()=>mode==='legacy'?legacyKey:authorizedKey;
 let token=localStorage.getItem(key());
 let registering=!!sharedCode;
 async function api(path,{method='GET',payload,raw,revision}={}){
  const headers={};if(token)headers.Authorization='Bearer '+token;
  if(payload||raw!==undefined)headers['Content-Type']='application/json';
  if(revision!==undefined)headers['X-Be-Revision']=String(revision);
  // No private save or device key traffic to staging. New accounts currently save locally.
  if(mode==='authorized'&&!['/register','/login','/session','/logout','/health'].includes(path)&&!path.startsWith('/social/'))throw Error('当前账号暂未开放此接口');
  let response;
  try{response=await fetch((mode==='legacy'?legacyEndpoint:authorizedEndpoint)+path,{
   method,headers,credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(25000),
   body:raw??(payload?JSON.stringify(payload):undefined),
  });}catch{throw Error('暂时连不上账号服务，请检查网络后重试')}
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data){const e=Error(data?.error||'账号服务暂时不可用');e.status=response.status;throw e}
  return data;
 }
 function setToken(value){token=value;if(value)localStorage.setItem(key(),value);else localStorage.removeItem(key())}
 function finish(user){if(mode==='authorized'&&!/^\d{8}$/.test(user.uid||''))throw Error('购买授权服务尚未完成 UID 升级');localStorage.setItem(modeKey,mode);return {user,api,setToken,mode,localOnly:mode==='authorized',getToken:()=>token}}
 if(token&&!sharedCode){
  try{return finish(await api('/session'))}
  catch(e){if(e.status===401)setToken(null);else return showGate(e.message)}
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
     if(!user.id||!user.token||mode==='authorized'&&!/^\\d{8}$/.test(user.uid||''))throw Error('账号服务尚未完成统一账号升级，请稍后重试');
     setToken(user.token);delete user.token;form.elements.password.value='';invite.value='';
     resolve(finish(user));
    }catch(err){status.textContent=err.message}
    finally{submit.disabled=toggle.disabled=switchMode.disabled=false}
   };
  });
 }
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

export function mountAccountPanel({user,api,signOut,sync,resolveConflict,importLegacy,localOnly=false}){
 const dialog=document.createElement('dialog');
 dialog.className='phone-panel';
 dialog.innerHTML=`<h2>账号与同步</h2><p class="phone-user"></p>
  <p class="phone-status" role="status"></p>
  <button type="button" data-action="sync">${localOnly?'检查购买授权':'立即同步'}</button>
  <button type="button" data-action="resolve" hidden>处理两台设备的更新</button>
  <button type="button" data-action="uid" ${user.uid?'':'hidden'}>复制我的 UID</button><button type="button" data-action="invite" ${user.owner&&!localOnly?'':'hidden'}>生成一次性邀请码</button>
  <input aria-label="本次生成的邀请码" class="phone-code" readonly hidden>
  <button type="button" data-action="import" ${importLegacy?'':'hidden'}>导入本机旧存档</button>
  <button type="button" data-action="logout">退出登录</button>
  <form method="dialog"><button type="submit">关闭</button></form>`;
 document.body.append(dialog);
 dialog.querySelector('.phone-user').textContent=user.username+(user.uid?' · UID '+user.uid:'')+(localOnly?' · 私人存档仅本机':'');
 const status=dialog.querySelector('.phone-status'), code=dialog.querySelector('.phone-code');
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
    case 'logout': await signOut();break;
   }
  }catch(err){status.textContent=err.message}
  finally{button.disabled=false}
 };
 return {update,open(){if(!dialog.open)dialog.showModal()}};
}
