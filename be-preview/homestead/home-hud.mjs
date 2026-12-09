import {pairError} from './pair-errors.mjs';
import {completedEvent} from './household.mjs?v=4';
import {companionModes} from './companion.mjs';
import {photoPoses,expressions} from './photo-poses.mjs?v=2';
import {savePhoto,listPhotos,deletePhoto,downloadPhoto,chatPhoto,filteredPhoto} from './photo-album.mjs';
import {willingness,guestActions} from './household.mjs?v=4';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function installHomeHUD({stage,identity,primary,world,party,roster,invite,notice,closePanels,viewMode,chooseView,settings,orientation,reset,decorate,locator,photoBar,signal}){
 const nav=stage.querySelector('nav > div'),view=stage.querySelector('[data-island-view-switch]');
 const menu=el('button','更多 ···'),inviteButton=el('button','邀请角色'),restore=el('button','显示界面','beHomeRestore');
 for(const b of [menu,inviteButton,restore])b.type='button';
 const drawer=el('section','','beHomeDrawer');drawer.hidden=true;restore.hidden=true;stage.append(drawer,restore);
 // Move the existing controls rather than duplicate them; existing handlers are preserved.
 nav.replaceChildren(view,inviteButton,menu);inviteButton.hidden=!identity;
 let poseRequest=0,poseBusy=false,poseSession=null,photoTab='pose',photoControls=null;let kind='',selected=null,photo=null,previousView='third',capturing=false,urls=[];
 function clean(){for(const url of urls)URL.revokeObjectURL(url);urls=[]}
 function close(){photoControls=null;clean();drawer.hidden=true;drawer.replaceChildren();delete stage.dataset.homeDrawer;kind='';menu.setAttribute('aria-expanded','false');inviteButton.setAttribute('aria-expanded','false')}
 function open(name,title){if(kind===name&&!drawer.hidden){close();return false}close();if(name!=='photo'&&!(name==='album'&&photo))closePanels();kind=name;drawer.hidden=false;stage.dataset.homeDrawer=name;const row=el('div','','beHomeGrid');row.append(el('strong',title),button('收起',close));drawer.append(row);return true}
 function button(text,fn){const b=el('button',text);b.type='button';b.onclick=async()=>{try{await fn()}catch(e){notice(e.message)}};return b}
 function grid(){const g=el('div','','beHomeGrid');drawer.append(g);return g}
 function select(options,change,value){const s=el('select');for(const [key,name] of options)s.add(new Option(name,key));if(value!==undefined)s.value=value;s.onchange=async()=>{try{await change(s.value)}catch(e){notice(e.message)}};return s}
 function label(name,control){const l=el('label',name);l.append(control);(kind==='photo'&&photoControls?photoControls:drawer).append(l);return control}
 function range(name,min,max,step,value,change){const r=el('input');r.type='range';r.min=min;r.max=max;r.step=step;r.value=value;r.oninput=()=>change(+r.value);label(name,r);}
 function menuOpen(){if(!open('menu','家园操作'))return;menu.setAttribute('aria-expanded','true');const g=grid();
  g.append(settings,orientation,reset,decorate);g.append(button('定位自己',()=>{close();locator.querySelector('[data-locate-self]').click()}),button('定位角色',()=>{close();openInvite()}),button('摄影',()=>startPhoto()),button('家园相册',album),button('沉浸模式',()=>{close();stage.classList.add('beHomeImmersive');restore.hidden=false}));
  // Existing buttons are in the drawer and close it after use.
  
 }
 drawer.addEventListener('click',e=>{if([settings,orientation,reset,decorate].includes(e.target.closest('button')))close()},{signal});
 restore.onclick=()=>{stage.classList.remove('beHomeImmersive');restore.hidden=true};
 menu.onclick=menuOpen;
 function cards(){return identity?.list().filter(p=>p.kind==='card')??[]}
 function openInvite(key){if(typeof key==='string'){selected=key;kind=''}if(!open('invite','邀请角色 · 一起生活'))return;inviteButton.setAttribute('aria-expanded','true');
  const options=cards();if(!options.length){drawer.append(el('p','请先在小手机添加角色。'));return}
  selected=options.some(p=>p.key===selected)?selected:options[0].key;
  const role=label('选择角色',select(options.map(p=>[p.key,p.name]),key=>{selected=key;kind='';openInvite()},selected));
  const state=roster()[selected];drawer.append(el('p',state?'已在岛上 · '+(state.kind==='resident'?'共同居住':'来访'):'尚未到访'));
  const g=grid();if(!state){g.append(button('邀请来访',async()=>{await invite(selected);kind='';openInvite()}));return}
  for(const mode of companionModes){g.append(button(mode,async()=>{if(mode==='邀请合照'){await startPhoto(selected);return}
    const r=await party()?.accompany(selected,mode);if(r!==false){notice(mode);close()}}))}
  for(const mode of guestActions.filter(n=>!photoPoses.includes(n)&&!['一起拍照','并肩散步','牵手'].includes(n)))g.append(button(mode,async()=>{if(await party()?.request(selected,mode))close()}));
  const details=el('details');details.append(el('summary','双人动作 · 展开'));const actions=el('div','','beHomeGrid');details.append(actions);drawer.append(details);for(const mode of photoPoses)actions.append(button(mode,async()=>{if(await party()?.request(selected,mode))close()}));
  g.append(button('定位到角色',()=>{close();chooseView('overview');world()?.locateActor(selected)}));
 }
 inviteButton.onclick=openInvite;
 function photoSettings(){if(!photo)return;if(!open('photo','摄影设置'))return;
  const tabs=el('div','','bePhotoTabs');tabs.setAttribute('role','tablist');drawer.append(tabs);
  for(const [key,title] of [['pose','姿势'],['expression','表情'],['camera','镜头'],['shoot','拍摄']]){const tab=button(title,()=>{photoTab=key;kind='';photoSettings()});tab.setAttribute('role','tab');tab.setAttribute('aria-selected',String(photoTab===key));tabs.append(tab)}
  photoControls=el('div','','bePhotoPanelBody');photoControls.setAttribute('role','tabpanel');drawer.append(photoControls);
  if(photoTab==='pose'){
  label('摄影模式',select([['self','单人自拍'],['pair','双人自拍'],['free','第三人称摄影']],async value=>{if(value==='pair'){const guests=cards().filter(p=>roster()[p.key]);if(!guests.length){notice('请先邀请角色');return}await startPhoto(guests[0].key)}else{world().cancelPair();for(const k of photo.keys)world().actorStop(k,true);photo.keys=[primary()];photo.free=value==='free';photo.pose=photoPoses[0];updatePhoto();kind='';photoSettings()}},photo.keys.length>1?'pair':photo.free?'free':'self'));
  if(photo.keys.length>1)label('合照角色',select(cards().filter(p=>roster()[p.key]).map(p=>[p.key,p.name]),key=>startPhoto(key),photo.keys[1]));
  const poseSelect=label('姿势',select((photo.keys.length>1?photoPoses:photoPoses.filter(p=>['肩并肩比耶','单手托脸','双手捧脸','开心大笑','一起蹦跳'].includes(p))).map(p=>[p,p]),async pose=>{if(!await changePose(pose)&&photo)poseSelect.value=photo.pose},photo.pose));
  photoControls.append(button('重新播放当前动作',()=>changePose(photo.pose)));
  label('动作模式',select([['dynamic','动态抓拍'],['freeze','静态定格']],v=>{photo.freeze=v==='freeze';updatePhoto()},photo.freeze?'freeze':'dynamic'));
  }else if(photoTab==='expression'){
  photo.keys.forEach((_,i)=>{label((i?'角色':'玩家')+'表情',select(expressions,v=>{photo.expressions[i]=v;updatePhoto()},photo.expressions[i]));label((i?'角色':'玩家')+'视线',select([['camera','看镜头'],['partner','看对方'],['natural','自然']],v=>{photo.gaze[i]=v;updatePhoto()},photo.gaze[i]))});
  }else if(photoTab==='camera'){
  label('构图',select([['close','近景'],['half','半身'],['full','全身']],v=>{photo.framing=v;photo.height=v==='close'?.86:v==='half'?.72:.54;photo.distance=v==='close'?1.1:v==='half'?1.6:2.8;updatePhoto()},photo.framing));
  range('距离',.8,5,.1,photo.distance,v=>{photo.distance=v;updatePhoto()});range('镜头高度',.3,1.2,.05,photo.height,v=>{photo.height=v;updatePhoto()});
  range('旋转',-3.14,3.14,.05,photo.angle,v=>{photo.angle=v;updatePhoto()});range('俯仰',.05,1.25,.05,photo.elevation,v=>{photo.elevation=v;updatePhoto()});range('焦距',25,75,1,photo.fov,v=>{photo.fov=v;updatePhoto()});range('柔光补光',0,1,.05,photo.fill,v=>{photo.fill=v;updatePhoto()});range('景深（成片）',0,1,.1,photo.depth,v=>{photo.depth=v;updatePhoto()});label('色彩',select([['none','自然'],['warm','暖阳'],['cool','清透']],v=>photo.filter=v,photo.filter));
  }else{
  label('倒计时',select([['0','立即'],['3','3 秒'],['5','5 秒']],v=>photo.delay=+v,String(photo.delay)));
  label('连拍',select([['1','单张'],['3','3 张'],['5','5 张']],v=>photo.count=+v,String(photo.count)));
  }
 }
 function updatePhoto(){if(photo)world()?.photoConfigure({...photo})}
 async function changePose(name){
  if(!photo||poseBusy)return false;const cfg=photo,w=world(),token=++poseRequest;
  if(cfg.keys.length!==2){cfg.pose=name;updatePhoto();return true}
  const role=identity.resolve(cfg.keys[1],cfg.keys[0]),decision=willingness(role,'visit',name);if(!decision.accept){notice(role.name+'：'+decision.reason);return false}
  poseBusy=true;capture.disabled=true;poseSession=null;try{
   w.cancelPair();for(const k of cfg.keys)w.actorStop(k,true);
   if(name==='两人一起趴在床上'){
    if(!w.photoBed(cfg.keys)){notice(pairError('bed'));return false}notice('正在前往床位…');
    for(let i=0;i<120&&token===poseRequest&&!signal.aborted;i++){if(cfg.keys.every(k=>w.actorSnapshot(k)?.activity?.phase==='active'))break;await sleep(250)}
    if(!cfg.keys.every(k=>w.actorSnapshot(k)?.activity?.phase==='active')){notice(pairError('path'));return false}
   }else{
    const plan=w.preparePair(cfg.keys,name,{hold:true,freeze:cfg.freeze});if(!plan){notice(pairError(w.pairFailure()));return false}notice('正在调整双方站位…');
    for(let i=0;i<120&&token===poseRequest&&!signal.aborted;i++){if(cfg.keys.every(k=>!w.actorSnapshot(k)?.moving))break;await sleep(250)}
    if(token!==poseRequest||photo!==cfg||signal.aborted)return false;
    if(!w.beginPair(plan)){notice(pairError(w.pairFailure()));return false}
   }
   if(token!==poseRequest||photo!==cfg)return false;
   cfg.pose=name;updatePhoto();poseSession={id:'photo-'+Date.now(),started:Date.now(),recorded:false};return true;
  }finally{if(token===poseRequest){poseBusy=false;capture.disabled=false}}
 }
 async function startPhoto(key){if(!world()||capturing||poseBusy)return;const reopenSettings=kind==='photo';const p=world().actorSnapshot(primary());if(!p?.ready){notice(pairError('model'));return}
  if(key){const g=world().actorSnapshot(key);if(!g?.ready){notice(pairError('model'));return}const role=identity.resolve(key,primary()),decision=willingness(role,'visit','一起拍照');if(!decision.accept){notice(role.name+'：'+decision.reason);return}party()?.endCompanion();party()?.cancelMeeting()}
  if(signal.aborted)return;if(!photo)previousView=viewMode();else world().photoConfigure(null);close();closePanels();world().actorStop(primary(),true);chooseView('overview');
  photo={keys:key?[primary(),key]:[primary()],pose:photoPoses[0],expressions:['happy','happy'],gaze:['camera','camera'],freeze:false,distance:2,height:.66,angle:p.yaw,elevation:.14,fov:46,fill:0,depth:0,framing:'full',filter:'none',delay:0,count:1};
  stage.classList.add('beIslandPhotoMode');photoBar.hidden=false;updatePhoto();if(key)await changePose(photoPoses[0]);if(reopenSettings)photoSettings();
 }
 function exitPhoto(){if(!photo)return;poseRequest++;poseBusy=false;poseSession=null;capture.disabled=false;close();for(const k of photo.keys)world()?.actorStop(k);world()?.photoConfigure(null);photo=null;stage.classList.remove('beIslandPhotoMode');photoBar.hidden=true;chooseView(previousView)}
 const capture=photoBar.querySelector('[data-photo-capture]'),exit=photoBar.querySelector('[data-photo-exit]');
 const settingsPhoto=button('设置',photoSettings);settingsPhoto.title='摄影设置';settingsPhoto.setAttribute('aria-label','摄影设置');const albumButton=button('相册',album);exit.textContent='退出';exit.setAttribute('aria-label','退出摄影');photoBar.replaceChildren(exit,settingsPhoto,albumButton,capture);photoBar.setAttribute('role','toolbar');photoBar.setAttribute('aria-label','摄影操作');
 exit.onclick=exitPhoto;
 capture.onclick=async()=>{if(!photo||capturing||poseBusy)return;if(photo.keys.length===2){const decision=willingness(identity.resolve(photo.keys[1],photo.keys[0]),'visit',photo.pose);if(!decision.accept){notice(decision.reason);return}const p=world().pairProgress();if(!poseSession||photo.pose!=='两人一起趴在床上'&&(p?.status!=='active'||p.contactFrames<6)){notice(p?.status==='failed'?pairError(p.reason):'请等待双人动作校准完成');return}}capturing=true;capture.disabled=true;const config=photo;close();stage.classList.add('bePhotoCapturing');try{
  for(let i=config.delay;i>0;i--){capture.textContent=i+' 秒';await sleep(1000);if(photo!==config||signal.aborted)return}
  for(let i=0;i<config.count&&photo===config&&!signal.aborted;i++){capture.textContent='拍摄中…';const blob=await filteredPhoto(await world().capturePhoto(),config.filter);await savePhoto(primary(),blob,config.pose);if(i+1<config.count)await sleep(350)}if(config.keys.length===2&&poseSession&&!poseSession.recorded){const event=completedEvent({id:poseSession.id,action:config.pose,participants:config.keys,location:world().actorSnapshot(config.keys[0]).at,started:poseSession.started,ended:Date.now(),result:'completed'});if(event){poseSession.recorded=true;await identity.recordShared(event)}}capture.textContent='已保存';await sleep(600)
 }catch(e){notice('拍摄失败：'+e.message)}finally{stage.classList.remove('bePhotoCapturing');capturing=false;capture.textContent='拍照';capture.disabled=false}};
 async function album(){if(!open('album','家园相册'))return;const photos=await listPhotos(primary());if(kind!=='album')return;if(!photos.length)drawer.append(el('p','还没有照片'));
  for(const p of photos){const url=URL.createObjectURL(p.blob);urls.push(url);const img=el('img','','beHomePhotoPreview');img.src=url;img.alt=p.pose;drawer.append(img,el('small',new Date(p.at).toLocaleString()+' · '+p.pose));const g=grid();g.append(button('保存图片',()=>downloadPhoto(p.blob)),button('删除',async()=>{if(confirm('删除这张照片？')){await deletePhoto(p.id);kind='';await album()}}));
   if(identity?.sharePhoto&&cards().length){const target=select(cards().map(p=>[p.key,p.name]),()=>{});drawer.append(target,button('发到聊天',async()=>{if(!confirm('将这张照片发送给所选角色？'))return;await identity.sharePhoto(target.value,await chatPhoto(p.blob));notice('已发送到聊天')}))}
  }
 }
 signal.addEventListener('abort',()=>{clean();world()?.photoConfigure(null)},{once:true});
 function offer(key,name,respond){const panel=el('div','','beHomeDrawer');panel.append(el('p',identity.resolve(key).name+' 想邀请你：'+name),button('接受',()=>{panel.remove();respond(true)}),button('婉拒',()=>{panel.remove();respond(false)}));stage.append(panel);setTimeout(()=>{if(panel.isConnected){panel.remove();respond(false)}},20000)}
 return {close,openPhoto:startPhoto,openInvite,offer};
}
