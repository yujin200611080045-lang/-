// Keep the login form usable even when an optional app dependency is unavailable.
export async function enterPhone({shell, trace, authenticate, load}) {
 let modules;
 function prepare() {
  // A saved session can be checked in parallel. Do not install the app or
  // touch its storage until authentication succeeds.
  if(!modules && typeof document!=='undefined' && document.head?.append){
   const link=document.createElement('link');
   link.rel='preload';link.as='script';
   link.href=new URL('./phone-core-legacy.js?v=1026',import.meta.url).href;
   document.head.append(link);
  }
  modules ??= load().then(app=>({app}),error=>({error}));
 }
 trace.mark('account-begin');
 const session=await authenticate(shell,prepare);
 trace.mark('account-ready');
 shell.textContent='正在加载小手机…';
 prepare();
 const result=await modules;
 if(result.error)throw result.error;
 await result.app.startPhone(session);
}

if(typeof document!=='undefined'){
 const shell=document.getElementById('shell'),main=document.querySelector('main');
 const trace=window.__bePageTrace;
 main.hidden=true;
 shell.style.display='block';
 shell.textContent='正在检查登录…';
 try{
  const {startPhoneAccount}=await import('./phone-account.mjs?v=13');
  await enterPhone({shell,trace,authenticate:startPhoneAccount,load:()=>import('./phone-boot.mjs?v=1026')});
 }catch(error){
  trace.mark('startup-error');
  main.hidden=true;
  shell.style.display='block';
  const message=document.createElement('p'),retry=document.createElement('button');
  message.textContent=/import.*module|module.*import/i.test(error?.message||'')?'小手机组件加载失败，请检查网络后重试。':error?.message||'暂时无法打开小手机';
  retry.type='button';
  retry.textContent='重试';
  retry.onclick=()=>window.__beRequestPageReload('startup-retry',()=>location.reload(),{manual:true});
  shell.replaceChildren(message,retry);
 }
}
