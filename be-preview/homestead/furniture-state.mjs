import {moonTops,moonSize,readMoon,roundTable,topAt} from './moon-style.mjs?v=6';
import {axisAt,axisIndex,bay,pointAt,cellAt,rectAt,edgeAt} from './build-metric.mjs?v=1';
import {villaPool} from './villa-fixed-infrastructure.mjs?v=4';
import {lampSettings} from './light-budget.mjs?v=1';
import {cellKey,cellPoint,cellSize,describePlan,edgeCells,edgeKey,floorSlab,makeId,openingDimensions} from './build-plan.mjs?v=8';
import {doorSpan,doorHinge,doorTarget,edgeCenter,halfCell,intersectVolumes,roofRectangles,wallDepth} from './build-space.mjs?v=12';
import {localPoint,normalizeAngle,worldPoint} from './build-transform.mjs?v=1';
import {spendMaterials} from './harvest.mjs?v=12';
import {furnitureCatalog,furnitureMaterials} from './furniture-catalog.mjs?v=8';

const empty=()=>({version:1,items:[]});
export const furnitureOf=state=>state.furniture??empty();
const catalog=id=>furnitureCatalog[id];
export function itemSpec(row){
 const spec=catalog(row?.modelId);
 return row?.moon?.enabled?moonSize(spec):spec;
}
const scope=(a,b)=>a?.buildingId===b?.buildingId&&a?.levelId===b?.levelId;
const inside=(slot,x,z)=>Object.hasOwn(slot.level.cells,cellAt(slot.metric,x,z));
const surface=(slot,x,z)=>slot.supports?slot.supports(x,z):inside(slot,x,z)&&!slot.holes.has(cellAt(slot.metric,x,z));
const round=value=>Math.round(value*10000)/10000;
export const itemsFor=(furniture,id,levelId)=>furniture.items.filter(row=>row.placement?.buildingId===id&&(!levelId||row.placement.levelId===levelId));
export const inWarehouse=(furniture,id)=>furniture.items.filter(row=>row.modelId===id&&!row.placement);
export function readFurniture(raw){
 if(raw?.version!==1||!Array.isArray(raw.items))return empty();
 const seen=new Set();
 const items=raw.items.flatMap(row=>{
  if(!row||typeof row.id!=='string'||!row.id||seen.has(row.id)||typeof row.modelId!=='string')return [];
  seen.add(row.id);
  const spec=itemSpec(row);
  const p=row.placement;
  const placement=p&&typeof p.buildingId==='string'&&typeof p.levelId==='string'&&[p.x,p.y,p.z,p.angle].every(Number.isFinite)?
   {buildingId:p.buildingId,levelId:p.levelId,x:p.x,y:p.y,z:p.z,angle:normalizeAngle(p.angle),
    ...(typeof p.parentId==='string'&&p.parentId!==row.id?{parentId:p.parentId}:{}),
    ...(typeof p.edge==='string'?{edge:p.edge,side:p.side===-1?-1:1}:{})}:null;
  const materials=Object.fromEntries(Object.entries(row.materials??{}).flatMap(([name,value])=>{
   const channel=furnitureMaterials[name];
   if(!channel||spec&&!spec.channels.includes(name)||!value||typeof value!=='object')return [];
   return [[name,{...(/^#[0-9a-f]{6}$/i.test(value.color)?{color:value.color}:{}),
    ...(channel.textures.includes(value.texture)?{texture:value.texture}:{})}]];
  }));
  return [{...readMoon(row),id:row.id,modelId:row.modelId,placement,materials,interaction:{on:row.interaction?.on===true,...(spec?.switch==='lamp'?lampSettings(row.interaction):{}),...(spec?.profile?.actions.includes('向后摊倒')?{blanket:row.interaction?.blanket==='open'?'open':'closed'}:{})}}];
 });
 return {version:1,items};
}
export function canCraftFurniture(inventory,spec){
 return Math.max(0,Math.min(99,...Object.entries(spec.cost).map(([id,need])=>Math.floor((inventory[id]??0)/need))));
}
export function craftFurniture(state,modelId,quantity,inspecting=false){
 const spec=catalog(modelId);
 if(!spec||!Number.isInteger(quantity)||quantity<1||quantity>(inspecting?99:canCraftFurniture(state.inventory,spec)))throw Error('制作数量无效或材料不足');
 const inventory=inspecting?state.inventory:spendMaterials(state.inventory,Object.fromEntries(Object.entries(spec.cost).map(([id,need])=>[id,quantity*need])));
 const rows=Array.from({length:quantity},()=>({id:makeId(),modelId,placement:null,materials:{},interaction:{on:false}}));
 return {...state,inventory,furniture:{version:1,items:[...furnitureOf(state).items,...rows]}};
}
export function resolvedPlacement(row,rows){
 const p=row?.placement;
 if(!p?.parentId)return p;
 const host=rows.find(item=>item.id===p.parentId);
 const h=host?.placement,spec=itemSpec(host);
 if(!h||h.parentId||!scope(h,p)||!spec?.surface)return null;
 const [x,z]=worldPoint(h,p.x,p.z);
 return {...p,x,z,angle:normalizeAngle(p.angle+h.angle),y:h.y+(roundTable(host)?spec.height+(topAt(p.x,p.z)?.[3]??0):(spec.surfaceHeight??spec.height))+.004};
}
function volume(spec,p){
 return {...p,hw:spec.width/2,hd:spec.depth/2,bottom:p.y,top:p.y+spec.height};
}
function box(x,z,hw,hd,bottom,top){return {x,z,hw,hd,bottom,top,angle:0}}
const touching=(a,b)=>intersectVolumes({...a,angle:a.angle??0},{...b,angle:b.angle??0});
const pointCloud=(spec,p)=>{
 const w=spec.width/2-.003,d=spec.depth/2-.003;
 const columns=Math.max(1,Math.ceil(w*2/.34)),rows=Math.max(1,Math.ceil(d*2/.34));
 return Array.from({length:(columns+1)*(rows+1)},(_,i)=>worldPoint(p,((i%(columns+1))/columns*2-1)*w,(Math.floor(i/(columns+1))/rows*2-1)*d));
};
function collisionFeatures(slot,lower){
 const walls=[],access=[],columns=[];
 for(const [edge,wall] of slot.walls){
  const {x,z,h,length}=edgeAt(slot.metric,edge);
  walls.push({edge,...box(x,z,h?length/2:wallDepth/2,h?wallDepth/2:length/2,slot.y,slot.y+slot.level.height*2)});
  if(wall.type==='door'){
   const dim=openingDimensions(wall,slot.level.height,length),width=dim.width/2+.02,clearance=.65;
   access.push(box(x,z,h?width:clearance,h?clearance:width,slot.y+.045,slot.y+dim.top));
   const hinge=doorHinge(edge,slot.level.height,wall,slot.metric);
   for(let i=0;i<=12;i++){
    const progress=doorTarget(wall)*i/12,slide=wall.mode==='slide';
    const pose={...hinge,angle:hinge.base+(slide?0:progress)};
    const [px,pz]=worldPoint(pose,hinge.span*(.5+(slide?i/12:0)),slide?.105:0);
    access.push({...box(px,pz,hinge.span/2,.045,slot.y,slot.y+hinge.height),angle:pose.angle});
   }
  }
 }
 for(const key of slot.rails){
  const {x,z,h,length}=edgeAt(slot.metric,key);
  walls.push({edge:key,...box(x,z,h?length/2:.055,h?.055:length/2,slot.y,slot.y+.8)});
 }
 for(const key of Object.keys(slot.level.columns)){
  const [x,z]=cellPoint(key);
  columns.push(box(...pointAt(slot.metric,x+.5,z+.5),.125,.125,slot.y,slot.y+slot.level.height-.17));
  columns.push(box(...pointAt(slot.metric,x+.5,z+.5),.17,.17,slot.y+slot.level.height-.17,slot.y+slot.level.height));
 }
 const stairs=new Set([...slot.walks.flatMap(walk=>[walk.enter,...walk.cells]),...(lower?.walks??[]).map(walk=>walk.exit)]);
 for(const key of stairs){
  const [x,z]=cellPoint(key);
  access.push(box(...pointAt(slot.metric,x+.5,z+.5),bay(slot.metric,'x',x)/2-.03,bay(slot.metric,'z',z)/2-.03,slot.y+.045,slot.y+slot.level.height));
 }
 return {walls,access,columns};
}
const layoutCache=new WeakMap();
export function furnitureLayout(building){
 if(!building)return null;
 if(building.fixedLayout)return building.fixedLayout;
 if(!layoutCache.has(building.plan)){
  const layout=describePlan(building.plan);
  layout.levels.forEach((slot,i)=>{slot.furniture={...collisionFeatures(slot,layout.levels[i-1]),roofRects:roofRectangles(slot.roof)}});
  const pool=villaPool(layout);
  if(pool)layout.levels[0].furniture.columns.push({...box((pool.x0+pool.x1)/2,(pool.z0+pool.z1)/2,
   (pool.x1-pool.x0)/2,(pool.z1-pool.z0)/2,pool.y,pool.y+pool.depth),pool:true});
  layoutCache.set(building.plan,layout);
 }
 return layoutCache.get(building.plan);
}
export function wallFaces(slot,{windows=false}={}){
 if(slot.faces)return slot.faces.filter(f=>f.window===windows);
 const choices=[];
 for(const [edge,wall] of slot.walls){
  if(windows?wall.type!=='window':wall.type==='door')continue;
  const {x,z,h,length}=edgeAt(slot.metric,edge);
  edgeCells(edge).forEach((key,i)=>{
   if(!Object.hasOwn(slot.level.cells,key)||slot.holes.has(key))return;
   const side=i?-1:1;
   // The model's +Z faces into the room.
   const dx=h?0:-side,dz=h?-side:0,angle=Math.atan2(dx,dz);
   choices.push({edge,side,x,z,dx,dz,angle,length});
  });
 }
 return choices;
}
export function wallPlacement(face,spec,slot,along,height){
 const h=face.edge.startsWith('h:');
 const margin=Math.max(0,(face.length??cellSize)/2-.035-spec.width/2);
 const offset=Math.max(-margin,Math.min(margin,along));
 const depth=spec.depth/2+(slot.faces ? .08 : wallDepth/2)+.006;
 const y=spec.placement==='window'?slot.y+.88:Math.max(slot.y+.24,Math.min(slot.y+slot.level.height-spec.height-.035,height));
 return {x:round(face.x+(h?offset:0)+face.dx*depth),z:round(face.z+(h?0:offset)+face.dz*depth),
  y:round(y),angle:normalizeAngle(face.angle),edge:face.edge,side:face.side};
}
export function snappedFloor(slot,spec,p){
 const faces=wallFaces(slot).map(face=>{
  const h=face.edge.startsWith('h:'),along=h?p.x-face.x:p.z-face.z;
  const d=(p.x-face.x)*face.dx+(p.z-face.z)*face.dz;
  const target=spec.depth/2+wallDepth/2+.02;
  return {face,along,delta:Math.abs(d-target),d};
 }).filter(item=>Math.abs(item.along)<(item.face.length??cellSize)/2+.02&&item.d>0&&item.delta<.32).sort((a,b)=>a.delta-b.delta)[0];
 if(!faces)return p;
 const {face}=faces,d=spec.depth/2+wallDepth/2+.012;
 return {...p,x:round((face.dx?face.x+face.dx*d:p.x)),z:round((face.dz?face.z+face.dz*d:p.z)),angle:normalizeAngle(face.angle)};
}
import {roofProfile} from './build-roof-profile.mjs?v=1';
export function ceilingHeight(layout,slot,spec,placement){
 const upstairs=layout.levels[layout.levels.indexOf(slot)+1];
 const heights=pointCloud(spec,placement).map(([x,z])=>{
  if(slot.ceiling)return slot.ceiling(x,z);
  const key=cellAt(slot.metric,x,z);
  if(upstairs&&Object.hasOwn(upstairs.level.cells,key)&&!upstairs.holes.has(key))return upstairs.y-.12;
  const rect=slot.furniture.roofRects.find(r=>x>=axisAt(slot.metric,'x',r.x)&&x<axisAt(slot.metric,'x',r.x+r.w)&&z>=axisAt(slot.metric,'z',r.z)&&z<axisAt(slot.metric,'z',r.z+r.d));
  if(!rect)return null;
  const {type,pitch}=rect.spec,top=slot.y+slot.level.height+floorSlab*.35;
  if(type==='terrace')return top-.0525;
  if(type==='flat')return top-.1145;
  const profile=roofProfile(rect,slot.metric);return top+profile.heightAt(x,z)-.0535/Math.cos(pitch*Math.PI/180);
 });
 return heights.every(Number.isFinite)?Math.min(...heights):null;
}
export function placementError(row,building,rows){
 const spec=itemSpec(row),candidate=row.placement;
 const layout=furnitureLayout(building);
 const slot=layout?.levels.find(item=>item.level.id===candidate?.levelId);
 if(!spec||!candidate||!slot||building.id!==candidate.buildingId)return '该模型或楼层不可用';
 const local=resolvedPlacement(row,rows);
 if(!local)return '需要桌面或柜面支撑';
 const points=pointCloud(spec,local);
 const bound=volume(spec,local);
 const kind=spec.placement;
 if(kind==='surface'){
  const host=rows.find(item=>item.id===candidate.parentId);
  const shape=itemSpec(host);
  const area=shape&&host.placement;
  if(roundTable(host)&&host.moon.tea&&topAt(candidate.x,candidate.z)===moonTops[0])return '请先收起茶具，或将摆件放到低桌上';
  if(!area||!points.every(([x,z])=>{
   const [u,v]=localPoint(area,x,z);
   if(roundTable(host)){
    const top=topAt(candidate.x,candidate.z);
    return top&&Math.hypot(u-top[0],v-top[1])<=top[2]-.008;
   }
   return Math.abs(u)<=shape.width/2-.018&&Math.abs(v)<=shape.depth/2-.018;
  }))return '装饰超出支撑表面';
 }else if(kind==='wall'||kind==='window'){
  const available=wallFaces(slot,{windows:kind==='window'}).find(face=>face.edge===candidate.edge&&face.side===candidate.side);
  if(!available||kind==='wall'&&slot.walls.get(candidate.edge)?.type==='window')return '请选择可用的墙面或窗户';
  if(spec.width>available.length-.064)return '该悬挂物超出墙面';
  const horizontal=available.edge.startsWith('h:');
  const anchored=wallPlacement(available,spec,slot,horizontal?local.x-available.x:local.z-available.z,local.y);
  if(Math.hypot(anchored.x-local.x,anchored.z-local.z,anchored.y-local.y)>.025||
   Math.abs(Math.sin((anchored.angle-local.angle)/2))>.015)return '悬挂位置已失去支撑';
 }else if(kind==='ceiling'){
  const height=ceilingHeight(layout,slot,spec,local);
  if(height===null)return '这里没有可承重的天花板';
  if(Math.abs(bound.top-height)>.024)return '悬挂高度已失去支撑';
 }else{
  if(Math.abs(local.y-slot.y)>.022||!points.every(([x,z])=>surface(slot,x,z)))return '家具需要完整的楼板支撑';
 }
 if(local.y<slot.y-.02||kind!=='ceiling'&&bound.top>slot.y+slot.level.height+.014)return '家具超出了这一层的高度';
 const wallHit=slot.furniture.walls.find(obstacle=>obstacle.edge!==candidate.edge&&touching(bound,obstacle));
 if(wallHit)return '家具与墙体相交 · '+wallHit.edge;
 const obstacle=slot.furniture.columns.find(o=>touching(bound,o));
 if(obstacle)return obstacle.pool?'请避开下沉庭院水池':'家具与立柱或栏杆相交';
 if((kind!=='rug'||slot.supports)&&slot.furniture.access.some(obstacle=>touching(bound,obstacle)))return '请留出门口与楼梯的通道';
 for(const other of rows){
  if(other.id===row.id||other.id===candidate.parentId||other.placement?.parentId===row.id||!scope(other.placement,candidate))continue;
  const second=itemSpec(other),actual=resolvedPlacement(other,rows);
  if(!second||!actual)continue;
  if((kind==='rug'||second.placement==='rug')&&kind!==second.placement)continue;
  const inset=b=>({...b,hw:Math.max(.001,b.hw-.003),hd:Math.max(.001,b.hd-.003)});
  if(touching(inset(bound),inset(volume(second,actual))))return '这里已有一件家具';
 }
 return '';
}
export function placementWithChildrenError(row,building,rows){
 const next=rows.map(item=>item.id===row.id?row:item);
 return placementError(row,building,next)||next.filter(item=>item.placement?.parentId===row.id).map(child=>placementError(child,building,next)).find(Boolean)||'';
}
export function returnFurniture(furniture,id){
 return {...furniture,items:furniture.items.map(row=>row.id===id||row.placement?.parentId===id?
  {...row,placement:null,interaction:{on:false}}:row)};
}
export function reconcileFurniture(next,previous){
 let furniture=furnitureOf(next);
 if(next.buildings===previous.buildings&&next.estates===previous.estates)return next;
 const estateIds=new Set((next.estates??[]).map(e=>e.id));
 const previousHouses=new Map(previous.buildings.map(row=>[row.id,row]));
 const byId=new Map(next.buildings.map(row=>[row.id,row]));
 for(const row of furniture.items.filter(item=>item.placement&&!item.placement.parentId)){
  if(estateIds.has(row.placement.buildingId))continue;
  const house=byId.get(row.placement.buildingId);
  if(!house)furniture=returnFurniture(furniture,row.id);
  else if(previousHouses.get(house.id)?.plan!==house.plan&&itemSpec(row)){
   const slot=furnitureLayout(house).levels.find(item=>item.level.id===row.placement.levelId);
   const spec=itemSpec(row);
   if(!slot){furniture=returnFurniture(furniture,row.id);continue}
   const old=previousHouses.get(house.id);
   const previousSlot=furnitureLayout(old)?.levels.find(item=>item.level.id===slot.level.id);
   const offset=slot.y-(previousSlot?.y??slot.y);
   const height=spec.placement==='ceiling'?ceilingHeight(furnitureLayout(house),slot,spec,row.placement):null;
   const y=height===null?row.placement.y+offset:height-spec.height;
   const edited={...row,placement:{...row.placement,y:round(y)}};
   const rows=furniture.items.map(item=>item.id===row.id?edited:item);
   if(placementError(edited,house,rows)){furniture=returnFurniture(furniture,row.id);continue}
   if(y!==row.placement.y)furniture={...furniture,items:rows};
   for(const child of furniture.items.filter(item=>item.placement?.parentId===row.id)){
    if(placementError(child,house,furniture.items))furniture=returnFurniture(furniture,child.id);
   }
  }
 }
 return furniture===next.furniture?next:{...next,furniture};
}
export function furnitureCollider(furniture,buildings){
 const poses=new Map(buildings.map(building=>[building.id,building]));
 const boxes=furniture.items.flatMap(row=>{
  const p=resolvedPlacement(row,furniture.items),spec=itemSpec(row);
  const house=poses.get(p?.buildingId);
  if(!house||!spec||spec.placement==='rug')return [];
  const [x,z]=worldPoint(house,p.x,p.z);
  return [{...volume(spec,{...p,y:p.y+house.y}),x,z,angle:p.angle+house.angle,id:row.id}];
 });
 return (x,z,feet,head,radius=.18,ignore)=>boxes.some(shape=>{
  if(shape.id===ignore||head<=shape.bottom+.014||feet>=shape.top-.018)return false;
  const [u,v]=localPoint(shape,x,z);
  return Math.hypot(Math.max(0,Math.abs(u)-shape.hw),Math.max(0,Math.abs(v)-shape.hd))<radius;
 });
}
function roomCells(slot){
 const remaining=new Set(Object.keys(slot.level.cells).filter(key=>!slot.holes.has(key)&&!slot.level.decks[key]));
 const rooms=[];
 while(remaining.size){
  const first=remaining.values().next().value;
  const cells=[cellPoint(first)];remaining.delete(first);
  for(let i=0;i<cells.length;i++){
   const [x,z]=cells[i];
   for(const [dx,dz,edge] of [[1,0,edgeKey('v',x+1,z)],[-1,0,edgeKey('v',x,z)],[0,1,edgeKey('h',x,z+1)],[0,-1,edgeKey('h',x,z)]]){
    if(slot.walls.has(edge)||!remaining.delete(cellKey(x+dx,z+dz)))continue;
    cells.push([x+dx,z+dz]);
   }
  }
  rooms.push(cells);
 }
 return rooms.sort((a,b)=>b.length-a.length);
}
function fitRoom(furniture,house,slot,scheme,coordinates,available){
 const [lx,lz]=[0,1].map(i=>axisAt(slot.metric,i?'z':'x',Math.min(...coordinates.map(point=>point[i]))));
 const [hx,hz]=[0,1].map(i=>axisAt(slot.metric,i?'z':'x',Math.max(...coordinates.map(point=>point[i]))+1));
 const selected=[],room=new Set(coordinates.map(([x,z])=>cellKey(x,z)));
 const points=coordinates.flatMap(([x,z])=>[.19,.5,.81].flatMap(u=>[.19,.5,.81].map(v=>pointAt(slot.metric,x+u,z+v))));
 let rows=furniture.items;
 for(const [index,[modelId,u,v,angle,hostIndex]] of scheme.items.entries()){
  const row=available[index],spec=itemSpec(row);
  const basis={buildingId:house.id,levelId:slot.level.id,y:slot.y,angle};
  const x=lx+(hx-lx)*u,z=lz+(hz-lz)*v;
  const host=selected[hostIndex];
  const options=host?[[0,0]]:[[x,z],...[...points].sort(([a,b],[c,d])=>Math.hypot(a-x,b-z)-Math.hypot(c-x,d-z))];
  let match;
  for(const [px,pz] of options){
   const candidate={...row,placement:{...basis,x:round(px),z:round(pz),...(host?{parentId:host.id}:{})}};
   if(!host&&!pointCloud(spec,candidate.placement).every(([x,z])=>room.has(cellAt(slot.metric,x,z))))continue;
   if(!placementError(candidate,house,rows)){match=candidate;break}
  }
  if(!match)return null;
  selected.push(match);rows=rows.map(item=>item.id===match.id?match:item);
 }
 return {...furniture,items:rows};
}
export function planRoomFurnishing(furniture,house,levelId,scheme){
 const slot=furnitureLayout(house)?.levels.find(item=>item.level.id===levelId);
 if(!slot||!scheme)throw Error('请选择有效的楼层与预设');
 if(slot.supports)throw Error('请选择水院专属布置');
 const rooms=roomCells(slot);
 if(!rooms.length)throw Error('该楼层没有可用的室内地板');
 const used=new Set();
 const available=scheme.items.map(([id])=>{
  const item=furniture.items.find(row=>row.modelId===id&&!row.placement&&!used.has(row.id));
  if(!item)throw Error('仓库缺少'+(catalog(id)?.name??id));
  used.add(item.id);return item;
 });
 for(const room of rooms){
  const arrangement=fitRoom(furniture,house,slot,scheme,room,available);
  if(arrangement)return arrangement;
 }
 throw Error('当前楼层没有能容纳整套家具的房间');
}
export function furnitureSpots(furniture,buildings,id,collider){
 const row=furniture.items.find(item=>item.id===id),p=resolvedPlacement(row,furniture.items);
 const spec=itemSpec(row),house=buildings.find(building=>building.id===p?.buildingId);
 if(!house||!spec||(!spec.profile&&spec.switch!=='lamp'))return null;
 const root={...p,angle:p.angle+house.angle};
 [root.x,root.z]=worldPoint(house,p.x,p.z);
 const slot=furnitureLayout(house)?.levels.find(l=>l.level.id===p.levelId);
 const base=house.y+(slot?.y??p.y);
 const bed=spec.id.includes('-bed')&&!spec.petBed,seat=['armchair','sofa','bench','dining-chair','desk-chair','bathtub','park-bench'].includes(spec.id);
 const mode=bed?'lie':seat?'sit':'stand';
 const profile=spec.profile??{actions:[],spots:[[0,0,0]],durationSeconds:0,capacity:1};
 const spots=profile.spots.map(([u,v,w])=>{
  const chair=spec.id==='dining-chair'||spec.id==='desk-chair';
  let [entryX,entryZ]=worldPoint(root,Math.max(-spec.width*.3,Math.min(spec.width*.3,u*spec.width)),spec.depth/2+.42);
  if(spec.id==='mirror'&&house.fixedLayout){
   const blocked=collider??furnitureCollider(furniture,buildings);
   if(blocked(entryX,entryZ,base,base+1.2,.18,id))[entryX,entryZ]=worldPoint(root,0,1.02);
  }
  if(chair||spec.id==='desk'){
   const blocked=collider??furnitureCollider(furniture,buildings);
   if(blocked(entryX,entryZ,base,base+1.2,.18,id)){
    for(const side of [-1,1]){
     const [sx,sz]=worldPoint(root,side*(chair?spec.width/2+.32:spec.width*.42),chair?0:spec.depth/2+.36);
     if(!blocked(sx,sz,base,base+1.2,.18,id)){entryX=sx;entryZ=sz;break}
    }
   }
  }
  const [x,z]=mode==='stand'?[entryX,entryZ]:worldPoint(root,u*spec.width,w*spec.depth);
  const entry={x:entryX,feet:base,z:entryZ};
  const entries=bed?[entry,...[-1,1].sort((a,b)=>Math.abs(a-u)-Math.abs(b-u)).flatMap(side=>[.3,0,-.25].map(offset=>{
   const [x,z]=worldPoint(root,side*(spec.width/2+.36),offset*spec.depth);
   return {x,z,feet:base};
  }))]:[entry];
  return {x,y:base+(mode==='stand'?0:v*spec.height),z,facing:root.angle+(mode==='stand'?Math.PI:0),mode,entry,exit:entry,entries,width:spec.width,depth:spec.depth,bed};
 });
 return {...profile,spots,occupied:0,enabled:row.interaction.on,blanket:row.interaction.blanket??'closed',buildingId:house.id,levelId:p.levelId,modelId:row.modelId};
}
