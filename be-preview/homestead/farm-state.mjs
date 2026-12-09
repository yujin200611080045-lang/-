import {crops} from './farm-catalog.mjs?v=2';
import {spendMaterials,receiveMaterials} from './harvest.mjs?v=12';

export const tileKey=point=>Math.round(point.x*100)+','+Math.round(point.z*100);
const maxTest=240;
const validCrops=Object.keys(crops);
export function readFarm(saved){
 const plants={};
 for(const [id,value] of Object.entries(saved?.plants??{})){
  if(!/^-?\d+,-?\d+$/.test(id)||!Object.hasOwn(crops,value?.crop)||!Number.isFinite(value.sown)||value.sown<0)continue;
  plants[id]={crop:value.crop,sown:value.sown,water:value.water===true,compost:value.compost===true};
 }
 const supplies={};
 for(const key of [...validCrops.map(id=>'seed:'+id),'animalFeed']){
  const qty=saved?.test?.[key];
  if(Number.isSafeInteger(qty)&&qty>0)supplies[key]=Math.min(maxTest,qty);
 }
 return {plants,test:supplies};
}
export function cropStage(plant,now=Date.now()){
 if(!plant)return -1;
 const interval=crops[plant.crop].minutes*60000;
 const progress=Math.max(0,now-plant.sown)/(interval*(plant.water?.82:1)*(plant.compost?.84:1));
 return progress>=1?3:progress>=.63?2:progress>=.28?1:0;
}
export function testSupplies(state){
 const garden=state.outdoor.farm;
 const test={...garden.test};
 for(const crop of validCrops)test['seed:'+crop]=Math.min(maxTest,(test['seed:'+crop]??0)+12);
 test.animalFeed=Math.min(maxTest,(test.animalFeed??0)+30);
 return {...state,outdoor:{...state.outdoor,farm:{...garden,test}}};
}
export function workFarm(state,{action,rowId,point,crop},now=Date.now()){
 const outdoor=state.outdoor,row=outdoor.objects.find(item=>item.id===rowId&&item.kind==='soil');
 if(!row)throw Error('这块农田已经移除');
 const keys=row.points.map(tileKey).filter(key=>!point||tileKey(point)===key);
 const {farm}=outdoor,plants={...farm.plants},test={...farm.test};
 let inventory=state.inventory,count=0;
 const gain={};
 if(action==='sow'){
  if(!Object.hasOwn(crops,crop))throw Error('请选择种子');
  const seed='seed:'+crop;
  for(const key of keys){
   if(plants[key])continue;
   if((inventory[seed]??0)>0)inventory=spendMaterials(inventory,{[seed]:1});
   else if((test[seed]??0)>0)test[seed]--;
   else break;
   plants[key]={crop,sown:now,water:false,compost:false};count++;
  }
 }else{
  for(const key of keys){
   const plant=plants[key];
   if(!plant)continue;
   const stage=cropStage(plant,now);
   if(action==='harvest'&&stage===3){
    gain[plant.crop]=(gain[plant.crop]??0)+crops[plant.crop].harvest;delete plants[key];count++;
   }else if(action==='water'&&stage<3&&!plant.water){
    plants[key]={...plant,water:true};count++;
   }else if(action==='compost'&&stage<3&&!plant.compost){
    if(!(inventory.fiber>0))break;
    inventory=spendMaterials(inventory,{fiber:1});plants[key]={...plant,compost:true};count++;
   }
  }
 }
 if(!count)throw Error(action==='sow'?'没有空地或可用种子':'没有符合条件的作物或材料不足');
 return {count,gain,state:{...state,inventory:receiveMaterials(inventory,gain),outdoor:{...outdoor,farm:{plants,test}}}};
}
export function rekeyFarm(farm,prior,next){
 const plants={...farm.plants};
 const values=prior.points.map(p=>plants[tileKey(p)]);
 prior.points.forEach(p=>delete plants[tileKey(p)]);
 next?.points.forEach((p,i)=>{if(values[i])plants[tileKey(p)]=values[i]});
 return {...farm,plants};
}
