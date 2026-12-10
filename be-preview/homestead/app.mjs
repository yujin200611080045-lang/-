import {poseChanged} from './power-policy.mjs?v=1';
import {actionLabel} from './pair-catalog.mjs?v=5';
import {installHomeHUD} from './home-hud.mjs?v=17';
import {installPreparedResources} from './prepared-resources.mjs?v=1';
import {attachIslandOrientation} from './island-orientation.mjs?v=1';
import {readActorPose} from './avatar-navigation.mjs';
import {readHousehold,invite,leave,guestActions,planFromChat,enteredHousehold,residenceEvent} from './household.mjs?v=8';
import {createPartyRuntime} from './party-runtime.mjs?v=21';
import {useAnimal,species} from './animals-state.mjs?v=26';
import {prepareMeal,eatMeal} from './life-food.mjs?v=2';
import {lifeContext,activityPlan} from '../role-life.mjs?v=3';
import {scenarios,validateScenario} from './diagnostic-suite.mjs?v=1';
import {normalizeLook} from '../avatar-look.mjs';
import {readAmbience,soundChannels} from './ambience.mjs?v=3';
import {planReforest} from './harvest.mjs?v=13';
import {upgradeOfficialPresets} from './preset-upgrade.mjs?v=4';
import {mountIsland} from './scene.mjs?v=65';
import {rememberMochi,restoreMochi,forgetMochi,rememberPig,restorePig,forgetPig,rememberHair,restoreHair,forgetHair} from './mochi-device.mjs?v=7';
import {attachOutdoor} from './outdoor-ui.mjs?v=11';
import {readIsland,clearPlacedIsland} from './state.mjs?v=32';
import {prepareIslandHome,swapIsland,originalMap,legacyMap} from './island-migration.mjs?v=5';
import {planTerrainEdit,undoTerrainEdit} from './terrain-construction.mjs?v=2';
import {readWalkSettings,walkDefaults,walkSliders} from './walk-settings.mjs?v=2';
import {startHarvestUI} from './harvest-ui.mjs?v=14';
import {createFurnitureApp} from './furniture-app.mjs?v=14';
import {reconcileFurniture} from './furniture-state.mjs?v=29';
import {announce,createBuildingApp} from './build-app.mjs?v=15';
import {attachBuildingInteractions} from './build-interactions.mjs?v=8';

// Only retain the user-selected File reference in the current phone tab.
// The island releases parsed geometry on exit; the separate device vault is optional.
let sessionMochiFile=null,sessionMochiRemembered=true,sessionPigFile=null,sessionHairFile=null,sessionHairColor="#ffffff";
let sessionAvatarMode='mochi';

export async function startHomestead(stage,{home,save,signal,restart=()=>location.reload(),identity=null}){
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
 const migrationResult=prepareIslandHome(home,defaultQuality);
 if(migrationResult.needsSave){
  status.textContent='正在安全备份旧岛并启用原创地图…';
  try{await save(migrationResult.home)}catch(error){status.textContent='旧岛备份未保存，未执行迁移：'+error.message;stage.removeAttribute('aria-busy');return}
  if(signal.aborted)return;
 }
 home=migrationResult.home;
 let island=readIsland(home,defaultQuality),world,party,harvest,building,interactions,outdoor,furniture,saving=false,firstPerson=false,viewMode='overview';
 const primaryKey=identity?.list()[0]?.key??'primary';
 const poseKey='be-home-pose-v1:'+primaryKey+':'+island.seed+':'+(island.map??'legacy');
 // Position-only exit journal: never overwrite changes made to an animal
 // since the saved island snapshot (e.g. deletion, relocation, or purchase).
 try{const cached=JSON.parse(localStorage.getItem(poseKey+':animals')||'null');if(cached){const rows=island.outdoor.animals.map(a=>{const c=cached[a.id];return c&&a.x===c.from.x&&a.z===c.from.z?{...a,...c.to}:a});island={...island,outdoor:{...island.outdoor,animals:rows}}}}catch{}
 const rawHousehold=home?.island?.household;
 const entry=enteredHousehold(rawHousehold);island={...island,household:entry.household};
 try{const cached=JSON.parse(localStorage.getItem(poseKey+':residents')||'{}');for(const [k,m] of Object.entries(island.household.members))if(cached[k]?.kind===m.kind&&cached[k]?.joined===m.joined&&cached[k]?.updated>=m.updated)island.household.members[k]={...m,position:cached[k].position,activity:cached[k].activity,updated:cached[k].updated}}catch{}
 const eventKey='be-home-residence-events:'+primaryKey+':'+island.seed;
 let pendingResidence=[];try{pendingResidence=JSON.parse(localStorage.getItem(eventKey)||'[]')}catch{}
 const remembered=island.characterPositions?.[primaryKey];if(remembered&&readActorPose(remembered.at))island={...island,characterPosition:remembered.at,characterPositionAt:remembered.savedAt};
 else if(island.characterIdentity&&island.characterIdentity!==primaryKey)island={...island,characterPosition:null,characterPositionAt:0};
 try{const cached=JSON.parse(localStorage.getItem(poseKey)||'null');if(cached?.at&&cached.savedAt>(island.characterPositionAt??0)&&readActorPose(cached.at))island={...island,characterPosition:cached.at,characterPositionAt:cached.savedAt}}catch{}
 // Older saves defaulted to disabled, even when a model was already imported.
 if(!island.playerControlVersion)island={...island,characterEnabled:true,characterIdentity:primaryKey,playerControlVersion:1};
 const displayPanel=document.createElement('details');
 displayPanel.innerHTML='<summary>显示与横屏</summary><label>屏幕布局 <select name="orientationPreference"><option value="auto">自动适配竖屏 / 横屏</option><option value="landscape">强制横屏（支持竖屏锁定）</option></select></label><p>自动模式随浏览器旋转；如果手机或应用锁定竖屏，点顶部「横屏」即可手动旋转画面。再点「竖屏」或「自动」恢复。不改变人物位置或世界。</p>';
 formStatus.before(displayPanel);
 const orientationButton=document.createElement('button');orientationButton.type='button';orientationButton.className='beIslandOrientation';orientationButton.dataset.islandOrientation='';
 stage.querySelector('nav > div').insertBefore(orientationButton,settings);
 const orientation=attachIslandOrientation(stage,orientationButton,signal,{preference:island.orientationPreference,onChange:value=>{fields.orientationPreference.value=value}});
 fields.orientationPreference.value=orientation.get();
 if(document.fullscreenEnabled&&typeof stage.parentElement.requestFullscreen==='function'){
  const fullscreen=document.createElement('button');fullscreen.type='button';fullscreen.textContent='全屏显示';displayPanel.append(fullscreen);
  fullscreen.onclick=async()=>{try{if(document.fullscreenElement){await document.exitFullscreen();fullscreen.textContent='全屏显示'}else{await stage.parentElement.requestFullscreen();fullscreen.textContent='退出全屏';if(fields.orientationPreference.value==='landscape')orientation.set('landscape');}}catch(e){formStatus.textContent='此浏览器不支持原生全屏，可以使用顶部横屏按钮。'}};
 }
 const locator=document.createElement('div');locator.className='beIslandLocate';locator.innerHTML='<button type="button" data-locate-self>定位自己</button><button type="button" data-locate-roles>定位角色</button><div data-locate-list hidden></div><p data-avatar-notice role="status" hidden></p>';stage.append(locator);
 const locateList=locator.querySelector('[data-locate-list]'),avatarNotice=locator.querySelector('[data-avatar-notice]');
 function avatarMessage(value){avatarNotice.textContent=value;avatarNotice.hidden=!value}
 const runButton=document.createElement('button');runButton.type='button';runButton.className='beIslandRun';runButton.textContent='步行 · 切换';runButton.hidden=true;runButton.setAttribute('aria-pressed','false');stage.append(runButton);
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
 const seasons={spring:'春季',summer:'夏季',autumn:'秋季',winter:'冬季'};
 const seasonPanel=document.createElement('details');seasonPanel.innerHTML='<summary>季节与植被预览</summary><p data-season-current></p><label>预览季节 <select data-season-preview><option value="">当前真实季节</option><option value="spring">春季</option><option value="summer">夏季</option><option value="autumn">秋季</option><option value="winter">冬季</option></select></label><p>预览为白天的季节典型景观，只改变岛屿画面，不改变日期、存档和生长进度。</p><button type="button" data-season-apply>查看季节</button>';
 formStatus.before(seasonPanel);const seasonSelect=seasonPanel.querySelector('[data-season-preview]');
 function refreshSeason(){const s=world?.seasonState();if(!s)return;seasonPanel.querySelector('[data-season-current]').textContent='真实季节：'+seasons[s.current]+(s.preview?' · 正在预览 '+seasons[s.preview]:'');seasonSelect.value=s.preview??''}
 seasonPanel.querySelector('[data-season-apply]').onclick=()=>{world?.setSeasonPreview(seasonSelect.value);refreshSeason();dialog.close()};

 const characterPanel=document.createElement('details');
 characterPanel.innerHTML='<summary>3D人物与衣柜 · 麻薯</summary><label><input type="checkbox" data-character-enabled> 显示人物</label><label>服装 <select data-look="outfit"><option value="casual">短袖短裤</option><option value="long">长袖长裤</option></select></label><label>上衣 <input type="color" data-look="topColor"></label><label>下装 <input type="color" data-look="bottomColor"></label><label>鞋子 <input type="color" data-look="shoes"></label><p>俯视点击地面寻路；第三人称使用摇杆。穿搭由面具和角色卡统一管理。</p><label>默认麻薯素体（本机 VRM） <input type="file" accept=".vrm,.glb" data-local-vrm></label><label><input type="checkbox" data-remember-mochi checked> 记住本机模型（无需重复导入）</label><button type="button" data-original-avatar>清除本地模型／启用旧素体备用</button><p data-local-status role="status">默认使用麻薯。首次选择已持有的 VRM 后，可加密保存在此设备浏览器的独立模型库，下次自动恢复。不会上传、同步或写入家园存档；清除浏览器数据后需重选。旧衣柜仅供备用素体使用。</p><fieldset data-mochi-clothes><legend>麻薯衣柜 · 小猪卫衣试穿</legend><p>真实适配款，尚待手机动作验收。</p><label>选择适配版 GLB <input type="file" accept=".glb" data-pig-file></label><button type="button" data-pig-remove>卸下并清除本机卫衣</button><p role="status" data-pig-status>先加载麻薯素体。</p></fieldset><fieldset><legend>麻薯发型 · 铂金短发</legend><label>导入适配版 GLB <input type="file" accept=".glb" data-hair-file></label><label>发色染色 <input type="color" value="#ffffff" data-hair-color></label><button type="button" data-hair-reset>恢复原发色</button><button type="button" data-hair-remove>卸下并清除本机短发</button><p role="status" data-hair-status>先加载麻薯素体。</p><p>小猪卫衣帽子穿戴时暂时隐藏短发，卸下卫衣后恢复。保留原发型骨骼，随行走轻微摆动。</p></fieldset>';
 formStatus.before(characterPanel);
 // Keep the settings entry and device setup; appearance management lives in the existing identity wardrobe.
 const identityField=document.createElement('label');identityField.textContent='当前操控面具 ';
 const identitySelect=document.createElement('select');identityField.append(identitySelect);
 if(identity){for(const item of identity.list().filter(p=>p.kind==='mask'))identitySelect.add(new Option(item.name,item.key));identitySelect.disabled=true;characterPanel.querySelector('summary').after(identityField);identitySelect.value=primaryKey;
  for(const el of characterPanel.querySelectorAll('[data-look]'))el.closest('label').hidden=true;
  for(const el of characterPanel.querySelectorAll('fieldset'))if(el.querySelector('[data-pig-file],[data-hair-file]'))el.hidden=true;
  characterPanel.querySelector('summary').textContent='3D 人物 · 麻薯';
 }
 const householdPanel=document.createElement('details');householdPanel.innerHTML='<summary>共同生活 · 岛上角色</summary><div data-household-list></div><label>邀请角色 <select data-household-invite></select></label><button type="button" data-visit>邀请临时来访</button><button type="button" data-stay>邀请留宿（12 小时）</button><button type="button" data-live>申请共同居住</button><label><input type="checkbox" data-supplies> 允许角色使用岛上已有食材和种子</label><button type="button" data-import-plan>从该角色近期聊天提取待执行安排</button><div data-household-plans></div><p data-household-status role="status"></p><p>邀请依据角色当前状态本地判断；不修改聊天中的关系。点击岛上角色进行互动。最多三位访客／居民。</p>';
 if(identity)formStatus.before(householdPanel);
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
 function inviteRole(kind){try{const key=inviteSelect.value,role=identity.resolve(key);if(role.key!==key)throw Error('请选择角色');if(kind==='resident'&&!confirm('确认申请正式共同居住？'))return;const result=invite(householdDraft,key,kind,role);householdDraft=result.household;householdStatus.textContent=result.reason+(result.accept?'；保存设置后生效。':'');if(result.accept){characterToggle.checked=true;identitySelect.value=identity.list()[0].key;refreshLook()}renderHousehold()}catch(e){householdStatus.textContent=e.message}}
 householdPanel.querySelector('[data-visit]').onclick=()=>inviteRole('visit');householdPanel.querySelector('[data-stay]').onclick=()=>inviteRole('stay');householdPanel.querySelector('[data-live]').onclick=()=>inviteRole('resident');supplies.onchange=()=>{householdDraft.useSupplies=supplies.checked};
 householdPanel.querySelector('[data-import-plan]').onclick=()=>{const k=inviteSelect.value,candidates=planFromChat(k,identity.chatMessages(k));if(!candidates.length){householdStatus.textContent='近期聊天没有识别到明确的未来活动提议';return}const p=candidates[0];if(householdDraft.plans.some(x=>x.id===p.id)){householdStatus.textContent='该安排已经存在';return}householdDraft.plans=[...householdDraft.plans,p].slice(-20);householdStatus.textContent='待执行安排：'+p.action+'；保存后在角色互动中执行，尚未发生。';renderHousehold()};
 const roleActions=document.createElement('section');roleActions.className='beHouseActions';roleActions.hidden=true;roleActions.setAttribute('aria-label','角色生活互动');stage.append(roleActions);
 function showRoleActions(key){interactionKey=key;roleActions.replaceChildren();const title=document.createElement('p');title.textContent=identity.resolve(key).name;roleActions.append(title);const row=document.createElement('div');const accompany=document.createElement('button');accompany.type='button';accompany.textContent='陪伴／自拍';accompany.onclick=()=>{roleActions.hidden=true;hud?.openInvite(key)};row.append(accompany);for(const name of guestActions){const b=document.createElement('button');b.type='button';b.textContent=actionLabel(name);b.onclick=()=>{roleActions.hidden=true;void party?.request(key,name)};row.append(b)}for(const p of island.household?.plans??[]){if(p.key!==key)continue;const b=document.createElement('button');b.type='button';b.textContent='执行安排：'+actionLabel(p.action);b.onclick=()=>{roleActions.hidden=true;void party?.request(key,p.action,p.id)};row.append(b)}const close=document.createElement('button');close.type='button';close.textContent='关闭';close.onclick=()=>{roleActions.hidden=true};row.append(close);roleActions.append(row);roleActions.hidden=false}
 const characterToggle=characterPanel.querySelector('[data-character-enabled]');
 const lookControls=[...characterPanel.querySelectorAll('[data-look]')];
 let characterLook=normalizeLook(island.characterLook);
 const currentIdentity=()=>identity?.resolve(identitySelect.value);
 const refreshLook=()=>{characterLook=normalizeLook(currentIdentity()?.look??island.characterLook,currentIdentity()?.kind);world?.characterLook(characterLook)};
 identitySelect.onchange=()=>{world?.characterStopActivity();refreshLook()};

 function syncCharacter(){characterToggle.checked=island.characterEnabled!==false;if(identity)identitySelect.value=primaryKey;characterLook=normalizeLook(currentIdentity()?.look??island.characterLook,currentIdentity()?.kind);for(const el of lookControls)el.value=characterLook[el.dataset.look];world?.characterLook(characterLook);world?.characterEnable(characterToggle.checked);if(identity)world?.setPrimaryIdentity(currentIdentity().key);if(party&&canvas.style.visibility==='visible')void party.sync()}
 syncCharacter();
 characterToggle.addEventListener('change',()=>{world?.characterEnable(characterToggle.checked);if(characterToggle.checked&&sessionAvatarMode==='mochi'&&!localSelected)characterPanel.open=true},{signal});
 for(const el of lookControls)el.addEventListener('input',()=>{characterLook=normalizeLook({...characterLook,[el.dataset.look]:el.value});world?.characterLook(characterLook)},{signal});
 const rememberBox=characterPanel.querySelector('[data-remember-mochi]');rememberBox.checked=sessionMochiRemembered;
 const localFile=characterPanel.querySelector('[data-local-vrm]'),localStatus=characterPanel.querySelector('[data-local-status]'),originalButton=characterPanel.querySelector('[data-original-avatar]');
 const retry=document.createElement('button');retry.type='button';retry.textContent='重新读取本机麻薯';originalButton.before(retry);
 retry.onclick=()=>void restoreDeviceAvatar();

 let localSelected=false,localRequest=0,localLoading=false;
 const pigFile=characterPanel.querySelector('[data-pig-file]'),pigRemove=characterPanel.querySelector('[data-pig-remove]'),pigStatus=characterPanel.querySelector('[data-pig-status]');
 let pigRequest=0,pigLoading=false,pigWorn=false;
 function pigControls(){pigFile.disabled=!localSelected||pigLoading||pigWorn;pigRemove.disabled=!localSelected||(!pigWorn&&!pigLoading)}
 async function wearPig(file,remember=false){
  if(!file||!localSelected||pigWorn||pigLoading)return;
  const id=++pigRequest;pigLoading=true;pigControls();pigStatus.textContent='正在绑定卫衣骨骼…';
  try{const ok=await world.characterWear(file);if(!ok||signal.aborted||id!==pigRequest)return;sessionPigFile=file;pigWorn=true;pigStatus.textContent='已穿上小猪卫衣（试穿版）。';if(remember){try{await rememberPig(file);if(!signal.aborted&&id===pigRequest)pigStatus.textContent+=' 已记住在本机。'}catch{if(!signal.aborted&&id===pigRequest)pigStatus.textContent+=' 本机保存失败。'}}}
  catch(e){if(!signal.aborted&&id===pigRequest)pigStatus.textContent='试穿失败：'+e.message}
  finally{if(!signal.aborted&&id===pigRequest){pigLoading=false;pigControls()}}
 }
 async function restorePigOutfit(){
  const id=pigRequest;
  try{await installPreparedResources(sessionMochiFile);const file=sessionPigFile??await restorePig();if(!signal.aborted&&id===pigRequest&&localSelected&&file)await wearPig(file)}
  catch{if(!signal.aborted&&id===pigRequest)pigStatus.textContent='无法恢复卫衣，请重新选择。'}
 }
 pigFile.addEventListener('change',()=>{const file=pigFile.files?.[0];pigFile.value='';wearPig(file,true)},{signal});
 pigRemove.addEventListener('click',()=>{const id=++pigRequest;world?.characterUndress();sessionPigFile=null;pigWorn=false;pigLoading=false;pigControls();pigStatus.textContent='已卸下卫衣。';forgetPig().catch(()=>{if(!signal.aborted&&id===pigRequest)pigStatus.textContent='已卸下卫衣，但本机记录清除失败。'})},{signal});
 const hairFile=characterPanel.querySelector('[data-hair-file]'),hairColor=characterPanel.querySelector('[data-hair-color]'),hairReset=characterPanel.querySelector('[data-hair-reset]'),hairRemove=characterPanel.querySelector('[data-hair-remove]'),hairStatus=characterPanel.querySelector('[data-hair-status]');
 let hairRequest=0,hairLoading=false,hairWorn=false;
 try{const value=localStorage.getItem('be-mochi-platinum-color');if(/^#[0-9a-f]{6}$/i.test(value??''))sessionHairColor=value}catch{}
 hairColor.value=sessionHairColor;
 function hairControls(){hairFile.disabled=!localSelected||hairLoading;hairRemove.disabled=!localSelected||(!hairWorn&&!hairLoading);hairColor.disabled=hairReset.disabled=!localSelected||!hairWorn}
 function applyHairColor(color){sessionHairColor=color;hairColor.value=color;world?.characterTintHair(color);try{localStorage.setItem('be-mochi-platinum-color',color)}catch{}}
 async function wearHair(file,remember=false){
  if(!file||!localSelected||hairLoading)return;
  const id=++hairRequest;hairLoading=true;hairControls();hairStatus.textContent='正在加载短发网格及原骨骼…';
  try{const ok=await world.characterWearHair(file);if(!ok||signal.aborted||id!==hairRequest)return;sessionHairFile=file;hairWorn=true;applyHairColor(sessionHairColor);hairStatus.textContent='铂金短发已加载（试装版）。';if(remember){try{await rememberHair(file);if(!signal.aborted&&id===hairRequest)hairStatus.textContent+=' 已记住在本机。'}catch{if(!signal.aborted&&id===hairRequest)hairStatus.textContent+=' 本机保存失败。'}}}
  catch(e){if(!signal.aborted&&id===hairRequest)hairStatus.textContent='发型加载失败：'+e.message}
  finally{if(!signal.aborted&&id===hairRequest){hairLoading=false;hairControls()}}
 }
 async function restoreHairStyle(){const id=hairRequest;try{const file=sessionHairFile??await restoreHair();if(!signal.aborted&&id===hairRequest&&localSelected&&file)await wearHair(file)}catch{if(!signal.aborted&&id===hairRequest)hairStatus.textContent='无法恢复发型，请重新选择。'}}
 hairFile.addEventListener('change',()=>{const file=hairFile.files?.[0];hairFile.value='';wearHair(file,true)},{signal});
 hairColor.addEventListener('input',()=>applyHairColor(hairColor.value),{signal});
 hairReset.addEventListener('click',()=>applyHairColor('#ffffff'),{signal});
 hairRemove.addEventListener('click',()=>{const id=++hairRequest;world?.characterRemoveHair();sessionHairFile=null;hairWorn=false;hairLoading=false;hairControls();hairStatus.textContent='已卸下短发。';forgetHair().catch(()=>{if(!signal.aborted&&id===hairRequest)hairStatus.textContent='已卸下，但本机记录清除失败。'})},{signal});
 function localOptions(active){localSelected=active;for(const el of lookControls)el.disabled=sessionAvatarMode!=='original';pigControls();hairControls()}
 // The old outfit controls are unavailable until the user deliberately chooses the backup.
 localOptions(false);
 async function importMochi(file,showAfterImport=false,saveOnDevice=false){
  if(!file||!world)return;
  localLoading=true;
  const id=++localRequest;localStatus.textContent='正在读取并校验本地 VRM…';localFile.disabled=true;
  try{const info=await world.characterLocal(file);if(signal.aborted||id!==localRequest||!info)return;sessionMochiFile=file;sessionAvatarMode='mochi';pigRequest++;pigWorn=false;pigLoading=false;hairRequest++;hairWorn=false;hairLoading=false;localOptions(true);hairStatus.textContent='可导入铂金短发试装版。';if(!identity){restoreHairStyle();restorePigOutfit()}pigStatus.textContent='服装由当前身份的展柜统一管理。';characterLook=normalizeLook(currentIdentity()?.look??island.characterLook,currentIdentity()?.kind);await world.characterLook(characterLook);if(showAfterImport)characterToggle.checked=true;world.characterEnable(characterToggle.checked);avatarMessage('');if(canvas.style.visibility==='visible')void party?.sync();localStatus.textContent='默认麻薯已加载 · '+info.boneCount+' 根人体映射骨骼。';
   if(saveOnDevice){
    try{if(rememberBox.checked){await rememberMochi(file);sessionMochiRemembered=true;if(!signal.aborted&&id===localRequest)localStatus.textContent='麻薯已记住在本机，下次自动加载。'}else{await forgetMochi();sessionMochiRemembered=false;if(!signal.aborted&&id===localRequest)localStatus.textContent='麻薯已加载，仅本次页面使用。'}}
    catch(e){if(!signal.aborted&&id===localRequest)localStatus.textContent='麻薯已加载；本机保存失败，下次可能需要重选。'}
   }
   if(showAfterImport&&!signal.aborted&&id===localRequest){localStatus.textContent+=' 当前面具已显示。';island={...island,characterEnabled:true}}}
  catch(e){if(!signal.aborted&&id===localRequest){localStatus.textContent='导入失败：'+e.message+'（保留当前人物）';if(!world.characterSnapshot().ready)useBackup('麻薯加载失败：'+e.message+'；旧素体暂时可用')}}
  finally{if(!signal.aborted&&id===localRequest){localLoading=false;localFile.disabled=false}}
 }
 localFile.addEventListener('change',()=>{const file=localFile.files?.[0];localFile.value='';importMochi(file,true,true)},{signal});
 originalButton.addEventListener('click',()=>{if(!confirm('清除本机保存的麻薯素体？这不会删除人物穿搭或岛屿存档。'))return;localRequest++;localLoading=false;pigRequest++;pigWorn=false;pigLoading=false;hairRequest++;hairWorn=false;hairLoading=false;sessionMochiFile=null;sessionMochiRemembered=true;rememberBox.checked=true;sessionAvatarMode='original';localFile.disabled=false;world?.characterOriginal();localOptions(false);avatarMessage('旧素体备用 · 可重新导入麻薯');void party?.sync();localStatus.textContent='已释放本地模型，正在清除本机记录…';const id=localRequest;
  forgetMochi().then(()=>{if(!signal.aborted&&id===localRequest)localStatus.textContent='已清除本机模型，正在使用旧素体备用。'}).catch(()=>{if(!signal.aborted&&id===localRequest)localStatus.textContent='已切回旧素体；本机记录清除失败，请清理此网站数据。'});
 },{signal});
 rememberBox.addEventListener('change',async()=>{
  if(!sessionMochiFile&&!localSelected)return;
  const id=localRequest;
  try{const enabled=rememberBox.checked;if(enabled)await rememberMochi(sessionMochiFile);else await forgetMochi();sessionMochiRemembered=enabled;if(!signal.aborted&&id===localRequest)localStatus.textContent=rememberBox.checked?'麻薯已记住在本机。':'已清除本机保存记录，当前页面仍可使用。'}
  catch(e){if(!signal.aborted&&id===localRequest)localStatus.textContent='本机存储操作失败，请重新尝试。'}
 },{signal});
 let characterTap=null;
 canvas.addEventListener('pointerdown',e=>{if(characterToggle.checked&&(localSelected||sessionAvatarMode==='original')&&viewMode!=='first'&&!stage.dataset.buildMode&&!world?.isHarvesting)characterTap={id:e.pointerId,x:e.clientX,y:e.clientY};else characterTap=null},{signal});
 let lastMoveTap=0;
 canvas.addEventListener('pointerup',e=>{const p=characterTap;characterTap=null;if(!stage.classList.contains('beIslandPhotoMode')&&p&&p.id===e.pointerId&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<7){const key=world?.pickActor(e.clientX,e.clientY);if(key&&party){showRoleActions(key);return}roleActions.hidden=true;if(viewMode!=='overview')return;party?.interrupt();if(!world?.pickFurniture(e.clientX,e.clientY)){const t=performance.now(),run=lastMoveTap>0&&t-lastMoveTap<320;lastMoveTap=t;if(!world?.characterGo(e.clientX,e.clientY,{run}))announce(stage,'该位置暂时不可到达')}}},{signal});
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
 fields.roomName.value=home?.name??'';
 fields.note.value=home?.note??'';
 fields.quality.value=island.quality;fields.powerSaving.checked=island.powerSaving;
 fields.haptics.checked=island.haptics;
 settings.disabled=false;
 settings.onclick=()=>{
  if(saving)return;
  if(sampleTimer)finish(true);
  closeTerrain();harvest?.clear();furniture?.close();interactions?.close();
  formStatus.textContent='';
  refreshSeason();dialog.showModal();
  world?.stopWalking();
  world?.setPaused(true);
 };
 reset.onclick=()=>{closeTerrain();harvest?.clear();furniture?.close();interactions?.close();world?.reset()};
 for(const type of ['contextmenu','selectstart','dragstart'])canvas.addEventListener(type,event=>event.preventDefault(),{signal});
 function chooseView(next){
  if(!world)return;if(!['overview','first','third'].includes(next))next='overview';
  closeTerrain();furniture?.close();interactions?.close();harvest?.clear();locateList.hidden=true;roleActions.hidden=true;
  viewMode=next;firstPerson=next!=='overview';
  if(next==='third'&&!characterToggle.checked){characterToggle.checked=true;world.characterEnable(true)}
  stage.classList.toggle('beHarvFirstPerson',firstPerson);stage.classList.toggle('beThirdPerson',next==='third');stage.dataset.viewMode=next;
  world.setViewMode(next);
  view.textContent=next==='overview'?'俯视 ▾':next==='first'?'第一人称 ▾':'第三人称 ▾';
  view.setAttribute('aria-label','当前'+view.textContent+'，切换视角');
  joystick.hidden=decorate.hidden=!firstPerson;runButton.hidden=!firstPerson;
  reset.title=firstPerson?'恢复跟随镜头':'恢复默认视角';reset.setAttribute('aria-label',reset.title);reset.textContent=firstPerson?'恢复镜头':'恢复视角';
  canvas.setAttribute('aria-label',next==='overview'?'岛屿俯视，拖动平移，双指缩放。':next==='first'?'第一人称，左下摇杆移动、拖动画面转头。':'第三人称，左下摇杆移动，右侧拖动旋转镜头，双指缩放。');
  canvas.focus({preventScroll:true});
 }
 view.onclick=()=>chooseView(viewMode==='overview'?'first':viewMode==='first'?'third':'overview');
 locator.querySelector('[data-locate-self]').onclick=()=>{if(!world)return;characterToggle.checked=true;world.characterEnable(true);chooseView('third');world.reset();if(world.characterSnapshot().ready&&sessionAvatarMode==='mochi')avatarMessage('');if(!world.characterSnapshot().ready)avatarMessage('正在准备人物；可在设置中重新读取本机麻薯。')};
 locator.querySelector('[data-locate-roles]').onclick=()=>{if(!world)return;locateList.hidden=!locateList.hidden;locateList.replaceChildren();for(const key of Object.keys(island.household?.members??{})){const member=island.household.members[key];if(member.kind!=='resident'&&member.until<Date.now())continue;const row=document.createElement('button');row.type='button';row.textContent=identity?.resolve(key)?.name??key;row.onclick=()=>{if(!world.actorSnapshot(key)?.ready){avatarMessage('角色正在加载，请稍候');void party?.sync();return}chooseView('overview');world.locateActor(key);locateList.hidden=true;avatarMessage('已定位 '+(identity?.resolve(key)?.name??key)+' · 点击人物互动。')};locateList.append(row)}if(!locateList.children.length)locateList.textContent='暂无来访或共同居民';};
 const reforestButton=document.createElement('button');reforestButton.type='button';reforestButton.textContent='恢复附近森林';formStatus.before(reforestButton);
 reforestButton.onclick=async()=>{if(saving||!world)return;try{const result=planReforest(island,world.world,world.cameraLocation());if(!result.count){formStatus.textContent='附近 12 米没有可恢复树木（需清除树桩与倒木，并避开设施）';return}await commitIsland(result.state,result.events,{landClear:true});formStatus.textContent='已种下 '+result.count+' 棵幼树，会随时间慢慢长成森林。'}catch(error){formStatus.textContent=error.message}};
 const performancePanel=document.createElement('details');
 performancePanel.innerHTML='<summary>真机性能诊断（7个场景）</summary><p>每场景10秒。报告仅在本机生成，不修改存档、不上传。固定同一画质，保持页面前台；第一人称和人物移动按提示操作。</p><select data-render-scenario aria-label="诊断场景"></select><p data-render-guide></p><button type="button" data-render-prepare>定位场景</button><button type="button" data-render-sample>开始10秒采样</button><button type="button" data-render-skip>标记不可测试</button><button type="button" data-render-copy hidden>复制全部报告</button><button type="button" data-render-export hidden>导出JSON</button><pre data-render-report style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;max-height:240px;overflow:auto"></pre>';
 formStatus.before(performancePanel);
 const perf=key=>performancePanel.querySelector('[data-render-'+key+']');
 const sampleButton=perf('sample'),reportCopy=perf('copy'),reportText=perf('report'),scenarioSelect=perf('scenario'),exportButton=perf('export');
 for(const [id,label] of scenarios){const option=document.createElement('option');option.value=id;option.textContent=label;scenarioSelect.append(option)}
 let sampleTimer=0,performanceReport={schema:2,version:'0.10.1.138',browser:navigator.userAgent,createdAt:new Date().toISOString(),scenes:{}},samplingId='';
 const guide=()=>{perf('guide').textContent=scenarios.find(s=>s[0]===scenarioSelect.value)[2]};scenarioSelect.onchange=guide;guide();
 function report(){
  const rows=Object.entries(performanceReport.scenes);
  reportCopy.hidden=exportButton.hidden=!rows.length;
  reportText.textContent=scenarios.map(([id,label])=>{const p=performanceReport.scenes[id],f=p?.frameMetrics;return label+'：'+(!p?'待测':p.skipped?'不可测试':(p.valid?'有效':'需重测（'+p.reason+'）')+(f?' · 平均/最低/1% Low '+[f.average,f.minimum,f.onePercentLow].map(n=>n.toFixed(1)).join('/')+' FPS':'')+(p.hardware?.software?' · 软件渲染':''))}).join('\n');
  if(rows.length)reportText.textContent+='\n详细 CPU/GPU、LOD、资源、长帧、分辨率数据见复制或导出报告。软件渲染结果不能作为真机验收。';
 }
 function prepare(){
  if(!world||saving||sampleTimer)return;
  const id=scenarioSelect.value;
  if(['spawn','forest','water','walk','building'].includes(id))chooseView('first');
  if(['overview','avatar'].includes(id)&&firstPerson)chooseView('overview');
  if(!world.prepareScenario(id)){formStatus.textContent='未找到可通行的相应位置，请手动定位。';return false}
  dialog.close();world.setPaused(false);announce(stage,id==='avatar'||id==='building'||id==='walk'?'请手动到达测试位置，再打开设置开始采样。':'已定位；请等待素材加载稳定，再打开设置开始采样。');return true;
 }
 perf('prepare').onclick=prepare;
 function finish(interrupted=false){
  clearTimeout(sampleTimer);sampleTimer=0;sampleButton.disabled=false;harvest?.setReady(!status.textContent);
  if(signal.aborted||!world)return;
  const p=world.finishPerformanceSample();if(!p)return;
  p.interrupted||=interrupted;const reason=validateScenario(samplingId,p);
  performanceReport.scenes[samplingId]={...p,valid:!reason,reason};
  report();performancePanel.open=true;announce(stage,reason?'采样需重测，请打开设置查看原因':'10秒采样完成，请打开设置查看或继续下一场景');
 }
 sampleButton.onclick=()=>{
  if(!world||saving||sampleTimer)return;
  samplingId=scenarioSelect.value;
  dialog.close();world.setPaused(false);
  if(!world.startPerformanceSample())return;
  harvest?.clear();harvest?.setReady(false);sampleButton.disabled=true;sampleTimer=setTimeout(()=>finish(),10000);
  announce(stage,'采样10秒：'+scenarios.find(s=>s[0]===samplingId)[1]+'。'+scenarios.find(s=>s[0]===samplingId)[2]);
 };
 perf('skip').onclick=()=>{if(sampleTimer)return;performanceReport.scenes[scenarioSelect.value]={skipped:true,valid:false,reason:'用户标记当前场景不可测试'};report()};
 const jsonReport=()=>JSON.stringify(performanceReport,null,2);
 reportCopy.onclick=async()=>{try{await navigator.clipboard.writeText(jsonReport());reportCopy.textContent='已复制'}catch{reportText.textContent=jsonReport();reportCopy.textContent='可长按选取复制'}};
 exportButton.onclick=()=>{const url=URL.createObjectURL(new Blob([jsonReport()],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download='家园性能诊断-'+Date.now()+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),10000)};
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&sampleTimer)finish(true)},{signal});
 signal.addEventListener('abort',()=>clearTimeout(sampleTimer),{once:true});
 const travel=document.createElement('details');travel.innerHTML='<summary>岛屿地图与出行</summary><canvas width="240" height="240" aria-label="岛屿地图" style="width:100%;max-width:300px;touch-action:manipulation"></canvas><p data-travel-status></p><button type="button" data-home>返回住宅</button><button type="button" data-save>记录当前位置</button><select aria-label="传送点"></select><button type="button" data-jump>前往传送点</button><button type="button" data-delete>删除传送点</button>';formStatus.before(travel);
 const mapCanvas=travel.querySelector('canvas'),mapCtx=mapCanvas.getContext('2d'),travelStatus=travel.querySelector('[data-travel-status]'),waypointSelect=travel.querySelector('select'),waypointKey=poseKey+':waypoints';
 let waypoints=[];try{const saved=JSON.parse(localStorage.getItem(waypointKey)||'[]');if(Array.isArray(saved))waypoints=saved.filter(p=>typeof p.name==='string'&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Number.isFinite(p.feet)).slice(0,100)}catch{}
 function updateWaypoints(){waypointSelect.replaceChildren(...waypoints.map((p,i)=>new Option(p.name,String(i))));try{localStorage.setItem(waypointKey,JSON.stringify(waypoints))}catch{travelStatus.textContent='传送点无法保存至本机'}}
 updateWaypoints();
 const mapSpan=()=>world?.world.terrain.overviewSpan??133;
 function drawTravel(){if(!world||!mapCtx)return;const span=mapSpan(),n=80;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const p=world.world.terrain.sample((i+.5)/n*span*2-span,(j+.5)/n*span*2-span);mapCtx.fillStyle=p.wet<0?'#769ba6':p.slope>.65?'#a2a18b':'#819b71';mapCtx.fillRect(i*3,j*3,3,3)}
 const mark=(p,color)=>{if(!p)return;mapCtx.fillStyle=color;mapCtx.beginPath();mapCtx.arc((p.x/span+1)*120,(p.z/span+1)*120,4,0,Math.PI*2);mapCtx.fill()};for(const p of waypoints)mark(p,'#fff0bc');for(const p of world.world.homeEntrances())mark(p,'#d6ad8b');mark(currentPose(),'#ffffff')}
 travel.addEventListener('toggle',()=>{if(travel.open)drawTravel()},{signal});
 mapCanvas.onclick=e=>{if(!world)return;const b=mapCanvas.getBoundingClientRect(),span=mapSpan(),p={x:((e.clientX-b.left)/b.width*2-1)*span,z:((e.clientY-b.top)/b.height*2-1)*span};travelStatus.textContent=world.characterGoPoint(p)?'正在寻路，手动移动可取消':'无法找到可通行路线'};
 travel.querySelector('[data-save]').onclick=()=>{const p=currentPose();if(!p||waypoints.length>=100)return;const name=prompt('传送点名称');if(!name?.trim())return;waypoints.push({...p,name:name.trim().slice(0,40)});updateWaypoints();drawTravel()};
 travel.querySelector('[data-delete]').onclick=()=>{if(waypointSelect.selectedIndex<0)return;waypoints.splice(waypointSelect.selectedIndex,1);updateWaypoints();drawTravel()};
 function jumpTo(p){if(!p||!world)return;const ok=world.travelPoint(p);travelStatus.textContent=ok?'已到达':'目的地附近没有安全落点';if(ok){persistPose();drawTravel()}}
 travel.querySelector('[data-jump]').onclick=()=>jumpTo(waypoints[waypointSelect.selectedIndex]);
 travel.querySelector('[data-home]').onclick=()=>{const p=currentPose();if(!p||!world)return;const entries=world.world.homeEntrances().slice().sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));if(entries.length)jumpTo(entries[0]);else travelStatus.textContent='尚未建造住宅'};
 const mapPanel=document.createElement('details');mapPanel.innerHTML='<summary>岛屿与存档</summary><p data-map-status></p><button type="button" data-map-swap></button><button type="button" data-map-backup>导出完整岛屿备份 JSON</button>';formStatus.before(mapPanel);
 const swap=mapPanel.querySelector('[data-map-swap]'),targetMap=island.map===originalMap?legacyMap:originalMap;
 mapPanel.querySelector('[data-map-status]').textContent=island.map===originalMap?(home.islandArchive?.[legacyMap]?'当前：原创正式岛屿（28.4%水域）。旧岛完整保留在备份中；可携带用品与能安全落地的宠物已迁移，旧建筑、牧场及坐标记录留在旧岛。':'当前：原创正式岛屿（28.4%水域），没有旧岛备份。'):'当前：已恢复旧岛。原创岛的建设进度独立保存。';
 swap.textContent=targetMap===legacyMap?'恢复旧岛（保留新版进度）':'返回原创新版岛屿';swap.hidden=!home.islandArchive?.[targetMap];
 async function saveAndRestart(nextHome){
  if(saving||sampleTimer)return;
  saving=true;
  try{await save(nextHome);if(!signal.aborted)restart()}catch(error){formStatus.textContent='保存失败：'+error.message;announce(stage,error.message);throw error}finally{saving=false}
 }
 swap.onclick=async()=>{
  if(saving||!world)return;
  try{const current={...home,island:world.snapshotAnimals(island)};await saveAndRestart(swapIsland(current,targetMap))}catch(e){formStatus.textContent=e.message}
 };
 mapPanel.querySelector('[data-map-backup]').onclick=()=>{
  const payload={...home,island:world?.snapshotAnimals(island)??island},url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='家园双岛备份-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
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
 const photoButton=document.createElement('button');photoButton.type='button';photoButton.textContent='进入摄影模式';formStatus.before(photoButton);
 const photoBar=document.createElement('div');photoBar.className='beIslandPhotoBar';photoBar.hidden=true;
 photoBar.innerHTML='<button type="button" data-photo-capture>拍照</button><button type="button" data-photo-exit>退出摄影</button>';
 stage.append(photoBar);
 photoButton.onclick=()=>{dialog.close();void hud?.openPhoto()};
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
  fields.roomName.value=home?.name??'';
  fields.note.value=home?.note??'';
  if(!signal.aborted){
   loadWalk(island.walk);
   world?.setPaused(Boolean(document.getElementById('beWardrobeOverlay')));
   if(firstPerson)canvas.focus({preventScroll:true});
  }
 },{signal});
 form.onsubmit=async event=>{
  event.preventDefault();
  if(saving)return;
  saving=true;
  const controls=[...form.querySelectorAll('button,input,textarea,select')];
  const next={
   ...home,
   name:fields.roomName.value.trim(),
   note:fields.note.value.trim(),
   island:{...island,quality:fields.quality.value,powerSaving:fields.powerSaving.checked,ambience:readSound(),haptics:fields.haptics.checked,walk:walkValues(),orientationPreference:fields.orientationPreference.value,playerControlVersion:1,characterEnabled:characterToggle.checked,characterPosition:currentPose()??island.characterPosition,characterPositionAt:Date.now(),characterPositions:positionMap(island),characterLook:currentIdentity()?.kind==='card'?island.characterLook:characterLook,characterIdentity:identitySelect.value||island.characterIdentity,household:{...householdDraft,members:Object.fromEntries(Object.entries(householdDraft.members).map(([k,m])=>[k,{...m,position:world?.standingPose(k)??m.position}]))}},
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
   if(sessionAvatarMode!=='original')for(const el of lookControls)el.disabled=true;
   localFile.disabled=localLoading;pigControls();
  }
 };
 async function commitIsland(next,events,options){
  if(sampleTimer)throw new Error('性能诊断期间不修改存档，请等待采样结束');
  if(saving)throw new Error('正在保存，请稍候');
  saving=true;
  try{
   next=world.snapshotAnimals(reconcileFurniture(next,island));
   next={...next,playerControlVersion:1,characterIdentity:primaryKey,characterPosition:currentPose()??next.characterPosition,characterPositionAt:Date.now(),characterPositions:positionMap(next)};
   const updated={...home,island:next};
   await save(updated);
   const oldRoster=island.household;home=updated;island=next;queueTransitions(oldRoster,island.household);
   if(!signal.aborted&&!options?.persistOnly)world.apply(next,events,options);
  }finally{saving=false;void flushResidence()}
 }
 function currentPose(){return world?.standingPose(primaryKey)??null}
 function positionMap(next){const at=currentPose();return {...next.characterPositions,...(at?{[primaryKey]:{at,savedAt:Date.now()}}:{})}}
 function queueResidence(key,kind,at=Date.now(),pos){const event=residenceEvent(key,primaryKey,kind,at,pos??currentPose()??island.characterPosition);if(event&&!pendingResidence.some(e=>e.id===event.id)){pendingResidence.push(event);try{localStorage.setItem(eventKey,JSON.stringify(pendingResidence))}catch{}}}
 function queueTransitions(before,after){const old=before?.members??{},next=after?.members??{};for(const [k,m] of Object.entries(next))if(!old[k]||old[k].kind!==m.kind||m.kind==='stay'&&old[k].until!==m.until)queueResidence(k,m.kind,m.updated);for(const [k,m] of Object.entries(old))if(!next[k])queueResidence(k,'leave',m.until&&m.until<Date.now()?m.until:Date.now(),m.position)}
 let flushingResidence=false;
 async function flushResidence(){if(!identity||flushingResidence||saving||signal.aborted)return;flushingResidence=true;try{while(pendingResidence.length){await identity.recordShared(pendingResidence[0]);pendingResidence.shift();try{localStorage.setItem(eventKey,JSON.stringify(pendingResidence))}catch{}}}catch(e){console.warn('来访事件稍后同步',e.message)}finally{flushingResidence=false}}
 async function updateResidence(key,kind='visit',hours=12){const before=island.household;let h;if(kind==='leave')h=leave(before,key);else{const r=invite(before,key,kind,identity.resolve(key,primaryKey),Date.now(),hours);if(!r.accept){announce(stage,r.reason);return false}h=r.household}characterToggle.checked=true;world.characterEnable(true);await commitIsland({...island,household:h,characterEnabled:true},[]);await party?.sync();void flushResidence();announce(stage,kind==='leave'?'已结束访问':kind==='stay'?'双方已同意停留':kind==='resident'?'双方已同意共同居住':'已邀请角色临时来访');return true}
 async function expireVisits(){const h=readHousehold(island.household);if(Object.keys(h.members).length!==Object.keys(island.household?.members??{}).length){await commitIsland({...island,household:h},[])}void flushResidence()}

 let lastPersistedPose=null,lastResidentSave=0;
 function persistPose(force=false){
  if(canvas.style.visibility!=='visible'||!world)return;
  const snap=world.characterSnapshot(),rough=snap?.at?{...snap.at,yaw:snap.yaw}:null,now=Date.now();
  if(force||poseChanged(rough,lastPersistedPose)){const at=currentPose();if(at){try{localStorage.setItem(poseKey,JSON.stringify({at,savedAt:now}));lastPersistedPose=at}catch{}}}
  if(force||now-lastResidentSave>=10000){try{const h=party?.snapshot();if(h?.members&&Object.keys(h.members).length)localStorage.setItem(poseKey+':residents',JSON.stringify(h.members));lastResidentSave=now}catch{}}
 }
 function useBackup(message){
  sessionAvatarMode='original';localOptions(false);world.characterOriginal();world.characterEnable(characterToggle.checked);
  localStatus.textContent=message;avatarMessage(message);if(canvas.style.visibility==='visible')void party?.sync();
 }
 async function restoreDeviceAvatar(){
  if(!world||localLoading)return;const id=++localRequest;localLoading=true;localStatus.textContent='正在检查本机麻薯模型…';localFile.disabled=true;
  try{const file=(!sessionMochiRemembered&&sessionMochiFile)?sessionMochiFile:(await restoreMochi()??sessionMochiFile);
   if(signal.aborted||id!==localRequest)return;
   if(file){rememberBox.checked=sessionMochiRemembered;localLoading=false;await importMochi(file);return}
   useBackup('未找到本机麻薯 · 暂用原有备用素体；首次导入后自动复用。');
  }catch(e){if(!signal.aborted&&id===localRequest)useBackup('本机麻薯读取失败 · 暂用备用素体；可在设置中重试。')}
  finally{if(!signal.aborted&&id===localRequest){localLoading=false;localFile.disabled=false}}
 }
 try{
  world=mountIsland(stage,island,signal,showStatus,{playerControl:true,deferFirstFrame:true,onManualMove:()=>party?.interrupt()});
  if(identity)party=createPartyRuntime({world,identity,state:()=>island,commit:commitIsland,record:async event=>{await identity.recordShared(event);if(event.planId)await commitIsland({...island,household:{...island.household,plans:(island.household?.plans??[]).filter(p=>p.id!==event.planId)}},[])},notice:m=>announce(stage,m),primary:()=>currentIdentity().key,enabled:()=>characterToggle.checked,asset:()=>sessionMochiFile,mode:()=>sessionAvatarMode,signal,offer:(...args)=>hud?.offer(...args),
   freePhoto:()=>stage.classList.contains('bePhotoTravel'),onExpired:expireVisits,canRun:()=>!document.hidden&&!dialog.open&&!saving&&!stage.dataset.buildMode&&!sampleTimer&&!document.getElementById('beWardrobeOverlay')&&(!stage.classList.contains('beIslandPhotoMode')||stage.classList.contains('bePhotoTravel'))});
  hud=installHomeHUD({stage,identity,primary:()=>primaryKey,world:()=>world,party:()=>party,roster:()=>readHousehold(island.household).members,notice:m=>announce(stage,m),closePanels:()=>{closeTerrain();harvest?.clear();furniture?.close();interactions?.close();outdoor?.close();roleActions.hidden=true;locateList.hidden=true},viewMode:()=>viewMode,chooseView,settings,orientation:orientationButton,reset,decorate,locator,photoBar,signal,
   invite:updateResidence,asset:()=>sessionMochiFile,look:()=>characterLook});
  renderHousehold();syncCharacter();showStatus('正在恢复上次的位置与人物…',true);
  // An opaque wardrobe iframe should not run a second 3D engine behind it.
  let wardrobeOpen=false;const overlayObserver=new MutationObserver(()=>{const open=Boolean(document.getElementById('beWardrobeOverlay'));if(open!==wardrobeOpen){wardrobeOpen=open;world.setPaused(open||dialog.open)}});overlayObserver.observe(document.body,{childList:true});signal.addEventListener('abort',()=>overlayObserver.disconnect(),{once:true});
  const poseTimer=setInterval(()=>{if(canvas.style.visibility!=='visible'||document.hidden||wardrobeOpen)return;void flushResidence();decorate.hidden=!firstPerson||!world.indoorLocation();persistPose();const p=world?.characterSnapshot();if(p?.error)avatarMessage('人物加载失败：'+p.error+'；请在设置中重试。');},2000);
  for(const {key,member} of entry.departed)if(!pendingResidence.some(e=>e.action==='结束访问或居住'&&e.participants.includes(key)))queueResidence(key,'leave',member.until??Date.now(),member.position??island.characterPosition);
  let closedEntry=false;function closeEntry(){if(closedEntry)return;closedEntry=true;persistPose(true);for(const [key,m] of Object.entries(island.household?.members??{}))if(m.kind==='visit')queueResidence(key,'leave',Date.now(),world?.standingPose(key)??m.position);try{localStorage.setItem(poseKey+':residents',JSON.stringify(party?.snapshot()?.members??{}))}catch{}}
  window.addEventListener('pagehide',closeEntry,{signal});signal.addEventListener('abort',()=>{clearInterval(poseTimer);closeEntry()},{once:true});document.addEventListener('visibilitychange',()=>{if(document.hidden)persistPose(true)},{signal});
  if(entry.departed.length)void commitIsland(island,[]).catch(e=>console.warn('来访清理稍后保存',e.message));void flushResidence();
  const enterOverview=()=>{
   const location=world.cameraLocation();
   if(firstPerson)chooseView('overview');
   return location;
  };
  outdoor=attachOutdoor(stage,{scene:world,state:()=>island,commit:commitIsland,signal,enterOverview,returnToBuild:()=>building.open()});
  const approach=target=>{if(!firstPerson)chooseView('first');world.walkTo(target)};
  let pendingAction=null,petTarget=null,lifeBusy=false,lastPlan='',lastWalk=0;
  async function lifeAction(id,name,details,automatic=false){
   party?.interrupt();const snap=world.characterSnapshot(),person=currentIdentity();
   if(!automatic&&name==='用餐'&&!island.inventory.homeMeal){announce(stage,'请先在炉灶制作料理');return false}
   if(!snap.ready){announce(stage,'请先在设置中显示人物，并移动到家具附近');return false}
   if(!world.characterActivity(id,name)){if(!automatic)announce(stage,'无法安全到达家具，请检查门、入口及家具周围空间');return false}
   if(!automatic&&details?.spots.some(spot=>spot.bed)&&viewMode!=='third')chooseView('third');
   pendingAction={id,name,person,automatic};
   if(!automatic)announce(stage,'正在走向家具 · '+name);
   if(!automatic&&details?.spots.some(spot=>spot.bed)&&name!=='睡觉'&&details.blanket!=='open'){
    try{const saved=island.furniture;await commitIsland({...island,furniture:{...saved,items:saved.items.map(item=>item.id===id?{...item,interaction:{...item.interaction,blanket:'open'}}:item)}},[])}catch(error){announce(stage,error.message)}
   }
   return true;
  }
  furniture=createFurnitureApp(stage,{scene:world,state:()=>island,commit:commitIsland,signal,enterOverview,approach,onLifeAction:lifeAction,
   onNotice:message=>announce(stage,message)});
  async function tickLife(){
   if(canvas.style.visibility!=='visible'||signal.aborted||document.hidden||dialog.open||saving||document.getElementById('beWardrobeOverlay')||stage.dataset.buildMode||sampleTimer||stage.classList.contains('beIslandPhotoMode')&&!stage.classList.contains('bePhotoTravel')||lifeBusy)return;
   lifeBusy=true;try{
   await party?.tick();if(stage.classList.contains('beIslandPhotoMode')||party?.hasMeeting())return;
   const snap=world.characterSnapshot(),p=currentIdentity();
   if(p){world.actorSetState?.(p.key,p.state);world.actorWeather?.(p.key,lifeContext(island.seed,Date.now(),p.state??{}).raining)}
   if(pendingAction&&snap.activity?.id===pendingAction.id){
    if(snap.activity.phase==='active'){const a=pendingAction;pendingAction=null;
     if(!a.automatic)announce(stage,a.name+' · 已到达');
     if(a.person?.kind==='card')try{await identity.recordActivity(a.person.key,a.name,lifeContext(island.seed,Date.now(),a.person.state??{}),snap.at)}catch(e){console.warn('生活记录',e.message)}

     if(!a.automatic&&['烹饪','用餐'].includes(a.name))try{await commitIsland(a.name==='烹饪'?prepareMeal(island):eatMeal(island),[]);announce(stage,a.name==='烹饪'?'已制作一份家常料理':'已享用一份家常料理')}catch(e){announce(stage,e.message)}

     if(['换装','保存穿搭','整理发型与饰品','查看外观','调整姿势'].includes(a.name)&&a.person&&!a.automatic){identity.open(a.person.key,refreshLook,a.name);}
    }else if(snap.activity.phase==='ended')pendingAction=null;
   }
   if(petTarget&&p?.key!==petTarget.key)petTarget=null;
   if(petTarget&&p?.key===petTarget.key&&!snap.moving&&snap.ready){
    const target=world.snapshotAnimals(island).outdoor.animals.find(a=>a.id===petTarget.id);petTarget=null;
    if(target&&Math.hypot(target.x-snap.at.x,target.z-snap.at.z)<1.3){try{world.characterWorkGesture?.('抚摸宠物',target);await commitIsland(useAnimal(island,target.id,'pet'),[]);await identity.recordActivity(p.key,'与宠物互动',lifeContext(island.seed,Date.now(),p.state??{}),snap.at)}catch(e){console.warn('宠物互动',e.message)}}
   }
   if(!p||p.kind!=='card'||!snap.ready||firstPerson||!identity||!characterToggle.checked)return;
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
     for(let i=0;i<4;i++){const a=(Date.now()/1000+i*2.399),x=snap.at.x+Math.cos(a)*3,z=snap.at.z+Math.sin(a)*3;if(world.characterGoPoint({x,z})){await identity.recordActivity(p.key,'散步',ctx,snap.at);break}}
    }
   }catch(e){console.warn('生活调度',e.message)}finally{lifeBusy=false}
  }
  const lifeTimer=setInterval(tickLife,1000);signal.addEventListener('abort',()=>clearInterval(lifeTimer),{once:true});
  building=createBuildingApp(stage,{scene:world,state:()=>island,commit:commitIsland,signal,enterOverview,
   openOutdoor:category=>outdoor.open(category),openFurniture:()=>furniture.open()});
  decorate.onclick=()=>{
   const target=world.indoorLocation();
   if(target){interactions?.close();harvest?.clear();furniture.open(target.house,target.floor)}
   else announce(stage,'请先进入房屋内部');
  };
  interactions=attachBuildingInteractions(stage,{scene:world,building,state:()=>island,commit:commitIsland,signal,firstPerson:()=>firstPerson,
   approach,decorate:(house,floor)=>furniture.open(house,floor),
  });
  harvest=startHarvestUI(stage,{scene:world,state:()=>island,commit:commitIsland,signal,openBuild:()=>{closeTerrain();outdoor.close();building.open()}});
  function saveAnimalPositions(force=false){
   if(saving||sampleTimer)return null;
   persistPose(force);
   const p=currentPose(),q=island.characterPosition;
   const old=island.outdoor.animals,next=world.snapshotAnimals(island);
   const h=party?.snapshot(),previous=island.household?.members??{};
   const residentChanged=h&&Object.entries(h.members??{}).some(([key,m])=>!previous[key]||poseChanged(m.position,previous[key].position,.15)||m.activity!==previous[key].activity);
   const animalChanged=next.outdoor.animals.some((a,i)=>!old[i]||Math.hypot(a.x-old[i].x,a.z-old[i].z)>.18);
   if(force||p&&poseChanged(p,q,.15)||animalChanged||residentChanged)return commitIsland({...next,...(h?{household:h}:{})},[],{persistOnly:true});
   return null;
  }
  const rememberAnimals=setInterval(()=>{
   if(document.hidden||wardrobeOpen||dialog.open||stage.dataset.buildMode||stage.querySelector('.beOutdoorPanel:not([hidden])'))return;
   saveAnimalPositions()?.catch(()=>{});
  },30000);
  const back=stage.querySelector('[data-island-back]'),exit=back.onclick;
  back.onclick=()=>{
   if(signal.aborted)return;back.disabled=true;
   // The original handler serialized the complete chat database and then
   // rebuilt the 3D scene immediately before destroying it. Neither is needed
   // for SPA navigation; save the small position journal before disposal.
   try{world.setPaused(true);closeEntry();const next=world.snapshotAnimals(island),rows={};for(const a of next.outdoor.animals){const old=(home.island?.outdoor?.animals??island.outdoor.animals).find(b=>b.id===a.id);if(old)rows[a.id]={from:{x:old.x,z:old.z},to:{x:a.x,z:a.z,y:a.y}}}localStorage.setItem(poseKey+':animals',JSON.stringify(rows))}catch(e){console.warn('家园退出位置缓存',e.message)}
   exit();
  };
  signal.addEventListener('abort',()=>clearInterval(rememberAnimals),{once:true});
  await restoreDeviceAvatar();if(signal.aborted)return;
  // Restore camera only after the real body dimensions and saved floor are resolved.
  if(characterToggle.checked){const deadline=performance.now()+8000;while(!signal.aborted&&!world.characterSnapshot().ready&&!world.characterSnapshot().error&&performance.now()<deadline)await new Promise(r=>setTimeout(r,80))}
  if(signal.aborted)return;chooseView('third');world.readyFrame();canvas.style.visibility='visible';showStatus('');void party?.sync();
  if(migrationResult.migrated)announce(stage,'新版原创岛已启用；旧岛完整备份可在设置 → 岛屿与存档恢复');
  const migration=upgradeOfficialPresets(island,world.world);
  if(migration.changed&&island.map!==legacyMap)void commitIsland(migration.state,[],{landClear:true}).then(()=>{if(!signal.aborted)announce(stage,'已自动升级 '+migration.upgraded+' 栋旧住宅及官方图纸'+(migration.skipped?'，'+migration.skipped+' 栋因选址冲突暂保留原样':''))}).catch(error=>{if(!signal.aborted)announce(stage,'住宅升级失败：'+error.message)});
  else if(migration.skipped&&island.map!==legacyMap)announce(stage,migration.skipped+' 栋旧住宅因选址冲突暂保留原样');
 }catch(error){
  showStatus(error.message);
  console.error(error);
 }
}

