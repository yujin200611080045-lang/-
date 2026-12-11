// Only foreground desktop reminders. No push, model requests or persistent background polling.
export function startSocialNotices({shell,api,onUnauthorized}){
 let count=0,busy=false,last=0,stopped=false,timer=0,consent=null,consentEpoch=0;
 const style=document.createElement('style');
 style.textContent='#shell .beDesktop [data-be-app="multiplayer"] .beTile{position:relative}#shell .beSocialUnread{position:absolute;right:2px;top:2px;min-width:17px;height:17px;border-radius:20px;padding:0 4px;background:#b44c57;color:#fff;font:10px/17px system-ui;text-align:center;pointer-events:none;z-index:3}';
 document.head.append(style);
 function paint(){
  for(const tile of shell.querySelectorAll('.beDesktop [data-be-app="multiplayer"] .beTile')){
   let badge=tile.querySelector('.beSocialUnread');
   if(!count){badge?.remove();continue}
   if(!badge){badge=document.createElement('span');badge.className='beSocialUnread';tile.append(badge)}
   const label=count>99?'99+':String(count);
   if(badge.textContent!==label)badge.textContent=label;
   badge.setAttribute('aria-label',count+' 条联机待处理提醒');
  }
 }
 function update(inbox){if(consent!==true)inbox=null;count=Math.max(0,Number(inbox?.total)||0);paint()}
 function setConsent(value){consent=!!(value?.enabled&&value?.allowed);consentEpoch++;last=0;if(!consent)update(null);else void refresh()}
 async function refresh(){
  if(stopped||busy||consent===false||document.hidden||!shell.querySelector('.beDesktop')||Date.now()-last<60000)return;
  busy=true;last=Date.now();
  const epoch=consentEpoch;
  try{if(consent===null){const value=await api('/social/preferences');if(epoch!==consentEpoch||stopped)return;consent=!!(value.enabled&&value.allowed);if(!consent){update(null);return}}const inbox=await api('/social/inbox');if(epoch===consentEpoch&&!stopped)update(inbox)}catch(e){if(e.status===401)onUnauthorized?.();else if(e.status===403&&epoch===consentEpoch)setConsent(null)}finally{busy=false}
 }
 const visible=()=>{if(!document.hidden){paint();void refresh()}};
 const observer=new MutationObserver(()=>{paint();void refresh()});
 observer.observe(shell,{childList:true});
 document.addEventListener('visibilitychange',visible);
 timer=setInterval(visible,60000);visible();
 return {update,paint,setConsent,stop(){stopped=true;clearInterval(timer);observer.disconnect();document.removeEventListener('visibilitychange',visible);style.remove()}};
}
