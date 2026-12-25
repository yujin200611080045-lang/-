import {photoJournal,photoStages} from './photo-diagnostics.mjs?v=2';
import {actionLabel,pairSpec} from './pair-catalog.mjs?v=5';
import {soloTrials,pairTrials} from './rehearsal.mjs?v=11';
import {pairError} from './pair-errors.mjs';
import {completedEvent} from './household.mjs?v=8';
import {companionModes} from './companion.mjs?v=2';
import {photoPoses,expressions} from './photo-poses.mjs?v=14';
import {savePhoto,listPhotos,deletePhoto,downloadPhoto,chatPhoto} from './photo-album.mjs?v=4';
import {willingness,guestActions} from './household.mjs?v=8';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function installHomeHUD({stage,identity,primary,world,party,roster,invite,asset,look,notice,closePanels,viewMode,chooseView,settings,reset,decorate,pace,openAtlas,openInspection,photoBar,signal}){
 const nav=stage.querySelector('nav > div'),view=stage.querySelector('[data-island-view-switch]');
 const menu=el('button','更多 ···'),inviteButton=el('button','邀请角色'),restore=el('button','显示界面','beHomeRestore');
 for(const b of [menu,inviteButton,restore])b.type='button';
 const drawer=el('section','','beHomeDrawer'),dismiss=el('div','','beHomeDismiss');drawer.hidden=true;dismiss.hidden=true;dismiss.setAttribute('aria-hidden','true');restore.hidden=true;stage.append(dismiss,drawer,restore);
 // Move the existing controls rather than duplicate them; existing handlers are preserved.
 nav.replaceChildren(menu);inviteButton.hidden=!identity;
 let trial=null,trialBusy=false,trialToken=0;let poseRequest=0,poseBusy=false,poseSession=null,photoTab='pose',photoControls=null;let kind='',selected=null,photo=null,previousView='third',capturing=false,urls=[],pendingPhoto=null,albumOffset=0;
 function clean(){for(const url of urls)URL.revokeObjectURL(url);urls=[]}
 function close(){photoControls=null;clean();drawer.hidden=true;dismiss.hidden=true;drawer.replaceChildren();delete stage.dataset.homeDrawer;kind='';menu.setAttribute('aria-expanded','false');inviteButton.setAttribute('aria-expanded','false')}
 function open(name,title){if(kind===name&&!drawer.hidden){close();return false}close();if(name!=='photo'&&!(name==='album'&&photo))closePanels();kind=name;drawer.hidden=false;dismiss.hidden=false;stage.dataset.homeDrawer=name;const row=el('div','','beHomeGrid');row.append(el('strong',title),button('收起',close));drawer.append(row);return true}
 function button(text,fn){const b=el('button',text);b.type='button';b.onclick=async()=>{try{await fn()}catch(e){notice(e.message)}};return b}
 function grid(){const g=el('div','','beHomeGrid');drawer.append(g);return g}
 function select(options,change,value){const s=el('select');for(const [key,name] of options)s.add(new Option(name,key));if(value!==undefined)s.value=value;s.onchange=async()=>{try{await change(s.value)}catch(e){notice(e.message)}};return s}
 function label(name,control){const l=el('label',name);l.append(control);(kind==='photo'&&photoControls?photoControls:drawer).append(l);return control}
 function range(name,min,max,step,value,change){const r=el('input');r.type='range';r.min=min;r.max=max;r.step=step;r.value=value;r.oninput=()=>change(+r.value);label(name,r);}
 function menuOpen(){if(!open('menu','家园操作'))return;world()?.stopWalking();menu.setAttribute('aria-expanded','true');const g=grid();
  g.append(view,inviteButton,pace,button('岛屿地图',()=>{close();openAtlas()}),settings,reset,decorate);g.append(button('天色与天气',openEnvironment),button('摄影',()=>startPhoto()),button('家园相册',album),button('沉浸模式',()=>{close();stage.classList.add('beHomeImmersive');restore.hidden=false}));if(openInspection)g.append(button('建筑检查',()=>{close();openInspection()}));
  // Existing buttons are in the drawer and close it after use.
  
 }
 drawer.addEventListener('click',e=>{if([settings,reset,decorate].includes(e.target.closest('button')))close()},{signal});
 restore.onclick=()=>{stage.classList.remove('beHomeImmersive');restore.hidden=true};
 dismiss.onclick=close;
 menu.onclick=menuOpen;
 function openEnvironment(){
  if(!open('environment','天色与天气'))return;
  const current=world()?.environmentState?.()??{hour:null,weather:'auto'};
  drawer.append(el('p','仅调整家园画面，不改变角色时间与生活记录。'));
  const time=select([['auto','跟随现实时间'],['5.5','黎明'],['9','上午'],['12','正午'],['16','下午'],['18','黄昏'],['21','夜晚'],['0','午夜'],['custom','自定义']],v=>{if(v==='custom'){world()?.setEnvironmentPreview({hour:Number(hour.value)});hour.disabled=false}else{world()?.setEnvironmentPreview({hour:v==='auto'?null:Number(v)});hour.disabled=v==='auto';if(v!=='auto')hour.value=v}updateClock()},current.hour===null?'auto':[5.5,9,12,16,18,21,0].includes(current.hour)?String(current.hour):'custom');
  label('天色',time);
  const hour=el('input');hour.type='range';hour.min='0';hour.max='23.75';hour.step='.25';hour.value=current.hour??12;hour.disabled=current.hour===null;
  const clock=el('span','');const updateClock=()=>{const h=Number(hour.value);clock.textContent=time.value==='auto'?'跟随现实时间':String(Math.floor(h)).padStart(2,'0')+':'+String(Math.round(h%1*60)).padStart(2,'0')};updateClock();
  hour.oninput=()=>{time.value='custom';updateClock();world()?.setEnvironmentPreview({hour:Number(hour.value)})};label('自定义时刻',hour);drawer.append(clock);
  label('天气',select([['auto','自然天气'],['clear','晴天'],['cloudy','阴天'],['rain','下雨'],['snow','下雪'],['mist','薄雾']],v=>world()?.setEnvironmentPreview({weather:v}),current.weather));
  const g=grid();g.append(button('晴朗白昼',()=>{world()?.setEnvironmentPreview({hour:12,weather:'clear'});kind='';openEnvironment()}),button('恢复自然环境',()=>{world()?.setEnvironmentPreview({hour:null,weather:'auto'});kind='';openEnvironment()}));
 }
 function cards(){return identity?.list().filter(p=>p.kind==='card')??[]}
 function openInvite(key){if(typeof key==='string'){selected=key;kind=''}if(!open('invite','邀请角色 · 一起生活'))return;inviteButton.setAttribute('aria-expanded','true');
  const options=cards();if(!options.length){drawer.append(el('p','请先在小手机添加角色。'));return}
  selected=options.some(p=>p.key===selected)?selected:options[0].key;
  const role=label('选择角色',select(options.map(p=>[p.key,p.name]),key=>{selected=key;kind='';openInvite()},selected));
  const state=roster()[selected];drawer.append(el('p',state?'已在岛上 · '+(state.kind==='resident'?'共同居住':state.kind==='stay'?'获准停留':'临时来访'):'尚未到访'));
  const g=grid();if(!state){g.append(button('邀请来访',async()=>{await invite(selected);kind='';openInvite()}));return}
  if(state.kind!=='resident'){g.append(button('邀请留宿（12 小时）',async()=>{await invite(selected,'stay',12);kind='';openInvite()}),button('约定暂住时间',async()=>{const value=prompt('约定停留多少小时？（1–720 小时）','72');if(value===null)return;const hours=Number(value);if(!Number.isFinite(hours)||hours<1||hours>720){notice('请输入 1–720 小时');return}await invite(selected,'stay',hours);kind='';openInvite()}),button('申请共同居住',async()=>{if(confirm('确认邀请该角色正式共同居住？'))await invite(selected,'resident');kind='';openInvite()}))}
  g.append(button('结束访问 / 居住',async()=>{if(confirm('确认结束当前居住安排？'))await invite(selected,'leave');kind='';openInvite()}));
  for(const mode of companionModes){g.append(button(mode,async()=>{if(mode==='邀请合照'){await startPhoto(selected);return}
    const r=await party()?.accompany(selected,mode);if(r!==false){notice(mode);close()}}))}
  for(const mode of guestActions.filter(n=>!photoPoses.includes(n)&&!['一起拍照','并肩散步','牵手'].includes(n)))g.append(button(actionLabel(mode),async()=>{if(await party()?.request(selected,mode))close()}));
  const details=el('details');details.append(el('summary','双人动作 · 展开'));const actions=el('div','','beHomeGrid');details.append(actions);drawer.append(details);for(const mode of photoPoses)actions.append(button(actionLabel(mode),async()=>{if(await party()?.request(selected,mode))close()}));
 }
 inviteButton.onclick=openInvite;
 function photoSettings(){if(!photo||capturing)return;if(!open('photo','摄影设置'))return;
  const tabs=el('div','','bePhotoTabs');tabs.setAttribute('role','tablist');drawer.append(tabs);
  for(const [key,title] of (trial?[['pose','动作'],['expression','表情'],['camera','镜头'],['shoot','播放']]:[['pose','姿势'],['expression','表情'],['camera','镜头'],['shoot','拍摄']])){const tab=button(title,()=>{photoTab=key;kind='';photoSettings()});tab.setAttribute('role','tab');tab.setAttribute('aria-selected',String(photoTab===key));tabs.append(tab)}
  photoControls=el('div','','bePhotoPanelBody');photoControls.setAttribute('role','tabpanel');drawer.append(photoControls);
  if(trial){trialSettings();return}
  if(photoTab==='pose'){
  photoControls.append(button('动作试演',enterTrial));
  if(photo.travel){label('取景同伴',select([['','独自取景'],...cards().map(p=>[p.key,p.name+(roster()[p.key]?'':' · 邀请来访')])],async k=>{if(k&&!roster()[k]&&!await invite(k))return;party()?.endCompanion();photo.keys=k?[primary(),k]:[primary()];if(k)party()?.accompany(k,'跟随玩家');updatePhoto();kind='';photoSettings()},photo.keys[1]??''));
   if(photo.keys.length===2)label('同行方式',select([['跟随玩家','跟随'],['并肩行走','并肩'],['牵手散步','牵手']],v=>party()?.accompany(photo.keys[1],v),'跟随玩家'));
   return;}

  label('摄影模式',select([['self','单人自拍'],['pair','双人自拍'],['free','第三人称摄影']],async value=>{if(value==='pair'){const guests=cards().filter(p=>roster()[p.key]);if(!guests.length){notice('请先邀请角色');return}await startPhoto(guests[0].key)}else{world().cancelPair();for(const k of photo.keys)world().actorStop(k,true);photo.keys=[primary()];photo.free=value==='free';photo.pose=photoPoses[0];updatePhoto();kind='';photoSettings()}},photo.keys.length>1?'pair':photo.free?'free':'self'));
  if(photo.keys.length>1)label('合照角色',select(cards().filter(p=>roster()[p.key]).map(p=>[p.key,p.name]),key=>startPhoto(key),photo.keys[1]));
  const poseSelect=label('姿势',select((photo.keys.length>1?photoPoses:soloTrials).map(p=>[p,actionLabel(p)]),async pose=>{if(!await changePose(pose)&&photo)poseSelect.value=photo.pose},photo.pose));
  photoControls.append(button('重新播放当前动作',()=>changePose(photo.pose)));
  label('动作模式',select([['dynamic','动态抓拍'],['freeze','静态定格']],v=>{photo.freeze=v==='freeze';updatePhoto()},photo.freeze?'freeze':'dynamic'));
  }else if(photoTab==='expression'){
  photo.keys.forEach((_,i)=>{label((i?'角色':'玩家')+'表情',select(expressions,v=>{photo.expressions[i]=v;updatePhoto()},photo.expressions[i]));label((i?'角色':'玩家')+'视线',select([['camera','看镜头'],['partner','看对方'],['natural','自然']],v=>{photo.gaze[i]=v;updatePhoto()},photo.gaze[i]))});
  }else if(photoTab==='camera'){
  label('构图',select([['close','近景'],['half','半身'],['full','全身']],v=>{photo.framing=v;photo.height=v==='close'?.86:v==='half'?.72:.54;photo.distance=v==='close'?1.1:v==='half'?1.6:2.8;updatePhoto()},photo.framing));
  range('距离',.8,5,.1,photo.distance,v=>{photo.distance=v;updatePhoto()});range('镜头高度',.3,1.2,.05,photo.height,v=>{photo.height=v;updatePhoto()});
  range('旋转',-3.14,3.14,.05,photo.angle,v=>{photo.angle=v;updatePhoto()});range('俯仰',.05,1.25,.05,photo.elevation,v=>{photo.elevation=v;updatePhoto()});range('焦距',25,75,1,photo.fov,v=>{photo.fov=v;updatePhoto()});range('柔光补光',0,1,.05,photo.fill,v=>{photo.fill=v;updatePhoto()});range('景深（成片）',0,1,.1,photo.depth,v=>{photo.depth=v;updatePhoto()});label('色彩',select([['none','自然'],['warm','暖阳'],['cool','清透']],v=>{photo.filter=v;updatePhoto()},photo.filter));
  }else{
  label('倒计时',select([['0','立即'],['3','3 秒'],['5','5 秒']],v=>photo.delay=+v,String(photo.delay)));
  label('连拍',select([['1','单张'],['3','3 张'],['5','5 张']],v=>photo.count=+v,String(photo.count)));
  photoControls.append(button('拍照诊断',showPhotoDiagnostics));
  }
 }
 function showPhotoDiagnostics(){if(capturing)return;kind='';if(!open('photo-diagnostics','拍照诊断'))return;const rows=photoJournal.history().reverse();if(!rows.length)drawer.append(el('p','暂无拍照记录'));for(const row of rows){drawer.append(el('p',new Date(row.started).toLocaleString()+' · '+(row.interrupted?'上次意外中断':row.ok?'已完成':row.finished?'失败':'进行中')+' · '+(photoStages[row.stage]??row.stage)));for(const e of row.events??[])drawer.append(el('small',new Date(e.at).toLocaleTimeString()+' · '+(photoStages[e.stage]??e.stage)+(e.width?' · '+e.width+'×'+e.height:'')+(e.bytes?' · '+Math.round(e.bytes/1024)+' KB':'')+(e.message?' · '+e.message:'')))}drawer.append(button('复制诊断记录',async()=>{try{await navigator.clipboard.writeText(JSON.stringify(rows,null,2));notice('已复制')}catch{notice('无法复制，请截图诊断记录')}}))}
 function updatePhoto(){if(photo)world()?.photoConfigure({...photo})}
 function trialUpdate(){if(trial)world()?.configureRehearsal({...trial})}
 async function enterTrial(){if(trialBusy||capturing||poseBusy)return;const options=cards();if(!trial){photoTab='pose';trial={...photo,keys:undefined,travel:false,pose:'肩并肩比耶',speed:1,loop:true,paused:false,spacing:1,heading:photo.angle,seek:0,expressions:['happy','happy'],gaze:['camera','camera'],partner:photo.keys[1]??options[0]?.key??'',count:options.length?2:1};}
   const token=++trialToken;trialBusy=true;capture.disabled=true;travelButton.disabled=true;chooseView('overview');stage.classList.remove('bePhotoTravel');try{const looks=[look?.()??identity?.resolve(primary())?.look];if(trial.count===2)looks.push(identity.resolve(trial.partner,primary()).look);if(!await world().startRehearsal({...trial},looks,asset?.()))return;if(token!==trialToken)return;notice('试演模型已就绪 · 不计入真实互动');kind='';photoSettings()}catch(e){notice(e.message);if(token===trialToken)exitTrial()}finally{if(token===trialToken)trialBusy=false}}
 function exitTrial(){trialToken++;trialBusy=false;trial=null;world()?.endRehearsal();capture.disabled=false;travelButton.disabled=false;if(photo){photoTab='pose';chooseView(photo.travel?'third':'overview');stage.classList.toggle('bePhotoTravel',!!photo.travel);updatePhoto()}kind='';if(photo)photoSettings()}
 function trialSettings(){const r=trial;photoControls.append(el('p','独立试演 · 不影响角色本人、认知或关系'),button('结束试演',exitTrial));
   if(photoTab==='pose'){label('试演人数',select([['1','单人'],...(cards().length?[['2','双人']]:[])],async v=>{r.count=+v;r.pose='肩并肩比耶';await enterTrial()},String(r.count)));
   if(r.count===2)label('试演外观',select(cards().map(p=>[p.key,p.name]),async v=>{r.partner=v;await enterTrial()},r.partner));
   label('动作',select((r.count===2?pairTrials:soloTrials).map(p=>[p,actionLabel(p)]),v=>{r.pose=v;const motion=pairSpec(v)?.motion;if(['hug','rear-hug'].includes(motion)){const angle=r.heading+(motion==='hug'?Math.PI*.43:Math.PI+.55);r.angle=Math.atan2(Math.sin(angle),Math.cos(angle));r.depth=0}trialUpdate()},r.pose));
   range('站位间距',.75,1.5,.05,r.spacing,v=>{r.spacing=v;trialUpdate()});range('人物朝向',-3.14,3.14,.05,r.heading,v=>{r.heading=v;trialUpdate()});return}
   if(photoTab==='shoot'){label('播放',select([['play','播放'],['pause','暂停 / 定格']],v=>{r.paused=v==='pause';trialUpdate()},r.paused?'pause':'play'));
   label('循环',select([['yes','循环'],['no','单次']],v=>{r.loop=v==='yes';trialUpdate()},r.loop?'yes':'no'));
   range('速度',.1,2,.1,r.speed,v=>{r.speed=v;trialUpdate()});range('时间定位',0,4.8,.05,r.seek,v=>{r.seek=v;r.paused=true;trialUpdate()});
   return}
   if(photoTab==='camera'){   range('镜头旋转',-3.14,3.14,.05,r.angle,v=>{r.angle=v;trialUpdate()});range('镜头俯仰',.05,1.25,.05,r.elevation,v=>{r.elevation=v;trialUpdate()});range('镜头距离',.8,5,.1,r.distance,v=>{r.distance=v;trialUpdate()});range('镜头高度',.2,1.2,.05,r.height,v=>{r.height=v;trialUpdate()});range('焦距',25,75,1,r.fov,v=>{r.fov=v;trialUpdate()});return}
   for(let i=0;i<r.count;i++)label((i?'角色':'玩家')+'表情',select(expressions,v=>{r.expressions[i]=v;trialUpdate()},r.expressions[i]));
 }
 async function toggleTravel(){if(!photo||trial||capturing)return;poseRequest++;poseBusy=false;capture.disabled=false;poseSession=null;world().cancelPair();for(const k of photo.keys)world().actorStop(k,true);photo.travel=!photo.travel;stage.classList.toggle('bePhotoTravel',photo.travel);travelButton.textContent=photo.travel?'定拍':'取景';if(photo.travel){chooseView('third');world().releasePhotoMovement();updatePhoto();close();if(photo.keys.length===2)party()?.accompany(photo.keys[1],'跟随玩家')}else{party()?.endCompanion();chooseView('overview');const p=world().actorSnapshot(primary());photo.angle=p.yaw;updatePhoto();if(photo.keys.length===2)await changePose(photo.pose)}updatePhoto();close()}

 async function changePose(name){
  if(!photo||trial||photo.travel||poseBusy)return false;const cfg=photo,w=world(),token=++poseRequest;
  if(cfg.keys.length!==2){cfg.pose=name;updatePhoto();return true}
  const role=identity.resolve(cfg.keys[1],cfg.keys[0]),decision=willingness(role,'visit',name);if(!decision.accept){notice(role.name+'：'+decision.reason);return false}
  poseBusy=true;capture.disabled=true;poseSession=null;try{
   w.cancelPair();for(const k of cfg.keys)w.actorStop(k,true);
   {
    let ok=false;for(let attempt=0;attempt<2&&!ok;attempt++){const plan=w.preparePair(cfg.keys,name,{hold:true,freeze:cfg.freeze});if(!plan)break;notice('正在调整双方站位…');for(let i=0;i<120&&token===poseRequest&&!signal.aborted;i++){if(cfg.keys.every(k=>!w.actorSnapshot(k)?.moving))break;await sleep(250)}if(token!==poseRequest||photo!==cfg||signal.aborted)return false;ok=w.beginPair(plan);if(ok&&['hug','rear-hug'].includes(plan.spec.motion)){const angle=plan.yaw+(plan.spec.motion==='hug'?Math.PI*.43:.55);cfg.angle=Math.atan2(Math.sin(angle),Math.cos(angle));cfg.depth=0}}if(!ok){notice(pairError(w.pairFailure()));return false}
   }
   if(token!==poseRequest||photo!==cfg)return false;
   cfg.pose=name;updatePhoto();poseSession={id:'photo-'+Date.now(),started:Date.now(),recorded:false};return true;
  }finally{if(token===poseRequest){poseBusy=false;capture.disabled=false}}
 }
 async function startPhoto(key){if(!world()||trial||capturing||poseBusy)return;const reopenSettings=kind==='photo';const p=world().actorSnapshot(primary());if(!p?.ready){notice(pairError('model'));return}
  if(key){const g=world().actorSnapshot(key);if(!g?.ready){notice(pairError('model'));return}const role=identity.resolve(key,primary()),decision=willingness(role,'visit','一起拍照');if(!decision.accept){notice(role.name+'：'+decision.reason);return}party()?.endCompanion();party()?.cancelMeeting()}
  if(signal.aborted)return;if(!photo)previousView=viewMode();else world().photoConfigure(null);close();closePanels();world().actorStop(primary(),true);chooseView('overview');
  photo={keys:key?[primary(),key]:[primary()],pose:photoPoses[0],expressions:['happy','happy'],gaze:['camera','camera'],freeze:false,distance:2,height:.66,angle:p.yaw,elevation:.14,fov:46,fill:0,depth:0,framing:'full',filter:'none',delay:0,count:1};
  stage.classList.add('beIslandPhotoMode');photoBar.hidden=false;updatePhoto();travelButton.textContent='取景';stage.classList.remove('bePhotoTravel');if(key)await changePose(photoPoses[0]);if(reopenSettings)photoSettings();
 }
 function exitPhoto(){if(!photo||capturing)return;if(trial){trialToken++;trial=null;trialBusy=false;world()?.endRehearsal()}travelButton.disabled=false;party()?.endCompanion();stage.classList.remove('bePhotoTravel');poseRequest++;poseBusy=false;poseSession=null;capture.disabled=false;close();for(const k of photo.keys)world()?.actorStop(k,true);world()?.photoConfigure(null);photo=null;stage.classList.remove('beIslandPhotoMode');photoBar.hidden=true;chooseView(previousView)}
 const capture=photoBar.querySelector('[data-photo-capture]'),exit=photoBar.querySelector('[data-photo-exit]');
 const settingsPhoto=button('设置',photoSettings);settingsPhoto.title='摄影设置';settingsPhoto.setAttribute('aria-label','摄影设置');const albumButton=button('相册',album);exit.textContent='退出';exit.setAttribute('aria-label','退出摄影');const travelButton=button('取景',toggleTravel);travelButton.title='自由取景 / 固定拍摄';photoBar.replaceChildren(exit,travelButton,settingsPhoto,albumButton,capture);photoBar.setAttribute('role','toolbar');photoBar.setAttribute('aria-label','摄影操作');
 exit.onclick=exitPhoto;
 capture.onclick=async()=>{if(!photo||trial||capturing||poseBusy)return;if(pendingPhoto){await retryPhoto();return}if(photo.keys.length===2&&!photo.travel){const decision=willingness(identity.resolve(photo.keys[1],photo.keys[0]),'visit',photo.pose);if(!decision.accept){notice(decision.reason);return}const p=world().pairProgress();if(!poseSession||(p?.status!=='active'||p.contactFrames<6)){notice(p?.status==='failed'?pairError(p.reason):'请等待双人动作校准完成');return}}capturing=true;capture.disabled=true;const config=photo;let failed=false;close();stage.classList.add('bePhotoCapturing');photoJournal.start({index:1,count:config.count});try{
  for(let i=config.delay;i>0;i--){capture.textContent=i+' 秒';await sleep(1000);if(photo!==config||signal.aborted){photoJournal.finish(false,{message:'拍摄中止'});return}}
  for(let i=0;i<config.count&&photo===config&&!signal.aborted;i++){capture.textContent='拍摄中…';if(i)photoJournal.start({index:i+1,count:config.count});const blob=await world().capturePhoto();pendingPhoto={owner:primary(),blob,pose:config.pose,id:crypto.randomUUID()};await savePhoto(pendingPhoto.owner,pendingPhoto.blob,pendingPhoto.pose,pendingPhoto.id);pendingPhoto=null;photoJournal.finish(true);if(i+1<config.count)await sleep(350)}if(config.keys.length===2&&!config.travel&&poseSession&&!poseSession.recorded){const event=completedEvent({id:poseSession.id,action:config.pose,participants:config.keys,location:world().actorSnapshot(config.keys[0]).at,started:poseSession.started,ended:Date.now(),result:'completed'});if(event){poseSession.recorded=true;void identity.recordShared(event).catch(e=>console.warn('照片事件记录失败',e.message))}}capture.textContent='已保存'
 }catch(e){failed=true;photoJournal.finish(false,{message:String(e.message).slice(0,160)});notice(pendingPhoto?'图片已生成，保存失败，点「重试保存」再次保存：'+e.message:'拍摄失败：'+e.message)}finally{stage.classList.remove('bePhotoCapturing');capturing=false;capture.textContent=pendingPhoto?'重试保存':'拍照';capture.disabled=false;if(photo===config&&!signal.aborted){if(!config.travel)await toggleTravel();else{world().releasePhotoMovement();close()}if(!failed)notice('照片已保存，已恢复自由取景，可继续移动')}}};
 async function retryPhoto(){if(capturing||!pendingPhoto)return;capturing=true;capture.disabled=true;photoJournal.start({retry:true});try{await savePhoto(pendingPhoto.owner,pendingPhoto.blob,pendingPhoto.pose,pendingPhoto.id);pendingPhoto=null;photoJournal.finish(true);notice('照片已保存')}catch(e){photoJournal.finish(false,{message:String(e.message).slice(0,160)});notice('保存失败，照片仍保留：'+e.message)}finally{capturing=false;capture.disabled=false;capture.textContent=pendingPhoto?'重试保存':'拍照'}}
 async function album(offset=0){if(capturing)return;albumOffset=offset;if(!open('album','家园相册'))return;const photos=await listPhotos(primary(),{offset,limit:4});if(kind!=='album')return;if(pendingPhoto){drawer.append(el('p','有一张尚未保存的照片'),button('重试保存',retryPhoto),button('保存到系统相册',()=>downloadPhoto(pendingPhoto.blob)))}drawer.append(button('拍照诊断',showPhotoDiagnostics));if(!photos.length)drawer.append(el('p','暂无更多照片'));
  for(const p of photos){const img=el('img','','beHomePhotoPreview');img.loading='lazy';img.decoding='async';if(p.thumb){const url=URL.createObjectURL(p.thumb);urls.push(url);img.src=url}else{img.hidden=true}img.alt=actionLabel(p.pose);drawer.append(img,el('small',new Date(p.at).toLocaleString()+' · '+actionLabel(p.pose)));const g=grid();g.append(button('保存图片',()=>downloadPhoto(p.blob)),button('删除',async()=>{if(confirm('删除这张照片？')){await deletePhoto(p.id);kind='';await album(albumOffset)}}));
   if(identity?.sharePhoto&&cards().length){const target=select(cards().map(p=>[p.key,p.name]),()=>{});drawer.append(target,button('发到聊天',async()=>{if(!confirm('将这张照片发送给所选角色？'))return;await identity.sharePhoto(target.value,await chatPhoto(p.blob));notice('已发送到聊天')}))}
  }
  const pages=grid();if(offset)pages.append(button('上一页',()=>{kind='';return album(Math.max(0,offset-4))}));if(photos.length===4)pages.append(button('下一页',()=>{kind='';return album(offset+4)}));
 }
 signal.addEventListener('abort',()=>{clean();world()?.photoConfigure(null)},{once:true});
 function offer(key,name,respond){const panel=el('div','','beHomeDrawer');panel.append(el('p',identity.resolve(key).name+' 想邀请你：'+actionLabel(name)),button('接受',()=>{panel.remove();respond(true)}),button('婉拒',()=>{panel.remove();respond(false)}));stage.append(panel);setTimeout(()=>{if(panel.isConnected){panel.remove();respond(false)}},20000)}
 return {close,openPhoto:startPhoto,openInvite,offer};
}
