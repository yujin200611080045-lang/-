import {islandBadges,rewardNotice} from './island-rewards.mjs?v=1';
import {wallet} from './gold.mjs?v=2';
import {strollTarget} from './residential-route.mjs?v=1';
import {inspectionPresets,inspectionState,inspectionEstateAt} from './house-inspection.mjs?v=13';
import {placementReport} from './build-site.mjs?v=8';
import {markHome} from './startup-diagnostics.mjs?v=3';
import {createLiveSample} from './live-performance-sample.mjs?v=1';
import {showIslandAtlas} from './island-atlas.mjs?v=3';
import {poseChanged} from './power-policy.mjs?v=1';
import {actionLabel} from './pair-catalog.mjs?v=5';
import {installHomeHUD} from './home-hud.mjs?v=22';
import {replayAnimalPositions,writeAnimalPositions} from './animal-position-journal.mjs?v=1';
import {attachIslandOrientation,localPoint,requestIslandMotion} from './island-orientation.mjs?v=3';
import {readActorPose} from './avatar-navigation.mjs';
import {readHousehold,invite,leave,guestActions,planFromChat,enteredHousehold,residenceEvent} from './household.mjs?v=8';
import {createPartyRuntime} from './party-runtime.mjs?v=22';
import {useAnimal,species} from './animals-state.mjs?v=36';
import {prepareMeal,eatMeal} from './life-food.mjs?v=2';
import {lifeContext,activityPlan} from '../role-life.mjs?v=3';
import {normalizeLook} from '../avatar-look.mjs';
import {readAmbience,soundChannels} from './ambience.mjs?v=4';
import {planReforest} from './harvest.mjs?v=14';
import {upgradeOfficialPresets,restoreHouseUpgrade} from './preset-upgrade.mjs?v=15';
import {mountIsland} from './scene.mjs?v=190';
import {avatarDiagnostic} from './avatar-diagnostic-policy.mjs?v=1';
import {restoreMochi} from './mochi-device.mjs?v=8';
import {attachOutdoor} from './outdoor-ui.mjs?v=18';
import {readIsland,clearPlacedIsland} from './state.mjs?v=46';
import {planEstateDoor} from './tingyu-estate-lifecycle.mjs?v=3';
import {primaryIslandHome as prepareIslandHome,swapIsland,enterExpandedIsland,originalMap,legacyMap,expandedMap} from './island-migration.mjs?v=9';
import {planTerrainEdit,undoTerrainEdit} from './terrain-construction.mjs?v=3';
import {readWalkSettings,walkDefaults,walkSliders} from './walk-settings.mjs?v=2';
import {startHarvestUI} from './harvest-ui.mjs?v=18';
import {createFurnitureApp} from './furniture-app.mjs?v=32';
import {reconcileFurniture} from './furniture-state.mjs?v=42';
import {announce,createBuildingApp} from './build-app.mjs?v=118';
import {attachBuildingInteractions} from './build-interactions.mjs?v=17';

// Only retain the user-selected File reference in the current phone tab.
// The island releases parsed geometry on exit; the separate device vault is optional.
let sessionMochiFile=null;

export async function startHomestead(stage,{home,save,mealGold=()=>0,signal,onSharedFurniture=null,onMealPrepared=null,restart=()=>location.reload(),identity=null,entryPoint=null,returnToAtlas=()=>{},openInspection=null,exitInspection=returnToAtlas,diagnosticMode='',recoveryMode=false}){
 if(signal.aborted)return;
 const avatarTest=avatarDiagnostic(diagnosticMode);
 const inspecting=diagnosticMode==='house-inspection';
 const diagnostic=Boolean(diagnosticMode),journal=diagnostic?{getItem:key=>inspecting?null:localStorage.getItem(key),setItem:()=>{}}:localStorage;
 if(!diagnostic)try{localStorage.removeItem('be-home-startup-v1')}catch{}
 markHome('app-start');
 const dialog=stage.querySelector('dialog'),form=dialog.querySelector('form');
 const settings=stage.querySelector('[data-island-settings]');
 const reset=stage.querySelector('[data-island-reset]');
 const view=stage.querySelector('[data-island-view-switch]');
 const joystick=stage.querySelector('[data-island-walk]');
 const status=stage.querySelector('[data-island-status]');
 const decorate=stage.querySelector('[data-island-decorate]');
 const canvas=stage.querySelector('canvas');
 const fields=form.elements,formStatus=form.querySelector('[role="status"]');
 const defaultQuality=matchMedia('(pointer:coarse)').matches||navigator.hardwareConcurrency<=4?'low':'medium';
 markHome('prepare-save');const migrationResult=prepareIslandHome(home,defaultQuality);markHome('prepare-save-done');
 if(migrationResult.needsSave){
  status.textContent='正在保存岛屿与物品…';
  try{await save(migrationResult.home)}catch(error){status.textContent='岛屿存档未更新：'+error.message;stage.removeAttribute('aria-busy');return}
  if(signal.aborted)return;
 }
 home=migrationResult.home;
 markHome('read-island');
 let sharedOpen=false;
 let island=readIsland(home,defaultQuality),world,party,harvest,building,interactions,outdoor,furniture,saving=false,firstPerson=false,viewMode='overview';
 if(inspecting)island=inspectionState(island,null);
 const primaryKey=identity?.list()[0]?.key??'primary';
 const poseKey='be-home-pose-v1:'+primaryKey+':'+island.seed+':'+(island.map??'legacy');
 // Position-only exit journal: never overwrite changes made to an animal
 // since the saved island snapshot (e.g. deletion, relocation, or purchase).
 try{const cached=JSON.parse(journal.getItem(poseKey+':animals')||'null');if(cached){const rows=replayAnimalPositions(island.outdoor.animals,cached);island={...island,outdoor:{...island.outdoor,animals:rows}}}}catch{}
 const rawHousehold=home?.island?.household;
 const entry=enteredHousehold(rawHousehold);island={...island,household:entry.household};
 try{const cached=JSON.parse(journal.getItem(poseKey+':residents')||'{}');for(const [k,m] of Object.entries(island.household.members))if(cached[k]?.kind===m.kind&&cached[k]?.joined===m.joined&&cached[k]?.updated>=m.updated)island.household.members[k]={...m,position:cached[k].position,activity:cached[k].activity,updated:cached[k].updated}}catch{}
 const eventKey='be-home-residence-events:'+primaryKey+':'+island.seed+(island.map===expandedMap?':'+expandedMap:'');
 let pendingResidence=[];try{pendingResidence=JSON.parse(journal.getItem(eventKey)||'[]')}catch{}
 const remembered=island.characterPositions?.[primaryKey];if(remembered&&readActorPose(remembered.at))island={...island,characterPosition:remembered.at,characterPositionAt:remembered.savedAt};
 else if(island.characterIdentity&&island.characterIdentity!==primaryKey)island={...island,characterPosition:null,characterPositionAt:0};
 try{const cached=JSON.parse(journal.getItem(poseKey)||'null');if(cached?.at&&cached.savedAt>(island.characterPositionAt??0)&&readActorPose(cached.at))island={...island,characterPosition:cached.at,characterPositionAt:cached.savedAt}}catch{}
 // Older saves defaulted to disabled, even when a model was already imported.
 if(!island.playerControlVersion)island={...island,characterEnabled:true,characterIdentity:primaryKey,playerControlVersion:1};
 const displayPanel=document.createElement('fieldset');displayPanel.className='beIslandChoices';
 displayPanel.innerHTML='<legend>屏幕方向</legend><div><label><input type="radio" name="orientationPreference" value="auto">自动</label><label><input type="radio" name="orientationPreference" value="portrait">固定竖屏</label><label><input type="radio" name="orientationPreference" value="landscape">固定横屏</label></div>';
 form.querySelector('[data-island-quality]').before(displayPanel);
 const motionButton=document.createElement('button');motionButton.type='button';motionButton.textContent='启用自动转屏感应';motionButton.hidden=typeof window.DeviceOrientationEvent?.requestPermission!=='function';displayPanel.append(motionButton);
 const orientation=attachIslandOrientation(stage,signal,{onChange:value=>{fields.orientationPreference.value=value},onMotion:()=>{motionButton.hidden=true}});
 motionButton.onclick=async()=>{const result=await requestIslandMotion(true);if(result==='granted'||result==='available'){motionButton.textContent='已开启方向感应';motionButton.disabled=true}else{motionButton.textContent='未授权方向感应 · 点击重试';formStatus.textContent='允许运动与方向访问后可自动转屏，或选择固定方向。'}};
 fields.orientationPreference.value=orientation.get();
 const avatarBanner=document.createElement('div');avatarBanner.className='beIslandLocate';avatarBanner.innerHTML='<p data-avatar-notice role="status" hidden></p>';stage.append(avatarBanner);
 const avatarNotice=avatarBanner.querySelector('[data-avatar-notice]');
 function avatarMessage(value){avatarNotice.textContent=value;avatarNotice.hidden=!value}
 const runButton=document.createElement('button');runButton.type='button';runButton.className='beIslandRun';runButton.textContent='步行 · 切换';runButton.hidden=true;runButton.setAttribute('aria-pressed','false');
 let paceIndex=0;runButton.onclick=()=>{paceIndex=(paceIndex+1)%3;runButton.setAttribute('aria-pressed',String(paceIndex!==0));runButton.textContent=['步行 · 切换','慢走 · 切换','跑步 · 切换'][paceIndex];world?.setRunning(['walk','slow','run'][paceIndex]);canvas.focus({preventScroll:true})};
 const soundPanel=document.createElement('details');soundPanel.innerHTML='<summary>环境音</summary><label><input type="checkbox" name="ambienceEnabled"> 开启自然声音</label>'+Object.entries(soundChannels).map(([key,label])=>'<label>'+label+'<input type="range" min="0" max="1" step=".01" name="sound_'+key+'"></label>').join('');
 formStatus.before(soundPanel);
 function loadSound(value){const clean=readAmbience(value);fields.ambienceEnabled.checked=clean.enabled;for(const key of Object.keys(soundChannels))fields['sound_'+key].value=clean.volumes[key]}
 function readSound(){return readAmbience({enabled:fields.ambienceEnabled.checked,volumes:Object.fromEntries(Object.keys(soundChannels).map(key=>[key,Number(fields['sound_'+key].value)]))})}
 loadSound(island.ambience);soundPanel.oninput=()=>world?.setAmbience(readSound());
 const walkPanel=document.createElement('details');
 walkPanel.className='beWalkSettings';
 walkPanel.innerHTML='<summary>第一人称</summary><fieldset>'+
  walkSliders.map(([key,label,min,max,step])=>'<label><span>'+label+' <output data-walk-output="'+key+'"></output></span>'+
   '<input type="range" name="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'"></label>').join('')+
  '<label class="beIslandHaptics"><input type="checkbox" name="bob">轻微行走晃动</label>'+
  '<button type="button" data-walk-defaults>恢复第一人称默认设置</button></fieldset>';
 formStatus.before(walkPanel);
 const householdPanel=document.createElement('details');householdPanel.innerHTML='<summary>共同生活 · 岛上角色</summary><div data-household-list></div><label>邀请角色 <select data-household-invite></select></label><button type="button" data-visit>邀请临时来访</button><button type="button" data-stay>邀请留宿（12 小时）</button><button type="button" data-live>申请共同居住</button><label><input type="checkbox" data-supplies> 允许角色使用岛上已有食材和种子</label><button type="button" data-import-plan>从该角色近期聊天提取待执行安排</button><div data-household-plans></div><p data-household-status role="status"></p><p>邀请依据角色当前状态本地判断；不修改聊天中的关系。点击岛上角色进行互动。最多三位访客／居民。</p>';
 if(identity)formStatus.before(householdPanel);
 for(const b of householdPanel.querySelectorAll('[data-visit],[data-stay],[data-live]'))b.hidden=true;
 let householdDraft=readHousehold(island.household),interactionKey=null;
 const rosterList=householdPanel.querySelector('[data-household-list]'),inviteSelect=householdPanel.querySelector('[data-household-invite]'),householdStatus=householdPanel.querySelector('[data-household-status]'),supplies=householdPanel.querySelector('[data-supplies]');
 function renderHousehold(){
  if(!identity)return;const selected=inviteSelect.value;inviteSelect.replaceChildren();for(const item of identity.list().filter(p=>p.kind==='card'))inviteSelect.add(new Option(item.name,item.key));if(selected)inviteSelect.value=selected;
  rosterList.replaceChildren();supplies.checked=householdDraft.useSupplies;
  for(const [key,member] of Object.entries(householdDraft.members)){const role=identity.resolve(key);if(role.key!==key)continue;const block=document.createElement('section'),title=document.createElement('p');title.textContent=role.name+' · '+(member.kind==='resident'?'共同居住':member.kind==='stay'?'获准停留至 '+new Date(member.until).toLocaleString():'临时来访');block.append(title);
   for(const [field,label,options] of [['bed','常用床位',island.furniture.items.filter(f=>f.placement&&['single-bed','double-bed'].includes(f.modelId)).map(f=>[f.id,(f.modelId==='single-bed'?'单人床':'双人床')+' · '+f.id.slice(-8)])],['room','常用住宅',island.buildings.map(h=>[h.id,h.name??h.id])]]){
    const l=document.createElement('label'),sel=document.createElement('select');l.textContent=label;sel.add(new Option('自动选择',''));for(const [id,name] of options)sel.add(new Option(name,id));sel.value=member[field]??'';sel.onchange=()=>{householdDraft.members[key][field]=sel.value||null};l.append(sel);block.append(l);
   }
   const remove=document.createElement('button');remove.type='button';remove.textContent='离开岛屿';remove.onclick=()=>{householdDraft=leave(householdDraft,key);renderHousehold()};block.append(remove);rosterList.append(block)
  }
  if(!rosterList.children.length)rosterList.textContent='暂无来访角色或共同居民';
  const plans=householdPanel.querySelector('[data-household-plans]');plans.replaceChildren();
  for(const p of householdDraft.plans){const row=document.createElement('div');row.textContent=identity.resolve(p.key).name+' · 待执行：'+p.action;const b=document.createElement('button');b.type='button';b.textContent='取消安排';b.onclick=()=>{householdDraft.plans=householdDraft.plans.filter(x=>x.id!==p.id);renderHousehold()};row.append(b);plans.append(row)}

 }
 function inviteRole(kind){try{const key=inviteSelect.value,role=identity.resolve(key);if(role.key!==key)throw Error('请选择角色');if(kind==='resident'&&!confirm('确认申请正式共同居住？'))return;const result=invite(householdDraft,key,kind,role);householdDraft=result.household;householdStatus.textContent=result.reason+(result.accept?'；保存设置后生效。':'');if(result.accept){refreshLook()}renderHousehold()}catch(e){householdStatus.textContent=e.message}}
 householdPanel.querySelector('[data-visit]').onclick=()=>inviteRole('visit');householdPanel.querySelector('[data-stay]').onclick=()=>inviteRole('stay');householdPanel.querySelector('[data-live]').onclick=()=>inviteRole('resident');supplies.onchange=()=>{householdDraft.useSupplies=supplies.checked};
 householdPanel.querySelector('[data-import-plan]').onclick=()=>{const k=inviteSelect.value,candidates=planFromChat(k,identity.chatMessages(k));if(!candidates.length){householdStatus.textContent='近期聊天没有识别到明确的未来活动提议';return}const p=candidates[0];if(householdDraft.plans.some(x=>x.id===p.id)){householdStatus.textContent='该安排已经存在';return}householdDraft.plans=[...householdDraft.plans,p].slice(-20);householdStatus.textContent='待执行安排：'+p.action+'；保存后在角色互动中执行，尚未发生。';renderHousehold()};
 const roleActions=document.createElement('section');roleActions.className='beHouseActions';roleActions.hidden=true;roleActions.setAttribute('aria-label','角色生活互动');stage.append(roleActions);
 function showRoleActions(key){interactionKey=key;roleActions.replaceChildren();const title=document.createElement('p');title.textContent=identity.resolve(key).name;roleActions.append(title);const row=document.createElement('div');const accompany=document.createElement('button');accompany.type='button';accompany.textContent='陪伴／自拍';accompany.onclick=()=>{roleActions.hidden=true;hud?.openInvite(key)};row.append(accompany);for(const name of guestActions){const b=document.createElement('button');b.type='button';b.textContent=actionLabel(name);b.onclick=()=>{roleActions.hidden=true;void party?.request(key,name)};row.append(b)}for(const p of island.household?.plans??[]){if(p.key!==key)continue;const b=document.createElement('button');b.type='button';b.textContent='执行安排：'+actionLabel(p.action);b.onclick=()=>{roleActions.hidden=true;void party?.request(key,p.action,p.id)};row.append(b)}const close=document.createElement('button');close.type='button';close.textContent='关闭';close.onclick=()=>{roleActions.hidden=true};row.append(close);roleActions.append(row);roleActions.hidden=false}
 // Identity wardrobe is the sole appearance manager. The island never selects
 // another body or exposes a model-management panel.
 let localSelected=false,localLoading=false;
 let characterLook=normalizeLook(island.characterLook);
 const currentIdentity=()=>identity?.resolve(primaryKey);
 const refreshLook=()=>{characterLook=normalizeLook(currentIdentity()?.look??island.characterLook,currentIdentity()?.kind);world?.characterLook(characterLook)};
 function syncCharacter(){refreshLook();world?.characterEnable(true);if(identity)world?.setPrimaryIdentity(primaryKey);if(party&&canvas.style.visibility==='visible')void party.sync()}
 const prepareBody=document.createElement('button');prepareBody.type='button';prepareBody.textContent='前往人物展柜';prepareBody.hidden=true;avatarBanner.append(prepareBody);
 prepareBody.onclick=()=>identity?.open(primaryKey,()=>void restoreDeviceAvatar(),'');
 let characterTap=null;
 canvas.addEventListener('pointerdown',e=>{if(localSelected&&viewMode!=='first'&&!stage.dataset.buildMode&&!world?.isHarvesting)characterTap={id:e.pointerId,x:e.clientX,y:e.clientY};else characterTap=null},{signal});
 let lastMoveTap=0;
 canvas.addEventListener('pointerup',e=>{const p=characterTap;characterTap=null;if(!stage.classList.contains('beIslandPhotoMode')&&p&&p.id===e.pointerId&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<7){const key=world?.pickActor(e.clientX,e.clientY);if(key&&party){showRoleActions(key);return}roleActions.hidden=true;if(viewMode!=='overview')return;party?.interrupt();if(!world?.pickFurniture(e.clientX,e.clientY)&&!world?.furnitureInteractionPoints(world?.pickOutdoor(e.clientX,e.clientY)?.row?.id)?.outdoor){const t=performance.now(),run=lastMoveTap>0&&t-lastMoveTap<320;lastMoveTap=t;if(!world?.characterGo(e.clientX,e.clientY,{run}))announce(stage,'该位置暂时不可到达')}}},{signal});
 canvas.addEventListener('pointercancel',()=>{characterTap=null},{signal});

 const clearPanel=document.createElement('details');
 clearPanel.innerHTML='<summary>清空岛上建造</summary><p>删除所有房屋、围栏、桥梁、农场设施、作物、牲畜和宠物。家具退回仓库，保留图纸、材料和自然地形。此操作不可撤销。</p><label><input type="checkbox" data-clear-confirm> 我确认清空所有已放置内容</label><button type="button" data-clear-placed disabled style="color:#a33">一键清空</button>';
 formStatus.before(clearPanel);
 const confirmClear=clearPanel.querySelector('[data-clear-confirm]'),clearButton=clearPanel.querySelector('[data-clear-placed]');
 const resetClear=()=>{confirmClear.checked=false;clearButton.disabled=true;clearPanel.open=false};
 confirmClear.addEventListener('change',()=>{clearButton.disabled=!confirmClear.checked||saving},{signal});
 clearButton.addEventListener('click',async()=>{
  if(!confirmClear.checked||saving||!world)return;
  if(!window.confirm('确定清空岛上所有建筑、设施、作物和动物？家具将退回仓库，图纸和材料保留。此操作不可撤销。'))return;
  clearButton.disabled=true;confirmClear.disabled=true;
  try{
   harvest?.clear();furniture?.close();interactions?.close();outdoor?.close();
   world.exitInterior();
   if(firstPerson)chooseView('overview');
   await commitIsland(clearPlacedIsland(island),[]);
   world.reset();resetClear();dialog.close();announce(stage,'岛上建造与动物已清空，家具已退回仓库');
  }catch(error){formStatus.textContent='清空失败：'+error.message}
  finally{confirmClear.disabled=false;clearButton.disabled=!confirmClear.checked}
 },{signal});
 function walkValues(){
  return readWalkSettings({...Object.fromEntries(walkSliders.map(([key])=>[key,fields[key].valueAsNumber])),bob:fields.bob.checked});
 }
 function previewWalk(value,resetFov=false){
  for(const [key,,,,,digits,unit] of walkSliders)walkPanel.querySelector('[data-walk-output="'+key+'"]').value=value[key].toFixed(digits)+unit;
  world?.setWalkSettings(value,resetFov);
 }
 function loadWalk(value,resetFov=false){
  for(const [key] of walkSliders)fields[key].value=value[key];
  fields.bob.checked=value.bob;
  previewWalk(value,resetFov);
 }
 walkPanel.addEventListener('input',()=>previewWalk(walkValues()),{signal});
 walkPanel.querySelector('[data-walk-defaults]').addEventListener('click',()=>loadWalk(walkDefaults,true),{signal});
 loadWalk(island.walk);
 function showStatus(message,busy=false){
  status.textContent=message;
  status.hidden=!message;
  reset.disabled=view.disabled=!!message;
  harvest?.setReady(!message);
  if(!busy)stage.removeAttribute('aria-busy');
 }
 fields.quality.value=island.quality;fields.powerSaving.checked=island.powerSaving;
 fields.haptics.checked=island.haptics;
 settings.disabled=false;
 settings.onclick=()=>{
  if(saving)return;
  closeTerrain();harvest?.clear();furniture?.close();interactions?.close();
  formStatus.textContent='';
  liveSample.finish('settings');
  dialog.showModal();
  world?.stopWalking();
  world?.setPaused(true);
 };
 reset.onclick=()=>{closeTerrain();harvest?.clear();furniture?.close();interactions?.close();world?.reset()};
 for(const type of ['contextmenu','selectstart','dragstart'])canvas.addEventListener(type,event=>event.preventDefault(),{signal});
 function chooseView(next){
  if(!world)return;if(!['overview','first','third'].includes(next))next='overview';
  closeTerrain();furniture?.close();interactions?.close();harvest?.clear();roleActions.hidden=true;
  if(next==='third'&&!localSelected)next='first';
  viewMode=next;firstPerson=next!=='overview';
  stage.classList.toggle('beHarvFirstPerson',firstPerson);stage.classList.toggle('beThirdPerson',next==='third');stage.dataset.viewMode=next;
  world.setViewMode(next);
  view.textContent=next==='overview'?'俯视 ▾':next==='first'?'第一人称 ▾':'第三人称 ▾';
  view.setAttribute('aria-label','当前'+view.textContent+'，切换视角');
  joystick.hidden=decorate.hidden=!firstPerson;runButton.hidden=false;
  reset.title=firstPerson?'恢复跟随镜头':'恢复默认视角';reset.setAttribute('aria-label',reset.title);reset.textContent=firstPerson?'恢复镜头':'恢复视角';
  canvas.setAttribute('aria-label',next==='overview'?'岛屿俯视，拖动平移，双指缩放。':next==='first'?'第一人称，左下摇杆移动、拖动画面转头。':'第三人称，左下摇杆移动，右侧拖动旋转镜头，双指缩放。');
  canvas.focus({preventScroll:true});
 }
 view.onclick=()=>chooseView(viewMode==='overview'?'first':viewMode==='first'&&localSelected?'third':'overview');
 const performancePanel=document.createElement('details');performancePanel.innerHTML='<summary>帧率诊断</summary><p>保持当前画质，采样15秒。启动后正常行走和转动镜头。</p><button type="button" data-sample-start>开始性能采样</button><button type="button" data-sample-copy>复制最近性能报告</button><textarea data-sample-report readonly hidden rows="5" aria-label="性能报告"></textarea><p data-sample-status role="status"></p>';
 formStatus.before(performancePanel);
 const sampleStatus=performancePanel.querySelector('[data-sample-status]'),sampleArea=performancePanel.querySelector('[data-sample-report]');
 const liveSample=createLiveSample({getWorld:()=>world,store:localStorage,notify:message=>{sampleStatus.textContent=message;if(!signal.aborted)announce(stage,message)}});
 let sampleStartPending=false;
 performancePanel.querySelector('[data-sample-start]').onclick=()=>{if(!world||saving||liveSample.running)return;sampleStartPending=true;dialog.close()};
 performancePanel.querySelector('[data-sample-copy]').onclick=async()=>{const report=liveSample.report();if(!report){sampleStatus.textContent='尚无性能报告，请先采样。';return}sampleArea.value=JSON.stringify(report,null,2);sampleArea.hidden=false;try{await navigator.clipboard.writeText(sampleArea.value);sampleStatus.textContent='已复制性能报告。'}catch{sampleArea.focus();sampleArea.select();sampleStatus.textContent='请全选并复制文本。'}};
 signal.addEventListener('abort',()=>liveSample.dispose(),{once:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)liveSample.finish('hidden')},{signal});
 const reforestButton=document.createElement('button');reforestButton.type='button';reforestButton.textContent='恢复附近森林';formStatus.before(reforestButton);
 reforestButton.onclick=async()=>{if(saving||!world)return;try{const result=planReforest(island,world.world,world.cameraLocation());if(!result.count){formStatus.textContent='附近 12 米没有可恢复树木（需清除树桩与倒木，并避开设施）';return}await commitIsland(result.state,result.events,{landClear:true});formStatus.textContent='已种下 '+result.count+' 棵幼树，会随时间慢慢长成森林。'}catch(error){formStatus.textContent=error.message}};
 const travel=document.createElement('details');travel.innerHTML='<summary>岛屿地图与出行</summary><canvas width="240" height="240" aria-label="岛屿地图" style="width:100%;max-width:300px;touch-action:manipulation"></canvas><p data-travel-status></p><button type="button" data-home>返回住宅</button><button type="button" data-save>记录当前位置</button><select aria-label="传送点"></select><button type="button" data-jump>前往传送点</button><button type="button" data-delete>删除传送点</button>';formStatus.before(travel);
 const mapCanvas=travel.querySelector('canvas'),mapCtx=mapCanvas.getContext('2d'),travelStatus=travel.querySelector('[data-travel-status]'),waypointSelect=travel.querySelector('select'),waypointKey=poseKey+':waypoints';
 let waypoints=[];try{const saved=JSON.parse(journal.getItem(waypointKey)||'[]');if(Array.isArray(saved))waypoints=saved.filter(p=>typeof p.name==='string'&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Number.isFinite(p.feet)).slice(0,100)}catch{}
 function updateWaypoints(){waypointSelect.replaceChildren(...waypoints.map((p,i)=>new Option(p.name,String(i))));try{journal.setItem(waypointKey,JSON.stringify(waypoints))}catch{travelStatus.textContent='传送点无法保存至本机'}}
 updateWaypoints();
 const mapSpan=()=>world?.world.terrain.overviewSpan??133;
 function drawTravel(){if(!world||!mapCtx)return;const span=mapSpan(),n=80;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const p=world.world.terrain.sample((i+.5)/n*span*2-span,(j+.5)/n*span*2-span);mapCtx.fillStyle=p.wet<0?'#769ba6':p.slope>.65?'#a2a18b':'#819b71';mapCtx.fillRect(i*3,j*3,3,3)}
 const mark=(p,color)=>{if(!p)return;mapCtx.fillStyle=color;mapCtx.beginPath();mapCtx.arc((p.x/span+1)*120,(p.z/span+1)*120,4,0,Math.PI*2);mapCtx.fill()};for(const p of waypoints)mark(p,'#fff0bc');for(const p of world.world.homeEntrances())mark(p,'#d6ad8b');mark(currentPose(),'#ffffff')}
 travel.addEventListener('toggle',()=>{if(travel.open)drawTravel()},{signal});
 mapCanvas.onclick=e=>{if(!world)return;const [x,y]=localPoint(mapCanvas,e.clientX,e.clientY),span=mapSpan(),p={x:(x/mapCanvas.clientWidth*2-1)*span,z:(y/mapCanvas.clientHeight*2-1)*span};travelStatus.textContent=world.characterGoPoint(p)?'正在寻路，手动移动可取消':'无法找到可通行路线'};
 travel.querySelector('[data-save]').onclick=()=>{const p=currentPose();if(!p||waypoints.length>=100)return;const name=prompt('传送点名称');if(!name?.trim())return;waypoints.push({...p,name:name.trim().slice(0,40)});updateWaypoints();drawTravel()};
 travel.querySelector('[data-delete]').onclick=()=>{if(waypointSelect.selectedIndex<0)return;waypoints.splice(waypointSelect.selectedIndex,1);updateWaypoints();drawTravel()};
 function jumpTo(p){if(!p||!world)return;const ok=world.travelPoint(p);travelStatus.textContent=ok?'已到达':'目的地附近没有安全落点';if(ok){persistPose();drawTravel()}}
 travel.querySelector('[data-jump]').onclick=()=>jumpTo(waypoints[waypointSelect.selectedIndex]);
 travel.querySelector('[data-home]').onclick=()=>{const p=currentPose();if(!p||!world)return;const entries=world.world.homeEntrances().slice().sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));if(entries.length)jumpTo(entries[0]);else travelStatus.textContent='尚未建造住宅'};
 const mapPanel=document.createElement('details');mapPanel.innerHTML='<summary>岛屿与存档</summary><p data-map-status></p><button type="button" data-map-swap></button><button type="button" data-map-backup>导出完整岛屿备份 JSON</button>';formStatus.before(mapPanel);
 const swap=mapPanel.querySelector('[data-map-swap]'),targetMap=island.map===originalMap?legacyMap:originalMap;
 const names={[originalMap]:'原创岛',[legacyMap]:'旧岛',[expandedMap]:'大岛'};
 mapPanel.querySelector('[data-map-status]').textContent='当前：'+(names[island.map]??'岛屿')+'。各岛建设与物品独立保存。扩展岛暂不支持地形编辑。';
 swap.textContent='返回'+names[targetMap];swap.hidden=!home.islandArchive?.[targetMap];
 const expandedButton=document.createElement('button');expandedButton.type='button';expandedButton.textContent=home.islandArchive?.[expandedMap]?'返回大岛':'进入大岛';expandedButton.hidden=island.map===expandedMap;mapPanel.insertBefore(expandedButton,mapPanel.querySelector('[data-map-backup]'));
 const legacyReturn=document.createElement('button');legacyReturn.type='button';legacyReturn.textContent='返回旧岛';legacyReturn.hidden=island.map!==expandedMap||!home.islandArchive?.[legacyMap];mapPanel.insertBefore(legacyReturn,mapPanel.querySelector('[data-map-backup]'));
 async function saveAndRestart(nextHome){
  if(saving)return;
  saving=true;
  try{await save(nextHome);if(!signal.aborted)restart()}catch(error){formStatus.textContent='保存失败：'+error.message;announce(stage,error.message);throw error}finally{saving=false}
 }
 swap.onclick=async()=>{
  if(saving||!world)return;
  try{const current={...home,island:world.snapshotAnimals(island)};await saveAndRestart(swapIsland(current,targetMap))}catch(e){formStatus.textContent=e.message}
 };
 expandedButton.onclick=async()=>{if(saving||!world)return;if(!home.islandArchive?.[expandedMap]&&!confirm('扩展岛开启独立存档。原岛完整保留，建筑、物品及宠物不自动迁移。继续？'))return;try{await saveAndRestart(enterExpandedIsland({...home,island:{...world.snapshotAnimals(island),characterPosition:currentPose()??island.characterPosition,characterPositions:positionMap(island),characterPositionAt:Date.now()}}))}catch(e){formStatus.textContent=e.message}};
 legacyReturn.onclick=async()=>{if(saving||!world)return;try{await saveAndRestart(swapIsland({...home,island:world.snapshotAnimals(island)},legacyMap))}catch(e){formStatus.textContent=e.message}};
 mapPanel.querySelector('[data-map-backup]').onclick=()=>{
  const payload={...home,island:world?.snapshotAnimals(island)??island},url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='家园全岛备份-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
 };
 const houseBackupButton=document.createElement('button');houseBackupButton.type='button';houseBackupButton.textContent='导出住宅升级前备份';mapPanel.append(houseBackupButton);
 houseBackupButton.onclick=()=>{
  const backups=island.houseUpgradeBackups??{};
  if(!Object.keys(backups).length){announce(stage,'暂无住宅升级备份');return}
  const url=URL.createObjectURL(new Blob([JSON.stringify(backups,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='住宅升级前备份-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
 };
 const restoreHouseButton=document.createElement('button');restoreHouseButton.type='button';restoreHouseButton.textContent='恢复住宅升级前结构';mapPanel.append(restoreHouseButton);
 restoreHouseButton.onclick=async()=>{
  if(saving||!world)return;
  const available=island.buildings.filter(h=>island.houseUpgradeBackups?.[h.id]&&!island.houseUpgradeBackups[h.id].restored);
  if(!available.length){announce(stage,'暂无可恢复的住宅');return}
  const choices=available.map((h,i)=>(i+1)+' · '+(h.plan.name??h.id)).join('\n');
  const value=available.length===1?'1':prompt('选择需要恢复的住宅编号：\n'+choices);
  if(value===null)return;
  const house=available[Number(value)-1];if(!house)return;
  if(!confirm('恢复「'+(house.plan.name??'住宅')+'」升级前的结构？现有家具必须通过兼容性检查，恢复后该住宅暂停自动图纸升级。'))return;
  try{await commitIsland(restoreHouseUpgrade(island,world.world,house.id),[],{landClear:true});announce(stage,'已恢复住宅原有结构，保留当前家具')}catch(e){announce(stage,e.message)}
 };
 const terrainPanel=document.createElement('button');terrainPanel.type='button';terrainPanel.textContent='地形建设';formStatus.before(terrainPanel);terrainPanel.hidden=island.map!==originalMap;
 let terrainTool=null,terrainCenter=null,terrainTap=null;
 function closeTerrain(){if(!terrainTool)return;terrainTool.remove();terrainTool=null;terrainCenter=null;delete stage.dataset.buildMode;world?.terrainBrush(null);harvest?.setReady(true)}
 function paintTerrain(){
  if(!terrainTool)return;const radius=Number(terrainTool.querySelector('[data-terrain-radius]').value);
  terrainTool.querySelector('[data-terrain-label]').textContent=terrainCenter?'中心 '+terrainCenter.x.toFixed(1)+', '+terrainCenter.z.toFixed(1)+' · 半径 '+radius+' 米':'轻触地面选择改造中心（拖动仍可调整镜头）';
  terrainTool.querySelector('[data-terrain-apply]').disabled=!terrainCenter||saving;
  if(terrainCenter){terrainTool.querySelector('[data-terrain-x]').value=terrainCenter.x.toFixed(1);terrainTool.querySelector('[data-terrain-z]').value=terrainCenter.z.toFixed(1)}
  world.terrainBrush(terrainCenter&&{...terrainCenter,radius});
 }
 terrainPanel.onclick=()=>{
  if(!world||saving||terrainTool)return;dialog.close();harvest?.clear();furniture?.close();interactions?.close();outdoor?.close();if(firstPerson)chooseView('overview');
  world.setPaused(false);stage.dataset.buildMode='terrain';harvest?.setReady(false);
  terrainTool=document.createElement('section');terrainTool.className='beBuildPlacement';terrainTool.innerHTML='<div class="beBuildSiteTop"><strong>地形建设</strong><button type="button" data-terrain-close>关闭</button></div><p data-terrain-label></p><details><summary>精确定位</summary><label>X <input data-terrain-x type="number" min="-136" max="136" step="0.1"> Z <input data-terrain-z type="number" min="-136" max="136" step="0.1"></label><button type="button" data-terrain-locate>定位中心</button></details><label>改造 <select data-terrain-mode><option value="flatten">局部平整</option><option value="raise">抬高地面</option><option value="lower">降低地面</option><option value="slope">缓坡修整</option></select></label><label>半径 <input data-terrain-radius type="range" min="3" max="9" step="1" value="4"></label><label>单次最大高度 0.8 米；保护水岸、已有建筑及设施，需先清除大型植被。</label><p role="status" data-terrain-error></p><button type="button" data-terrain-apply>保存改造</button><button type="button" data-terrain-undo>撤销最近一次（仅未建设区域）</button>';stage.append(terrainTool);
  terrainTool.querySelector('[data-terrain-close]').onclick=closeTerrain;
  terrainTool.querySelector('[data-terrain-radius]').oninput=paintTerrain;
  terrainTool.querySelector('[data-terrain-locate]').onclick=()=>{
   const x=terrainTool.querySelector('[data-terrain-x]').valueAsNumber,z=terrainTool.querySelector('[data-terrain-z]').valueAsNumber;
   if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>136||Math.abs(z)>136)return;
   terrainCenter={x,z};world.focusConstruction(x,z,37);paintTerrain();
  };
  const apply=async undo=>{
   if(saving||!terrainTool)return;
   const message=terrainTool.querySelector('[data-terrain-error]');
   try{
    const current=world.snapshotAnimals(island);
    const next=undo?undoTerrainEdit(current,world.world):planTerrainEdit(current,world.world,{...terrainCenter,radius:Number(terrainTool.querySelector('[data-terrain-radius]').value),mode:terrainTool.querySelector('[data-terrain-mode]').value,amount:.6});
    await saveAndRestart({...home,island:next});
   }catch(e){message.textContent=e.message}
  };
  terrainTool.querySelector('[data-terrain-apply]').onclick=()=>apply(false);
  terrainTool.querySelector('[data-terrain-undo]').onclick=()=>apply(true);paintTerrain();
 };
 canvas.addEventListener('pointerdown',e=>{if(terrainTool)terrainTap={id:e.pointerId,x:e.clientX,y:e.clientY}},{signal});
 canvas.addEventListener('pointerup',e=>{const p=terrainTap;terrainTap=null;if(!terrainTool||!p||p.id!==e.pointerId||Math.hypot(e.clientX-p.x,e.clientY-p.y)>7)return;const hit=world.constructionGround(e.clientX,e.clientY);if(hit){terrainCenter={x:hit.x,z:hit.z};paintTerrain()}},{signal});

 let hud;
 const photoBar=document.createElement('div');photoBar.className='beIslandPhotoBar';photoBar.hidden=true;
 photoBar.innerHTML='<button type="button" data-photo-capture>拍照</button><button type="button" data-photo-exit>退出摄影</button>';
 stage.append(photoBar);
 form.querySelector('[data-island-cancel]').onclick=()=>dialog.close();
 dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault()},{signal});
 // Only a real tap on the modal backdrop dismisses unsaved settings. Touches
 // on form padding, sliders or a drag released outside do not close it.
 const outsideDialog=e=>{const r=dialog.getBoundingClientRect();return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)};
 let backdropPress=false;
 dialog.addEventListener('pointerdown',e=>{backdropPress=outsideDialog(e)},{signal});
 dialog.addEventListener('click',e=>{if(backdropPress&&outsideDialog(e)&&!saving)dialog.close();backdropPress=false},{signal});
 dialog.addEventListener('close',()=>{
  resetClear();
  householdDraft=readHousehold(island.household);renderHousehold();
  syncCharacter();
  fields.quality.value=island.quality;fields.powerSaving.checked=island.powerSaving;
  loadSound(island.ambience);world?.setAmbience(island.ambience);
  fields.haptics.checked=island.haptics;fields.orientationPreference.value=orientation.get();
    if(!signal.aborted){
   loadWalk(island.walk);
   world?.setPaused(Boolean(document.getElementById('beWardrobeOverlay')));
   if(firstPerson)canvas.focus({preventScroll:true});
   if(sampleStartPending){sampleStartPending=false;try{if(!liveSample.start())sampleStatus.textContent='无法开始采样'}catch(e){sampleStatus.textContent='采样失败：'+e.message}}
  }
 },{signal});
 form.onsubmit=async event=>{
  event.preventDefault();
  if(saving)return;
  saving=true;
  const controls=[...form.querySelectorAll('button,input,textarea,select')];
  const next={
   ...home,
   island:{...island,quality:fields.quality.value,powerSaving:fields.powerSaving.checked,ambience:readSound(),haptics:fields.haptics.checked,walk:walkValues(),orientationPreference:fields.orientationPreference.value,playerControlVersion:1,characterEnabled:true,characterPosition:currentPose()??island.characterPosition,characterPositionAt:Date.now(),characterPositions:positionMap(island),characterLook:currentIdentity()?.kind==='card'?island.characterLook:characterLook,characterIdentity:primaryKey,household:{...householdDraft,members:Object.fromEntries(Object.entries(householdDraft.members).map(([k,m])=>[k,{...m,position:world?.standingPose(k)??m.position}]))}},
  };
  controls.forEach(control=>{control.disabled=true});
  try{
   next.island=world?.snapshotAnimals(next.island)??next.island;
   const oldRoster=island.household;await save(next);
   home=next;
   island=next.island;queueTransitions(oldRoster,island.household);void flushResidence();
   if(!signal.aborted){
    world?.setQuality(island.quality,island.powerSaving);world?.setAmbience(island.ambience);
    dialog.close();
    orientation.set(island.orientationPreference);
   }
  }catch(error){formStatus.textContent='保存失败：'+error.message}
  finally{
   saving=false;void flushResidence();void party?.sync();
   controls.forEach(control=>{control.disabled=false});
   clearButton.disabled=!confirmClear.checked;
  }
 };
 async function openMarket(section='材料',after=()=>{}){
  if(diagnostic||signal.aborted||saving)return;
  try{
   const {showGoldShop}=await import('./gold-shop.mjs?v=3');
   showGoldShop({section,signal,read:()=>({...home,island}),earned:mealGold,commit:async(next,before)=>{
    if(signal.aborted||island!==before.island||home.gold!==before.gold)throw Error('家园状态已变化，请重试');
    await commitIsland(next.island,[],{persistOnly:true},next.gold);
    if(!signal.aborted)after();
   }});
  }catch(error){announce(stage,error.message)}
 }
 async function commitIsland(next,events,options,gold=home.gold){
  if(inspecting){if(!signal.aborted){world.apply(next,events,options);island=next;}return;}
  if(saving)throw new Error('正在保存，请稍候');
  saving=true;
  try{
   next=world.snapshotAnimals(reconcileFurniture(next,island));
   next={...next,playerControlVersion:1,characterIdentity:primaryKey,characterPosition:currentPose()??next.characterPosition,characterPositionAt:Date.now(),characterPositions:positionMap(next)};
   const updated={...home,island:next,gold:islandBadges(gold,island,next,events)};
   const badge=rewardNotice(home.gold,updated.gold);
   await save(updated);
   const oldRoster=island.household;home=updated;island=next;if(badge&&!signal.aborted)announce(stage,badge);queueTransitions(oldRoster,island.household);
   if(!signal.aborted&&!options?.persistOnly)world.apply(next,events,options);
  }finally{saving=false;void flushResidence()}
 }
 function currentPose(){return world?.standingPose(primaryKey)??null}
 function positionMap(next){const at=currentPose();return {...next.characterPositions,...(at?{[primaryKey]:{at,savedAt:Date.now()}}:{})}}
 function queueResidence(key,kind,at=Date.now(),pos){const event=residenceEvent(key,primaryKey,kind,at,pos??currentPose()??island.characterPosition);if(event&&!pendingResidence.some(e=>e.id===event.id)){pendingResidence.push(event);try{journal.setItem(eventKey,JSON.stringify(pendingResidence))}catch{}}}
 function queueTransitions(before,after){const old=before?.members??{},next=after?.members??{};for(const [k,m] of Object.entries(next))if(!old[k]||old[k].kind!==m.kind||m.kind==='stay'&&old[k].until!==m.until)queueResidence(k,m.kind,m.updated);for(const [k,m] of Object.entries(old))if(!next[k])queueResidence(k,'leave',m.until&&m.until<Date.now()?m.until:Date.now(),m.position)}
 let flushingResidence=false;
 async function flushResidence(){if(!identity||flushingResidence||saving||signal.aborted)return;flushingResidence=true;try{while(pendingResidence.length){await identity.recordShared(pendingResidence[0]);pendingResidence.shift();try{journal.setItem(eventKey,JSON.stringify(pendingResidence))}catch{}}}catch(e){console.warn('来访事件稍后同步',e.message)}finally{flushingResidence=false}}
 async function updateResidence(key,kind='visit',hours=12){const before=island.household;let h;if(kind==='leave')h=leave(before,key);else{const r=invite(before,key,kind,identity.resolve(key,primaryKey),Date.now(),hours);if(!r.accept){announce(stage,r.reason);return false}h=r.household}world.characterEnable(true);await commitIsland({...island,household:h,characterEnabled:true},[]);await party?.sync();void flushResidence();announce(stage,kind==='leave'?'已结束访问':kind==='stay'?'双方已同意停留':kind==='resident'?'双方已同意共同居住':'已邀请角色临时来访');return true}
 async function expireVisits(){const h=readHousehold(island.household);if(Object.keys(h.members).length!==Object.keys(island.household?.members??{}).length){await commitIsland({...island,household:h},[])}void flushResidence()}

 let lastPersistedPose=null,lastResidentSave=0;
 function persistPose(force=false){
  if(canvas.style.visibility!=='visible'||!world)return;
  const snap=world.characterSnapshot(),rough=snap?.at?{...snap.at,yaw:snap.yaw}:null,now=Date.now();
  if(force||poseChanged(rough,lastPersistedPose)){const at=currentPose();if(at){try{journal.setItem(poseKey,JSON.stringify({at,savedAt:now}));lastPersistedPose=at}catch{}}}
  if(force||now-lastResidentSave>=10000){try{const h=party?.snapshot();if(h?.members&&Object.keys(h.members).length)journal.setItem(poseKey+':residents',JSON.stringify(h.members));lastResidentSave=now}catch{}}
 }
 async function restoreDeviceAvatar(){
  if(!world||localLoading||localSelected)return;
  localLoading=true;
  try{
   markHome('avatar-read');const file=await restoreMochi().catch(()=>null)??sessionMochiFile;markHome('avatar-read-done',{bytes:file?.size??0});
   if(signal.aborted)return;
   if(!file){avatarMessage('本机尚未准备麻薯素体，请在人物展柜首次准备。');prepareBody.hidden=!identity;return}
   markHome('avatar-model-load');const info=await world.characterLocal(file);markHome('avatar-model-done',{ok:!!info});
   if(signal.aborted||!info)return;
   sessionMochiFile=file;localSelected=true;
   characterLook=normalizeLook(currentIdentity()?.look??island.characterLook,currentIdentity()?.kind);
   markHome('avatar-look');await world.characterLook(characterLook);markHome('avatar-look-done');
   if(signal.aborted)return;
   world.characterEnable(true);avatarMessage('');prepareBody.hidden=true;
   if(canvas.style.visibility==='visible'){chooseView('third');void party?.sync()}
  }catch(e){if(!signal.aborted){avatarMessage('麻薯读取失败，请在人物展柜重新准备。');prepareBody.hidden=!identity}}
  finally{localLoading=false}
 }
 let beforeSceneDispose=()=>{};
 try{
  markHome('mount-scene',{buildings:island.buildings.length,blueprints:island.blueprints.length,furniture:island.furniture.items.length});
  const pendingRouteDoors=new Set();
  function openRouteDoor(id,key){
   const estate=island.estates?.find(e=>e.id===id);
   if(estate){
    if(signal.aborted)return false;
    const token=id+'/'+key;if(pendingRouteDoors.has(token)||estate.doors?.[key]||saving)return true;
    let next;try{next=planEstateDoor(island,id,key,true);}catch{return false;}
    pendingRouteDoors.add(token);
    void commitIsland(next,[]).catch(e=>console.warn('听雨门扇保存失败',e.message)).finally(()=>pendingRouteDoors.delete(token));
    return true;
   }
   const house=island.buildings.find(b=>b.id===id),level=house?.plan.levels.find(l=>key.startsWith(l.id+'/'));
   if(!house||level?.walls[key.slice(level.id.length+1)]?.type!=='door'||signal.aborted)return false;
   const token=id+'/'+key;
   if(pendingRouteDoors.has(token)||house.doors?.[key]||saving)return true;
   pendingRouteDoors.add(token);
   void commitIsland({...island,buildings:island.buildings.map(b=>b.id===id?{...b,doors:{...b.doors,[key]:true}}:b)},[]).catch(e=>console.warn('角色开门失败',e.message)).finally(()=>pendingRouteDoors.delete(token));
   return true;
  }
  world=mountIsland(stage,island,signal,showStatus,{onRouteDoor:openRouteDoor,playerControl:true,deferFirstFrame:true,diagnosticMode,recoveryMode,beforeDispose:()=>beforeSceneDispose(),onManualMove:()=>party?.interrupt()});
  markHome('mount-scene-done');
  if(identity&&!inspecting&&diagnosticMode!=='no-life'&&!avatarTest.single)party=createPartyRuntime({world,identity,state:()=>island,commit:commitIsland,record:async event=>{await identity.recordShared(event);if(event.planId)await commitIsland({...island,household:{...island.household,plans:(island.household?.plans??[]).filter(p=>p.id!==event.planId)}},[])},notice:m=>announce(stage,m),primary:()=>currentIdentity().key,enabled:()=>localSelected,asset:()=>sessionMochiFile,mode:()=> 'mochi',signal,offer:(...args)=>hud?.offer(...args),
   freePhoto:()=>stage.classList.contains('bePhotoTravel'),onExpired:expireVisits,canRun:()=>!sharedOpen&&!document.hidden&&!dialog.open&&!saving&&!stage.dataset.buildMode&&!document.getElementById('beWardrobeOverlay')&&(!stage.classList.contains('beIslandPhotoMode')||stage.classList.contains('bePhotoTravel'))});
  hud=installHomeHUD({stage,identity,primary:()=>primaryKey,world:()=>world,party:()=>party,roster:()=>readHousehold(island.household).members,notice:m=>announce(stage,m),closePanels:()=>{closeTerrain();harvest?.clear();furniture?.close();interactions?.close();outdoor?.close();roleActions.hidden=true},viewMode:()=>viewMode,chooseView,settings,reset,decorate,pace:runButton,openAtlas:()=>{world.stopWalking();world.setPaused(true);showIslandAtlas(stage,{state:island,world:world.world,current:currentPose(),storageKey:primaryKey,signal,initial:'detail',onExit:()=>world.setPaused(false),onSeaExit:returnToAtlas,onTravel:p=>{party?.interrupt();if(!world.travelPoint(p))return false;persistPose(true);return true},onEnter:()=>true})},openInspection:inspecting?null:()=>{if(!saving)openInspection?.()},photoBar,signal,
   invite:updateResidence,asset:()=>sessionMochiFile,look:()=>characterLook});
  renderHousehold();syncCharacter();showStatus('正在恢复上次的位置与人物…',true);
  // An opaque wardrobe iframe should not run a second 3D engine behind it.
  let wardrobeOpen=false;const overlayObserver=new MutationObserver(()=>{const open=Boolean(document.getElementById('beWardrobeOverlay'));if(open!==wardrobeOpen){wardrobeOpen=open;world.setPaused(sharedOpen||open||dialog.open);if(!open&&!localSelected)void restoreDeviceAvatar()}});overlayObserver.observe(document.body,{childList:true});signal.addEventListener('abort',()=>overlayObserver.disconnect(),{once:true});
  const poseTimer=setInterval(()=>{if(canvas.style.visibility!=='visible'||document.hidden||wardrobeOpen)return;void flushResidence();decorate.hidden=!firstPerson||!world.indoorLocation();persistPose();const p=world?.characterSnapshot();if(p?.error)avatarMessage('人物加载失败：'+p.error+'；请在设置中重试。');},2000);
  for(const {key,member} of entry.departed)if(!pendingResidence.some(e=>e.action==='结束访问或居住'&&e.participants.includes(key)))queueResidence(key,'leave',member.until??Date.now(),member.position??island.characterPosition);
  let closedEntry=false;function closeEntry(){if(closedEntry)return;closedEntry=true;persistPose(true);for(const [key,m] of Object.entries(island.household?.members??{}))if(m.kind==='visit')queueResidence(key,'leave',Date.now(),world?.standingPose(key)??m.position);try{journal.setItem(poseKey+':residents',JSON.stringify(party?.snapshot()?.members??{}))}catch{}}
  beforeSceneDispose=closeEntry;
  window.addEventListener('pagehide',closeEntry,{signal});signal.addEventListener('abort',()=>{clearInterval(poseTimer);closeEntry()},{once:true});document.addEventListener('visibilitychange',()=>{if(document.hidden){persistPose(true);try{journalAnimals()}catch{}}},{signal});
  if(entry.departed.length)void commitIsland(island,[]).catch(e=>console.warn('来访清理稍后保存',e.message));void flushResidence();
  const enterOverview=()=>{
   const location=world.cameraLocation();
   if(firstPerson)chooseView('overview');
   return location;
  };
  outdoor=attachOutdoor(stage,{openMarket:diagnostic?null:openMarket,scene:world,state:()=>island,commit:commitIsland,signal,enterOverview,returnToBuild:()=>building.open(),onOutdoorActivity:(id,name,details)=>lifeAction(id,name,details)});
  const approach=target=>{if(!firstPerson)chooseView('first');world.walkTo(target)};
  let pendingAction=null,petTarget=null,lifeBusy=false,lastPlan='',lastWalk=0;
  async function lifeAction(id,name,details,automatic=false){
   party?.interrupt();const snap=world.characterSnapshot(),person=currentIdentity();
   if(!automatic&&name==='用餐'&&!island.inventory.homeMeal){announce(stage,'请先在炉灶制作料理');return false}
   if(!snap.ready){announce(stage,'请先在设置中显示人物，并移动到家具附近');return false}
   if(!world.characterActivity(id,name)){if(!automatic)announce(stage,['双人野餐','玩跷跷板'].includes(name)?'需要一位空闲的岛上伙伴，并保证两人可到达座位':'无法安全到达家具，请检查门、入口及家具周围空间');return false}
   if(!automatic&&(details?.outdoor||details?.spots.some(spot=>spot.bed))&&viewMode!=='third')chooseView('third');
   pendingAction={id,name,person,automatic};
   if(!automatic)announce(stage,'正在走向家具 · '+name);
   if(!automatic&&details?.spots.some(spot=>spot.bed)&&name!=='睡觉'&&details.blanket!=='open'){
    try{const saved=island.furniture;await commitIsland({...island,furniture:{...saved,items:saved.items.map(item=>item.id===id?{...item,interaction:{...item.interaction,blanket:'open'}}:item)}},[])}catch(error){announce(stage,error.message)}
   }
   return true;
  }
  furniture=createFurnitureApp(stage,{inspecting,scene:world,state:()=>island,commit:commitIsland,signal,enterOverview,approach,onLifeAction:lifeAction,
   onShared:!onSharedFurniture||diagnostic?null:async route=>{
    if(sharedOpen||signal.aborted||saving||dialog.open)return;
    sharedOpen=true;world.setPaused(true);
    try{await onSharedFurniture(route)}finally{
     sharedOpen=false;
     if(!signal.aborted)world.setPaused(wardrobeOpen||dialog.open);
    }
   },
   onNotice:message=>announce(stage,message)});
  async function tickLife(){
   if(canvas.style.visibility!=='visible'||sharedOpen||signal.aborted||document.hidden||dialog.open||saving||document.getElementById('beWardrobeOverlay')||stage.dataset.buildMode||stage.classList.contains('beIslandPhotoMode')&&!stage.classList.contains('bePhotoTravel')||lifeBusy)return;
   lifeBusy=true;try{
   await party?.tick();if(stage.classList.contains('beIslandPhotoMode')||party?.hasMeeting())return;
   const snap=world.characterSnapshot(),p=currentIdentity();
   if(p){world.actorSetState?.(p.key,p.state);world.actorWeather?.(p.key,lifeContext(island.seed,Date.now(),p.state??{}).raining)}
   if(pendingAction&&snap.activity?.id===pendingAction.id){
    if(snap.activity.phase==='active'){const a=pendingAction;pendingAction=null;
     if(!a.automatic)announce(stage,a.name+' · 已到达');
     if(a.person?.kind==='card')try{await identity.recordActivity(a.person.key,a.name,lifeContext(island.seed,Date.now(),a.person.state??{}),snap.at)}catch(e){console.warn('生活记录',e.message)}

     if(!a.automatic&&['烹饪','用餐'].includes(a.name))try{await commitIsland(a.name==='烹饪'?prepareMeal(island):eatMeal(island),[]);announce(stage,a.name==='烹饪'?'已制作一份家常料理':'已享用一份家常料理');if(a.name==='烹饪'&&onMealPrepared)try{await onMealPrepared(a.person)}catch(e){announce(stage,'料理已制作，共同厨房同步失败：'+e.message)}}catch(e){announce(stage,e.message)}

     if(['换装','保存穿搭','整理发型与饰品','查看外观','调整姿势'].includes(a.name)&&a.person&&!a.automatic){identity.open(a.person.key,refreshLook,a.name);}
    }else if(snap.activity.phase==='ended')pendingAction=null;
   }
   if(petTarget&&p?.key!==petTarget.key)petTarget=null;
   if(petTarget&&p?.key===petTarget.key&&!snap.moving&&snap.ready){
    const target=world.snapshotAnimals(island).outdoor.animals.find(a=>a.id===petTarget.id);petTarget=null;
    if(target&&Math.hypot(target.x-snap.at.x,target.z-snap.at.z)<1.3){try{world.characterWorkGesture?.('抚摸宠物',target);await commitIsland(useAnimal(island,target.id,'pet'),[]);await identity.recordActivity(p.key,'与宠物互动',lifeContext(island.seed,Date.now(),p.state??{}),snap.at)}catch(e){console.warn('宠物互动',e.message)}}
   }
   if(!p||p.kind!=='card'||!snap.ready||firstPerson||!identity||!localSelected)return;
    const ctx=lifeContext(island.seed,Date.now(),p.state??{},p.special?'special':''),key=p.key+':'+ctx.day+':'+ctx.phase;
    if(lastPlan!==key+':'+p.mode){if(p.mode==='auto'){const available=await world.characterAvailable();const changed=await identity.decide(p.key,ctx,available);if(changed)refreshLook()}lastPlan=key+':'+p.mode;}
    if(p.mode!=='auto'||pendingAction||snap.moving||snap.activity?.phase==='active'||snap.activity?.phase==='approach'||snap.activity?.phase==='exit'||Date.now()-lastWalk<45000)return;
    lastWalk=Date.now();
    const acts=activityPlan(ctx),options=island.furniture.items.filter(r=>r.placement).flatMap(r=>{
     const details=world.furnitureInteractionPoints(r.id);if(!details)return [];
     const act=acts.find(a=>details.actions.includes(a)),dist=Math.hypot(details.spots[0].entry.x-snap.at.x,details.spots[0].entry.z-snap.at.z);
     return act&&dist<16?[{r,act,details,dist}]:[];
    }).sort((a,b)=>a.dist-b.dist);
    for(const o of options.slice(0,3))if(await lifeAction(o.r.id,o.act,o.details,true))return;
    if(ctx.phase==='outside'&&!ctx.raining){
     const nearby=world.snapshotAnimals(island).outdoor.animals.filter(a=>species[a.kind]?.pet&&Math.hypot(a.x-snap.at.x,a.z-snap.at.z)<6).sort((a,b)=>Math.hypot(a.x-snap.at.x,a.z-snap.at.z)-Math.hypot(b.x-snap.at.x,b.z-snap.at.z))[0];
     if(nearby&&!petTarget){const a=Math.atan2(snap.at.z-nearby.z,snap.at.x-nearby.x);if(world.characterGoPoint({x:nearby.x+Math.cos(a)*.8,z:nearby.z+Math.sin(a)*.8})){petTarget={id:nearby.id,key:p.key};return}}
     for(let i=0;i<4;i++){const a=(Date.now()/1000+i*2.399),x=snap.at.x+Math.cos(a)*3,z=snap.at.z+Math.sin(a)*3;const target=strollTarget(world,p.key,snap.at,x,z);if(target&&world.characterGoPoint(target)){await identity.recordActivity(p.key,'散步',ctx,snap.at);break}}
    }
   }catch(e){console.warn('生活调度',e.message)}finally{lifeBusy=false}
  }
  const lifeTimer=inspecting||diagnosticMode==='no-life'||avatarTest.single?0:setInterval(tickLife,1000);signal.addEventListener('abort',()=>clearInterval(lifeTimer),{once:true});
  building=createBuildingApp(stage,{scene:world,state:()=>island,commit:commitIsland,signal,enterOverview,
   openOutdoor:(category,kind)=>outdoor.open(category,kind),openFurniture:(target,apply)=>furniture.open(target,0,apply)});
  decorate.onclick=()=>{
   const target=world.indoorLocation();
   if(target){interactions?.close();harvest?.clear();furniture.open(target.house,target.floor)}
   else announce(stage,'请先进入房屋内部');
  };
  interactions=attachBuildingInteractions(stage,{scene:world,building,state:()=>island,commit:commitIsland,signal,firstPerson:()=>firstPerson,
   approach,decorate:(house,floor)=>furniture.open(house,floor),
  });
  harvest=startHarvestUI(stage,{openMarket:diagnostic?null:openMarket,coins:()=>wallet(home,mealGold()).balance,scene:world,state:()=>island,commit:commitIsland,signal,openBuild:()=>{closeTerrain();outdoor.close();building.open()}});
  function journalAnimals(){
   const current=world.snapshotAnimals(island).outdoor.animals;
   // Compare against the last full save, not the replayed in-memory positions.
   return writeAnimalPositions(journal,poseKey+':animals',home.island?.outdoor?.animals??island.outdoor.animals,current);
  }
  function saveAnimalPositions(force=false){
   if(saving)return null;
   persistPose(force);
   const p=currentPose(),q=island.characterPosition;
   const old=island.outdoor.animals,next=world.snapshotAnimals(island);
   const h=party?.snapshot(),previous=island.household?.members??{};
   const residentChanged=h&&Object.entries(h.members??{}).some(([key,m])=>!previous[key]||poseChanged(m.position,previous[key].position,.15)||m.activity!==previous[key].activity);
   const animalChanged=next.outdoor.animals.some((a,i)=>!old[i]||Math.hypot(a.x-old[i].x,a.z-old[i].z)>.18);
   if(force||p&&poseChanged(p,q,.15)||animalChanged||residentChanged){
    try{journalAnimals();markHome('position-journal',{animals:next.outdoor.animals.length,residents:Object.keys(h?.members??{}).length});return null}
    catch(e){markHome('position-journal-fallback');return commitIsland({...next,...(h?{household:h}:{})},[],{persistOnly:true})}
   }
   return null;
  }
  const rememberAnimals=setInterval(()=>{
   if(document.hidden||sharedOpen||wardrobeOpen||dialog.open||stage.dataset.buildMode||stage.querySelector('.beOutdoorPanel:not([hidden])'))return;
   saveAnimalPositions()?.catch(()=>{});
  },30000);
  const back=stage.querySelector('[data-island-back]'),exit=back.onclick;
  back.onclick=()=>{
   if(signal.aborted)return;back.disabled=true;
   // The original handler serialized the complete chat database and then
   // rebuilt the 3D scene immediately before destroying it. Neither is needed
   // for SPA navigation; save the small position journal before disposal.
   try{world.setPaused(true);closeEntry();journalAnimals()}catch(e){console.warn('家园退出位置缓存',e.message)}
   exit();
  };
  signal.addEventListener('abort',()=>clearInterval(rememberAnimals),{once:true});
  markHome('restore-avatar');if(diagnosticMode!=='no-avatar')await restoreDeviceAvatar();markHome('restore-avatar-done');if(signal.aborted)return;
  // Restore camera only after the real body dimensions and saved floor are resolved.
  if(localSelected){const deadline=performance.now()+8000;while(!signal.aborted&&!world.characterSnapshot().ready&&!world.characterSnapshot().error&&performance.now()<deadline)await new Promise(r=>setTimeout(r,80))}
  if(signal.aborted)return;markHome('third-person');chooseView(diagnosticMode==='no-avatar'?'overview':'third');markHome('first-frame-start');world.readyFrame();markHome('first-frame-return');canvas.style.visibility='visible';showStatus('');if(recoveryMode)announce(stage,'上次家园异常中断，本次以低负载模式运行；存档及画质设置不变。');if(entryPoint){if(world.travelPoint(entryPoint))persistPose(true);else announce(stage,'目的地附近没有安全落点，已进入上次位置。')}void party?.sync();
  if(migrationResult.migrated)announce(stage,'大岛已启用；旧岛完整备份可在设置 → 岛屿与存档恢复');
  if(inspecting){
   const presets=inspectionPresets(),panel=document.createElement('div');panel.className='beHouseInspection';
   const label=document.createElement('strong');label.textContent='建筑检查 · 临时存档';
   const select=document.createElement('select');select.setAttribute('aria-label','检查房型');
   for(const preset of presets){const option=document.createElement('option');option.value=preset.id;option.textContent=preset.name??preset.plan.name;select.append(option)}
   const place=document.createElement('button');place.type='button';place.textContent='在镜头位置试建';
   const close=document.createElement('button');close.type='button';close.textContent='退出检查';
   const note=document.createElement('p');note.textContent='俯视移动到宽阔干地，选择房型试建。听雨水院可自动适配临时地基；切换房型沿用同一位置。';
   const toggle=document.createElement('button');toggle.type='button';toggle.textContent='收起检查面板';toggle.className='beInspectionToggle';toggle.setAttribute('aria-expanded','true');
   toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.textContent=panel.hidden?'展开建筑检查':'收起检查面板';toggle.setAttribute('aria-expanded',String(!panel.hidden))};
   const outsideButton=document.createElement('button');outsideButton.type='button';outsideButton.textContent='前往院外';outsideButton.hidden=true;
   outsideButton.onclick=()=>{const point=world.estateOutsideEntry('inspection-estate');if(point){chooseView('third');world.walkTo(point);}};
   panel.append(label,select,place,close,outsideButton,note);stage.append(panel,toggle);
   let anchor=null;
   function buildAt(replaceAnchor=false){
    if(saving)return;
    try{
     const p=presets.find(row=>row.id===select.value);
     const point=replaceAnchor||!anchor?world.cameraLocation():anchor;
     if(!Number.isFinite(point?.x)||!Number.isFinite(point?.z))throw Error('请先选择有效的镜头位置');
     let next,focus,temporaryPlatform=false;
     if(p.fixedEstate){
      const {estate,focus:cameraFocus,temporaryPlatform:raised}=inspectionEstateAt(world.world.terrain,point);temporaryPlatform=raised;
      next=inspectionState(island,null,estate);focus=cameraFocus;
     }else{
      const pose={x:point.x,z:point.z,angle:0};
      // The previous temporary estate will be replaced, not coexist.
      const inspectionWorld=Object.create(world.world);inspectionWorld.outdoorObstacles=()=>false;
      const report=placementReport(inspectionWorld,p.layout,pose,[],undefined);
      if(report.errors.length)throw Error(report.errors[0]+'，请换一处宽阔干地');
      const house={...pose,y:report.y,id:'inspection-house',plan:structuredClone(p.plan),doors:{},windows:{}};
      next=inspectionState(island,house);focus={x:pose.x+4,z:pose.z+5,distance:30};
     }
     world.stopWalking();chooseView('overview');world.apply(next,[],{landClear:true});island=next;anchor={x:point.x,z:point.z};outsideButton.hidden=!p.fixedEstate;
     if(p.fixedEstate){const entry=world.entry('inspection-estate');if(entry)world.travelPoint(entry);}
     world.focusConstruction(focus.x,focus.z,focus.distance);
     note.textContent='当前：'+(p.name??p.plan.name)+' · 免材料 · '+(temporaryPlatform?'已自动生成临时平整地基，不改变正式岛屿':'仅此房屋参与碰撞');
    }catch(e){note.textContent=e.message}
   }
   place.onclick=()=>buildAt(true);select.onchange=()=>{if(anchor)buildAt()};close.onclick=()=>exitInspection();
   chooseView('overview');return;
  }
  markHome('preset-check');const migration=upgradeOfficialPresets(island,world.world);markHome('preset-check-done',{changed:!!migration.changed});
  if(migration.changed&&island.map!==legacyMap)void commitIsland(migration.state,[],{landClear:true}).then(()=>{if(!signal.aborted)announce(stage,'已自动升级 '+migration.upgraded+' 栋旧住宅及官方图纸'+(migration.skipped?'，'+migration.skipped+' 栋为保护原有选址或家具布置暂保留原样':''))}).catch(error=>{if(!signal.aborted)announce(stage,'住宅升级失败：'+error.message)});
  else if(migration.skipped&&island.map!==legacyMap)announce(stage,migration.skipped+' 栋旧住宅为保护原有选址或家具布置暂保留原样');
 }catch(error){
  markHome('app-error');world?.dispose();showStatus(error.message);
  throw error;
 }
}

