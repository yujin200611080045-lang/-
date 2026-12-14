import {DEFAULT_PET_HAND_APPEARANCE,PET_HAND_APPEARANCE_LIMIT,petVideoActions,petVideoGroups,petVideoPrompt,petVideoStages,updatePetHandAppearancePrompt} from './phone-pet-video-prompts.mjs?v=7';
export function mountPetVideos(root,{pet,age,service,scope,esc,state,openSettings,context="original",referenceForAge,onSaved}){
 let clipUrl=null,closed=false,serial=0,timer;
 const clean=()=>{if(clipUrl){URL.revokeObjectURL(clipUrl);clipUrl=null}};
 const dispose=()=>{closed=true;clearTimeout(timer);clean();observer.disconnect()};
 const observer=new MutationObserver(()=>{if(!root.isConnected)dispose()});
 observer.observe(document.body,{childList:true,subtree:true});
 if(state.petId!==pet.id){state.petId=pet.id;state.age=age;state.action='idle';state.open=false;state.prompt=null}
 if(state.sceneContext!==context){state.sceneContext=context;state.age=age;state.action='idle';state.prompt=null}
 const sceneForAge=a=>referenceForAge?referenceForAge(a):{photo:pet.photos?.[a],key:null,label:'原场景'};
 const promptFor=(a,action)=>petVideoPrompt(pet,a,action,context.startsWith('home:')?sceneForAge(a)?.label:null,service.getHandAppearance());

 const active=()=>petVideoActions(state.age,pet).find(a=>a.id===state.action)||petVideoActions(state.age,pet)[0];
 const remember=()=>{const t=root.querySelector('[data-video-prompt]');if(t)state.prompt=t.value};
 async function render(message=''){
  const token=++serial;clearTimeout(timer);clean();
  const a=active();state.action=a.id;
  let keys=[];try{keys=await service.keys()}catch(e){message=message||e.message}
  if(closed||token!==serial||!root.isConnected)return;
  const job=service.pending(),working=service.busy(),scene=sceneForAge(state.age),ref=scene?.photo;
  const sceneKey=scene?.key??(context.startsWith('home:')?'unavailable:'+context:undefined);
  const key=id=>service.taskKey(scope,pet.id,state.age,id,sceneKey);
  const has=id=>keys.includes(key(id));
  const readyCount=petVideoActions(state.age,pet).filter(x=>has(x.id)).length;
  const same=job?.clipKey===key(a.id);
  const pendingLabel=job?(job.scope===scope&&job.petId===pet.id?petVideoStages[job.age]+' · '+(petVideoActions(job.age,pet).find(x=>x.id===job.action)?.label||job.action)+(job.sceneLabel?' · '+job.sceneLabel:' · 原场景'):'另一只宠物的视频'):'';
  root.innerHTML='<details '+(state.open?'open':'')+' data-video-panel><summary>动作视频 <span>'+readyCount+' / '+petVideoActions(state.age,pet).length+'</span></summary><div class="bePetVideoPanel"><div class="bePetVideoStages">'+petVideoStages.map((name,i)=>'<button type="button" data-video-stage="'+i+'" '+' aria-pressed="'+(i===state.age)+'">'+name+'</button>').join('')+'</div>'+petVideoGroups.map(group=>{const choices=petVideoActions(state.age,pet).filter(x=>x.group===group.id);return choices.length?'<div class="bePetVideoGroup"><small>'+group.label+'</small><div class="bePetVideoActions">'+choices.map(x=>'<button type="button" data-video-action="'+x.id+'" aria-pressed="'+(x.id===a.id)+'">'+x.label+(has(x.id)?' ✓':'')+'</button>').join('')+'</div></div>':''}).join('')+'<div class="bePetVideoTitle"><strong>'+a.label+'</strong><span>'+(has(a.id)?'已保存':same?'待查询':'未生成')+'</span></div>'+
   (has(a.id)?'<video class="bePetVideo" data-video-preview controls playsinline muted '+(a.loop?'loop':'')+' preload="metadata"></video>':'')+
   '<details class="bePetVideoPrompt" data-hand-appearance-panel '+(state.handOpen?'open':'')+'><summary>手与前臂外观</summary><textarea data-hand-appearance rows="4" maxlength="'+PET_HAND_APPEARANCE_LIMIT+'" aria-label="手与前臂外观提示词">'+esc(service.getHandAppearance())+'</textarea><div><button type="button" data-hand-appearance-save>保存外观</button> <button type="button" data-hand-appearance-reset>恢复预设</button></div><p class="bePetSceneCaption" data-hand-appearance-status role="status">应用于之后所有露手互动</p></details>'+
   '<details class="bePetVideoPrompt"><summary>视频提示词</summary><textarea data-video-prompt rows="6">'+esc(state.prompt??promptFor(state.age,a.id))+'</textarea><button type="button" data-video-reset>恢复默认</button></details>'+
   (!ref?'<p>请先确认'+petVideoStages[state.age]+(context.startsWith('home:')?'的居家参考照。':'照片。')+'</p>':'')+
   (!service.ready()?'<button type="button" data-video-settings>配置视频接口</button>':'')+
   '<button type="button" data-video-generate '+(working||job||!ref||!service.ready()?'disabled':'')+'>'+(has(a.id)?'重新生成':'生成这一段')+'</button>'+
   (job?'<div class="bePetVideoJob"><p>'+esc(pendingLabel)+' · '+(working?'处理中…':job.id?'待查询':'提交状态未确认')+'</p>'+(job.id?'<small>任务编号：'+esc(job.id)+'</small>':'')+(job.status==='completed'&&job.resultUrl?'<p><a href="'+esc(job.resultUrl)+'" target="_blank" rel="noopener noreferrer">打开已生成视频</a></p>':'')+(job.status==='completed'?'<label>下载受限时导入已生成视频<input data-video-import type="file" accept="video/*" '+(working?'disabled':'')+'></label>':'')+'<div><button type="button" data-video-query '+(working||(!job.id&&!job.resultUrl)?'disabled':'')+'>查询结果</button>'+(!job.id&&!job.resultUrl?'<button type="button" data-video-recover '+(working?'disabled':'')+'>补录任务编号</button>':'')+'<button type="button" data-video-abandon '+(working?'disabled':'')+'>解除任务锁</button></div></div>':'')+
   '<p data-video-status role="status">'+esc(message)+'</p></div></details>';
  const panel=root.querySelector('[data-video-panel]');panel.ontoggle=()=>{state.open=panel.open};
  const bind=(s,f)=>{const el=root.querySelector(s);if(el)el.onclick=f};
  for(const b of root.querySelectorAll('[data-video-stage]'))b.onclick=()=>{state.age=Number(b.dataset.videoStage);state.action='idle';state.prompt=null;state.open=true;void render()};
  for(const b of root.querySelectorAll('[data-video-action]'))b.onclick=()=>{state.action=b.dataset.videoAction;state.prompt=null;state.open=true;void render()};
  root.querySelector('[data-video-prompt]').oninput=remember;
  bind('[data-video-reset]',()=>{state.prompt=null;root.querySelector('[data-video-prompt]').value=promptFor(state.age,a.id)});
  const appearancePanel=root.querySelector('[data-hand-appearance-panel]'),appearanceInput=root.querySelector('[data-hand-appearance]'),appearanceStatus=root.querySelector('[data-hand-appearance-status]');
  appearancePanel.ontoggle=()=>{state.handOpen=appearancePanel.open};
  bind('[data-hand-appearance-reset]',()=>{appearanceInput.value=DEFAULT_PET_HAND_APPEARANCE;appearanceStatus.textContent='点击保存外观以应用预设'});
  bind('[data-hand-appearance-save]',()=>{
   try{
    const previous=service.getHandAppearance(),promptInput=root.querySelector('[data-video-prompt]');
    const oldDefault=promptFor(state.age,a.id),current=promptInput.value;
    const next=service.saveHandAppearance(appearanceInput.value);
    appearanceInput.value=next;
    if(a.prop&&previous!==next){
     if(current===oldDefault){state.prompt=null;promptInput.value=promptFor(state.age,a.id)}
     else{state.prompt=updatePetHandAppearancePrompt(current,previous,next);promptInput.value=state.prompt}
    }
    appearanceStatus.textContent='已保存 · 仅影响之后生成的视频';
   }catch(e){appearanceStatus.textContent=e.message}
  });
  bind('[data-video-settings]',openSettings);
  const task=async fn=>{remember();for(const b of root.querySelectorAll('button'))b.disabled=true;root.querySelector('[data-video-status]').textContent='处理中…';let msg;try{const result=await fn();if(result?.status==='completed'&&!closed&&root.isConnected)onSaved?.();msg=result?.status==='completed'?'视频已保存':result?.status==='pending'?'尚在生成，可稍后查询，无需重新提交':'已更新任务'}catch(e){msg=e.message}if(!closed&&root.isConnected)void render(msg)};
  bind('[data-video-generate]',()=>{if(!window.confirm('只生成「'+petVideoStages[state.age]+' · '+a.label+'」这一段，可能消耗视频接口额度。继续？'))return;const prompt=root.querySelector('[data-video-prompt]').value;void task(()=>service.generate({scope,petId:pet.id,age:state.age,action:a.id,photo:ref,prompt,loop:a.loop,sceneKey:scene?.key,sceneLabel:scene?.label}))});
  const importInput=root.querySelector('[data-video-import]');if(importInput)importInput.onchange=()=>{const file=importInput.files?.[0];if(file)void task(()=>service.importResult(file))};
  bind('[data-video-query]',()=>void task(()=>service.resume()));
  bind('[data-video-recover]',()=>{const id=window.prompt('请输入服务商后台的任务编号');if(id)void task(()=>service.recover(id))});
  bind('[data-video-abandon]',()=>{if(window.confirm('仅解除本地任务锁，不会取消服务商的任务。请先确认是否已生成或扣费，继续？'))void task(()=>service.abandon())});
  let loading=false;async function preview(){if(!has(a.id)||!panel.open||clipUrl||loading)return;loading=true;try{const clip=await service.get(scope,pet.id,state.age,a.id,sceneKey);if(!closed&&token===serial&&root.isConnected&&clip?.blob){clipUrl=URL.createObjectURL(clip.blob);root.querySelector('[data-video-preview]').src=clipUrl}}catch(e){if(!closed&&token===serial)root.querySelector('[data-video-status]').textContent=e.message}finally{loading=false}}
  void preview();panel.addEventListener('toggle',()=>{if(root.isConnected&&token===serial)void preview()});
  if(working){const untilDone=()=>{if(closed||!root.isConnected||token!==serial)return;if(!service.busy())void render();else timer=setTimeout(untilDone,2000)};timer=setTimeout(untilDone,2000);}
 }
 void render();
 return dispose;
}
