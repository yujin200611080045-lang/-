import {checkOutput,outputGuide} from "./online-n3-output.mjs?v=38";
import {fitRequest,protectedText} from "./online-n3-budget.mjs?v=4";
import * as onlineN3 from './online-n3.mjs?v=48';
import {createX} from './phone-x.mjs?v=4';
import * as healthApp from './phone-health.mjs?v=3';
import * as chatRows from './phone-chat-rows.mjs?v=7';
import * as chatReceipts from './phone-chat-receipts.mjs?v=2';
import * as stickerLibrary from './phone-sticker-library.mjs?v=1';
import {installPageTrace} from './phone-page-lifecycle.mjs?v=2';
import * as promptRegistry from './phone-prompt-registry.mjs?v=1';
import * as roleSchedule from './role-schedule.mjs?v=2';
import * as archiveVoice from './cognitive-archive-voice.mjs?v=1';
import {cognitivePerspective} from './cognitive-perspective.mjs?v=2';
import {createModelTasks} from './phone-model-tasks.mjs?v=8';
import {createHistoryIndex} from './phone-history-index.mjs?v=2';
import {createImageValidator} from './phone-image-cache.mjs?v=1';
import {loadPhoneRow,readPhoneRow,checkpointPhoneRow,appendPhoneRow,journalEntry,replyJournalEntry,JOURNAL_MAX,JOURNAL_BYTES} from './phone-store.mjs?v=2';
import {patchChatRows,createChatRowMemo,createChatImageSources} from './chat-row-patch.mjs?v=3';
import {backupLimit,createBackup,readBackup,readArchives,restoreArchives,portableMain} from './phone-backup.mjs?v=3';
import {createSnapshotPacker} from './phone-save-pack.mjs?v=4';
import * as chatRepeat from './chat-repeat-guard.mjs?v=5';
import {createImageService,installMealImageBridge} from './phone-image-api.mjs?v=4';
import {createVideoService,downloadPetVideoInApp} from './phone-video-api.mjs?v=18';
import * as coupleMeals from './phone-couple-meals.mjs?v=26';
import * as couplePets from './phone-couple-pets.mjs?v=7';
import * as petFrameFit from './phone-pet-frame-fit.mjs?v=1';
import * as coupleSpace from './phone-couple-space.mjs?v=18';
import * as peaceApple from './phone-peace-apple.mjs?v=2';
import * as floatingProfile from './phone-floating-profile.mjs?v=2';
import * as terrarium from './phone-terrarium.mjs?v=1';
import * as snowflake from './phone-snowflake.mjs?v=1';

import * as socialCognition from './phone-social-cognition.mjs?v=3';
import {startSocialNotices} from './phone-social-notices.mjs?v=4';
import * as offline from './phone-offline.mjs?v=78';
import {requestIslandMotion} from './homestead/island-orientation.mjs?v=3';
import {applyPageLayout} from './phone-page-layout.mjs?v=5';
import {behaviorMessages,parseBehaviorDecision,behaviorInstruction} from './cognitive-behavior.mjs?v=24';
import * as roleLife from './role-life.mjs?v=3';


import {buildCognitiveExport,savedExperiment,stripExportCredentials,compactCognitiveExport,incrementalCognitiveExport} from './cognitive-export.mjs?v=9';
import * as memorySummary from './memory-summary.mjs?v=13';
import {initializationMessages} from './cognitive-initialization.mjs?v=10';
import {CognitiveCore,acknowledgementCue,sharingInvitation,splitCognitiveReply,parseCognitivePayload,recoverFastCognition,replayMessages,reflectionMessages} from './cognitive-core.mjs?v=251';
import * as chatContrast from './chat-contrast.mjs?v=17';
import { attachChatHeaderWeather } from './chat-header-weather.mjs?v=3';
import { normalizeLook } from './avatar-look.mjs?v=8';
import * as desktop from './phone-desktop.mjs?v=82';
import { mountCourseWidget,courseTileMarkup } from './phone-course-widget.mjs?v=5';
import {mountTodoWidget,todoTileMarkup,openTodoAppearance} from './phone-todo-widget.mjs?v=4';
import { openCourseEditor } from './phone-course-editor.mjs?v=3';
import {mountSchedule,mountScheduleTodos} from './phone-schedule.mjs?v=3';
import { createPhoneWeather } from './phone-weather.mjs?v=04';
import { cloudCopy, copyDeviceKeys, mountAccountPanel, requestLegacyImport } from './phone-account.mjs?v=13';

import {createRoleMessages,roleMessageRequest} from './phone-role-messages.mjs?v=728';

import * as offstage from './phone-offstage.mjs?v=48';
import * as rolePhone from './phone-role-device.mjs?v=14';
import * as loveCommission from './phone-love-commission.mjs?v=7';
import * as linkedAccounts from './phone-linked-accounts.mjs?v=3';
export async function startPhone(session){
window.__beRolePhone=rolePhone;
window.__beLinkedAccounts=linkedAccounts;
window.__beLoveCommission=loveCommission;
window.__beOffstage=offstage;
window.__beRoleSchedule=roleSchedule;
window.__beHistoryIndex=createHistoryIndex();
window.__beModelTasks=createModelTasks({visible:()=>!document.hidden,backgroundReady:(allowHidden,scoped)=>window.__beModelBackgroundReady?.(allowHidden,scoped)??true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)window.__beModelTasks.cancelAutomatic('页面已进入后台',true,{legacyOnly:true});else window.__beModelTasks.wake()});
window.__beImageValid=createImageValidator();
window.__beChatRows=chatRows;
window.__beChatReceipts=chatReceipts;
window.__bePatchChatRows=patchChatRows;
window.__beCreateChatRowMemo=createChatRowMemo;
window.__beChatImageSources=createChatImageSources();
window.__beStickerLibrary=stickerLibrary;
window.__beCoupleMeals=coupleMeals;
window.__beCoupleSpace=coupleSpace;
window.__beCouplePets={...couplePets,...petFrameFit};
window.__bePeaceApple=peaceApple;
window.__beSnowflake=snowflake;
window.__beTerrarium=terrarium;
window.__beFloatingProfile=floatingProfile;
window.__beChatRepeat=chatRepeat;
window.__beOffline=offline;
window.__beNormalizeAvatarLook=normalizeLook;
window.__beApplyPageLayout=applyPageLayout;
window.__beRequestIslandMotion=requestIslandMotion;
// Load optional apps only on first open; failed imports may be retried.
function lazyApp(load,install){let job;return ()=>job??=(load().then(install).catch(error=>{job=null;throw error}))}
window.__beLoadImageSettings=lazyApp(()=>import('./phone-image-settings.mjs?v=3'),m=>window.__beMountImageSettings=m.mountImageSettings);
window.__beLoadVideoSettings=lazyApp(()=>import('./phone-video-settings.mjs?v=12'),m=>window.__beMountVideoSettings=m.mountVideoSettings);
window.__beLoadPetUI=lazyApp(()=>import('./phone-couple-pet-ui.mjs?v=26'),m=>window.__beCouplePets.mountPets=m.mountPets);
window.__beLoadCognitiveHub=lazyApp(()=>import('./cognitive-hub.mjs?v=164'),m=>window.__beCognitive.mountCognitiveHub=m.mountCognitiveHub);
window.__beLoadProfilePage=lazyApp(()=>import('./phone-profile-page.mjs?v=1'),m=>window.__beMountProfilePage=m.mountProfilePage);
window.__beLoadChatSettings=lazyApp(()=>import('./phone-chat-settings-page.mjs?v=3'),m=>window.__beMountChatSettings=m.mountChatSettings);
window.__beLoadSettingsPage=lazyApp(()=>import('./phone-settings-page.mjs?v=1'),m=>window.__beMountSettingsPage=m.mountSettingsPage);
window.__beLoadMealWall=lazyApp(()=>import('./phone-meal-wall.mjs?v=1'),m=>window.__beMountMealWall=m.mountMealWall.bind(null,coupleMeals.mealWallServices()));
window.__beLoadWorkshop=lazyApp(()=>import('./phone-creative.mjs?v=29'),m=>window.__beWorkshop=m);
window.__beLoadGames=lazyApp(()=>import('./phone-games-page.mjs?v=1'),m=>window.__beMountGames=m.mountGames);
window.__beLoadReading=lazyApp(()=>import('./reading-app.mjs?v=3'),m=>window.__beCreateReadingApp=m.createReadingApp);
window.__beLoadMusic=lazyApp(()=>import('./music-app.mjs?v=16'),m=>window.__beCreateMusicApp=m.createMusicApp);

const pageTrace=window.__bePageTrace||installPageTrace();
pageTrace.mark('modules-ready');
window.__bePageTrace=pageTrace;
const reloadPage=reason=>{
 const manual=/^(manual-remote-sync|account-operation-\d+|sign-out|startup-retry)$/.test(reason);
 const ok=window.__beRequestPageReload?.(reason,()=>location.reload(),{manual});
 if(ok===false&&!manual){
  main.hidden=true;shell.style.display='block';shell.textContent='';
  const p=document.createElement('p');p.textContent='已阻止连续自动刷新。为保护本机存档，请确认账号状态后手动重新打开。';
  const b=document.createElement('button');b.textContent='手动重试';b.onclick=()=>reloadPage('startup-retry');shell.append(p,b);
 }
 return ok;
};
const main=document.querySelector('main'),shell=document.getElementById('shell');
const {user,api,setToken,localOnly,mode,getToken}=session;
 document.documentElement.removeAttribute("data-be-login");
 const preservedOwner=localOnly&&typeof user.legacyStorageId==='string'&&!!user.legacyStorageId;
 const deviceIdentity=preservedOwner?user.legacyStorageId:user.id;
 let refreshImageBridge=()=>{};
 const imageService=createImageService({accountId:deviceIdentity,onChange:()=>refreshImageBridge()});
 refreshImageBridge=installMealImageBridge(window,imageService);
 window.__beImageService=imageService;
 const videoService=createVideoService({accountId:deviceIdentity,downloadProxy:(url,options)=>downloadPetVideoInApp(url,{getToken,mode,...options})});
 window.__beVideoService=videoService;
 shell.textContent='正在读取存档…';
 const id='account:'+user.id;
 const conn=await new Promise((resolve,reject)=>{
  const req=indexedDB.open('be-main-state',3);let blocked=false;
  req.onupgradeneeded=()=>{for(const name of ['state','journal'])if(!req.result.objectStoreNames.contains(name))req.result.createObjectStore(name,{keyPath:'id'})};
  req.onsuccess=()=>{if(blocked)req.result.close();else resolve(req.result)};
  req.onerror=()=>reject(req.error);
  req.onblocked=()=>{blocked=true;reject(Error('存档结构升级需要关闭其他小手机窗口，然后点击重试。原存档保留。'))};
 });
 function read(key=id){return readPhoneRow(conn,key)}
 pageTrace.mark('store-open');
 let {row,meta:journal}=await loadPhoneRow(conn,id);
 pageTrace.mark('store-ready');
 async function saveRow(next,options){
  // Resolve the count inside the write queue, including edits made during upload.
  if(!options&&next.raw===row.raw&&journal.entries.length===0&&journal.revision===row.localRevision){
   options={historyCount:journal.historyLength};
  }
  const result=await checkpointPhoneRow(conn,id,next,options);
  journal=result.meta;
  return result.row;
 }
 conn.onversionchange=()=>{conn.close();reloadPage('indexeddb-versionchange')};
 // Incremental appends are enabled only after a successful full snapshot in this session.
 let journalBase=null;
 const legacy=!localOnly&&user.owner?((await read('main'))?.raw||localStorage.getItem('be-lab-v050')):null;
 let tail=Promise.resolve(), pending=0, syncJob, syncTimer, lastSyncAt=0;
 const snapshotPacker=createSnapshotPacker();let dataTail=Promise.resolve(),dataPending=0;
 const waitAll=async()=>{await dataTail;await tail};
 let bothEdited=false,upgradeInProgress=false,syncTooLarge=false,backupBusy=false;
 window.__beBackupBusy=()=>backupBusy;
 const auxName=name=>user.owner||preservedOwner?name:name+'-'+user.id;
 const backupIdentity=deviceIdentity;
 let status='尚未同步';
 const report=(message,conflict=bothEdited)=>{
  status=message;
  bothEdited=conflict;
  panel.update(status,bothEdited);
 };
 const panel=mountAccountPanel({user,api,signOut,sync:()=>sync(true),resolveConflict,importLegacy:legacy?importOldPhone:undefined,localOnly,importOldAccount:localOnly?importOldAccount:undefined,exportBackup:exportLocalBackup,exportMainBackup,restoreBackup:restoreLocalBackup,exportPreviousBackup,upgradeOwner:!localOnly&&user.owner===true?upgradeOwner:undefined});
 window.openPhoneAccount=()=>panel.open();

 async function enqueue(edit,options){
  pending++;
  const job=tail.then(async()=>{const next=edit(row);if(next!==row)row=await saveRow(next,options)});
  tail=job.catch(()=>{});
  try{await job}
  finally{pending--}
 }
 function busy(){
  return backupBusy||dataPending>0||pending>0||videoService.busy()||window.__beModelTasks?.active()||window.__beAppBusy?.();
 }
 function schedule(delay=3000){
  if(localOnly||upgradeInProgress||syncTooLarge)return;
  clearTimeout(syncTimer);
  syncTimer=setTimeout(()=>{syncTimer=undefined;void sync()},delay);
 }
 async function sync(manual=false,duringUpgrade=false){
  if(upgradeInProgress&&!duringUpgrade)return;
  if(!manual&&syncTooLarge)return;
  if(syncJob)return syncJob;
  if(!manual&&!duringUpgrade&&window.__beHomeSceneActive?.()){if(row.dirty)schedule(5000);return}
  if(bothEdited){if(manual)report('两台设备都有更新。请先选择保留哪份存档',true);return}
  if(busy()){
   if(!manual&&row.dirty&&!bothEdited)schedule(5000);
   if(manual)throw Error('当前操作还没保存，请稍后再同步');
   return;
  }
  clearTimeout(syncTimer);syncTimer=undefined;lastSyncAt=Date.now();
  syncJob=(async()=>{
   try{
    if(localOnly){await api('/session');report('购买授权有效 · 私人存档仅保存在本机');return}
    if(row.dirty){
     const uploaded=row.raw, basedOn=row.cloudRev;
     const next=await api('/snapshot',{method:'PUT',raw:cloudCopy(uploaded),revision:basedOn});
     await enqueue(current=>({...current,cloudRev:next.revision,dirty:current.raw!==uploaded}));
     bothEdited=false;syncTooLarge=false;
     if(row.dirty)schedule();
    }else{
     const remote=await api('/session');
     if(remote.revision>row.cloudRev){
      if(!manual){report('另一台设备有更新。重新打开或点「立即同步」即可读取');return}
      if(busy())throw Error('当前操作还没保存，请稍后再同步');
      reloadPage('manual-remote-sync');
      return;
     }
    }
    report('已同步');
   }catch(e){
    if(e.status===401&&!e.transient){
     // Snapshot requests can fail independently of a valid session.
     // Only a confirmed invalid session requires signing in again.
     try{await api('/session')}
     catch(err){
      if(err.status===401&&!err.transient){await waitAll();setToken(null);reloadPage('session-invalid-401');return}
      report(err.message);return
     }
    }
    const conflict=e.status===409;
    if(e.status===413||/数据超出同步上限/.test(e.message)){
     syncTooLarge=true;clearTimeout(syncTimer);syncTimer=undefined;
     report('存档超过旧云同步上限，原本机存档仍保留。'+(user.owner===true?'可直接迁移本机存档，无需先同步。':'请保留本机备份，暂时无法云同步。'));return
    }
    report(conflict?'两台设备都有更新。请先选择保留哪份存档':e.message,conflict||bothEdited);
   }
  })().finally(()=>{syncJob=null});
  return syncJob;
 }
 async function resolveConflict(){
  if(localOnly)throw Error('当前账号仅使用本机存档');
  if(busy()||syncJob)throw Error('当前操作还没完成，请稍后再试');
  const remote=await api('/snapshot');
  if(busy()||syncJob)throw Error('当前操作还没完成，请稍后再试');
  const choice=prompt('两台设备都修改了存档。输入 1 保留这台设备，输入 2 使用云端。另一份会先下载为备份。');
  if(choice!=='1'&&choice!=='2')return;
  if(choice==='2'&&(!remote.raw||typeof remote.raw!=='string'))throw Error('云端没有可用的存档，未替换本机数据');
  const backup=choice==='1'?remote.raw:cloudCopy(row.raw);
  await enqueue(current=>({...current,cloudRev:remote.revision,
   raw:choice==='1'?current.raw:copyDeviceKeys(remote.raw,current.raw),dirty:choice==='1'}),{backup:choice==='2',extraBackup:choice==='1'?remote.raw:null});
  if(backup){
   try{await shareBackup(backup,'小手机-同步冲突备份.json')}
   catch(err){alert('文件导出未完成，另一份存档已保留在本机备份中。'+err.message)}
  }
  if(choice==='1'){bothEdited=false;await sync(true)}
  else reloadPage('account-operation-1');
 }
 async function importOldPhone(){
  if(busy()||syncJob)throw Error('当前操作还没完成，请稍后再试');
  if(!confirm('把本机旧存档载入当前账号？当前设备的账号存档会保留一份本地备份。'))return;
  cloudCopy(legacy);
  await enqueue(current=>({...current,raw:legacy,dirty:true}),{backup:true});
  reloadPage('account-operation-2');
 }
 async function backupOperation(work){
  if(busy()||syncJob)throw Error('当前操作或同步尚未结束，请稍后再试');
  backupBusy=true;clearTimeout(syncTimer);syncTimer=undefined;
  try{await waitAll();if(journal.entries.length){const complete=await read();if(complete.localRevision!==row.localRevision)throw Error('另一个窗口已保存更新，请重新打开小手机');await enqueue(current=>({...current,raw:complete.raw}),{historyCount:journal.historyLength})}return await work()}finally{backupBusy=false;if(!localOnly&&row.dirty&&!bothEdited)schedule()}
 }
 async function exportLocalBackup(){
  await backupOperation(async()=>{
   if(!row.raw)throw Error('当前还没有可导出的存档');
   report('正在读取本机档案…');
   const parsed=JSON.parse(row.raw),primary=parsed.format==='be-pool-v1'?parsed.data:parsed;
   const secrets=[getToken(),imageService.getConfig().key,videoService.getConfig().key,...primary.presets.map(p=>p.savedKey)].filter(Boolean);
   const archives=await readArchives(auxName);
   const raw=await createBackup({accountId:backupIdentity,main:row.raw,archives,secrets});
   if(await shareBackup(raw,'小手机-本机档案备份-'+new Date().toISOString().slice(0,10)+'.json'))
    report('已发起备份：主存档、人格版本、请求与语料档案；不含登录凭证、API Key、独立相册及设备模型');
  });
 }
 async function exportMainBackup(){
  await backupOperation(async()=>{if(!row.raw)throw Error("当前还没有可导出的存档");if(await shareBackup(await createBackup({accountId:backupIdentity,main:row.raw}),"小手机-主存档备份.json"))report("已发起主存档导出（不含独立档案及凭证）")});
 }
 async function restoreLocalBackup(file){
  if(!file||file.size>backupLimit)throw Error('请选择不超过128MB的备份 JSON 文件');
  await backupOperation(async()=>{
   const data=await readBackup(await file.text(),backupIdentity);
   if(!confirm('恢复'+(data.legacy?'旧版主存档（未记载账号归属，请确认是自己的存档）':'当前账号备份')+'？将替换本机主存档，原存档保留一份本机恢复副本；独立档案只补充缺失记录，不覆盖现有记录。'+(!localOnly?'恢复后旧账号可能同步本机修改。':'')+' 不会恢复登录凭证。'))return;
   const raw=portableMain(data.main,row.raw);
   const counts=await restoreArchives(data.archives,auxName);
   await enqueue(current=>({...current,raw,dirty:true}),{backup:true}).catch(error=>{
    throw Error('主存档恢复失败，已补充 '+counts.added+' 条独立档案。请保留备份文件。'+error.message,{cause:error});
   });
   alert('恢复成功。原主存档已保留；独立档案新增 '+counts.added+' 条，已有 '+counts.retained+' 条保留。即将重新加载。');
   reloadPage('account-operation-3');
  });
 }
 async function exportPreviousBackup(){
  await backupOperation(async()=>{
   const previous=await new Promise((resolve,reject)=>{
    const tx=conn.transaction('state','readonly'),prefix='backup:'+id+':',req=tx.objectStore('state').openCursor(IDBKeyRange.bound(prefix,prefix+'\uffff'),'prev');
    req.onsuccess=()=>resolve(req.result?.value?.raw??null);req.onerror=()=>reject(req.error);
   });
   if(!previous)throw Error('暂无被替换的本机主存档');
   if(await shareBackup(await createBackup({accountId:backupIdentity,main:previous}),'小手机-上次主存档恢复副本.json'))report('已发起恢复副本导出，可从备份文件恢复');
  });
 }
 async function shareBackup(raw,filename){
  const file=new File([raw],filename,{type:'application/json'});
  // Prefer the native iOS file sheet to top-level blob navigation.
  if(navigator.share&&navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file]})}
   catch(err){if(err.name==='AbortError')return false;if(err.name!=='NotAllowedError')throw err;downloadBackup(file,filename)}
  }else downloadBackup(file,filename);
  return true;
 }
 function downloadBackup(blob,filename){
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=filename;document.body.append(a);
  try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
 }
 function importOldAccount(){
  if(!localOnly)return;
  requestLegacyImport({readLocal:oldId=>read('account:'+oldId),applyImport:async raw=>{
   if(busy()||syncJob)throw Error('当前有操作正在保存，请稍后重试');
   await api('/session');
   if(busy())throw Error('当前有操作正在保存，请稍后重试');
   const value=JSON.parse(raw),root=value?.format==='be-pool-v1'?value.data:value;
   if(!root||!Array.isArray(root.presets)||!Array.isArray(root.cards))throw Error('旧存档格式不受支持');
   cloudCopy(raw);
   await enqueue(current=>({...current,raw,dirty:false}),{backup:true});
   reloadPage('account-operation-4');
  }});
 }
 async function upgradeOwner(username,password,source,ticket=''){
  if(localOnly||user.owner!==true)throw Error('仅旧管理员账号可以直接升级');
  if(source!=='local'&&source!=='synced')throw Error('请选择迁移存档来源');
  if(upgradeInProgress||busy())throw Error('请先保存当前操作，再升级');
  upgradeInProgress=true;clearTimeout(syncTimer);syncTimer=undefined;
  try{
   // Finish an already-started sync, but do not start a new upload in local mode.
   if(syncJob)await syncJob;
   await tail;
   if(busy()||!row.raw)throw Error('当前没有已保存的完整本机存档，未切换账号');
   if(source==='synced'){
    if(bothEdited)throw Error('请先处理同步冲突，或选择直接保留本机完整存档');
    await sync(true,true);await tail;
    if(busy()||syncJob||bothEdited||!row.raw||row.dirty)throw Error('旧云同步尚未成功。可选择直接保留本机完整存档');
    const remote=await api('/snapshot');
    if(remote.revision!==row.cloudRev||busy()||row.dirty||bothEdited)throw Error('旧云存档有更新，请完成同步或选择直接保留本机存档');
   }
   // Local mode deliberately preserves the original cloud revision and dirty flag.
   // The old account row remains untouched; server-side owner proof is still required.
  const sourceRaw=row.raw,sourceRevision=row.localRevision,proof=getToken();
  if(!proof)throw Error('旧账号登录已失效');
  const endpoint='https://be-account-service-test.yujinai.workers.dev';
  const call=async(path,opts={})=>{
   const res=await fetch(endpoint+path,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(60000),...opts});
   const data=await res.json().catch(()=>null);if(!res.ok||!data)throw Error(data?.error||'新版账号服务不可用');return data;
  };
  const health=await call('/health');if(health.version<22||health.ownerUpgrade!==true)throw Error('新版后端尚未部署，请更新后重试');
  if(ticket&&health.ownerMigrationTicket!==true)throw Error('管理员迁移凭证服务尚未部署');
  const result=await call('/account/owner-upgrade',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(ticket?{ticket,legacyId:user.id,username,password}:{proof,username,password})});
  if(result.legacyStorageId!==user.id||!result.id||result.id===user.id||!/^[a-f0-9]{64}$/.test(result.token||'')||!/^\d{8}$/.test(result.uid||''))throw Error('新版身份验证失败，未切换账号');
  const destination='account:'+result.id;
  await tail;if(busy()||row.localRevision!==sourceRevision)throw Error('旧存档在升级时发生变化，未切换。请用相同的新版用户名和密码重试');
  await new Promise((resolve,reject)=>{
   const tx=conn.transaction(['state','journal'],'readwrite'),table=tx.objectStore('state'),journals=tx.objectStore('journal');let reason;
   const source=table.get(id);source.onsuccess=()=>{
    const old=source.result;
    if(!old||old.raw!==sourceRaw||old.localRevision!==sourceRevision){reason=Error('旧存档已变化，未切换');tx.abort();return}
    const dest=table.get(destination);dest.onsuccess=()=>{
     const index=journals.get(destination);index.onsuccess=()=>{
     if(index.result?.entries?.length||dest.result?.raw&&dest.result.raw!==sourceRaw){reason=Error('新版账号已有不同存档，为避免覆盖，未切换');tx.abort();return}
     // The original account row itself is retained as a complete backup.
     if(!dest.result?.raw){if(index.result?.revision){reason=Error('新版账号已有增量索引，未切换');tx.abort();return}if(index.result)journals.delete(destination);table.put({id:destination,raw:sourceRaw,localRevision:1,cloudRev:0,dirty:false})}
     };
    };
   };
   tx.oncomplete=resolve;tx.onabort=()=>reject(reason||Error('本机迁移复制失败，可能是储存空间不足；原账号与存档均未切换。'+(tx.error?.message||'')));
  });
  // Leave the previous session and cloud copy intact as a recovery route.
  localStorage.setItem('be-phone-authorized-session-v1',result.token);
  localStorage.setItem('be-phone-account-mode-v1','authorized');
  reloadPage('account-operation-5');
  }finally{upgradeInProgress=false}
 }
 async function signOut(){
  if(busy())throw Error('请等当前操作保存后再退出');
  if(!localOnly&&row.dirty)await sync(true);
  if(!localOnly&&row.dirty&&!confirm('这台设备还有未同步的修改，退出后仍会保留在本机。现在退出？'))return;
  await window.__beRoleMessages?.disablePush().catch(()=>{});
  try{await api('/logout',{method:'POST'})}
  catch(e){if(e.status!==401)throw e}
  window.__beMusic?.dispose();setToken(null);reloadPage('sign-out');
 }
 
 if(localOnly){if(preservedOwner&&!row.raw)report('新版账号已登录，此设备没有迁移主存档。可从旧账号导入；不要覆盖原设备存档。');else report('购买授权有效 · 私人存档仅保存在本机')}else{
 let remote;
 // An existing local save can open even when fetching the cloud copy is slow.
 try{remote=await api('/snapshot',row.raw?{timeout:4000}:undefined)}
 catch(e){if(e.status===401&&!e.transient||!row.raw)throw e;report('云存档暂时无法读取，已保留本机存档。可稍后同步')}
 if(!remote){/* Wait for the next successful sync; keep the local revision. */}
 else if(row.dirty&&remote.revision!==row.cloudRev){
  report('两台设备都有更新。请先选择保留哪份存档',true);
 }else if(remote.raw&&(!row.raw||remote.revision>row.cloudRev)){
  await enqueue(current=>({...current,raw:copyDeviceKeys(remote.raw,current.raw),cloudRev:remote.revision,dirty:false}));
 }else if(!row.raw&&!remote.raw&&legacy&&confirm('发现这台设备原有的聊天和设置。要导入到当前账号并同步吗？')){
  cloudCopy(legacy);
  await enqueue(current=>({...current,raw:legacy,dirty:true}));
 }
 }
 window.__beDesktop=desktop;
 window.__beHealthApp={...healthApp,account:deviceIdentity};
 window.__beMusicAccount={accountId:deviceIdentity,getToken:()=>localOnly?null:localStorage.getItem('be-phone-session-v1')};
 const revokeLocalSession=()=>{void waitAll().then(()=>{setToken(null);reloadPage('session-revoked')})};
 const socialNotices=localOnly?startSocialNotices({shell,api,onUnauthorized:revokeLocalSession}):null;
 window.__beSocialNoticeVisit=value=>socialNotices?.visit(value);
 window.__beSocialCognition=socialCognition;
 const connectOwnerTest=!localOnly&&user.owner===true?async()=>{
  const endpoint='https://be-account-service-test.yujinai.workers.dev';
  const proof=getToken();if(!proof)throw Error('旧账号登录已过期，请先登录原账号');
  const call=async(path,options)=>{let response;try{response=await fetch(endpoint+path,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(25000),...options})}catch{throw Error('暂时无法连接内测服务')};const data=await response.json().catch(()=>null);if(!response.ok||!data){const e=Error(data?.error||'内测服务尚未更新');e.status=response.status;throw e}return data};
  const health=await call('/health',{method:'GET'});if(health.version<21||health.ownerTest!==true)throw Error('内测服务尚未完成升级，请刷新后重试');
  const data=await call('/account/owner-test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({proof})});
  if(!/^[a-f0-9]{64}$/.test(data.token||'')||!/^\d{8}$/.test(data.uid||''))throw Error('内测身份验证失败');
  const token=data.token; // Memory only. Never replace the legacy login token or storage account.
  return (path,{method='GET',payload}={})=>{if(!path.startsWith('/social/'))throw Error('内测身份仅开放联机接口');return call(path,{method,headers:{Authorization:'Bearer '+token,...(payload?{'Content-Type':'application/json'}:{})},body:payload?JSON.stringify(payload):undefined})};
 }:undefined;
 window.__beLoadMultiplayer=lazyApp(()=>import('./phone-multiplayer.mjs?v=11'),m=>window.__beCreateMultiplayer=options=>m.createMultiplayer({...options,api,uidMode:localOnly,onUnauthorized:localOnly?revokeLocalSession:undefined,onInboxChange:socialNotices?.update,onConsentChange:socialNotices?.setConsent,connectOwnerTest}));
 window.__beLife=roleLife;
 window.__onlineN3={...onlineN3,fitRequest,protectedText,checkOutput,outputGuide};
 window.__beCognitive={archiveVoice,cognitivePerspective,behaviorMessages,parseBehaviorDecision,behaviorInstruction,CognitiveCore,acknowledgementCue,sharingInvitation,splitCognitiveReply,parseCognitivePayload,recoverFastCognition,replayMessages,reflectionMessages,initializationMessages};
 window.__beExperimentExport={buildCognitiveExport,savedExperiment,stripExportCredentials,compactCognitiveExport,incrementalCognitiveExport};
 window.__beMemorySummary=memorySummary;
 window.__bePromptRegistry=promptRegistry;
 window.__beTodo={mountTodoWidget,todoTileMarkup,openTodoAppearance};
 window.__beCourses={mountCourseWidget,courseTileMarkup,openCourseEditor,mountSchedule,mountScheduleTodos};
 window.__beChatContrast=chatContrast;
 window.__beAttachChatWeather=attachChatHeaderWeather;
 window.__beWeather=createPhoneWeather(deviceIdentity);
 window.__beAuxName=auxName;
 window.__beLoadedRaw=row.raw||'null';
 window.__beStoredSize=()=>(row.raw?.length||0)+journal.bytes;
 window.__beSavePending=()=>dataPending>0||pending>0;
 window.__beWaitForStore=waitAll;
 window.__beReadStoredRaw=async()=>{await waitAll();return (await read())?.raw??null};
 window.__bePersist=async(raw,historyCount)=>{
  await enqueue(current=>current.raw===raw&&!journal.entries.length?current:{...current,raw,dirty:true},{historyCount});
  if(!localOnly&&row.dirty&&!bothEdited)schedule();
 };
 window.__bePersistData=data=>{
  if(backupBusy)return Promise.reject(Error('正在备份或恢复，请稍后保存'));
  // Capture at call time; commit in original invocation order even if a worker result is late.
  journalBase=null;
  const history=data.history,count=history.length;
  dataPending++;let packed;
  try{packed=Promise.resolve(snapshotPacker.pack(data))}catch(e){packed=Promise.reject(e)}
  packed.catch(()=>{});
  const job=dataTail.then(async()=>{await window.__bePersist(await packed,count);journalBase={data,history,count}}).catch(e=>{journalBase=null;throw e}).finally(()=>{dataPending--});
  dataTail=job.catch(()=>{});return job;
 };
 window.__bePersistChatAppend=(data,entry,replyOptions)=>{
  const base=journalBase;
  if(!localOnly||backupBusy||!base||dataPending||pending||syncJob||base.data!==data||base.history!==data.history||base.count!==data.history.length-1||data.history.at(-1)!==entry||journal.historyLength!==base.count||!journal.baseRevision||journal.entries.length>=JOURNAL_MAX||journal.bytes>=JOURNAL_BYTES)return window.__bePersistData(data);
  const raw=replyOptions?replyJournalEntry(entry,replyOptions):journalEntry(entry);
  if(!raw||journal.bytes+raw.length>JOURNAL_BYTES)return window.__bePersistData(data);
  dataPending++;
  const job=dataTail.then(async()=>{
   const next=await appendPhoneRow(conn,id,row.localRevision,base.count,raw);
   if(!next)throw Error('聊天增量达到上限，请重试');
   journal=next;row={...row,localRevision:next.revision,dirty:true};
   journalBase={data,history:data.history,count:next.historyLength};
  }).catch(e=>{journalBase=null;throw e}).finally(()=>{dataPending--});
  dataTail=job.catch(()=>{});return job;
 };
 const accountKey=localOnly?'be-phone-authorized-session-v1':'be-phone-session-v1';
 const accountChanged=()=>localStorage.getItem(accountKey)!==getToken()||localStorage.getItem('be-phone-account-mode-v1')!==mode;
 let accountReloadTimer;
 const reconcileAccount=async()=>{try{if(!accountChanged())return;await waitAll();if(accountChanged())reloadPage('account-storage-change')}catch{pageTrace.mark('account-reconcile-error')}};
 window.addEventListener('storage',event=>{
  if(event.key!==null&&event.key!==accountKey&&event.key!=='be-phone-account-mode-v1')return;
  clearTimeout(accountReloadTimer);
  accountReloadTimer=setTimeout(reconcileAccount,250);
 });
 // Returning from the iOS Files/share sheet may restore the page from
 // BFCache. Keep the live application, unless the account really changed.
 window.addEventListener('pageshow',event=>{
  if(!event.persisted)return;
  if(accountChanged())void reconcileAccount();
  else foregroundSync();
 });
 window.addEventListener('online',()=>sync());
 const foregroundSync=()=>{if(!document.hidden&&!bothEdited&&Date.now()-lastSyncAt>=15000)void sync()};
 window.addEventListener('focus',foregroundSync);
 document.addEventListener('visibilitychange',foregroundSync);
 let foregroundTimer=0;
 function scheduleForegroundSync(){clearTimeout(foregroundTimer);foregroundTimer=0;if(!document.hidden)foregroundTimer=setTimeout(()=>{foregroundSync();scheduleForegroundSync()},60000)}
 document.addEventListener('visibilitychange',scheduleForegroundSync);scheduleForegroundSync();
 window.addEventListener('beforeunload',e=>{if(pending||dataPending||backupBusy){e.preventDefault();e.returnValue=''}});

 pageTrace.mark('core-init-begin');
 let scriptError;
 const onError=e=>{scriptError=e.error||Error(e.message)};
 window.addEventListener('error',onError);
 try{
  await new Promise((resolve,reject)=>{
   const node=document.createElement('script');
   node.src=new URL('./phone-core-legacy.js?v=1053',import.meta.url).href;
   node.onload=()=>scriptError?reject(scriptError):resolve();
   node.onerror=()=>reject(Error('核心业务脚本加载失败'));
   document.body.appendChild(node);
  });
  await new Promise((resolve,reject)=>{
   const versionScript=document.createElement('script');
   versionScript.src=new URL('./phone-version-check.js?v=2',import.meta.url).href;
   versionScript.onload=()=>scriptError?reject(scriptError):resolve();
   versionScript.onerror=()=>reject(Error('版本检查脚本加载失败'));
   document.body.appendChild(versionScript);
  });
 }finally{delete window.__beLoadedRaw;window.removeEventListener('error',onError)}
 pageTrace.mark('core-init-ready');
 window.__beLinkedAccountId=String(user.id);
 window.__beRoleMessages=createRoleMessages({accountId:user.id,accept:window.__beAcceptRoleMessage,onOpen:window.__beOpenRoleMessage});
 window.__beRoleMessages.parse=roleMessageRequest;
 window.__beRoleMessages.wake();
 window.__beRoleMessages.restoreAudio();
 window.__beStartOffstage?.(String(user.id));
 window.__beStartX?.(String(user.id),createX);
 // No automatic personal-name cleanup on startup.
 main.hidden=false;
 window.__beInitOpening();
 shell.textContent='';
 shell.style.display='none';
 pageTrace.mark('app-ready');
 lastSyncAt=Date.now();
 if(!localOnly&&!bothEdited&&row.dirty)sync();
}
