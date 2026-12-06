export const items={
 log:{name:'原木',icon:'log'},
 plank:{name:'木板',icon:'plank'},
 stone:{name:'石料',icon:'stone'},
 fiber:{name:'植物纤维',icon:'fiber'},
 branch:{name:'树枝',icon:'branch'},
 flower:{name:'野花',icon:'flower'},
 mushroom:{name:'蘑菇',icon:'mushroom'},
 brick:{name:'石砖',icon:'brick'},
 rope:{name:'绳索',icon:'rope'},
};
export const tools={
 sickle:{name:'镰刀',for:'清理野草'},
 axe:{name:'石斧',for:'砍伐树木'},
 pick:{name:'石镐',for:'敲取石料'},
 shovel:{name:'铲子',for:'清除灌木和树桩'},
 hands:{name:'双手',for:'拾取原木、枯枝、野花和蘑菇'},
};
export const recipes={
 plank:{material:'log',cost:1,yield:4},
 brick:{material:'stone',cost:2,yield:1},
 rope:{material:'fiber',cost:3,yield:1},
};
const rules={
 grass:{title:'野草',verb:'除草',tool:'sickle'},
 tree:{title:'树木',verb:'砍一下',tool:'axe'},
 stone:{title:'岩石',verb:'敲一下',tool:'pick'},
 shrub:{title:'小灌木',verb:'挖除',tool:'shovel'},
 stump:{title:'树桩',verb:'挖除',tool:'shovel'},
 fallen:{title:'倒下的树',verb:'拾取原木',tool:'hands'},
 log:{title:'枯枝与倒木',verb:'拾取',tool:'hands'},
 flower:{title:'野花',verb:'采摘',tool:'hands'},
 mushroom:{title:'蘑菇',verb:'采集',tool:'hands'},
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
  case 'grass':return {fiber:1};
  case 'stone':return {stone:Math.max(1,Math.round(object.scale*2))};
  case 'shrub':return {branch:2,fiber:1};
  case 'stump':return {branch:1};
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
export function planCraft(state,id,quantity){
 const recipe=Object.hasOwn(recipes,id)?recipes[id]:null;
 if(!recipe||!Number.isSafeInteger(quantity)||quantity<=0)throw new Error('请输入有效的制作数量');
 const inventory=spendMaterials(state.inventory,{[recipe.material]:recipe.cost*quantity});
 const gain={[id]:recipe.yield*quantity};
 credit(inventory,gain);
 return {state:{...state,inventory},gain};
}
export function planHarvest(state,world,{id,tool,batch=false}){
 const target=world.objects.get(id),info=harvestInfo(target,state);
 if(!info||!world.isActive(target))throw new Error('这里已经采集过了');
 if(tool!==info.tool)throw new Error('这里需要'+tools[info.tool].name);
 if(batch&&target.kind!=='grass')throw new Error('只有野草可以成片清理');
 const group=batch?world.nearby(target.x,target.z,1.65,'grass'):[target];
 const objects={...state.objects},inventory={...state.inventory},gain={},events=[];
 for(const object of group){
  const {hits,total}=harvestInfo(object,state);
  const finished=hits+1>=total;
  objects[object.id]={...objects[object.id],hits:hits+1,...(finished?{removed:true}:{})};
  if(finished)for(const [key,count] of Object.entries(reward(object)))gain[key]=(gain[key]??0)+count;
  events.push({object,finished});
 }
 credit(inventory,gain);
 return {state:{...state,objects,inventory},events,gain};
}
