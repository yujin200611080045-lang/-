import {moonParts} from './moon-style.mjs?v=6';
// All positions are metres in house-local coordinates, turns are quarter turns.
// Presets never replace an occupied slot or move a placed warehouse instance.
import {furnitureCatalog as catalog} from './furniture-catalog.mjs?v=9';
import {wallPlacement,wallFaces,placementWithChildrenError,ceilingHeight,craftFurniture,furnitureLayout,placementError} from './furniture-state.mjs?v=42';

const bedroom=(x,z)=>[['double-bed',x,z],['nightstand',x-1.32,z],['nightstand',x+1.32,z]];
const lounge=(x,z)=>[['sofa',x,z],['rug',x,z+1.48],['coffee-table',x,z+1.48],['floor-lamp',x-1.28,z]];
const dining=(x,z)=>[['dining-table',x,z],['dining-chair',x-1.60,z+.38,1],['dining-chair',x+1.60,z+.38,3]];
const kitchen=(x,z)=>[['retro-fridge',x,z],['sink',x+1.12,z],['kitchen-cabinet',x+2.08,z],['stove',x+3.04,z]];
const study=(x,z,gap=1.43)=>[['desk',x,z],['desk-chair',x,z+gap,2],['bookcase',x+1.23,z]];
const moonDining=(x,z)=>[['dining-table',x,z],['dining-chair',x-1.02,z,1],['dining-chair',x+1.02,z,3]];
// Leave a narrow joint between modules, with a common front edge.
const oldKitchen=kitchen(-5.62,-1.17);
let right=oldKitchen[0][1]-catalog['retro-fridge'].width/2;
const fittedKitchen=oldKitchen.map(([id])=>{
 const {width,depth}=catalog[id],x=right+width/2;
 right+=width+.002;
 return [id,x,-.72-depth/2];
});
const onOldAnchor=(p,id)=>oldKitchen.some(([k,x,z])=>k===id&&Math.abs(x-p.x)<.001&&Math.abs(z-p.z)<.001);
export function refitKitchen(furniture,house){
 if(!house.fixedLayout)return null;
 const moved=new Set();
 const items=furniture.items.map(row=>{
  const p=row.placement;
  if(p?.buildingId!==house.id||p.levelId!=='0'||p.parentId||Math.abs(Math.sin(p.angle/2))>.001||!onOldAnchor(p,row.modelId))return row;
  const [,x,z]=fittedKitchen.find(([id])=>id===row.modelId);
  moved.add(row.id);return {...row,placement:{...p,x,z}};
 });
 if(moved.size!==4)return null;
 for(const row of items)if(moved.has(row.id)){
  const issue=placementWithChildrenError(row,house,items);
  if(issue)throw Error('厨房无法对齐 · '+issue);
 }
 return {...furniture,items};
}
const originalCourt=[
 [
  ['水榭茶座',[['armchair',-2,24.8,1],['armchair',2,24.8,3],['coffee-table',0,24.8],['monstera',-2.38,26.43,2]]],
  ['挑高客厅',[...lounge(-3.25,6.65),['armchair',-5.08,8.45,1],['monstera',-5.55,6.48]]],
  ['临窗阅读',[...study(-12,8.48,.68),...lounge(-14,13),['armchair',-11.9,14.55,3]]],
  ['开放餐厨',[...fittedKitchen,...moonDining(3.22,2.35)]],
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
// Keep previous anchors for occupied homes. Child props stay in host coordinates.
const adjustments=[{model:'ceiling-lamp',floor:1,x:-10.45,z:14.45,turn:0,nx:-10.45,nz:12.72,nt:0}];
const court=originalCourt.map((rooms,floor)=>rooms.map(([name,items])=>[name,items.map(([model,x,z,turn=0],i)=>{
 let nx=x,nz=z,nt=turn;
 if(model==='double-bed')nz=name==='主卧与衣帽间'?15.35:-.55;
 if(model==='nightstand'){
  const bed=items[i-(items[i-1][0]==='double-bed'?1:2)];
  nx=bed[1]+Math.sign(x-bed[1])*1.22;
  nz=(name==='主卧与衣帽间'?15.35:-.55)+(name==='主卧与衣帽间'?.825:-.825);
 }
 if(name==='主卧与衣帽间'&&['double-bed','nightstand'].includes(model))nt=2;
 if(name==='水榭茶座'&&model==='armchair')nx=Math.sign(x)*1.56;
 if(name==='挑高客厅'&&model==='armchair'){nx=-4.85;nz=8.13}
 if(name==='临窗阅读'&&model==='armchair'){nx=-12.42;nz=14.48}
 if(name==='家庭厅'&&model==='piano'){nz=-.97;nt=0}
 if(nx!==x||nz!==z||nt!==turn)adjustments.push({floor,model,x,z,turn,nx,nz,nt});
 return [model,nx,nz,nt];
})]));
function priorAnchor(p,a){
 return p.levelId===String(a.floor)&&Math.abs(p.x-a.x)<.001&&Math.abs(p.z-a.z)<.001;
}
export function refitCourt(furniture,house){
 if(!house.fixedLayout)return null;
 const moved=new Set();
 const items=furniture.items.map(row=>{
  const p=row.placement;
  if(p?.buildingId!==house.id||p.parentId)return row;
  const a=adjustments.find(a=>a.model===row.modelId&&priorAnchor(p,a)&&Math.cos(p.angle-a.turn*Math.PI/2)>.999999);
  if(!a)return row;
  moved.add(row.id);
  return {...row,placement:{...p,x:a.nx,z:a.nz,angle:a.nt*Math.PI/2}};
 });
 if(!moved.size)return null;
 for(const row of items)if(moved.has(row.id)){
  const issue=placementWithChildrenError(row,house,items);
  if(issue)throw Error('保留原布局 · '+issue);
 }
 return {...furniture,items};
}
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
export function arrangeVillaRoom(state,house,floor,index,inspecting=false){
 const scheme=villaRooms(house,floor)[index];
 if(!scheme)throw Error('请选择当前楼层的房间');
 const [name,items]=scheme,slot=furnitureLayout(house).levels[floor];
 const {missing,cost}=roomBill(state.furniture,items);
 if(!inspecting&&Object.entries(cost).some(([key,n])=>(state.inventory[key]??0)<n))throw Error('材料不足，尚未制作或摆放');
 let stocked=state;
 for(const [model,count] of Object.entries(missing))stocked=craftFurniture(stocked,model,count,inspecting);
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

// A single inventory reservation covers both floors. Object references link
// accessories to their hosts until real warehouse IDs have been allocated.
function moonPlan(house){
 if(!house?.fixedLayout)throw Error('请选择听雨水院');
 const plan=[];
 function hang(floor,room,model,x,z,turn,height){
  const slot=furnitureLayout(house).levels[floor],spec=catalog[model];
  const face=wallFaces(slot,{windows:spec.placement==='window'}).find(f=>{
   const dx=x-f.x,dz=z-f.z,depth=dx*f.dx+dz*f.dz;
   return Math.cos(f.angle-turn*Math.PI/2)>.99&&depth>=-.001&&depth<.85&&Math.abs(f.dx?dz:dx)+spec.width/2<f.length/2;
  });
  if(!face)throw Error(room+' · 未找到'+spec.name+'的墙面');
  const anchor=wallPlacement(face,spec,slot,face.dx?z-face.z:x-face.x,slot.y+height);
  plan.push({floor,room,model,x:anchor.x,z:anchor.z,anchor});
 }
 for(const [floor,rooms] of court.entries()){
  for(const [room,items] of rooms){
   let bedside=0;
   for(const [model,x,z,turn=0] of items){
    const host={floor,room,model,x,z,turn};
    plan.push(host);
    const add=(model,x=0,z=0)=>plan.push({floor,room,model,x,z,turn:0,host});
    if(model==='nightstand')add(bedside++%2?'books':'table-lamp');
    if(model==='desk'){add('books',-.33,-.10);add('table-lamp',.49,.14)}
    if(model==='dining-table'){add('vase',0,-.12);for(const side of [-1,1])add('plate',side*.47,0)}
    if(model==='washbasin')hang(floor,room,'mirror',x,z,turn,1.04);
    if(model==='kitchen-cabinet')add('plant');
   }
  }
 }
 for(const sign of [-1,1])plan.push({floor:0,room:'开放餐厨',model:'dining-chair',x:3.22+sign*.49,z:2.35+sign*.91,turn:sign>0?2:0});
 for(const [floor,room,x,z] of [[0,'水榭茶座',0,24.8],[0,'开放餐厨',3.22,2.35],[0,'临窗阅读',-14,14.48],[1,'家庭厅',-1.8,.86],[1,'主卧',-10.45,12.72]]){
  plan.push({floor,room,model:'ceiling-lamp',x,z,turn:0});
 }
 for(const floor of [0,1])for(const side of [-1,1])hang(floor,'卧室','curtains',side*8.2,-2,0,0);
 hang(0,'挑高客厅','tapestry',-6.5,6.62,1,1.03);
 hang(0,'临窗阅读','frame',-12,7.5,0,1.35);
 hang(1,'主卧','tapestry',-11.2,9,0,1.12);
 hang(1,'家庭厅','frame',6.5,2,3,1.37);
 const shelf={floor:0,room:'西客卧私卫',model:'shelf',x:-15.36,z:-1.53,turn:0};
 plan.push(shelf,{floor:0,room:shelf.room,model:'folded-towels',x:0,z:0,turn:0,host:shelf});
 const consoleTable={floor:0,room:'休闲厅',model:'shelf',x:12,z:5.94,turn:0};
 plan.push(consoleTable,{floor:0,room:'休闲厅',model:'vase',x:0,z:0,turn:0,host:consoleTable});
 return plan;
}
export function moonSuite(furniture,house){
 const layout=furnitureLayout(house),used=new Set(),pending=[];
 const plan=house.fixedLayout?moonPlan(house):layout.levels.flatMap((_,floor)=>
  villaRooms(house,floor).flatMap(([room,items])=>items.map(([model,x,z,turn=0])=>({floor,room,model,x,z,turn}))));
 if(!plan.length)throw Error('当前住宅没有全屋预设');
 for(const step of plan){
  const existing=furniture.items.find(row=>{
   const p=row.placement;
   return p&&p.buildingId===house.id&&p.levelId===layout.levels[step.floor].level.id&&row.modelId===step.model&&!used.has(row.id)&&
    (step.host?step.host.row&&p.parentId===step.host.row.id:!p.parentId)&&
    ((Math.abs(p.x-step.x)<.001&&Math.abs(p.z-step.z)<.001)||(house.fixedLayout&&adjustments.some(a=>a.model===step.model&&a.floor===step.floor&&a.nx===step.x&&a.nz===step.z&&priorAnchor(p,a)))||(house.fixedLayout&&!step.floor&&onOldAnchor(p,step.model)));
  });
  if(existing){step.row=existing;used.add(existing.id)}
  else pending.push(step);
 }
 return {total:plan.length,pending,...roomBill(furniture,pending.map(s=>[s.model]))};
}
export function arrangeMoonSuite(state,house,inspecting=false){
 const {pending,missing,cost}=moonSuite(state.furniture,house);
 if(!pending.length)throw Error('全屋已布置完成');
 if(!inspecting&&Object.entries(cost).some(([key,n])=>(state.inventory[key]??0)<n))throw Error('材料不足，尚未制作或摆放');
 let stocked=state;
 for(const [model,n] of Object.entries(missing))stocked=craftFurniture(stocked,model,n,inspecting);
 const rows=stocked.furniture.items.slice(),layout=furnitureLayout(house);
 for(const step of pending){
  const {model,x,z,floor,turn,host,room}=step,slot=layout.levels[floor],spec=catalog[model];
  const i=rows.findIndex(r=>!r.placement&&r.modelId===model),original=rows[i];
  const placement={buildingId:house.id,levelId:slot.level.id,x,z,y:slot.y,angle:turn*Math.PI/2};
  if(step.anchor)Object.assign(placement,step.anchor);
  if(host)placement.parentId=host.row.id;
  if(spec.placement==='ceiling')placement.y=ceilingHeight(layout,slot,spec,placement)-spec.height;
  const row={...original,placement};if(house.fixedLayout)row.moon=suiteFinish(original,floor);
  const issue=placementError(row,house,rows);
  if(issue)throw Error(room+' · '+spec.name+' · '+issue+'，未更改家具或材料');
  rows[i]=step.row=row;
 }
 return {stocked,next:{...stocked,furniture:{...stocked.furniture,items:rows}}};
}

function suiteFinish(row,floor){
 const tones={wood:'#45332D',fabric:'#E6DFD2',accent:floor?'#84968F':'#9BABA0',china:'#A2B8AA',paper:'#F5EAD6',stone:'#D8D0C2'};
 const model=row.modelId;
 if(model==='stove')tones.glass='#393C3A';
 if(model==='shower-unit')tones.metal='#524339';
 if(model==='toilet')tones.china='#EEEAE1';
 const colors=Object.fromEntries(moonParts[model].filter(k=>tones[k]).map(k=>[k,tones[k]]));
 return {...colors,...(model==='coffee-table'?{tea:true}:{}),...(model==='piano'&&floor===1?{alternate:true}:{}),...row.moon,enabled:true};
}
// The original suite had no Moon overrides for these seven models.
// Match only its anchors. Leave manually picked styles and materials untouched.
export function refreshMoonSuite(furniture,house){
 const eligible=new Set(['retro-fridge','sink','stove','monstera','shower-unit','toilet','piano']);
 const changes=new Map();
 const plan=moonPlan(house);
 for(const row of furniture.items){
  const p=row.placement;
  if(p?.buildingId!==house.id||p.parentId||row.moon||Object.keys(row.materials??{}).length||!eligible.has(row.modelId))continue;
  if(!(p.levelId==='0'&&onOldAnchor(p,row.modelId))&&!plan.some(s=>s.model===row.modelId&&String(s.floor)===p.levelId&&Math.abs(s.x-p.x)<.001&&Math.abs(s.z-p.z)<.001))continue;
  changes.set(row.id,{...row,moon:suiteFinish(row,Number(p.levelId))});
 }
 return {count:changes.size,next:{...furniture,items:furniture.items.map(r=>changes.get(r.id)??r)}};
}
