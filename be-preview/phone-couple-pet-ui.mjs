import {petFrameRatio} from './phone-pet-frame-fit.mjs?v=1';
import {mountPetMediaZoom} from './phone-pet-media-zoom.mjs?v=1';
import {petVideoActions} from './phone-pet-video-prompts.mjs?v=13';
import {isPetSleeping,setPetSleeping,petRestClip,petActionAvailable,petSleepAfter,sleepFrameTime} from './phone-pet-sleep.mjs?v=1';
import {mountPetVideos} from './phone-pet-video-ui.mjs?v=22';
import {adopt,adoptLocal,careContext,feed,finishJob,homePortraitPrompt,jobs,localModelRow,localPetModel,localPetModels,nextFeed,petHomePresets,petHomeScene,petHomeStyle,petHomeVersions,pets,portraitPrompt,previousPetHomeScene,reframePetHome,savePetHomeScene,savePortrait,selectPetHome,selectPetHomeVersion,stage,startJob} from './phone-couple-pets.mjs?v=7';
// The living corner uses only one muted, locally saved idle clip. Freeze it off screen.
function mountLivingClip(root,service,scope,pet,age,sceneKey,action='idle',onEnd,onError,freeze=false){
 let disposed=false,url=null,video=null,visible=typeof IntersectionObserver==='undefined',intersection=null;
 const observer=new MutationObserver(()=>{if(!root.isConnected)dispose()});
 observer.observe(document.body,{childList:true,subtree:true});
 const update=()=>{
  if(!video||disposed||freeze||video.ended)return;
  if(visible&&!document.hidden)video.play().catch(()=>{});else video.pause();
 };
 const dispose=()=>{
  if(disposed)return;
  disposed=true;observer.disconnect();intersection?.disconnect();document.removeEventListener('visibilitychange',update);
  if(video){video.pause();video.removeAttribute('src');video.load();video.remove();root.dispatchEvent(new Event('be-pet-media-change'))}
  if(url)URL.revokeObjectURL(url);
 };
 if(typeof IntersectionObserver!=='undefined'){
  intersection=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);update()});
  intersection.observe(root);
 }
 document.addEventListener('visibilitychange',update);
 void service.get(scope,pet.id,age,action,sceneKey).then(clip=>{
  if(disposed||!root.isConnected)return;
  if(!clip?.blob){onError?.();return}
  url=URL.createObjectURL(clip.blob);
  video=document.createElement('video');video.className='bePetLivingVideo';video.muted=true;video.defaultMuted=true;video.playsInline=true;video.loop=action==='idle'||action==='sleep_idle';video.preload=freeze?'auto':'metadata';video.hidden=true;
  video.setAttribute('muted','');video.setAttribute('playsinline','');video.setAttribute('aria-label',pet.name+'的生活视频');
  const reveal=()=>{if(!disposed&&video){video.hidden=false;root.dispatchEvent(new Event('be-pet-media-change'))}};
  const fail=()=>{if(!disposed){if(video){video.hidden=true;root.dispatchEvent(new Event('be-pet-media-change'))}onError?.()}};
  video.onplaying=reveal;video.onended=()=>{if(!disposed)onEnd?.()};video.onerror=fail;
  if(freeze){
   video.onloadeddata=()=>{try{const time=sleepFrameTime(video.duration);if(Math.abs(video.currentTime-time)<.001)reveal();else video.currentTime=time}catch{fail()}};
   video.onseeked=reveal;
  }
  video.src=url;root.append(video);update();
 }).catch(()=>{if(!disposed&&root.isConnected)onError?.()});
 return dispose;
}
const stageNames=['幼崽','少年','成年'];
const isPhoto=source=>typeof source==='string'&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(source);
function photoFrame(photo,alt,esc,live=false){
 return '<div class="bePetMediaFrame '+(live?'bePetLivingScene':'bePetPhotoFrame')+'"'+(live?' data-pet-living':'')+'><img class="bePetPhoto" alt="'+esc(alt)+'" src="'+esc(photo)+'"></div>';
}
function paintPhotoFrames(root){
 const views=[];
 for(const frame of root.querySelectorAll('.bePetMediaFrame')){
  const source=frame.querySelector('img')?.getAttribute('src');
  if(isPhoto(source))frame.style.setProperty('--be-pet-frame-image','url("'+source+'")');
  views.push(mountPetMediaZoom(frame));
 }
 return ()=>views.forEach(v=>v.dispose());
}

export function mountPets(root,{read,commit,generate,edit,newId,roleName,esc,videoService,scopeKey,openVideoSettings,management=true}){
 let selected=pets(read())[0]?.id,draft=null,preview=null,homePreview=null,location='home',busy=false,timer;
 const failedJobs=new Set(),videoState={};let disposeVideos=()=>{},disposeModel=()=>{},disposeMedia=()=>{},disposeViews=()=>{},modelTicket=0;
 const date=ms=>new Date(ms).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
 const pet=()=>pets(read()).find(p=>p.id===selected);
 async function act(callback){
  if(busy)return;
  busy=true;
  const status=root.querySelector('[data-pet-status]');
  for(const button of root.querySelectorAll('button,select,input,textarea'))button.disabled=true;
  status.textContent='处理中…';
  try{await callback();busy=false;if(root.isConnected)render()}
  catch(error){busy=false;if(root.isConnected){render();root.querySelector('[data-pet-status]').textContent=error.message}}
 }
 function render(){
  disposeViews();disposeViews=()=>{};disposeVideos();disposeVideos=()=>{};disposeMedia();disposeMedia=()=>{};disposeModel();disposeModel=()=>{};modelTicket++;clearTimeout(timer);
  const animals=pets(read()),p=pet(),age=p?stage(p):0,now=Date.now(),coins=animals.reduce((total,x)=>total+x.coins,0);
  const back='<button type="button" data-pet-back>返回宠物</button>';
  root.innerHTML='<header><h2>我们的宠物</h2><span>'+coins+' 金币</span></header><div data-pet-body></div><p class="bePetStatus" data-pet-status role="status"></p>';
  const body=root.querySelector('[data-pet-body]');
  const useModel=!!localPetModel(p),localDraft=draft?.mode==='local';
  const style=petHomeStyle(p),room=p&&petHomeScene(p,age,style);
  const styleOptions=value=>Object.entries(petHomePresets).map(([key,preset])=>'<option value="'+key+'"'+(key===value?' selected':'')+'>'+esc(preset.label)+'</option>').join('');
  const roomChoices=p=>'<div class="bePetHomeChoices">'+Object.entries(petHomePresets).map(([key,preset])=>'<button type="button" class="bePetHomeChoice" data-pet-home-style="'+key+'" aria-pressed="'+(key===style)+'"><span class="bePetHomeSwatch" data-style="'+key+'" aria-hidden="true"></span><span><strong>'+esc(preset.label)+'</strong><small>'+esc(preset.detail)+(petHomeScene(p,age,key)?' · 已布置':'')+'</small></span></button>').join('')+'</div>';
  const locationButtons='<div class="bePetLocation"><button type="button" data-pet-location="home" aria-pressed="'+(location==='home')+'">家里</button><button type="button" data-pet-location="original" aria-pressed="'+(location==='original')+'">原场景</button></div>';

  if(draft){
   const mode='<div class="bePetMode"><button type="button" data-pet-mode="local" aria-pressed="'+localDraft+'">本地 3D · 免费</button><button type="button" data-pet-mode="photo" aria-pressed="'+!localDraft+'">AI 写实照片</button></div>';
   const name='<label>名字<input required name="name" maxlength="24" value="'+esc(draft.name)+'"></label>';
   if(localDraft){
    body.innerHTML=mode+'<form data-pet-form>'+name+'<label>品种<select name="model">'+Object.entries(localPetModels).map(([key,model])=>'<option value="'+key+'"'+(draft.model===key?' selected':'')+'>'+esc(model.name)+'</option>').join('')+'</select></label><div class="bePetModelPreview" data-pet-model></div><button data-pet-adopt-local disabled>确认领养</button></form>'+back;
   }else{
    body.innerHTML=mode+'<form data-pet-form>'+name+'<label>物种<input required name="species" maxlength="60" placeholder="例如银狐、虎皮鹦鹉、海马" value="'+esc(draft.species||'')+'"></label><label>外观辨识特征<textarea required name="features" maxlength="240" placeholder="例如左耳尖黑色，右眼下有一小块白斑">'+esc(draft.features||'')+'</textarea></label><label>居家风格<select name="homeStyle">'+styleOptions(draft.homeStyle||'window')+'</select></label><button>生成幼崽照片</button></form>'+back+(preview?.age===0?photoFrame(preview.photo,'领养候选照片',esc)+'<button type="button" data-pet-confirm>确认外观并领养</button>':'');
   }
  }else if(p){
   const shownAge=[age,1,0].find(k=>k<=age&&p.photos?.[k]);
   const missing=!useModel&&age>0&&!p.photos?.[age];
   const indoor=location==='home',mediaPhoto=indoor&&room?room.photo:shownAge!==undefined?p.photos[shownAge]:null;
   const homeCandidate=homePreview?.id===p.id&&homePreview.age===age&&homePreview.style===style?homePreview:null;
   const homeControls=management&&indoor?'<details class="bePetHomeLayout" '+(!room||homeCandidate?'open':'')+'><summary>布置房间 <span>'+esc(petHomePresets[style].label)+'</span></summary>'+roomChoices(p)+
    (room&&!homeCandidate?'<button type="button" class="bePetHomeGenerate" data-pet-home-reframe>向左右扩展取景</button><button type="button" class="bePetHomeGenerate" data-pet-home-vertical>向上下扩展取景</button><button type="button" class="bePetHomeGenerate" data-pet-home-compact>窝与食盆靠近</button>':'')+
    (room&&petHomeVersions(p,age,style).length>1?'<label class="bePetHomeVersions">房间参考照<select data-pet-home-version>'+petHomeVersions(p,age,style).map((version,i)=>'<option value="'+esc(version.id)+'"'+(version.active?' selected':'')+'>'+(version.active?'当前参考照':'历史参考照 '+i)+'</option>').join('')+'</select></label>':'')+
    (!room&&!missing&&p.photos?.[age]&&!homeCandidate?'<button type="button" class="bePetHomeGenerate" data-pet-home-generate>生成居家参考照</button>':'')+
    (homeCandidate?photoFrame(homeCandidate.photo,'居家参考照片预览',esc)+'<button type="button" data-pet-home-confirm>确认房间</button><button type="button" data-pet-home-reject>放弃</button>':'')+
    '</details>':'';
   const photoPane=locationButtons+(mediaPhoto?photoFrame(mediaPhoto,p.name+'的'+(room&&indoor?'居家':'原场景')+'照片',esc,true):'')+
    (indoor&&!room?'<small class="bePetSceneCaption">尚未布置 · 原场景照片</small>':'')+homeControls;
   const rounds=Math.min(p.feeds.user.count,p.feeds.assistant.count);
   const userReady=p.feeds.user.count<=p.feeds.assistant.count&&now>=nextFeed(p,'user');
   const roleReady=careContext(read(),now).find(x=>x.id===p.id)?.canRoleFeed;
   body.innerHTML='<div class="bePetSelect"><select aria-label="切换宠物">'+animals.map(x=>'<option value="'+esc(x.id)+'"'+(x.id===selected?' selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select><button type="button" data-pet-add>领养新宠物</button></div>'+
    (useModel?'<div class="bePetModelPreview" data-pet-model></div>':photoPane)+'<h3>'+esc(p.name)+'</h3><p>'+esc(p.species)+' · '+stageNames[age]+'</p><details><summary>外观档案</summary><p>'+esc(p.features)+'</p></details>'+
    (management&&missing?'<button type="button" data-pet-grow>生成'+stageNames[age]+'照</button>':'')+
    (management&&preview?.id===p.id&&preview.age===age?photoFrame(preview.photo,'成长候选照片',esc)+'<button type="button" data-pet-confirm>确认是同一只</button><button type="button" data-pet-reject>放弃此照片</button>':'')+
    (!management?(age<2?'<section><h3>共同喂养</h3><progress max="6" value="'+rounds+'"></progress><p>已完成 '+rounds+'／6 轮。每轮你和'+esc(roleName)+'各喂一次，每人间隔至少 8 小时。</p><button type="button" data-pet-feed '+(userReady?'':'disabled')+'>喂养</button><p>'+(!userReady?(p.feeds.user.count>p.feeds.assistant.count?'等'+esc(roleName)+'喂完这一轮。':'下次可喂养 '+date(nextFeed(p,'user'))+'。'):'你可以喂养了。')+(roleReady?' '+esc(roleName)+'可以在聊天中或自主照顾它。':'')+'</p></section>':
     '<section><h3>任务</h3>'+(p.job?'<p>'+esc(p.job.label)+(now>=p.job.endsAt?' · 已完成':' · 预计 '+date(p.job.endsAt)+' 完成')+'</p>'+(now>=p.job.endsAt?'<button type="button" data-pet-collect>领取 '+p.job.coins+' 金币</button>':''):jobs.map(job=>'<button type="button" data-pet-job="'+job.id+'">'+job.label+' · '+job.hours+' 小时 · '+job.coins+' 金币</button>').join(''))+'</section>'):'')+
    (!management&&p.log.length?'<details><summary>照料与任务记录</summary><ul>'+p.log.slice(-8).reverse().map(e=>'<li>'+date(e.at)+' · '+(e.kind==='feed'?esc(e.actor==='user'?'你':roleName)+'喂养了它':esc(e.label)+' · 获得 '+e.coins+' 金币')+'</li>').join('')+'</ul></details>':'');

  }else{
   body.innerHTML='<p>从幼崽开始，一起养大它。</p><button type="button" data-pet-add>领养宠物</button>';
  }
  disposeViews=paintPhotoFrames(body);
  let refreshMedia=()=>{};
  if(p&&!draft&&!useModel&&videoService){
   const hero=body.querySelector('[data-pet-living]');
   const homeMode=location==='home';
   const shown=[age,1,0].find(k=>k<=age&&p.photos?.[k]);
   const sceneAge=homeMode?age:shown,sceneKey=homeMode?room?.key:undefined;
   const canPlay=!!(hero&&(homeMode?room:shown!==undefined));
   let playbackVersion=0,refreshVersion=0,quick=null,panelActive=!!videoState.open,availableKeys=[],playing=null;
   const sleepKey=videoService.taskKey(scopeKey,p.id,sceneAge,'sleep',sceneKey);
   const has=id=>availableKeys.includes(videoService.taskKey(scopeKey,p.id,sceneAge,id,sceneKey));
   let sleeping=isPetSleeping(sleepKey);
   const setSleep=value=>{sleeping=value;setPetSleeping(sleepKey,value)};
   const drawQuick=()=>{
    if(management||!hero?.isConnected||!canPlay)return;
    quick?.remove();quick=null;
    const available=petVideoActions(sceneAge,p).filter(a=>a.group!=='extra'&&petActionAvailable(a.id,sleeping)&&has(a.id));
    if(!available.length&&!sleeping)return;
    quick=document.createElement('div');quick.className='bePetLiveActions';quick.hidden=panelActive;
    quick.innerHTML=(sleeping?'<small class="bePetSleepStatus">正在睡觉</small>':'')+available.map(a=>'<button type="button" data-pet-live-action="'+a.id+'" '+(playing?'disabled':'')+' aria-pressed="'+(playing===a.id)+'">'+esc(a.id==='name_call'?'叫 '+p.name:a.id==='wake_call'?'叫它过来':a.label)+'</button>').join('')+
     (sleeping&&!has('wake_call')?'<small class="bePetSleepStatus">保存「睡着时叫过来」后即可唤醒。</small><button type="button" data-pet-reset-sleep>切回待机画面</button>':'');
    hero.after(quick);
    for(const b of quick.querySelectorAll('[data-pet-live-action]'))b.onclick=()=>{if(!busy&&!playing&&!panelActive)playSaved(b.dataset.petLiveAction)};
    const reset=quick.querySelector('[data-pet-reset-sleep]');if(reset)reset.onclick=()=>{if(!busy&&!playing){setSleep(false);rest()}};
   };
   const rest=()=>{
    if(sleeping&&!has('sleep'))setSleep(false);
    const resting=petRestClip(sleeping,has);
    playSaved(resting.action,resting.freeze,true);
   };
   const playSaved=(action,freeze=false,resting=false)=>{
    if(!hero?.isConnected||!canPlay||panelActive)return;
    disposeMedia();disposeMedia=()=>{};const serial=++playbackVersion;
    playing=resting?null:action;drawQuick();
    if(!has(action))return;
    const current=()=>hero.isConnected&&serial===playbackVersion;
    const onEnd=()=>{
     if(!current()||resting)return;
     const after=petSleepAfter(action,sleeping);
     if(after!==sleeping)setSleep(after);
     playing=null;
     if(action==='sleep'&&!has('sleep_idle')){drawQuick();return} // Keep the actual final sleeping frame.
     rest();
    };
    const onError=()=>{
     if(!current())return;
     playing=null;drawQuick();
     if(!resting)rest();
     else if(action==='sleep_idle'&&has('sleep'))playSaved('sleep',true,true);
     else if(freeze){setSleep(false);rest()}
    };
    disposeMedia=mountLivingClip(hero,videoService,scopeKey,p,sceneAge,sceneKey,action,onEnd,onError,freeze);
   };
   refreshMedia=()=>{
    if(!hero?.isConnected||!canPlay)return;
    const serial=++refreshVersion;
    void (videoService.usableKeys?.()??videoService.keys()).then(keys=>{
     if(!hero.isConnected||serial!==refreshVersion)return;
     availableKeys=keys;if(panelActive){drawQuick();return}rest();
    }).catch(()=>{});
   };
   refreshMedia();
   if(management){const videoRoot=document.createElement('div');videoRoot.className='bePetVideoRoot';body.append(videoRoot);disposeVideos=mountPetVideos(videoRoot,{pet:p,age,service:videoService,scope:scopeKey,esc,state:videoState,openSettings:openVideoSettings,context:homeMode?'home:'+style+':'+(room?.id||'missing'):'original',referenceForAge:a=>homeMode?petHomeScene(p,a,style):{photo:p.photos?.[a],key:null,label:'原场景'},onSaved:refreshMedia,onPanelActive:open=>{
    if(panelActive===open)return;
    panelActive=open;if(quick)quick.hidden=open;
    if(open){playbackVersion++;playing=null;disposeMedia();disposeMedia=()=>{}}
    else refreshMedia();
   }})}}
  const bind=(selector,callback)=>body.querySelector(selector)?.addEventListener('click',callback);
  body.querySelector('.bePetSelect select')?.addEventListener('change',e=>{selected=e.target.value;preview=null;homePreview=null;location='home';render()});
  bind('[data-pet-add]',()=>{draft={mode:'local',name:'',model:'shiba',species:'',features:'',homeStyle:'window'};preview=null;homePreview=null;render()});
  bind('[data-pet-back]',()=>{draft=null;preview=null;homePreview=null;render()});
  for(const button of body.querySelectorAll('[data-pet-mode]'))button.onclick=()=>{draft={...draft,mode:button.dataset.petMode,model:draft.model||'shiba'};preview=null;render()};
  const modelRoot=body.querySelector('[data-pet-model]');
  if(modelRoot){
   modelRoot.textContent='载入本地模型…';
   const ticket=modelTicket,row=localDraft?localModelRow({id:'candidate',model:draft.model},0):localModelRow(p,age);
   void import('./phone-pet-model-preview.mjs?v=1').then(({mountModelPreview})=>{
    if(ticket!==modelTicket||!modelRoot.isConnected)return;
    disposeModel=mountModelPreview(modelRoot,row,{onReady:ok=>{
     const confirm=body.querySelector('[data-pet-adopt-local]');if(confirm)confirm.disabled=!ok;
    }});
   }).catch(()=>{if(ticket===modelTicket&&modelRoot.isConnected)modelRoot.textContent='本地 3D 暂时无法加载，请重新进入。'});
  }
  const form=body.querySelector('[data-pet-form]');
  form?.addEventListener('input',()=>{
   const fields=new FormData(form);
   const before=draft.model;draft={...draft,...Object.fromEntries(fields)};
   if(localDraft&&draft.model!==before){render();return}
   if(preview){preview=null;body.querySelector('[data-pet-confirm]')?.remove();body.querySelector('.bePetPhotoFrame')?.remove()}
  });
  form?.addEventListener('submit',e=>{
   e.preventDefault();
   draft={...draft,...Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))};
   if(localDraft){
    if(form.querySelector('[data-pet-adopt-local]')?.disabled)return;
    act(async()=>{
     const id=newId();
     await commit(s=>adoptLocal(s,draft,id,Date.now()));
     selected=id;draft=null;preview=null;
    });
    return;
   }
   act(async()=>{
    if(!draft.name||!draft.species||!draft.features)throw Error('请填写名字、物种和辨识特征');
    const chosen=Object.hasOwn(petHomePresets,draft.homeStyle)?draft.homeStyle:'window';
    if(!window.confirm('生成'+petHomePresets[chosen].label+'中的幼崽照片，可能消耗生图额度。继续？'))return;
    draft.homeStyle=chosen;preview={age:0,photo:await generate(homePortraitPrompt(draft,0,chosen,{newPet:true}),null,{wide:true})};
   });
  });
  bind('[data-pet-confirm]',()=>act(async()=>{
   if(draft){
    const id=newId();
    await commit(s=>adopt(s,draft,preview.photo,id,Date.now()));
    selected=id;draft=null;location='home';
   }else await commit(s=>savePortrait(s,selected,preview.age,preview.photo,preview.homeStyle));
   preview=null;videoState.prompt=null;
  }));
  bind('[data-pet-reject]',()=>{preview=null;render()});
  bind('[data-pet-feed]',()=>act(()=>commit(s=>feed(s,selected,'user',Date.now()))));
  bind('[data-pet-grow]',()=>act(async()=>{
   if(!window.confirm('只生成当前成长阶段的照片，可能消耗生图额度。继续？'))return;
   const indoor=location==='home',prior=previousPetHomeScene(p,age,style);
   const reference=indoor?(prior?.photo||p.photos[0]):p.photos[0];
   const prompt=indoor?homePortraitPrompt(p,age,style,{growth:true,keepRoom:!!prior}):portraitPrompt(p,age);
   preview={id:p.id,age,homeStyle:indoor?style:undefined,photo:await edit(prompt,reference,{wide:indoor})};
  }));
  for(const button of body.querySelectorAll('[data-pet-location]'))button.onclick=()=>{
   if(busy)return;
   location=button.dataset.petLocation;homePreview=null;render();
  };
  for(const button of body.querySelectorAll('[data-pet-home-style]'))button.onclick=()=>{
   if(button.dataset.petHomeStyle===style)return;
   homePreview=null;act(()=>commit(s=>selectPetHome(s,selected,button.dataset.petHomeStyle)));
  };
  bind('[data-pet-home-generate]',()=>act(async()=>{
   if(!window.confirm('为当前宠物生成一张居家参考照，可能消耗生图额度。不会自动生成视频。继续？'))return;
   // If this same room already exists at a younger age, keep its layout.
   // Otherwise edit the locked current-stage portrait; never generate text-only.
   const prior=previousPetHomeScene(p,age,style);
   homePreview={id:p.id,age,style,photo:await edit(homePortraitPrompt(p,age,style,{growth:!!prior,keepRoom:!!prior}),prior?.photo||p.photos[age],{wide:true})};
  }));
  bind('[data-pet-home-reframe]',()=>act(async()=>{
   if(!room||!window.confirm('仅向左右扩展房间取景、补全窝和食盆，生成一张宽幅参考照，可能消耗生图额度。原照片与之前的视频会保留，不自动生成新视频。继续？'))return;
   homePreview={id:p.id,age,style,replaces:room.id,photo:await edit(homePortraitPrompt(p,age,style,{keepRoom:true,reframe:true}),room.photo,{wide:true})};
  }));
  bind('[data-pet-home-vertical]',()=>act(async()=>{
   if(!room||!window.confirm('只向上下补全真实房间画面，保留宠物、窝、食盆、左右取景及原画面高度。生成一张扩展参考照可能消耗生图额度。原有参考照和视频会保留，新参考照可先预览确认；不会自动生成视频。继续？'))return;
   const rect=body.querySelector('[data-pet-living]')?.getBoundingClientRect(),ratio=petFrameRatio(rect?.width,rect?.height);
   homePreview={id:p.id,age,style,replaces:room.id,photo:await edit(homePortraitPrompt(p,age,style,{keepRoom:true,vertical:true,frameRatio:ratio}),room.photo,{fill:ratio,padVertical:true})};
  }));
  bind('[data-pet-home-compact]',()=>act(async()=>{
   if(!room||!window.confirm('仅移动窝、食盆和水碗，使其靠近宠物待机位置。生成一张新的房间参考照可能消耗生图额度。旧房间及已生成的视频全部保留，可随时切回；新的布局需要匹配的新视频，不会自动生成。继续？'))return;
   homePreview={id:p.id,age,style,replaces:room.id,photo:await edit(homePortraitPrompt(p,age,style,{keepRoom:true,compact:true}),room.photo,{wide:true})};
  }));
  body.querySelector('[data-pet-home-version]')?.addEventListener('change',e=>{
   const id=e.target.value;if(id===room?.id)return;
   homePreview=null;videoState.prompt=null;act(()=>commit(s=>selectPetHomeVersion(s,p.id,style,age,id)));
  });
  bind('[data-pet-home-confirm]',()=>act(async()=>{
   const candidate=homePreview;
   if(!candidate||candidate.id!==p.id||candidate.age!==age||candidate.style!==style)throw Error('房间预览已失效');
   await commit(s=>candidate.replaces?reframePetHome(s,p.id,style,age,candidate.photo,newId(),candidate.replaces):savePetHomeScene(s,p.id,style,age,candidate.photo,newId()));
   homePreview=null;videoState.prompt=null;
  }));
  bind('[data-pet-home-reject]',()=>{homePreview=null;render()});

  bind('[data-pet-collect]',()=>act(()=>commit(s=>finishJob(s,selected,Date.now()))));
  for(const button of body.querySelectorAll('[data-pet-job]'))button.onclick=()=>act(()=>commit(s=>startJob(s,selected,button.dataset.petJob,Date.now())));
  const pendingJobs=animals.filter(x=>x.job&&!failedJobs.has(x.id));
  const due=pendingJobs.find(x=>x.job.endsAt<=now);
  const future=pendingJobs.map(x=>x.job.endsAt);
  if(p&&stage(p)<2&&nextFeed(p,'user')>now)future.push(nextFeed(p,'user'));
  if(due)timer=setTimeout(()=>{
   if(!root.isConnected||busy)return;
   void act(async()=>{
    try{await commit(s=>finishJob(s,due.id,Date.now()))}
    catch(e){failedJobs.add(due.id);throw e}
   });
  },100);
  else if(future.length){
   const refreshAtDue=()=>{
    if(!root.isConnected)return;
    if(busy||videoService?.busy()||videoState.open||root.querySelector('.bePetMediaFrame[data-pet-zoomed="true"], [data-pet-live-action][aria-pressed="true"]')){timer=setTimeout(refreshAtDue,3000);return}
    render();
   };
   timer=setTimeout(refreshAtDue,Math.min(Math.max(100,Math.min(...future)-now+100),2147483647));
  }
 }
 render();
 return ()=>{if(!busy&&root.isConnected)render()};
}

