import {stamp} from './island-rewards.mjs?v=1';
// One wallet per mask, stock stays on the island where the order was made.
const count=n=>Number.isSafeInteger(n)&&n>0?n:0;
export const parts={cloth:['家具布料',6],metal:['五金配件',8],glass:['玻璃板',7],china:['陶瓷件',6],motor:['电机',15]};
export const kits={
 'double-bed':{plank:7,cloth:3,metal:1},sofa:{plank:5,cloth:4},
 piano:{plank:8,metal:4,cloth:2},bathtub:{china:6,metal:1},
 'retro-fridge':{metal:3,glass:2,motor:1},'coffee-machine':{metal:1,glass:1,motor:1},
 'shower-unit':{glass:3,metal:2},'stand-mixer':{motor:1,metal:1,china:1},
 'bread-oven':{metal:2,glass:1,brick:3},stove:{brick:5,metal:2},
 'table-lamp':{glass:1,metal:1},'kitchen-cabinet':{plank:6,glass:2,metal:1}
};
const prices={stone:3,plank:2,brick:5,rope:4,firewood:2,animalFeed:2};
const lots={log:2,root:4,stone:2,fiber:7,branch:4,flower:4,mushroom:2,pinecone:2};
const produce={log:1,root:1,stone:1,fiber:1,branch:1,flower:1,mushroom:1,pinecone:1,
 milk:14,wool:18,egg:6,duckEgg:8,truffle:22};
const livestock={cow:85,sheep:70,pig:80,chicken:25,duck:35,horse:120,whiteHorse:140,alpaca:95,deer:100,donkey:65,fox:90};
export function offers({items,crops,furnitureCatalog,species}){
 const result=[];
 function add(kind,id,name,price,section,extra={}){
  result.push({key:kind+':'+id,kind,id,name,price,section,...extra});
 }
 for(const [id,price] of Object.entries(prices))add('stock',id,items[id].name,price,id==='animalFeed'?'农牧':'材料');
 for(const [id,[name,price]] of Object.entries(parts))add('part',id,name,price,'材料');
 for(const [id,s] of Object.entries(species))if(!s.pet)add('animal',id,s.name,livestock[id]??80,'农牧',{capacity:s.capacity});
 for(const [id,s] of Object.entries(crops)){
  add('stock','seed:'+id,s.name+'种子',2+Math.floor(s.minutes/5),'农牧');
  const seed=2+Math.floor(s.minutes/5);
  add('sell',id,s.name,Math.round((s.minutes+seed)/s.harvest),'出售',{crop:true});
 }
 for(const [id,price] of Object.entries(produce))add('sell',id,items[id].name,price,'出售',{lot:lots[id]??1});
 for(const [id,s] of Object.entries(furnitureCatalog)){
  const kit=kits[id];
  const price=kit?Math.ceil(1.35*Object.entries(kit).reduce((sum,[k,n])=>sum+n*(prices[k]??parts[k][1]),0)):10+Object.values(s.cost).reduce((a,b)=>a+b,0)*4;
  add('furniture',id,s.name,price,'家具',{category:s.category});
  if(kit)add('assemble',id,s.name,0,'组装',{kit});
 }
 return result;
}
export function wallet(home,earned){
 const w=home.gold??{},credited=Math.max(count(w.credited),count(earned));
 const balance=count(w.balance)+credited-count(w.credited);
 if(!Number.isSafeInteger(balance))throw Error('金币余额异常');
 return {...w,balance,credited,history:Array.isArray(w.history)?w.history.slice(0,50):[]};
}
export function owned(s,{kind,id}){
 if(kind==='animal')return count(s.reservedAnimals?.[id]);
 if(kind==='part')return count(s.inventory?.[id]);
 if(kind==='furniture'||kind==='assemble')return s.furniture?.items?.filter(x=>x.modelId===id&&!x.placement).length??0;
 return count(s.inventory?.[id]);
}
function change(map,key,delta){
 const qty=count(map?.[key])+delta;
 if(qty<0)throw Error('库存不足');
 if(!Number.isSafeInteger(qty)||qty>1e9)throw Error('库存已满');
 const next={...map,[key]:qty};
 if(!qty)delete next[key];
 return next;
}
export function redeem(s,kind){
 if(!count(s.reservedAnimals?.[kind]))throw Error('请先到金币商店购买这只动物');
 return {...s,reservedAnimals:change(s.reservedAnimals,kind,-1)};
}
export function trade(home,earned,goods,key,n,makeFurniture){
 const product=goods.find(p=>p.key===key);
 if(!product||!Number.isSafeInteger(n)||n<1||n>99)throw Error('请选择商品和 1–99 的整数数量');
 const {kind,id,name,price,kit}=product,w=wallet(home,earned),selling=kind==='sell';
 const delta=price*n*(selling?1:-1),balance=w.balance+delta;
 if(balance<0||!Number.isSafeInteger(balance))throw Error('金币不足，可以出售背包里的物品');
 let s={...home.island};
 if(kind==='animal')s.reservedAnimals=change(s.reservedAnimals,id,n);
 else if(kind==='part')s.inventory=change(s.inventory,id,n);
 else if(kind==='furniture'||kind==='assemble'){
  for(const [k,qty] of Object.entries(kit??{})){
   const field='inventory';
   s[field]=change(s[field],k,-qty*n);
  }
  s=makeFurniture(s,id,n);
 }else s.inventory=change(s.inventory,id,selling?-n*(product.lot??1):n);
 const entry={at:Date.now(),name,n:n*(product.lot??1),delta,action:selling?'出售':kit?'组装':'购买'};
 const gold={...w,balance,history:[entry,...w.history].slice(0,50)};
 return {...home,island:s,gold:product.crop&&selling&&s.map==='expanded-v1'?stamp(gold,'crop'):gold};
}
