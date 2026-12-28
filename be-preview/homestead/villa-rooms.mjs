import {moonParts} from './moon-style.mjs?v=4';
// All positions are metres in house-local coordinates, turns are quarter turns.
// Presets never replace an occupied slot or move a placed warehouse instance.
import {furnitureCatalog as catalog} from './furniture-catalog.mjs?v=8';
import {craftFurniture,furnitureLayout,placementError} from './furniture-state.mjs?v=38';

const bedroom=(x,z)=>[['double-bed',x,z],['nightstand',x-1.32,z],['nightstand',x+1.32,z]];
const lounge=(x,z)=>[['sofa',x,z],['rug',x,z+1.48],['coffee-table',x,z+1.48],['floor-lamp',x-1.28,z]];
const dining=(x,z)=>[['dining-table',x,z],['dining-chair',x-1.60,z+.38,1],['dining-chair',x+1.60,z+.38,3]];
const kitchen=(x,z)=>[['retro-fridge',x,z],['sink',x+1.12,z],['kitchen-cabinet',x+2.08,z],['stove',x+3.04,z]];
const study=(x,z,gap=1.43)=>[['desk',x,z],['desk-chair',x,z+gap,2],['bookcase',x+1.23,z]];
const moonDining=(x,z)=>[['dining-table',x,z],['dining-chair',x-1.02,z,1],['dining-chair',x+1.02,z,3]];
const court=[
 [
  ['水榭茶座',[['armchair',-2,24.8,1],['armchair',2,24.8,3],['coffee-table',0,24.8],['monstera',-2.38,26.43,2]]],
  ['挑高客厅',[...lounge(-3.25,6.65),['armchair',-5.08,8.45,1],['monstera',-5.55,6.48]]],
  ['临窗阅读',[...study(-12,8.48,.68),...lounge(-14,13),['armchair',-11.9,14.55,3]]],
  ['开放餐厨',[...kitchen(-5.62,-1.17),...moonDining(3.22,2.35)]],
  ['东西客卧',[...bedroom(-10.55,-.4),...bedroom(10.5,-.4)]],
  ['客卧衣帽间',[['wardrobe',-17.34,4.1,1],['vanity',-17.34,6.23,1],['wardrobe',17.33,2.65,3],['vanity',17.33,4.5,3]]],
  ['客卧私卫',[['shower-unit',-17.15,-1.1],['washbasin',-17.4,.32,1],['toilet',-17.28,1.96,1],['shower-unit',17.15,-1.1],['washbasin',17.4,.16,3],['toilet',17.28,1.04,3]]],
  ['一楼公卫',[['washbasin',17.44,6.41,3],['toilet',17.27,7.86,3]]],
  ['休闲厅琴角',[['piano',16.66,12.36,3],['bench',14.85,12.36,1],['floor-lamp',16.5,10.45,3]]]
 ],[
  ['主卧与衣帽间',[...bedroom(-10.45,12.2),['wardrobe',-16.22,14.08,1],['vanity',-15.46,16.2,2],['armchair',-8,15.4,2]]],
  ['主卧卫浴',[['shower-unit',-16.02,9.86],['washbasin',-16.37,11.42,1],['toilet',-15.02,11.71,2]]],
  ['两翼衣帽间',[['wardrobe',-16.2,3.27,1],['vanity',-16.2,4.99,1],['wardrobe',16.2,3.27,3],['vanity',16.2,4.99,3]]],
  ['两翼私卫',[['shower-unit',-16,-1.1],['washbasin',-16.24,.32,1],['toilet',-16.15,1.38,1],['shower-unit',16,-1.1],['washbasin',16.24,.32,3],['toilet',16.15,1.38,3]]],
  ['家庭厅',[...lounge(-1.8,-.62),['piano',4,.1,2],['monstera',-5.4,4.8]]],
  ['东西卧室',[...bedroom(-10,-.43),...bedroom(10,-.43)]]
 ]
];
const modern=[
 [
  ['下沉庭院会客厅',[...lounge(4,11.45),['armchair',6.1,12.86,3],['monstera',.89,14.83]]],
  ['影音室',[...lounge(-2,1.2),['bookcase',-3.48,7.25,1]]],
  ['多功能室',[...study(-2.65,8.7),['piano',-2,12.46,1]]],
  ['储藏室',[['wardrobe',19.25,7.15,3],['wardrobe',19.25,8.28,3],['wardrobe',19.25,9.41,3]]],
  ['地下卫浴',[['washbasin',19.4,1.34,3],['shower-unit',19.12,5.02,3],['toilet',19.32,3.05,3]]],
  ['休闲厅餐吧',[...dining(11.9,11.9),['kitchen-cabinet',14.95,13.4,3],['retro-fridge',14.95,14.65,3]]]
 ],[
  ['落地窗客厅',[...lounge(6.25,10.46),['monstera',4.85,12.95,2]]],
  ['开放餐厨',[...kitchen(2.65,2.94),...dining(8.28,4.32)]],
  ['客房',[...bedroom(14,1.68),['wardrobe',15.37,4.85,3]]],
  ['客卫',[['shower-unit',15.15,6.92],['toilet',15.33,8.97,3],['washbasin',13,6.57]]]
 ],[
  ['主卧',[...bedroom(2,7),['wardrobe',.62,4.92,1]]],
  ['书房',[...study(9.43,4.85),['floor-lamp',11.44,7.15]]],
  ['次卧',[...bedroom(10,11.49),['bookcase',8.63,13.42,2]]],
  ['二楼卫浴',[['washbasin',4.59,11.43,1],['shower-unit',4.91,13.08,1],['toilet',7.34,13.1,3]]],
  ['观景露台',[['armchair',13.5,3.65,1],['coffee-table',15.1,3.65,1],['monstera',15.07,1.08]]]
 ]
];
export function villaRooms(house,floor){
 const sets=house?.fixedLayout?court:house?.plan?.levels?.[0]?.id==='modern-canopy-villa-floor-b1'?modern:null;
 return sets?.[floor]??[];
}
export function roomBill(furniture,items){
 const stock=new Map(),missing={},cost={};
 for(const row of furniture.items)if(!row.placement)stock.set(row.modelId,(stock.get(row.modelId)??0)+1);
 for(const [id] of items){
  if(stock.get(id)){stock.set(id,stock.get(id)-1);continue}
  missing[id]=(missing[id]??0)+1;
  for(const [material,n] of Object.entries(catalog[id].cost))cost[material]=(cost[material]??0)+n;
 }
 return {missing,cost};
}
export function arrangeVillaRoom(state,house,floor,index){
 const scheme=villaRooms(house,floor)[index];
 if(!scheme)throw Error('请选择当前楼层的房间');
 const [name,items]=scheme,slot=furnitureLayout(house).levels[floor];
 const {missing,cost}=roomBill(state.furniture,items);
 if(Object.entries(cost).some(([key,n])=>(state.inventory[key]??0)<n))throw Error('材料不足，尚未制作或摆放');
 let stocked=state;
 for(const [model,count] of Object.entries(missing))stocked=craftFurniture(stocked,model,count);
 const rows=stocked.furniture.items.slice();
 for(const [modelId,x,z,turn=0] of items){
  const i=rows.findIndex(r=>!r.placement&&r.modelId===modelId);
  const placement={x,y:slot.y,z,angle:turn*Math.PI/2,levelId:slot.level.id,buildingId:house.id};
  const row={...rows[i],placement,...(house.fixedLayout&&moonParts[modelId]?{moon:rows[i].moon??{enabled:true,...(modelId==='coffee-table'?{tea:true}:{})}}:{})};
  const issue=placementError(row,house,rows);
  if(issue)throw Error(name+' · '+catalog[modelId].name+' · '+issue+'，未更改家具或材料');
  rows[i]=row;
 }
 return {stocked,next:{...stocked,furniture:{...stocked.furniture,items:rows}}};
}
