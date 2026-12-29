import {wildYield} from './temperate.mjs?v=1';
import {ecologyClimate} from './ecology.mjs?v=4';
import {farmItems} from './farm-catalog.mjs?v=2';

export const items={
 ...farmItems,
 cloth:{name:'家具布料',icon:'fiber'},metal:{name:'五金配件',icon:'stone'},glass:{name:'玻璃板',icon:'brick'},china:{name:'陶瓷件',icon:'brick'},motor:{name:'电机',icon:'stone'},
 homeMeal:{name:"家常料理",icon:"root"},
 log:{name:'原木',icon:'log'},
 root:{name:'根木',icon:'root'},
 firewood:{name:'柴火',icon:'firewood'},
 plank:{name:'木板',icon:'plank'},
 stone:{name:'石料',icon:'stone'},
 fiber:{name:'植物纤维',icon:'fiber'},
 branch:{name:'树枝',icon:'branch'},
 flower:{name:'野花',icon:'flower'},
 mushroom:{name:'蘑菇',icon:'mushroom'},
 pinecone:{name:'松果',icon:'root'},
 brick:{name:'石砖',icon:'brick'},
 rope:{name:'绳索',icon:'rope'},
};
export const tools={
 sickle:{name:'镰刀'},
 axe:{name:'石斧'},
 pick:{name:'石镐'},
 shovel:{name:'铲子'},
 hands:{name:'双手'},
 hoe:{name:'锄头'},
};
export const recipes={
 plank:{material:'log',cost:1,yield:4},
 brick:{material:'stone',cost:2,yield:1},
 rope:{material:'fiber',cost:3,yield:1},
 firewood:{material:'root',cost:1,yield:2},
 cloth:{costs:{fiber:32,rope:2},yield:1},
 animalFeed:{costs:{wheat:1,fiber:8},yield:3},
};
const rules={
 grass:{tool:'sickle'},
 fern:{tool:'sickle'},
 moss:{tool:'sickle'},
 tree:{tool:'axe'},
 stone:{tool:'pick'},
 shrub:{tool:'shovel'},
 stump:{tool:'shovel'},
 fallen:{tool:'hands'},
 log:{tool:'hands'},
 flower:{tool:'hands'},
 mushroom:{tool:'hands'},
};
const limit=1_000_000_000;
export const isHarvestable=kind=>Object.hasOwn(rules,kind);
export function readInventory(value){
 const stock={};
 for(const id of Object.keys(items)){
  const qty=value?.[id];
  if(Number.isSafeInteger(qty)&&qty>0)stock[id]=Math.min(qty,limit);
 }
 return stock;
}
function hitsNeeded(object){
 if(object.kind==='tree')return Math.max(2,Math.round(3*object.scale));
 if(object.kind==='stone')return Math.min(5,Math.max(2,Math.round(1.45*object.scale)));
 return 1;
}
export function harvestInfo(object,state){
 const rule=rules[object?.kind];
 if(!rule)return null;
 const total=hitsNeeded(object),saved=state.objects[object.id]?.hits;
 const hits=Number.isInteger(saved)?Math.max(0,Math.min(total-1,saved)):0;
 return {...rule,total,hits};
}
function reward(object){
 switch(object.kind){
  case 'grass':case 'fern':case 'moss':return {fiber:1};
  case 'stone':return {stone:Math.max(1,Math.round(object.scale*2))};
  case 'shrub':return {branch:2,fiber:1};
  case 'stump':return {root:1};
  case 'fallen':return {log:Math.max(2,Math.round(object.scale*3.4))};
  case 'log':return {branch:2,log:1};
  case 'flower':return {flower:1};
  case 'mushroom':return {mushroom:1};
  default:return {};
 }
}
export function spendMaterials(inventory,cost){
 const next={...inventory};
 for(const [id,qty] of Object.entries(cost)){
  if(!Object.hasOwn(items,id)||!Number.isSafeInteger(qty)||qty<0||(next[id]??0)<qty)throw new Error('材料不足');
  next[id]=(next[id]??0)-qty;
  if(next[id]===0)delete next[id];
 }
 return next;
}
function credit(inventory,gain){
 for(const [id,qty] of Object.entries(gain)){
  const amount=(inventory[id]??0)+qty;
  if(amount>limit)throw new Error('背包已满');
  inventory[id]=amount;
 }
}
export function receiveMaterials(inventory,gain){
 const next={...inventory};
 credit(next,gain);
 return next;
}
// Quantities are recipe batches; outputs and material costs remain unchanged.
function recipeCosts(recipe){return recipe.costs??{[recipe.material]:recipe.cost}}
export function craftPreview(inventory,id,quantity=1){
 const recipe=Object.hasOwn(recipes,id)?recipes[id]:null;
 if(!recipe)throw new Error('未知配方');
 const costs=recipeCosts(recipe);
 const max=Math.max(0,Math.min(
  ...Object.entries(costs).map(([key,qty])=>Math.floor((inventory[key]??0)/qty)),
  Math.floor((limit-(inventory[id]??0))/recipe.yield)));
 const valid=Number.isSafeInteger(quantity)&&quantity>0&&quantity<=limit;
 const materials=Object.entries(costs).map(([key,qty])=>{
  const owned=inventory[key]??0,required=valid?qty*quantity:0;
  return {id:key,owned,required,remaining:Math.max(0,owned-required),missing:Math.max(0,required-owned)};
 });
 return {max,valid,allowed:valid&&quantity<=max,materials,output:valid?quantity*recipe.yield:0};
}
export function planCraft(state,id,quantity){
 const preview=craftPreview(state.inventory,id,quantity);
 if(!preview.valid)throw new Error('请输入有效的制作数量');
 if(!preview.allowed)throw new Error(preview.materials.some(row=>row.missing)?'材料不足':'背包容量不足');
 const cost=Object.fromEntries(preview.materials.map(row=>[row.id,row.required]));
 const inventory=spendMaterials(state.inventory,cost);
 const gain={[id]:preview.output};
 credit(inventory,gain);
 return {state:{...state,inventory},gain};
}
// Plan against a private snapshot; a failed entry cannot partially debit stock.
export function planCraftQueue(state,queue){
 if(!Array.isArray(queue)||!queue.length||queue.length>100)throw new Error('制作队列需包含 1–100 项');
 let next=state;const gain={};
 for(const {id,quantity} of queue){
  const result=planCraft(next,id,quantity);next=result.state;
  for(const [key,qty] of Object.entries(result.gain))gain[key]=(gain[key]??0)+qty;
 }
 return {state:next,gain};
}
export function planConstructionMaterials(state,cost){
 let next=state;const queue=[];
 for(const [id,required] of Object.entries(cost)){
  const recipe=Object.hasOwn(recipes,id)?recipes[id]:null;
  const missing=Math.max(0,required-(next.inventory[id]??0));
  if(!recipe||!missing)continue;
  const requested=Math.ceil(missing/recipe.yield);
  // Reserve raw materials that are themselves required by the building.
  const available={...next.inventory};
  for(const [key,qty] of Object.entries(cost))if(key!==id)available[key]=Math.max(0,(available[key]??0)-qty);
  const quantity=Math.min(requested,craftPreview(available,id).max);
  if(quantity){queue.push({id,quantity});next=planCraft(next,id,quantity).state}
 }
 const missing=Object.fromEntries(Object.entries(cost).map(([id,qty])=>[id,Math.max(0,qty-(next.inventory[id]??0))]).filter(([,qty])=>qty>0));
 return {queue,missing,state:next};
}
export function readTools(value){
 return Array.isArray(value)?Object.keys(tools).filter(id=>id==='hoe'||value.includes(id)):Object.keys(tools);
}
export function toolAvailable(state,id){return state.tools.includes(id)}
function applyHarvest(state,world,group,{collectFallen=false,naturalRegrow=false,now=Date.now()}={}){
 const objects={...state.objects},inventory={...state.inventory},gain={},events=[];
 function addReward(object){
  if(object.kind==='fallen'&&immature(state,object.parent,now))return;
  for(const [id,count] of Object.entries(reward(object)))gain[id]=(gain[id]??0)+count;
  if(naturalRegrow&&world.terrain.experimental)for(const [id,count] of Object.entries(wildYield(object,ecologyClimate(world.seed,now).season)))gain[id]=(gain[id]??0)+count;
 }
 for(const object of group){
  const {hits,total}=harvestInfo(object,state);
  const finished=hits+1>=total;
  const days={grass:4,fern:7,moss:8,flower:6,shrub:14,mushroom:ecologyClimate(world.seed,now).recentRain?2:5};
  objects[object.id]={...objects[object.id],hits:hits+1,...(finished?{removed:true,regrowAt:naturalRegrow&&days[object.kind]?now+days[object.kind]*86400000:null}:{})};
  if(finished){
   addReward(object);
   if(collectFallen&&object.kind==='tree'){
    const fallen=world.objects.get('fallen:'+object.id);
    if(fallen&&objects[fallen.id]?.removed!==true){
     objects[fallen.id]={...objects[fallen.id],hits:1,removed:true};
     addReward(fallen);
    }
   }
  }
  events.push({object,finished});
 }
 credit(inventory,gain);
 return {state:{...state,objects,inventory},events,gain};
}
function immature(state,id,now){
 const start=state.objects?.[id]?.plantedAt;
 return Number.isFinite(start)&&now-start<21*86400000;
}
export function planHarvest(state,world,{id,tool,collectFallen=false}){
 const target=world.objects.get(id),info=harvestInfo(target,state);
 if(!info||!world.isActive(target))throw new Error('这里已经采集过了');
 if((target.kind==='tree'||target.parent)&&immature(state,target.parent??id,Date.now()))throw Error('恢复的树木需要生长 21 天才能采集');
 if(tool!==info.tool||!toolAvailable(state,tool))throw new Error('需要'+tools[info.tool].name);
 return applyHarvest(state,world,[target],{collectFallen,naturalRegrow:true});
}
export const isBrushPlant=kind=>kind==='grass'||kind==='fern'||kind==='moss';
export function planSiteClear(state,world,objects){return applyHarvest(state,world,objects)}
export function planGrassSweep(state,world,ids){
 if(!toolAvailable(state,'sickle'))throw new Error('需要镰刀');
 const group=[];
 for(const id of new Set(ids)){
  const target=world.objects.get(id);
  if(isBrushPlant(target?.kind)&&world.isActive(target))group.push(target);
 }
 return group.length?applyHarvest(state,world,group,{naturalRegrow:true}):null;
}


// A lasso is expressed in world metres, not screen pixels.
export function areaTargets(world,polygon){
 if(polygon.length<3||polygon.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.z)))return [];
 function inside(x,z){
  let hit=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
   const a=polygon[i],b=polygon[j];
   if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)hit=!hit;
  }
  return hit;
 }
 return [...world.objects.values()].filter(o=>isHarvestable(o.kind)&&world.isActive(o)&&inside(o.x,o.z));
}
export function planAreaClear(state,world,polygon){
 const targets=areaTargets(world,polygon),group=new Map(targets.map(o=>[o.id,o]));
 for(const tree of targets.filter(o=>o.kind==='tree')){
  for(const prefix of ['fallen:','stump:']){
   const child=world.objects.get(prefix+tree.id);
   if(child&&state.objects[child.id]?.removed!==true)group.set(child.id,child);
  }
 }
 const objects={...state.objects},gain={},events=[];
 for(const object of group.values()){
  const info=harvestInfo(object,state);
  if(!toolAvailable(state,info.tool))throw new Error('需要'+tools[info.tool].name);
  objects[object.id]={...objects[object.id],hits:info.total,removed:true,regrowAt:null};
  if(immature(state,object.parent??object.id,Date.now()))continue;
  for(const [key,qty] of Object.entries(reward(object)))gain[key]=(gain[key]??0)+qty;
  events.push({object,finished:true});
 }
 return {state:{...state,objects,inventory:receiveMaterials(state.inventory,gain)},events,gain,count:targets.length};
}

export function planReforest(state,world,point,radius=12,now=Date.now()){
 const objects={...state.objects},events=[];
 for(const tree of world.objects.values()){
  if(tree.kind!=='tree'||Math.hypot(tree.x-point.x,tree.z-point.z)>radius||objects[tree.id]?.removed!==true||world.isCovered(tree.id))continue;
  const stump='stump:'+tree.id,fallen='fallen:'+tree.id;
  if(objects[stump]?.removed!==true||objects[fallen]?.removed!==true)continue;
  const tile=world.terrain.sample(tree.x,tree.z);
  if(world.blocksStructure?.(tree.x,tree.z,tile.y,tile.y+6))continue;
  objects[tree.id]={removed:false,hits:0,plantedAt:now};delete objects[stump];delete objects[fallen];
  events.push({object:tree,finished:false});
 }
 return {state:{...state,objects},events,count:events.length};
}
