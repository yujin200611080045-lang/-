const endpoint='https://be-phone-sync.honeyorchid2.chatgpt.site';
const sessionKey='be-phone-session-v1';
const accountUrl=path=>endpoint+path;
const unpackRoot=value=>value?.format==='be-pool-v1'?value.data:value;

export async function startPhoneAccount(shell) {
 let token=localStorage.getItem(sessionKey);
 async function api(path,{method='GET',payload,raw,revision}={}){
  const headers={};
  if(token)headers.Authorization='Bearer '+token;
  if(payload||raw!==undefined)headers['Content-Type']='application/json';
  if(revision!==undefined)headers['X-Be-Revision']=String(revision);
  let response;
  try{response=await fetch(accountUrl(path),{
   method,headers,credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(25000),
   body:raw??(payload?JSON.stringify(payload):undefined),
  });}catch{throw Error('暂时连不上账号服务，请检查网络后重试')}
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data){
   const e=Error(data?.error||'账号服务暂时不可用');
   e.status=response.status;
   throw e;
  }
  return data;
 }
 function setToken(value){
  token=value;
  if(value)localStorage.setItem(sessionKey,value);
  else localStorage.removeItem(sessionKey);
 }
 if(token){
  try{return {user:await api('/session'),api,setToken}}
  catch(e){if(e.status===401)setToken(null);else return showGate(e.message)}
 }
 return showGate();

 function showGate(initial=''){
  shell.innerHTML=`<section class="phone-login" aria-labelledby="phone-title">
   <h1 id="phone-title">小手机</h1>
   <form>
    <label>用户名<input name="username" autocomplete="username" autocapitalize="none" required maxlength="32"></label>
    <label>密码<input name="password" type="password" autocomplete="current-password" required maxlength="128"></label>
    <label class="phone-invite" hidden>购买激活码 / 邀请码<input name="invite" autocomplete="one-time-code" autocapitalize="none" spellcheck="false" disabled></label>
    <p role="status"></p>
    <button type="submit">登录</button>
    <button type="button" class="phone-switch">激活购买资格</button>
   </form>
  </section>`;
  const form=shell.querySelector('form');
  const submit=form.querySelector('[type=submit]'), toggle=form.querySelector('.phone-switch');
  const invite=form.elements.invite, status=form.querySelector('[role=status]');
  let registering=false;
  status.textContent=initial;
  toggle.onclick=()=>{
   registering=!registering;
   form.querySelector('.phone-invite').hidden=!registering;
   invite.disabled=!registering;invite.required=registering;
   form.elements.password.autocomplete=registering?'new-password':'current-password';
   submit.textContent=registering?'注册并登录':'登录';
   toggle.textContent=registering?'已有账号，去登录':'激活购买资格';
   status.textContent='';
  };
  const sharedCode=location.hash.match(/^#activate=([A-HJ-NP-Z2-9]{8})$/i)?.[1];
  if(sharedCode){toggle.onclick();invite.value=sharedCode.toUpperCase();history.replaceState(history.state,'',location.pathname+location.search)}
  return new Promise(resolve=>{
   form.onsubmit=async e=>{
    e.preventDefault();
    submit.disabled=toggle.disabled=true;
    status.textContent=registering?'正在注册…':'正在登录…';
    try{
     const data=Object.fromEntries(new FormData(form));
     const user=await api(registering?'/register':'/login',{method:'POST',payload:data});
     setToken(user.token);
     delete user.token;
     form.elements.password.value='';
     resolve({user,api,setToken});
    }catch(err){status.textContent=err.message}
    finally{submit.disabled=toggle.disabled=false}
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

export function mountAccountPanel({user,api,signOut,sync,resolveConflict,importLegacy}){
 const dialog=document.createElement('dialog');
 dialog.className='phone-panel';
 dialog.innerHTML=`<h2>账号与同步</h2><p class="phone-user"></p>
  <p class="phone-status" role="status"></p>
  <button type="button" data-action="sync">立即同步</button>
  <button type="button" data-action="resolve" hidden>处理两台设备的更新</button>
  <button type="button" data-action="invite" ${user.owner?'':'hidden'}>生成一次性邀请码</button>
  <input aria-label="本次生成的邀请码" class="phone-code" readonly hidden>
  <button type="button" data-action="import" ${importLegacy?'':'hidden'}>导入本机旧存档</button>
  <button type="button" data-action="logout">退出登录</button>
  <form method="dialog"><button type="submit">关闭</button></form>`;
 document.body.append(dialog);
 dialog.querySelector('.phone-user').textContent=user.username;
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
