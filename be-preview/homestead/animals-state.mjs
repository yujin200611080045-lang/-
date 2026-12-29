import {petAppearance,petBreeds} from './pet-breeds.mjs?v=2';
import {makeId} from './build-plan.mjs?v=5';
import {receiveMaterials,spendMaterials} from './harvest.mjs?v=14';
import {fenceRegions,insideRegion} from './outdoor-regions.mjs?v=6';

export const species={
 cow:{name:'奶牛',shell:'barn',product:'milk',minutes:28,capacity:2,size:1.19,colors:['#ded2b7','#b6a08a','#ad896d'],muzzle:'#bf9988'},
 sheep:{name:'绵羊',shell:'sheepfold',product:'wool',minutes:32,capacity:1,size:.84,colors:['#e0d4b8','#b9ada1','#b19d7d'],muzzle:'#9e8d80'},
 pig:{name:'小猪',shell:'pigsty',product:'truffle',minutes:36,capacity:1,size:.78,colors:['#cf9b8c','#bb8b77','#cbb29f'],muzzle:'#bd847d'},
 chicken:{name:'鸡',shell:'coop',product:'egg',minutes:18,capacity:1,size:.43,colors:['#dac4a1','#b18a60','#91857a'],muzzle:'#c79f61'},
 duck:{name:'鸭子',shell:'duckhouse',product:'duckEgg',minutes:22,capacity:1,size:.47,colors:['#e3d5aa','#a4aa91','#bda78b'],muzzle:'#c59e58'},
 cat:{name:'猫咪',shell:'kennel',pet:true,size:.46,colors:['#c6976e','#9d9288','#e2d6bf','#766d65'],muzzle:'#c9a899'},
 horse:{name:'棕马',shell:'barn',capacity:2,colors:['#8d644c']},
 whiteHorse:{name:'白马',shell:'barn',capacity:2,colors:['#e9e2d4']},
 alpaca:{name:'羊驼',shell:'sheepfold',capacity:2,colors:['#d4bca6']},
 deer:{name:'鹿',shell:'barn',capacity:2,colors:['#b38767']},
 fox:{name:'狐狸',shell:'kennel',capacity:1,colors:['#c67a4c']},
 donkey:{name:'驴',shell:'barn',capacity:2,colors:['#827c77']},
 dog:{name:'狗狗',shell:'kennel',pet:true,size:.62,colors:['#bc916a','#e2c4a1','#9a816f','#786d62'],muzzle:'#d6b794'},
};
const breeds={cow:['奶油花斑','栗斑','焦糖花斑'],sheep:['奶油绵羊','烟灰绵羊','浅栗绵羊'],pig:['粉桃小猪','肉桂小猪','奶茶小猪'],
 chicken:['奶油羽','栗羽','灰羽'],duck:['奶黄羽','苔绿羽','浅棕羽']};
const DAY=86400000;
const within=value=>Number.isFinite(value)&&Math.abs(value)<140;
const time=(value,fallback)=>Number.isFinite(value)&&value>=0?value:fallback;
const nameOf=(value,fallback)=>typeof value==='string'&&value.trim()?value.trim().slice(0,18):fallback;
export function readAnimals(animals){
 const seen=new Set(),result=[];
 for(const row of Array.isArray(animals)?animals:[]){
  if(!Object.hasOwn(species,row?.kind)||typeof row.id!=='string'||!row.id||row.id.length>90||seen.has(row.id)||!within(row.x)||!within(row.z))continue;
  const type=species[row.kind],birth=time(row.birth,0);
  const color=Number.isInteger(row.color)?Math.abs(row.color)%type.colors.length:0;
  const appearance=petAppearance(row.kind,row.appearance,color);
  const breed=appearance?petBreeds[row.kind][appearance.breed].name:breeds[row.kind]?.[color]??type.name;
  result.push({id:row.id,kind:row.kind,name:nameOf(row.name,type.name),color,breed,...(appearance?{appearance}:{}),
   x:row.x,z:row.z,y:within(row.y)?row.y:null,originX:within(row.originX)?row.originX:row.x,originZ:within(row.originZ)?row.originZ:row.z,
   pen:typeof row.pen==='string'?row.pen:null,birth,fed:time(row.fed,birth),watered:time(row.watered,birth),pet:time(row.pet,birth),
   gathered:time(row.gathered,birth),follow:type.pet&&row.follow===true,source:'test'});
  seen.add(row.id);
 }
 return result;
}
export function animalMood(animal,now=Date.now()){
 const age=Math.max(0,now-animal.birth);
 const hunger=Math.max(24,100-Math.max(0,now-animal.fed)/DAY*38);
 const water=Math.max(25,100-Math.max(0,now-animal.watered)/DAY*43);
 const comfort=Math.max(35,100-Math.max(0,now-animal.pet)/DAY*24);
 const mood=Math.round(hunger*.48+water*.32+comfort*.20);
 const interval=(species[animal.kind].minutes??0)*60000*(1+Math.max(0,75-mood)/60);
 return {hunger:Math.round(hunger),water:Math.round(water),mood,young:age<(type.product?type.minutes*60000:DAY/2),
  ready:interval>0&&age>=interval&&hunger>=45&&water>=45&&now-animal.gathered>=interval};
}
export function giveAnimal(state,kind,pen,position,now=Date.now(),look=null){
 const outdoor=state.outdoor,type=species[kind];
 if(!Object.hasOwn(species,kind))throw Error('请选择动物');
 if(outdoor.animals.length>=30)throw Error('岛上已达到动物数量上限');
 if(!type.pet){
  const used=outdoor.animals.filter(a=>a.pen===pen?.id).reduce((sum,row)=>sum+species[row.kind].capacity,0);
  if(!pen||outdoor.regions[pen.id]!=='pasture'||used+type.capacity>pen.capacity)throw Error('请选择容量足够的封闭牧场');
 }
 const row=readAnimals([{id:makeId(),kind,x:position.x,z:position.z,y:position.y,pen:type.pet?null:pen.id,color:outdoor.animals.length,
  birth:now,fed:now,watered:now,pet:now,gathered:now,appearance:look??(type.pet?{breed:kind==='dog'?'shiba':'quaternius',coat:0}:null)}])[0];
 if(!row)throw Error('找不到可站立的领养位置');
 return {...state,outdoor:{...outdoor,animals:[...outdoor.animals,row]}};
}
export function useAnimal(state,id,action,value,now=Date.now()){
 const outdoor=state.outdoor,animal=outdoor.animals.find(a=>a.id===id);
 if(!animal)throw Error('这只动物已经不在岛上');
 const type=species[animal.kind],farm=outdoor.farm;
 let inventory=state.inventory,test=farm.test,next={...animal};
 if(action==='name')next.name=nameOf(value,animal.name);
 else if(action==='pet')next.pet=now;
 else if(action==='feed'){
  if((inventory.animalFeed??0)>0)inventory=spendMaterials(inventory,{animalFeed:1});
  else if((test.animalFeed??0)>0)test={...test,animalFeed:test.animalFeed-1};
  else throw Error('没有饲料');
  next.fed=now;
 }else if(action==='water')next.watered=now;
 else if(action==='follow'&&type.pet)next.follow=Boolean(value);
 else if(action==='appearance'&&type.pet){
  next.appearance=petAppearance(animal.kind,value,animal.color);
  next.breed=petBreeds[animal.kind][next.appearance.breed].name;
 }
 else if(action==='collect'&&type.product){
  if(!animalMood(animal,now).ready)throw Error('产物还没准备好');
  inventory=receiveMaterials(inventory,{[type.product]:1});next.gathered=now;
 }
 return {...state,inventory,outdoor:{...outdoor,farm:{...farm,test},animals:outdoor.animals.map(a=>a.id===id?next:a)}};
}
export function supplyTrough(state,row,now=Date.now()){
 const outdoor=state.outdoor,point=row.points[0],water=row.kind==='drinker';
 const pen=fenceRegions(outdoor.objects,true).find(p=>insideRegion(p.points,point.x,point.z));
 const eligible=outdoor.animals.filter(a=>pen?a.pen===pen.id:Math.hypot(a.x-point.x,a.z-point.z)<9);
 if(!eligible.length)throw Error('这个槽旁还没有动物');
 let next=state;
 // This batch is committed once so partial feeding never consumes supplies on failure.
 for(const animal of eligible)next=useAnimal(next,animal.id,water?'water':'feed',null,now);
 const fresh=next.outdoor;
 return {...next,outdoor:{...fresh,troughs:{...fresh.troughs,[row.id]:now}}};
}

