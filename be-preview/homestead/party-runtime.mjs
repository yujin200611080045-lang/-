import {spontaneousIntent} from './interaction-intent.mjs?v=4';
import {pairError} from './pair-errors.mjs';
import {createCompanion} from './companion.mjs?v=2';
import {actionLabel} from './pair-catalog.mjs?v=5';
import {pairActions} from './pair-animation.mjs?v=15';
import {activityChoices,completedEvent,willingness} from './household.mjs?v=8';
import {lifeContext} from '../role-life.mjs?v=3';
import {tileKey,cropStage,workFarm} from './farm-state.mjs?v=26';
import {prepareMeal,eatMeal} from './life-food.mjs?v=2';
import {useAnimal,species} from './animals-state.mjs?v=26';
const d=(a,b)=>a&&b?Math.hypot(a.x-b.x,a.z-b.z):Infinity;
const busy=s=>s?.moving||['active','approach','exit'].includes(s?.activity?.phase);
const distance=(a,b)=>Math.abs((a?.feet??0)-(b?.feet??0))<.4?d(a,b):Infinity;
const now=()=>Date.now();
export function createPartyRuntime({world,identity,state,commit,record,notice,primary,enabled,canRun,asset,mode,signal,offer,freePhoto=()=>false,onExpired=()=>{}}){
 const actors=new Map(),jobs=new Map();let meeting=null,working=false,nextTick=0,selectedKey=null,invitation=null,lastOffer=0;
 const roster=()=>Object.fromEntries(Object.entries(state().household?.members??{}).filter(([,m])=>m.kind==='resident'||m.kind==='visit'&&(m.until==null||m.until>now())||m.kind==='stay'&&m.until>now()));
 const keys=()=>Object.keys(roster()).filter(k=>identity.list().some(p=>p.key===k));
 const usable=()=>enabled()&&canRun()&&!signal.aborted;
 const people=()=>[primary(),...keys().filter(k=>k!==primary())];
 const context=role=>lifeContext(state().seed,now(),role?.state??{},role?.special?'special':'');
 const companion=createCompanion({world,primary,notice,allowed:(k,n)=>{const c=willingness(identity.resolve(k,primary()),'visit',n,context(identity.resolve(k)));if(!c.accept)notice(c.reason);return c.accept}});
 function accompany(key,name){
  if(!keys().includes(key)||!world.actorSnapshot(key)?.ready){notice('请等待角色加载完成');return false}
  cancelMeeting();companion.end();jobs.delete(key);
  if(name==='坐在一起休息')return request(key,'共同坐在沙发上');
  if(name==='一起回家'){const nearest=state().buildings.map(b=>world.entry(b.id)).filter(Boolean).sort((a,b)=>d(a,world.actorSnapshot(primary()).at)-d(b,world.actorSnapshot(primary()).at))[0];if(!nearest){notice('岛上还没有可进入的住宅');return false}if(!world.actorGo(primary(),nearest)){notice('暂时无法到达住宅');return false}return companion.set(key,'跟随玩家')}
  return companion.set(key,name);
 }
 function stopJob(key){jobs.delete(key);world.actorStop(key)}
 let syncing=null;
 function sync(){if(syncing)return syncing;syncing=syncResidents().finally(()=>{syncing=null});return syncing}
 async function syncResidents(){
  if(signal.aborted)return;
  const selected=primary();if(selectedKey!==selected){world.removeResident(selected);actors.delete(selected);jobs.delete(selected);selectedKey=selected}world.setPrimaryIdentity(selected);
  world.actorSetState?.(selected,identity.resolve(selected)?.state);world.actorWeather?.(selected,context(identity.resolve(selected)).raining);
  const desired=enabled()?[...new Set([...(keys().length?[identity.list()[0].key]:[]),...keys()])].filter(k=>k!==selected):[];
  for(const key of world.actorKeys().filter(k=>k!==selected&&!desired.includes(k))){world.removeResident(key);jobs.delete(key);actors.delete(key)}
  for(const key of desired){const role=identity.resolve(key);world.actorSetState?.(key,role.state);world.actorWeather?.(key,context(role).raining);const appearance=JSON.stringify(role.look),previous=actors.get(key);
   const snap=world.actorSnapshot(key);let restored=roster()[key]?.position;
   if(snap?.ready&&snap.mode!==mode()){restored=snap.at;world.removeResident(key);actors.delete(key);jobs.delete(key)}
   if(!world.actorKeys().includes(key)){
    if(mode()!=='original'&&!asset())continue;
    try{if(await world.addResident(key,role.look,asset(),restored,mode()))actors.set(key,{look:appearance,next:now()+2000,last:'',day:'',restore:roster()[key]?.activity??null})}catch(e){notice(role.name+'：'+e.message)}
   }else if(snap?.ready&&(previous?.look!==appearance||snap.appearance?.requested!==undefined&&(snap.appearance.outfit!==role.look.mochiOutfit||snap.appearance.error))){try{if(await world.actorLook(key,role.look))actors.set(key,{next:now()+2000,last:'',day:'',...previous,look:appearance})}catch(e){notice(role.name+'：'+e.message)}}
  }
 }
 function findPoint(key,near,angle,radius=1.1){for(let i=0;i<8;i++){const a=angle+i*Math.PI/4,p={x:near.x+Math.sin(a)*radius,z:near.z+Math.cos(a)*radius,feet:near.feet};const t=world.actorPoint(key,p);if(t&&distance(t,p)<.4&&distance(t,near)>.55)return t}return null}
 function startMove(key,target,name,extra={}){
  if(!target||!world.actorGo(key,target))return false;
  jobs.set(key,{name,target,started:now(),...extra});return true;
 }
 function furnitureOptions(key,action,role){
  const snap=world.actorSnapshot(key),bed=roster()[key]?.bed,room=roster()[key]?.room;
  return state().furniture.items.filter(r=>r.placement).flatMap(r=>{const detail=world.furnitureInteractionPoints(r.id),entry=detail?.spots[0]?.entry;if(!detail||!entry||!detail.actions.includes(action)||d(entry,snap.at)>18)return [];
   if(action==='睡觉'&&bed&&r.id!==bed)return [];
   if(action==='睡觉'&&Object.entries(roster()).some(([k,v])=>k!==key&&v.bed===r.id)&&detail.capacity<2)return [];
   return [{r,dist:d(entry,snap.at)-(r.placement.buildingId===room?3:0)}]}).sort((a,b)=>a.dist-b.dist).slice(0,4);
 }
 function startFurniture(key,id,name){if(!world.actorActivity(key,id,name))return false;jobs.set(key,{name,furniture:id,started:now()});return true}
 async function completeJob(key,job,snap,ctx){
  if(job.furniture){if(snap.activity?.id!==job.furniture||snap.activity.phase==='ended'){jobs.delete(key);return}
   if(snap.activity.phase!=='active'||job.active)return;job.active=true;
   // Only actual arrival can consume supplies; autonomous actors don't spend scarce ingredients or seeds.
   if(['烹饪','用餐'].includes(job.name)){if(!state().household?.useSupplies){jobs.delete(key);return}await commit(job.name==='烹饪'?prepareMeal(state()):eatMeal(state()),[])}
   if(job.name==='换装'){const available=await world.actorAvailable(key);if(await identity.decide(key,{...ctx,phase:'home'},available))await world.actorLook(key,identity.resolve(key).look);else{jobs.delete(key);return}}
   await identity.recordActivity(key,job.name,ctx,snap.at);jobs.delete(key);return;
  }
  if(snap.moving)return;
  jobs.delete(key);if(distance(snap.at,job.target)>.55)return;
  let name=job.name;
  if(job.pet){const pet=world.snapshotAnimals(state()).outdoor.animals.find(a=>a.id===job.pet);if(!pet||d(pet,snap.at)>1.4)return;world.actorGesture(key,'抚摸宠物',3);await commit(useAnimal(state(),pet.id,'pet'),[])}
  if(job.farm){const {action,rowId,point,crop}=job.farm;await commit(workFarm(state(),{action,rowId,point,crop}).state,[]);name=action==='water'?'浇水':action==='sow'?'种植':'采摘';world.actorGesture(key,name,3)}
  await identity.recordActivity(key,name,ctx,snap.at);
 }
 function startSolo(key,role,ctx,meta,snap){
  const choices=activityChoices(ctx,role,meta.last);
  for(const name of choices.slice(0,6)){
   if(['睡觉','休息','阅读','学习','换装','用餐','烹饪'].includes(name)){
    if(name==='换装'&&role.mode!=='auto')continue;
    // Avoid falsely reporting food consumed. Cooking and eating require the existing user transaction.
    if(['用餐','烹饪'].includes(name)&&(!state().household?.useSupplies||name==='用餐'&&!(state().inventory.homeMeal>0)))continue;
    for(const o of furnitureOptions(key,name,role))if(startFurniture(key,o.r.id,name)){meta.last=name;return}
   }else if(name==='避雨'){
    for(const act of ['休息','阅读'])for(const o of furnitureOptions(key,act,role))if(startFurniture(key,o.r.id,act)){meta.last=name;return}
   }else if(name==='与宠物互动'){
    const pet=world.snapshotAnimals(state()).outdoor.animals.filter(a=>species[a.kind]?.pet&&d(a,snap.at)<7).sort((a,b)=>d(a,snap.at)-d(b,snap.at))[0];
    if(pet&&startMove(key,findPoint(key,{...pet,feet:snap.at.feet},1,.8),name,{pet:pet.id})){meta.last=name;return}
   }else if(name==='照顾植物'){
    for(const row of state().outdoor.objects.filter(r=>r.kind==='soil'))for(const point of row.points.slice(0,25)){const p=state().outdoor.farm.plants[tileKey(point)];if(d(point,snap.at)>7)continue;const crop=Object.keys(state().inventory).find(k=>k.startsWith('seed:')&&state().inventory[k]>0)?.slice(5);const action=p?(cropStage(p)===3?'harvest':!p.water?'water':null):state().household?.useSupplies&&crop?'sow':null;if(action&&startMove(key,findPoint(key,{...point,feet:snap.at.feet},2,.7),name,{farm:{action,rowId:row.id,point,crop}})){meta.last=name;return}}
   }else if(name==='寻找同伴'){
    const others=people().filter(k=>k!==key).map(k=>world.actorSnapshot(k)).filter(s=>s?.ready&&distance(s.at,snap.at)<12).sort((a,b)=>d(a.at,snap.at)-d(b.at,snap.at));
    if(others.length&&startMove(key,findPoint(key,others[0].at,1),name)){meta.last=name;return}
   }else if(!ctx.raining&&['散步','欣赏风景'].includes(name)){
    for(let i=0;i<4;i++){const a=Math.random()*6.28,p={x:snap.at.x+Math.sin(a)*3,z:snap.at.z+Math.cos(a)*3,feet:snap.at.feet};const t=world.actorPoint(key,p);if(t&&d(t,p)<.8&&startMove(key,t,name)){meta.last=name;return}}
   }
  }
 }
 async function request(key,name,planId=null){
  if(!usable()||working||meeting){notice('角色正在处理其他活动，请稍候');return false}
  const p=primary(),one=world.actorSnapshot(p),two=world.actorSnapshot(key);
  if(p===key||!one?.ready||!two?.ready){notice('请先显示人物并等待角色到达岛屿');return false}
  const role=identity.resolve(key,p),consent=willingness(role,'visit',name,context(role));if(!consent.accept){notice(role.name+'：'+consent.reason);return false}
  if(distance(one.at,two.at)>18){notice('请先靠近角色');return false}
  for(const k of [p,key]){world.actorStop(k,true);jobs.delete(k)}
  const m={id:'home-'+now()+'-'+Math.random().toString(36).slice(2,8),name,planId,participants:[p,key],started:now(),targets:{},arrived:0};
  if(pairActions.includes(name)){m.pair=world.preparePair(m.participants,name);if(!m.pair){notice(pairError(world.pairFailure()));return false}m.targets=Object.fromEntries(m.participants.map((k,i)=>[k,m.pair.targets[i]]))}
  else if(name==='共同坐在沙发上'||name==='共同用餐'){
   const act=name==='共同用餐'?'共同用餐':'坐下',model=name==='共同用餐'?'dining-table':'sofa';
   if(name==='共同用餐'&&(state().inventory.homeMeal??0)<2){notice('请先准备两份家常料理');return false}
   const options=state().furniture.items.filter(r=>r.modelId===model&&r.placement).map(r=>({r,detail:world.furnitureInteractionPoints(r.id)})).filter(o=>o.detail&&d(o.detail.spots[0].entry,one.at)<16&&d(o.detail.spots[0].entry,two.at)<16).sort((a,b)=>d(a.detail.spots[0].entry,one.at)-d(b.detail.spots[0].entry,one.at));
   for(const o of options){if(world.actorActivity(p,o.r.id,act)){if(world.actorActivity(key,o.r.id,name==='共同用餐'?'共同用餐':act)){m.furniture=o.r.id;break}world.actorStop(p,true)}}
   if(!m.furniture){notice('没有两处可安全抵达的独立座位');return false}
  }else if(['一起照顾宠物','一起照顾植物'].includes(name)){
   let target=null;
   if(name==='一起照顾宠物'){
    const pet=world.snapshotAnimals(state()).outdoor.animals.filter(a=>species[a.kind]?.pet&&d(a,one.at)<12&&d(a,two.at)<12).sort((a,b)=>d(a,one.at)-d(b,one.at))[0];
    if(pet){target={x:pet.x,z:pet.z,feet:one.at.feet};m.pet=pet.id}
   }else{
    for(const row of state().outdoor.objects.filter(r=>r.kind==='soil')){for(const point of row.points.slice(0,30)){const plant=state().outdoor.farm.plants[tileKey(point)];if(!plant||d(point,one.at)>10||d(point,two.at)>10)continue;const action=cropStage(plant)===3?'harvest':!plant.water?'water':null;if(action){target={...point,feet:one.at.feet};m.farm={action,rowId:row.id,point};break}}if(target)break}
   }
   if(!target){notice('附近没有可以共同照顾的宠物或作物');return false}
   const a=findPoint(p,target,0,.9),b=findPoint(key,target,Math.PI,.9);
   if(!a||!b||!world.actorGo(p,a)||!world.actorGo(key,b)){world.actorStop(p,true);world.actorStop(key,true);notice('没有两处安全的照顾位置');return false}
   m.targets[p]=a;m.targets[key]=b;m.focus=target;
  }else{
   if(name==='并肩散步'){let found=false;for(let i=0;i<7;i++){const a=i*.9,b={x:one.at.x+Math.sin(a)*3,z:one.at.z+Math.cos(a)*3,feet:one.at.feet};const t=world.actorPoint(p,b),u=t&&findPoint(key,t,a+Math.PI/2,.92);if(t&&d(t,b)<.7&&u&&world.actorGo(p,t)){if(world.actorGo(key,u)){m.targets[p]=t;m.targets[key]=u;found=true;break}world.actorStop(p,true)}}if(!found){notice('附近没有可共同到达的路径');return false}}
   else {const t=findPoint(key,one.at,name==='面对面聊天'||name==='挥手'?Math.atan2(two.at.x-one.at.x,two.at.z-one.at.z):Math.PI/2,.95);if(!t||!world.actorGo(key,t)){notice('无法安全靠近');return false}m.targets[p]=one.at;m.targets[key]=t}
  }
  meeting=m;notice(role.name+' 已接受 · 正在'+name);return true;
 }
 function cancelMeeting(message){if(!meeting)return;for(const k of meeting.participants)world.actorStop(k);meeting=null;if(message)notice(message)}
 async function advanceMeeting(){
  const m=meeting;if(!m)return;const role=identity.resolve(m.participants[1],m.participants[0]),consent=willingness(role,'visit',m.name,context(role));if(!consent.accept){cancelMeeting(role.name+'：'+consent.reason);return}
  const snapshots=m.participants.map(k=>world.actorSnapshot(k));
  if(snapshots.some(s=>!s?.ready)||now()-m.started>90000){cancelMeeting('共同活动未完成');return}
  if(m.bed){if(!snapshots.every(s=>s.activity?.phase==='active'))return;if(!m.arrived){m.arrived=now();return}if(now()-m.arrived<3000)return;}else if(m.pair){
   if(!m.arrived){if(snapshots.every(s=>!s.moving)){if(snapshots.every((s,i)=>distance(s.at,m.pair.targets[i])<.09)){if(!world.beginPair(m.pair)){cancelMeeting('双人定位未完成');return}m.arrived=now()}else if(!m.replanned){m.replanned=true;m.pair=world.preparePair(m.participants,m.name);if(!m.pair)cancelMeeting('未找到安全的共同路径')}else cancelMeeting('双人无法抵达接触位置')}return}
   const progress=world.pairProgress();if(progress?.status==='failed'){cancelMeeting(pairError(progress.reason));return}
   if(progress?.status!=='completed')return;
  }else{
   const arrived=m.furniture?snapshots.every(s=>s.activity?.id===m.furniture&&s.activity.phase==='active'):snapshots.every((s,i)=>!s.moving&&distance(s.at,m.targets[m.participants[i]])<.5);
   if(!arrived){if(m.arrived)cancelMeeting('共同活动已中断');return}
   if(!m.arrived){m.arrived=now();for(let i=0;i<2;i++){const key=m.participants[i];if(!m.furniture)world.actorFace(key,m.focus??(m.name==='面对面聊天'||m.name==='挥手'?snapshots[1-i].at:{x:snapshots[i].at.x,z:snapshots[i].at.z+1,feet:snapshots[i].at.feet}));const gesture={'挥手':'挥手','面对面聊天':'聊天','一起拍照':'挥手','一起照顾宠物':'抚摸宠物','一起照顾植物':'浇水'}[m.name];if(gesture)world.actorGesture(key,gesture,4)}return}
   if(now()-m.arrived<2500)return;
  }
  if(m.pet){const animal=world.snapshotAnimals(state()).outdoor.animals.find(a=>a.id===m.pet);if(!animal||snapshots.some(s=>d(s.at,animal)>1.65)){cancelMeeting('宠物已经移动，共同活动未完成');return}await commit(useAnimal(state(),m.pet,'pet'),[])}
  if(m.farm){await commit(workFarm(state(),m.farm).state,[])}
  if(m.name==='共同用餐'){if((state().inventory.homeMeal??0)<2){cancelMeeting('料理不足');return}await commit(eatMeal(eatMeal(state())),[])}
  if(m.name==='一起拍照'){const blob=await world.capturePhoto();const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='家园合照-'+now()+'.png';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000)}
  if(meeting!==m)return;const event=completedEvent({id:m.id,action:m.name,participants:m.participants,location:snapshots[0].at,started:m.started,ended:now(),result:'completed'});
  if(event)await record({...event,...(m.planId?{planId:m.planId}:{})});if(m.bed)for(const k of m.participants)world.actorStop(k);notice(actionLabel(m.name)+' · 已完成');meeting=null;
 }
 async function tick(){
  if(!usable()||working)return;working=true;
  try{
   if(now()>nextTick){nextTick=now()+6000;await onExpired();await sync()}
   if(meeting){await advanceMeeting();return}
   companion.tick();if(freePhoto())return;
   // One bounded decision/path search per tick, independent of wardrobe control mode.
   for(const key of keys()){
    if(key===primary()||companion.get()?.key===key)continue;
    const snap=world.actorSnapshot(key),role=identity.resolve(key),meta=actors.get(key);if(!snap?.ready||!meta)continue;
    const ctx=context(role),job=jobs.get(key);
    if(job){await completeJob(key,job,snap,ctx);continue}
    if(meta.day!==ctx.day+':'+ctx.phase&&role.mode==='auto'){meta.day=ctx.day+':'+ctx.phase;const avail=await world.actorAvailable(key);if(await identity.decide(key,ctx,avail)){const next=identity.resolve(key).look;await world.actorLook(key,next);meta.look=JSON.stringify(next)}}
    if(busy(snap)||now()<meta.next)continue;
    if(meta.restore){const previous=meta.restore;meta.restore=null;if(['休息','阅读','学习','睡觉'].includes(previous)&&(previous!=='睡觉'||ctx.phase==='sleep')){let resumed=false;for(const o of furnitureOptions(key,previous,role))if(startFurniture(key,o.r.id,previous)){resumed=true;break}if(resumed)continue}}
    if(offer&&!invitation&&now()-lastOffer>120000&&distance(snap.at,world.actorSnapshot(primary())?.at)<5){const act=spontaneousIntent(identity.resolve(key,primary()),ctx);if(act){lastOffer=now();invitation={key,act};offer(key,act,yes=>{invitation=null;if(yes&&!signal.aborted)void request(key,act)});meta.next=now()+30000;break}}
    meta.next=now()+18000+Math.random()*18000;startSolo(key,role,ctx,meta,snap);break;
   }
  }catch(e){console.warn('共同生活',e.message);if(meeting)cancelMeeting('共同活动未完成：'+e.message)}finally{working=false}
 }
 function snapshot(){const h=state().household;if(!h)return h;return {...h,members:Object.fromEntries(Object.entries(roster()).map(([k,m])=>{const s=world.actorSnapshot(k);return [k,s?.ready?{...m,position:world.standingPose(k)??m.position,activity:s.activity?.phase==='active'?s.activity.name:s.moving?'移动':null,updated:now()}:m]}))}}
 return {sync,tick,request,accompany,companion:companion.get,endCompanion:companion.end,snapshot,cancelMeeting,hasMeeting:()=>!!meeting,interrupt:()=>cancelMeeting('共同活动已中断')};
}
