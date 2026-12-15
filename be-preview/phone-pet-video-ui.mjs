import {videoTaskStatus,supportsPetVideoEndFrame,petLoopGenerationBlock} from './phone-video-api.mjs?v=18';
import {inspectPetLoop} from './phone-pet-loop-review.mjs?v=1';
import {mountPetMediaZoom} from './phone-pet-media-zoom.mjs?v=1';
import {extractSleepFrame} from './phone-pet-sleep.mjs?v=1';
import {needsSleepingReference,DEFAULT_PET_HAND_APPEARANCE,PET_HAND_APPEARANCE_LIMIT,petVideoActions,petVideoGroups,petVideoPrompt,petVideoStages,updatePetHandAppearancePrompt} from './phone-pet-video-prompts.mjs?v=13';
// Explain the current block without releasing the task lock or submitting another job.
export function petVideoGate({working,job,ref,readiness,homeMode,stageLabel,selectedAge,currentAge,sleepRequired=false,hasSleep=false,loopBlock=''}){
 if(working)return {kind:'working',label:'处理中…',reason:'正在处理视频，请稍候。'};
 if(job?.status==='completed')return {kind:'save',label:'保存上一段已生成视频',reason:'上一段视频已生成，但尚未保存到本机。点保存直接取回原视频，成功后即可生成下一段，无需重新生成。'};
 if(job)return {kind:'pending',label:job.id||job.resultUrl?'查询上一段任务':'核对上一段任务',reason:'原任务已锁定，'+videoTaskStatus(job).label+'。可继续查询，不会重新提交或重复生成。'};
 if(!ref)return {kind:'reference',label:'准备参考照',reason:selectedAge>currentAge?'宠物还未成长到'+stageLabel+'阶段，请选择已有照片的阶段。':'请先确认'+stageLabel+(homeMode?'的居家参考照，也可切换原场景使用已有照片。':'的参考照片。')};
 if(sleepRequired&&!hasSleep)return {kind:'sleep-reference',label:'先准备睡觉视频',reason:'先生成并保存同一房间、同一成长阶段的「睡觉」视频。这段动作会使用睡觉视频末帧，不会从正坐照片开始。'};
 if(!readiness?.ready)return {kind:'settings',label:'配置视频接口',reason:readiness?.reason||'请先启用并保存视频接口。'};
 if(loopBlock)return {kind:'loop-settings',label:'查看首尾帧配置',reason:loopBlock};
 return {kind:'generate',label:'生成这一段',reason:''};
}
export function mountPetVideos(root,{pet,age,service,scope,esc,state,openSettings,context="original",referenceForAge,onSaved,onPanelActive}){
 let clipUrl=null,closed=false,serial=0,timer,autoTimer,viewports=[];
 const disposeViews=()=>{viewports.forEach(view=>view.dispose());viewports=[]};
 const clean=()=>{
  viewports.forEach(view=>view.reset());
  for(const video of root.querySelectorAll('video')){
   video.pause?.();video.removeAttribute?.('src');video.load?.();if(video.hasAttribute?.('data-video-remote'))video.hidden=true;
  }
  if(clipUrl){URL.revokeObjectURL(clipUrl);clipUrl=null}
 };
 const dispose=()=>{if(closed)return;closed=true;clearTimeout(timer);clearTimeout(autoTimer);clean();disposeViews();observer.disconnect()};
 const observer=new MutationObserver(()=>{if(!root.isConnected)dispose()});
 observer.observe(document.body,{childList:true,subtree:true});
 if(state.petId!==pet.id){state.petId=pet.id;state.age=age;state.action='idle';state.open=false;state.prompt=null;state.confirmKey=null}
 if(state.sceneContext!==context){state.sceneContext=context;state.age=age;state.action='idle';state.prompt=null;state.confirmKey=null}
 const sceneForAge=a=>referenceForAge?referenceForAge(a):{photo:pet.photos?.[a],key:null,label:'原场景'};
 const promptFor=(a,action)=>petVideoPrompt(pet,a,action,context.startsWith('home:')?sceneForAge(a)?.label:null,service.getHandAppearance());

 const active=()=>petVideoActions(state.age,pet).find(a=>a.id===state.action)||petVideoActions(state.age,pet)[0];
 const remember=()=>{const t=root.querySelector('[data-video-prompt]');if(t)state.prompt=t.value};
 async function render(message=''){
  const token=++serial;clearTimeout(timer);clearTimeout(autoTimer);clean();disposeViews();
  const a=active();state.action=a.id;
  let keys=[],usableKeys=[];try{keys=await service.keys();usableKeys=service.usableKeys?await service.usableKeys():keys.filter(k=>!service.isClipDisabled?.(k))}catch(e){message=message||e.message}
  if(closed||token!==serial||!root.isConnected)return;
  const job=service.pending(),working=service.busy(),scene=sceneForAge(state.age),ref=scene?.photo;
  const sceneKey=scene?.key??(context.startsWith('home:')?'unavailable:'+context:undefined);
  const key=id=>service.taskKey(scope,pet.id,state.age,id,sceneKey);
  const has=id=>keys.includes(key(id));
  const usable=id=>usableKeys.includes(key(id));
  const disabled=id=>!!service.isClipDisabled?.(key(id));
  const config=service.getConfig?.();
  const frameNote=a.id==='sleep'?'':supportsPetVideoEndFrame(config)?(a.id==='wake_call'?'首帧使用实际睡姿，末帧使用清醒参考照。':'起止使用同一参考照，锁定首尾帧。'):config?.provider==='minimax'?'当前海螺模型或分辨率只支持首帧；待机循环必须使用支持首尾帧的配置（费用可能不同）。':'';
  const sleepRequired=needsSleepingReference(a.id);let sleepPhoto=null,preparing=false;
  const allActions=petVideoActions(state.age,pet);
  const coreActions=allActions.filter(x=>x.core),optionalActions=allActions.filter(x=>!x.core);
  const readyCount=coreActions.filter(x=>usable(x.id)).length;
  const actionButtons=choices=>'<div class="bePetVideoActions">'+choices.map(x=>'<button type="button" data-video-action="'+x.id+'" aria-pressed="'+(x.id===a.id)+'">'+x.label+(has(x.id)?(usable(x.id)?' ✓':disabled(x.id)?' · 停用':' · 待验收'):'')+'</button>').join('')+'</div>';
  const coreGroups=petVideoGroups.map(group=>{const choices=coreActions.filter(x=>x.group===group.id);return choices.length?'<div class="bePetVideoGroup"><small>'+group.label+'</small>'+actionButtons(choices)+'</div>':''}).join('');
  const optionalPanel=optionalActions.length?'<details class="bePetVideoOptional" data-video-optional '+(state.optionalOpen||!a.core?'open':'')+'><summary>选配动作 <span>已保存 '+optionalActions.filter(x=>has(x.id)).length+' 段</span></summary>'+actionButtons(optionalActions)+'</details>':'';
  const getGate=()=>petVideoGate({working:service.busy()||preparing,job:service.pending(),ref,readiness:service.readiness(),homeMode:context.startsWith('home:'),stageLabel:petVideoStages[state.age],selectedAge:state.age,currentAge:age,sleepRequired,hasSleep:usable('sleep'),loopBlock:petLoopGenerationBlock(service.getConfig?.(),a.id)});
  const gate=getGate(),confirming=!sleepRequired&&gate.kind==='generate'&&state.confirmKey===key(a.id);
  const primaryLabel=gate.kind==='generate'?(has(a.id)?'重新生成':'生成这一段'):gate.label;
  const same=job?.clipKey===key(a.id);
  const replacing=same&&has(a.id);
  const savedStatus=has(a.id)?(usable(a.id)?'已保存':disabled(a.id)?'已保存 · 已停用':'已保存 · 待验收'):'未生成';
  const records=(service.history?.()||[]).filter(x=>x.scope===scope&&x.petId===pet.id).slice(0,8);
  const knownForAction=records.find(x=>x.clipKey===key(a.id));
  const retrieval=!!ref&&!job&&!working&&(service.recoverExisting||service.importSavedClip);
  const jobInfo=videoTaskStatus(job);
  const pendingLabel=job?(job.scope===scope&&job.petId===pet.id?petVideoStages[job.age]+' · '+(petVideoActions(job.age,pet).find(x=>x.id===job.action)?.label||job.action)+(job.sceneLabel?' · '+job.sceneLabel:' · 原场景'):'另一只宠物的视频'):'';
  root.innerHTML='<details '+(state.open?'open':'')+' data-video-panel><summary>动作视频 <span>核心 '+readyCount+' / '+coreActions.length+'</span></summary><div class="bePetVideoPanel"><div class="bePetVideoStages">'+petVideoStages.map((name,i)=>'<button type="button" data-video-stage="'+i+'" '+' aria-pressed="'+(i===state.age)+'">'+name+'</button>').join('')+'</div>'+coreGroups+optionalPanel+'<div class="bePetVideoTitle"><strong>'+a.label+'</strong><span>'+(replacing?'正在替换 · '+esc(jobInfo.label):same?esc(jobInfo.label):savedStatus)+'</span></div>'+
   (has(a.id)?(replacing?'<p class="bePetSceneCaption">下方是旧视频；新任务尚未确认保存，不会把旧视频误标成新视频。</p>':'')+'<p class="bePetSceneCaption" data-video-revision>'+ (replacing?'旧版本':'当前保存版本')+'</p><div class="bePetMediaFrame bePetVideoFrame"><video class="bePetVideo" data-video-preview controls playsinline webkit-playsinline muted '+(a.loop?'loop':'')+' preload="metadata"></video></div>'+(service.setClipEnabled?'<button type="button" data-video-toggle-clip>'+(disabled(a.id)?'恢复使用':'停用此视频')+'</button>':'')+(a.loop&&service.approveLoop&&!usable(a.id)&&!disabled(a.id)?'<button type="button" data-video-review>检查本机视频并确认循环</button><p class="bePetSceneCaption" data-video-review-status role="status">未验收的循环只保留预览，主画面暂时显示参考照或睡姿。不会重新生成。</p>':''):'')+
   '<details class="bePetVideoPrompt" data-hand-appearance-panel '+(state.handOpen?'open':'')+'><summary>手与前臂外观</summary><textarea data-hand-appearance rows="4" maxlength="'+PET_HAND_APPEARANCE_LIMIT+'" aria-label="手与前臂外观提示词">'+esc(service.getHandAppearance())+'</textarea><div><button type="button" data-hand-appearance-save>保存外观</button> <button type="button" data-hand-appearance-reset>恢复预设</button></div><p class="bePetSceneCaption" data-hand-appearance-status role="status">应用于之后所有露手互动</p></details>'+
   '<details class="bePetVideoPrompt"><summary>视频提示词</summary><textarea data-video-prompt rows="6">'+esc(state.prompt??promptFor(state.age,a.id))+'</textarea><button type="button" data-video-reset>恢复默认</button></details>'+
   (sleepRequired?'<p class="bePetSceneCaption">起始画面来自已保存的睡觉视频末帧，生成前会显示实际睡姿供确认。</p>':'')+
   (frameNote?'<p class="bePetSceneCaption">'+esc(frameNote)+'</p>':'')+
   (gate.reason?'<p class="bePetSceneCaption" data-video-gate-reason role="status">'+esc(gate.reason)+'</p>':'')+
   (retrieval?'<details class="bePetVideoPrompt" data-video-find-panel '+(state.findOpen?'open':'')+'><summary>找回已生成的视频</summary><p class="bePetSceneCaption">选择当前动作，输入服务商已有的任务编号，或导入已经下载的原视频。不重新生成。</p>'+
    (service.recoverExisting?'<label>已有任务编号<input data-video-find-id type="text" inputmode="text" autocomplete="off" value="'+esc(knownForAction&&knownForAction.status!=='saved'?knownForAction.id:'')+'" placeholder="粘贴服务商任务编号"></label><button type="button" data-video-find>查询并找回原视频</button>':'')+
    (service.importSavedClip?'<label>导入原视频<input data-video-find-file type="file" accept="video/*,.mp4,.mov"></label>':'')+'</details>':'')+
   (records.length?'<details class="bePetVideoPrompt"><summary>近期视频任务</summary>'+records.map(x=>'<p class="bePetSceneCaption">'+esc(petVideoStages[x.age]+' · '+(petVideoActions(x.age,pet).find(y=>y.id===x.action)?.label||x.action)+' · '+(x.sceneLabel||'原场景')+(x.clipKey===key(a.id)?'（当前动作）':'')+' · '+(x.status==='saved'?'已保存':x.status==='abandoned'?'已解除任务锁':x.status==='failed'?'失败':videoTaskStatus(x).label))+'<br><small>任务编号：'+esc(x.id)+'</small></p>').join('')+'</details>':'')+
   '<button type="button" data-video-generate '+(gate.kind==='working'?'disabled':'')+'>'+esc(primaryLabel)+'</button>'+
   '<div data-video-confirm-box '+(confirming?'':'hidden')+'><p>确认只生成「'+esc(petVideoStages[state.age]+' · '+a.label)+'」这一段？可能消耗视频接口额度。</p>'+(sleepRequired?'<img data-video-sleep-photo hidden alt="睡姿参考帧" style="max-width:100%;max-height:220px;object-fit:contain" />':'')+'<button type="button" data-video-confirm>确认生成</button> <button type="button" data-video-cancel>取消</button></div>'+
   (job?'<div class="bePetVideoJob" data-video-job><p>'+esc(pendingLabel)+' · <span data-video-job-label>'+esc(working?'处理中…':jobInfo.label)+'</span></p>'+(job.id?'<small>任务编号：'+esc(job.id)+'</small>':'')+'<p data-video-job-detail class="bePetSceneCaption">'+esc(jobInfo.detail)+'</p>'+(job.status!=='completed'&&job.id?'<p class="bePetSceneCaption">页面打开时自动查询原任务。长时间排队或生成，请在服务商后台核对任务编号，不必解除任务锁。</p>':'')+(job.status==='completed'&&job.resultUrl?'<button type="button" data-video-pending-preview>本页预览</button><div class="bePetMediaFrame bePetVideoFrame"><video class="bePetVideo" data-video-remote controls playsinline webkit-playsinline muted preload="none" hidden></video></div>':'')+(job.status==='completed'||job.id?'<p>'+(job.status==='completed'?'可在本页预览或重新保存，不需要跳转 Safari。':'如果服务商后台已完成，也可以下载原任务视频后导入。')+'</p><label>导入原任务视频<input data-video-import type="file" accept="video/*,.mp4,.mov" '+(working?'disabled':'')+'></label>':'')+'<div><button type="button" data-video-query '+(working||(!job.id&&!job.resultUrl)?'disabled':'')+'>'+(job.status==='completed'?'重新获取并保存':'查询结果')+'</button>'+(!job.id&&!job.resultUrl?'<button type="button" data-video-recover '+(working?'disabled':'')+'>补录任务编号</button>':'')+'<button type="button" data-video-abandon '+(working?'disabled':'')+'>解除任务锁</button></div></div>':'')+
   '<p data-video-status role="status">'+esc(message)+'</p></div></details>';
  if(typeof ref==='string'&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(ref)){
   const frame=root.querySelector('[data-video-preview]')?.parentElement;
   if(frame)frame.style.setProperty('--be-pet-frame-image','url("'+ref+'")');
   const remote=root.querySelector('[data-video-remote]')?.parentElement;
   if(remote&&same)remote.style.setProperty('--be-pet-frame-image','url("'+ref+'")');
  }
  viewports=Array.from(root.querySelectorAll('.bePetMediaFrame'),mountPetMediaZoom);
  const panel=root.querySelector('[data-video-panel]');
  onPanelActive?.(!!state.open);
  panel.ontoggle=()=>{state.open=panel.open;onPanelActive?.(panel.open);if(!panel.open){clearTimeout(autoTimer);clean()}else scheduleAuto(1000)};
  const findPanel=root.querySelector('[data-video-find-panel]');if(findPanel)findPanel.ontoggle=()=>{state.findOpen=findPanel.open};
  const optional=root.querySelector('[data-video-optional]');if(optional)optional.ontoggle=()=>{state.optionalOpen=optional.open};
  const bind=(s,f)=>{const el=root.querySelector(s);if(el)el.onclick=f};
  for(const b of root.querySelectorAll('[data-video-stage]'))b.onclick=()=>{state.age=Number(b.dataset.videoStage);state.action='idle';state.prompt=null;state.confirmKey=null;state.open=true;void render()};
  for(const b of root.querySelectorAll('[data-video-action]'))b.onclick=()=>{state.action=b.dataset.videoAction;state.prompt=null;state.confirmKey=null;state.open=true;void render()};
  root.querySelector('[data-video-prompt]').oninput=remember;
  bind('[data-video-toggle-clip]',async()=>{try{const enable=disabled(a.id);await service.setClipEnabled(key(a.id),enable);onSaved?.();if(!closed)void render(enable?(a.loop&&!await service.isLoopApproved?.(key(a.id))?'已解除停用，仍需确认循环':'已恢复使用'):'已停用，原视频仍可预览；不会自动重新生成。')}catch(e){root.querySelector('[data-video-status]').textContent=e.message}});
  bind('[data-video-review]',async()=>{
   const button=root.querySelector('[data-video-review]'),status=root.querySelector('[data-video-review-status]');
   button.disabled=true;status.textContent='本机读取首尾和中间画面，不消耗额度…';
   try{
    const clip=await service.get(scope,pet.id,state.age,a.id,sceneKey),revision=service.reviewToken(clip);
    const result=await inspectPetLoop(clip?.blob);
    if(closed||token!==serial||!root.isConnected)return;
    if(!result.ok){status.textContent=(result.seamOK?'首尾变化较小。':'首尾画面差异明显。')+(result.motionOK?'':'中间画面也有较明显变化。')+' 未启用循环；原视频保留，可继续预览。';return}
    status.textContent='抽样画面未发现明显跳变；这不是动作识别，请先观看完整视频。';
    if(!window.confirm('你是否已经看完原视频和循环接缝，确认没有扭头、吐舌、位移或明显跳变？确认后才启用这段待机视频。'))return;
    await service.approveLoop(key(a.id),revision);onSaved?.();if(!closed&&token===serial)void render('已确认当前版本可以循环播放。');
   }catch(e){if(!closed&&token===serial)status.textContent=e.message+'；原视频仍保留。'}finally{button.disabled=false}
  });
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
  const savedMessage=result=>result?.requiresReview?'原视频已保存 · 待循环验收'+(result.taskId?' · 任务 '+result.taskId:''):result?.replaced?'新视频已保存并替换旧视频'+(result.taskId?' · 任务 '+result.taskId:''):'视频已保存'+(result?.taskId?' · 任务 '+result.taskId:'');
  const task=async fn=>{if(service.busy()){root.querySelector('[data-video-status]').textContent=service.progress?.()||'正在查询原任务，请稍候';return}clearTimeout(autoTimer);remember();clean();for(const b of root.querySelectorAll('button'))b.disabled=true;
   const status=root.querySelector('[data-video-status]');status.textContent='处理中…';
   clearTimeout(timer);
   const report=()=>{if(!closed&&token===serial&&root.isConnected){status.textContent=service.progress?.()||'处理中…';timer=setTimeout(report,500)}};
   timer=setTimeout(report,500);
   let msg;try{const result=await fn();if(result?.status==='completed'&&!closed&&root.isConnected)onSaved?.();msg=result?.status==='completed'?savedMessage(result):result?.status==='pending'?videoTaskStatus(service.pending()).detail+'。将继续自动查询原任务。':'已更新任务'}catch(e){msg=service.pending()?.status==='completed'?'视频已经生成，但保存失败：'+e.message+'。原任务已保留，不必重新生成。':e.message}clearTimeout(timer);if(!closed&&root.isConnected)void render(msg)};
  const showBlocker=blocking=>{
   state.confirmKey=null;
   const box=root.querySelector('[data-video-confirm-box]');if(box)box.hidden=true;
   const status=root.querySelector('[data-video-status]');status.textContent=blocking.reason;
   if(blocking.kind==='save'||blocking.kind==='pending'){
    const queued=service.pending();
    if(queued&&(queued.id||queued.resultUrl)){void task(()=>service.resume({once:true}));return}
    root.querySelector('[data-video-job]')?.scrollIntoView({block:'center',behavior:'smooth'});
   }else if(blocking.kind==='sleep-reference'){state.action='sleep';state.prompt=null;state.open=true;void render(blocking.reason)}else if(blocking.kind==='settings'||blocking.kind==='loop-settings')openSettings?.();
   else if(blocking.kind==='reference'){
    if(state.age>age){state.age=age;state.action='idle';state.prompt=null;void render(blocking.reason);return}
    const parent=root.parentElement,selector=context.startsWith('home:')?'[data-pet-home-confirm],[data-pet-home-generate],[data-pet-grow],[data-pet-location="original"]':'[data-pet-grow],[data-pet-location="home"]';
    const anchor=parent?.querySelector(selector);if(anchor){const details=anchor.closest('details');if(details)details.open=true;anchor.scrollIntoView({block:'center',behavior:'smooth'})}
   }
  };
  const destination={scope,petId:pet.id,age:state.age,action:a.id,sceneKey:scene?.key,sceneLabel:scene?.label,loop:a.loop};
  const destinationLabel=pet.name+' · '+petVideoStages[state.age]+' · '+a.label+' · '+(scene?.label||'原场景');
  bind('[data-video-find]',()=>{
   const id=root.querySelector('[data-video-find-id]')?.value.trim();
   if(!id){root.querySelector('[data-video-status]').textContent='请粘贴已生成视频的任务编号';return}
   if(window.confirm('确认任务 '+id+' 对应「'+destinationLabel+'」？只查询和下载该任务，成功校验后替换当前视频，不会重新生成。'))void task(()=>service.recoverExisting({...destination,id}));
  });
  const findFile=root.querySelector('[data-video-find-file]');
  if(findFile)findFile.onchange=()=>{const blob=findFile.files?.[0];if(blob){if(window.confirm('确认所选文件是「'+destinationLabel+'」已经生成的原视频？保存校验通过后将替换当前视频。'))void task(()=>service.importSavedClip({...destination,blob}));else findFile.value=''}};
  bind('[data-video-generate]',async()=>{
   const current=getGate();
   if(current.kind!=='generate'){showBlocker(current);return}
   if(sleepRequired){
    preparing=true;state.confirmKey=null;
    const status=root.querySelector('[data-video-status]'),button=root.querySelector('[data-video-generate]');
    button.disabled=true;status.textContent='正在本机提取睡觉视频末帧…';
    try{
     const clip=await service.get(scope,pet.id,state.age,'sleep',sceneKey);
     sleepPhoto=await extractSleepFrame(clip?.blob);
     if(closed||token!==serial||!root.isConnected||!panel.open)return;
     const image=root.querySelector('[data-video-sleep-photo]');image.src=sleepPhoto;image.hidden=false;
     status.textContent='请确认它确实已经在窝里睡着，再确认生成。';
    }catch(e){sleepPhoto=null;if(!closed&&token===serial)status.textContent=e.message;return}
    finally{preparing=false;if(!closed&&token===serial)button.disabled=false}
   }
   if(closed||token!==serial||!root.isConnected||(sleepRequired&&!panel.open))return;
   const refreshed=getGate();if(refreshed.kind!=='generate'){showBlocker(refreshed);return}
   state.confirmKey=key(a.id);
   root.querySelector('[data-video-confirm-box]').hidden=false;
   root.querySelector('[data-video-confirm-box]').scrollIntoView({block:'nearest',behavior:'smooth'});
  });
  bind('[data-video-cancel]',()=>{state.confirmKey=null;root.querySelector('[data-video-confirm-box]').hidden=true});
  bind('[data-video-confirm]',()=>{
   const current=getGate();
   if(current.kind!=='generate'){showBlocker(current);return}
   if(state.confirmKey!==key(a.id)||sleepRequired&&!sleepPhoto)return;
   const prompt=root.querySelector('[data-video-prompt]').value;
   if(!prompt.trim()){root.querySelector('[data-video-status]').textContent='请输入视频提示词。';return}
   state.confirmKey=null;root.querySelector('[data-video-confirm-box]').hidden=true;
   void task(()=>service.generate({scope,petId:pet.id,age:state.age,action:a.id,photo:sleepRequired?sleepPhoto:ref,endPhoto:a.id==='sleep'?undefined:a.id==='wake_call'?ref:(sleepRequired?sleepPhoto:ref),prompt,loop:a.loop,sceneKey:scene?.key,sceneLabel:scene?.label}));
  });
  bind('[data-video-pending-preview]',()=>{
   const video=root.querySelector('[data-video-remote]');if(!video||!job?.resultUrl)return;
   if(!video.hidden){viewports.forEach(view=>view.reset());video.pause();video.removeAttribute('src');video.load();video.hidden=true;void preview();return}
   clean();
   try{const u=new URL(job.resultUrl);if(u.protocol!=='https:'||u.username||u.password)throw Error();video.src=u.href;video.hidden=false;void video.play().catch(()=>{})}catch{root.querySelector('[data-video-status]').textContent='视频地址无效，请重新获取并保存'}
   video.onerror=()=>{root.querySelector('[data-video-status]').textContent='预览地址可能已失效，请重新获取并保存'};
  });
  const importInput=root.querySelector('[data-video-import]');if(importInput)importInput.onchange=()=>{const file=importInput.files?.[0];if(file){const pending=service.pending();if(!pending)return;const verified=pending.status==='completed'||window.confirm('请确认这个视频就是任务 '+pending.id+' 已完成的原视频，并与对应宠物、成长阶段和房间一致。导入后将结清这笔本地任务。继续？');if(verified)void task(()=>service.importResult(file,{verified}));else importInput.value=''}};
  bind('[data-video-query]',()=>void task(()=>service.resume({once:true})));
  bind('[data-video-recover]',()=>{const id=window.prompt('请输入服务商后台的任务编号');if(id)void task(()=>service.recover(id))});
  bind('[data-video-abandon]',()=>{if(window.confirm('仅解除本地任务锁，不会取消服务商的任务。请先确认是否已生成或扣费，继续？'))void task(()=>service.abandon())});
  // Only inspect the existing job via GET. Never submit or retry a generation.
  // Keep the status fresh without rebuilding the whole panel while it is pending.
  function scheduleAuto(delay){
   clearTimeout(autoTimer);
   const current=service.pending();
   if(closed||token!==serial||!root.isConnected||!panel.open||!current?.id||current.status==='completed')return;
   const old=Number.isFinite(current.createdAt)&&Date.now()-current.createdAt>600000;
   autoTimer=setTimeout(autoQuery,delay??(old?60000:15000));
  }
  async function autoQuery(){
   if(closed||token!==serial||!root.isConnected||!panel.open)return;
   const current=service.pending();
   if(!current?.id||current.status==='completed')return;
   if(document.hidden||service.busy()||preparing){scheduleAuto(15000);return}
   const status=root.querySelector('[data-video-status]');
   if(status)status.textContent='自动查询原任务…';
   let msg='',result;
   try{result=await service.resume({once:true});msg=result?.status==='completed'?savedMessage(result):videoTaskStatus(service.pending()).detail}
   catch(e){msg=service.pending()?.status==='completed'?'视频已经生成，但保存失败：'+e.message+'。原任务已保留，不必重新生成。':'查询原任务失败：'+e.message}
   const next=service.pending();
   if(!closed&&root.isConnected&&result?.status==='completed')onSaved?.();
   if(closed||token!==serial||!root.isConnected)return;
   if(!next||next.status==='completed'){remember();void render(msg);return}
   const info=videoTaskStatus(next),label=root.querySelector('[data-video-job-label]'),detail=root.querySelector('[data-video-job-detail]');
   if(label)label.textContent=info.label;if(detail)detail.textContent=info.detail;
   if(status)status.textContent=msg;
   scheduleAuto();
  }
  let loading=false;async function preview(){if(!has(a.id)||!panel.open||clipUrl||loading)return;loading=true;try{const clip=await service.get(scope,pet.id,state.age,a.id,sceneKey);if(!closed&&token===serial&&root.isConnected&&panel.open&&root.querySelector('[data-video-remote]')?.hidden!==false&&clip?.blob){clipUrl=URL.createObjectURL(clip.blob);const video=root.querySelector('[data-video-preview]');video.src=clipUrl;video.load?.();const revision=root.querySelector('[data-video-revision]');if(revision)revision.textContent=(replacing?'旧视频':'当前视频')+' · '+(clip.createdAt?new Date(clip.createdAt).toLocaleString('zh-CN'):'保存时间未知')+(clip.taskId?' · 任务 '+clip.taskId:' · 旧记录无任务编号')}}catch(e){if(!closed&&token===serial)root.querySelector('[data-video-status]').textContent=e.message}finally{loading=false}}
  void preview();panel.addEventListener('toggle',()=>{if(root.isConnected&&token===serial)void preview()});
  if(working){const untilDone=()=>{if(closed||!root.isConnected||token!==serial)return;if(!service.busy()){if(!service.pending())onSaved?.();void render()}else{const status=root.querySelector('[data-video-status]');if(status)status.textContent=service.progress?.()||'处理中…';timer=setTimeout(untilDone,1000)}};timer=setTimeout(untilDone,2000);}else scheduleAuto(1200);
 }
 void render();
 return dispose;
}
