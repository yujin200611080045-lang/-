import {channelAt,pondDistance,clamp} from './terrain.mjs?v=6';
import {localPoint,worldPoint,normalizeAngle} from './build-transform.mjs?v=1';
import {describePlan,makeId} from './build-plan.mjs?v=5';
import {estateVolumes} from './tingyu-estate-lifecycle.mjs';
import {canClearPlant,intersectVolumes,objectsInVolumes,siteVolumes} from './build-space.mjs?v=9';
import {planSiteClear,spendMaterials,toolAvailable} from './harvest.mjs?v=12';
import {readAnimals} from './animals-state.mjs?v=26';
import {readFarm,rekeyFarm} from './farm-state.mjs?v=26';
import {outdoorCatalog,shelterKinds} from './outdoor-catalog.mjs?v=4';

export const landUse={pasture:'牧场',farm:'农田',flower:'花园',yard:'庭院'};
export const tilledSize=.8;
export const shelterRamp=.62;
const houseBounds=new WeakMap();
const isPoint=point=>Number.isFinite(point?.x)&&Number.isFinite(point?.z)&&Math.abs(point.x)<310&&Math.abs(point.z)<310;
const isId=id=>typeof id==='string'&&id.length>0&&id.length<100;
const bounded=(number,low,high,fallback)=>Number.isFinite(number)?clamp(number,low,high):fallback;
export function readOutdoor(saved){
 const objects=[];
 const ids=new Set();
 for(const row of Array.isArray(saved?.objects)?saved.objects:[]){
  const item=Object.hasOwn(outdoorCatalog,row?.kind)?outdoorCatalog[row.kind]:null;
  if(!item||!isId(row.id)||ids.has(row.id))continue;
  if(!Array.isArray(row.points)||!row.points.length||row.points.length>180||!row.points.every(isPoint))continue;
  if((item.size&&row.points.length!==1)||(['bridge'].includes(item.category)&&row.points.length!==2))continue;
  if(!item.size&&item.category!=='farm'&&row.points.length<2)continue;
  ids.add(row.id);
  objects.push({...row,points:row.points.map(({x,z})=>({x,z})),width:bounded(row.width,.65,3,1.35),
   angle:normalizeAngle(bounded(row.angle,-1000,1000,0)),arch:bounded(row.arch,0,1.1,.5),
   gates:Array.isArray(row.gates)?[...new Set(row.gates.filter(i=>Number.isInteger(i)&&i>=0&&i<row.points.length-1))]:[],
   open:Array.isArray(row.open)?[...new Set(row.open.filter(i=>Number.isInteger(i)&&i>=0&&i<row.points.length-1))]:[],
  });
 }
 return {...saved,objects,farm:readFarm(saved?.farm),animals:readAnimals(saved?.animals),troughs:Object.fromEntries(Object.entries(saved?.troughs??{}).filter(([id,stamp])=>isId(id)&&Number.isFinite(stamp))),regions:Object.fromEntries(Object.entries(saved?.regions??{}).filter(([id,value])=>isId(id)&&Object.hasOwn(landUse,value)))};
}
export const outdoorOf=state=>state.outdoor??readOutdoor();
export const separation=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
export const groundHeight=(terrain,x,z)=>terrain.surfaceY?.(x,z)??terrain.sample(x,z).y;
export function segments(points){
 const result=[];
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],length=separation(a,b);
  if(length>.005)result.push({a,b,length,index:i-1,angle:Math.atan2(b.x-a.x,b.z-a.z)});
 }
 return result;
}
export function sampleLine(a,b,spacing=.38){
 const n=Math.max(1,Math.ceil(separation(a,b)/spacing));
 return Array.from({length:n+1},(_,i)=>({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n}));
}
function box(x,z,hw,hd,angle=0,bottom=-100,top=100){
 return {x,z,hw,hd,angle,bottom,top};
}
function lineBox(segment,halfWidth,pad=.025){
 const {a,b,length,angle}=segment;
 return box((a.x+b.x)/2,(a.z+b.z)/2,halfWidth,length/2+pad,angle);
}
export function outdoorBoxes(row){
 const entry=outdoorCatalog[row.kind],point=row.points[0];
 if(entry.size){
  const [w,d]=entry.size;
  const body=box(point.x,point.z,w/2,d/2,row.angle);
  if(!shelterKinds.has(row.kind))return [body];
  const [x,z]=worldPoint(body,0,d/2+shelterRamp/2);
  return [body,box(x,z,w*.39,shelterRamp/2,row.angle)];
 }
 if(entry.category==='farm')return row.points.map(p=>box(p.x,p.z,tilledSize/2,tilledSize/2));
 const width=entry.category==='fence'?.14:row.width/2;
 return segments(row.points).map(segment=>lineBox(segment,width));
}
export function bridgeProfile(terrain,row){
 const [a,b]=row.points;
 if(!b)return null;
 const length=separation(a,b),start=groundHeight(terrain,a.x,a.z)+.035,end=groundHeight(terrain,b.x,b.z)+.035;
 const c=row.arch;
 return {start,end,length,deck(t){return start+(end-start)*t+Math.sin(Math.PI*t)*c}};
}
export function outdoorCost(row){
 const entry=outdoorCatalog[row.kind];
 const length=segments(row.points).reduce((sum,segment)=>sum+segment.length,0);
 const factor=entry.size||entry.category==='farm'?1:entry.category==='fence'?length:length*row.width;
 return Object.fromEntries(Object.entries(entry.cost).map(([key,value])=>[key,Math.max(1,Math.ceil(value*factor-.0001))]));
}
function bakedHouse(house){
 if(!houseBounds.has(house))houseBounds.set(house,siteVolumes(describePlan(house.plan),house));
 return houseBounds.get(house);
}
export function outdoorReport(world,state,row,skipId){
 const entry=outdoorCatalog[row.kind];
 if(!row.points.length)return {error:'先在岛上选择位置',clear:[]};
 if(!row.points.every(p=>isPoint(p)&&Math.abs(p.x)<(world.terrain.extent??140)&&Math.abs(p.z)<(world.terrain.extent??140)))return {error:'请在岛屿范围内放置',clear:[]};
 const category=entry.category,path=segments(row.points);
 if(!entry.size&&category!=='farm'&&!path.length)return {error:category==='bridge'?'还要选择对岸':'至少绘制一小段',clear:[]};
 const boxes=outdoorBoxes(row);
 const profile=category==='bridge'?bridgeProfile(world.terrain,row):null;
 const exact=boxes.map(shape=>({...shape,top:groundHeight(world.terrain,shape.x,shape.z)+(entry.size?2:1)}));
 if(entry.canopyRadius){const p=row.points[0],ground=groundHeight(world.terrain,p.x,p.z),canopy={x:p.x,z:p.z,hw:entry.canopyRadius,hd:entry.canopyRadius,angle:row.angle,bottom:ground+entry.height*.48,top:ground+entry.height};if(estateVolumes(state).some(b=>intersectVolumes(canopy,b))||(state.buildings??[]).some(h=>bakedHouse(h).some(b=>intersectVolumes(canopy,b))))return {error:'树冠与建筑重叠，请远离外墙',clear:[]};}
 const house=estateVolumes(state).some(b=>boxes.some(a=>intersectVolumes(a,b)))||(state.buildings??[]).some(h=>bakedHouse(h).some(b=>boxes.some(a=>intersectVolumes(a,b))));
 if(house)return {error:'这里与房屋或入口台阶重叠',clear:[]};
 for(const other of outdoorOf(state).objects){
  if(other.id===skipId)continue;
  const type=outdoorCatalog[other.kind].category;
  if((category===type&&['road','fence'].includes(category))||(category==='road'&&type==='bridge')||(category==='bridge'&&type==='road'))continue;
  if(outdoorBoxes(other).some(b=>boxes.some(a=>intersectVolumes(a,b))))return {error:'这里已有户外设施',clear:[]};
 }
 const occupants=objectsInVolumes(world,exact);
 const clear=occupants.filter(canClearPlant);
 if(occupants.some(o=>!canClearPlant(o)))return {error:'请先清理树木、树桩或岩石等障碍',clear:[]};
 if(profile){
  if(profile.length<2.6||profile.length>18)return {error:'两岸距离需要在 2.6–18 米之间',clear:[]};
  const [a,b]=row.points;
  if([a,b].some(p=>{const s=world.terrain.sample(p.x,p.z);return s.shore<.5||s.wet<.32||s.y<.2||world.terrain.experimental&&s.waterLevel!==null}))return {error:'桥头要落在两岸的干地上',clear:[]};
  const probes=sampleLine(a,b,.24);
  let crossing=false;
  for(let i=1;i<probes.length-1;i++){
   const t=i/(probes.length-1),p=probes[i],s=world.terrain.sample(p.x,p.z);
   const water=world.terrain.experimental?world.terrain.waterAt(p.x,p.z):channelAt(p.x,p.z);
   const wet=world.terrain.experimental?!!water:s.wet<-.13;
   if(wet&&s.shore<.3)return {error:'桥面不能伸向外海',clear:[]};
   if(wet)crossing=true;
   const level=world.terrain.experimental?water?.level:pondDistance(p.x,p.z)<-.15?3.85:water.level;
   if(wet&&profile.deck(t)<level+.105)return {error:'桥面过低，请选高一点的桥头或增加拱度',clear:[]};
   if(groundHeight(world.terrain,p.x,p.z)>profile.deck(t)+.12)return {error:'桥面穿入地形，请重新选择桥头',clear:[]};
  }
  if(!crossing)return {error:'桥要跨过水面',clear:[]};
  if(Math.abs(profile.end-profile.start)/profile.length+Math.PI*row.arch/profile.length>1.75)return {error:'桥面太陡',clear:[]};
 }else{
  const probes=entry.size||category==='farm'?boxes.flatMap(shape=>[shape,...[-1,1].flatMap(i=>[-1,1].map(j=>{
   const [x,z]=worldPoint(shape,i*shape.hw,j*shape.hd);return {x,z};
  }))]):path.flatMap(segment=>sampleLine(segment.a,segment.b).flatMap(p=>[-1,0,1].map(side=>{
   const [x,z]=worldPoint({...p,angle:segment.angle},side*(category==='fence'?.12:row.width*.48),0);return {x,z};
  })));
  const terrain=probes.map(p=>world.terrain.sample(p.x,p.z));
  if(terrain.some(t=>t.shore<.35||t.wet<.12||t.y<.16||world.terrain.experimental&&t.waterLevel!==null))return {error:'请选择陆地上的位置',clear:[]};
  if(entry.size&&Math.max(...terrain.map(t=>t.y))-Math.min(...terrain.map(t=>t.y))>.85)return {error:'这里坡度太大',clear:[]};
 }
 return {error:'',clear};
}
export function commitOutdoor(world,state,draft,{replace='',bill=true}={}){
 const entries=outdoorOf(state);
 if(draft.kind==='soil'&&!toolAvailable(state,'hoe'))throw Error('需要锄头');
 const result=outdoorReport(world,state,draft,replace);
 if(result.error)throw new Error(result.error);
 const inventory=bill?spendMaterials(state.inventory,outdoorCost(draft)):state.inventory;
 const cleared=planSiteClear({...state,inventory},world,result.clear);
 const record={...draft,id:draft.id??makeId(),gates:draft.gates??[],open:draft.open??[]};
 const prior=entries.objects.find(o=>o.id===replace);
 const farm=prior?.kind==='soil'?rekeyFarm(entries.farm,prior,record):entries.farm;
 const objects=replace?entries.objects.map(o=>o.id===replace?record:o):[...entries.objects,record];
 return {...cleared,state:{...cleared.state,outdoor:{...entries,objects,farm}}};
}
export function transformOutdoor(row,position,angle){
 const anchor=row.points[0];
 const frame={...position,angle:angle-row.angle};
 return {...row,angle:normalizeAngle(angle),points:row.points.map(p=>{
  const [x,z]=worldPoint(frame,p.x-anchor.x,p.z-anchor.z);return {x,z};
 })};
}
const rowCache=new WeakMap();
function nearRow(row,x,z,pad=0){
 if(!rowCache.has(row)){
  const xs=row.points.map(p=>p.x),zs=row.points.map(p=>p.z);
  const size=outdoorCatalog[row.kind].size;
  const reach=size?Math.hypot(...size)/2:Math.max(.65,row.width/2);
  rowCache.set(row,{left:Math.min(...xs)-reach,right:Math.max(...xs)+reach,top:Math.min(...zs)-reach,bottom:Math.max(...zs)+reach});
 }
 const box=rowCache.get(row);
 return x>=box.left-pad&&x<=box.right+pad&&z>=box.top-pad&&z<=box.bottom+pad;
}
export function outdoorContact(world,rows,x,z){
 const result=[];
 for(const row of rows){
  if(!nearRow(row,x,z,shelterRamp))continue;
  if(shelterKinds.has(row.kind)){
   const [a]=row.points,[lx,lz]=localPoint({...a,angle:row.angle},x,z);
   const [w,d]=outdoorCatalog[row.kind].size;
   const h=groundHeight(world.terrain,a.x,a.z)+.15;
   if(Math.abs(lx)<=w/2&&Math.abs(lz)<=d/2)result.push({feet:h,mode:'inside'});
   else if(Math.abs(lx)<w*.39&&lz>d/2&&lz<d/2+shelterRamp){
    const [ex,ez]=worldPoint({...a,angle:row.angle},lx,d/2+shelterRamp);
    const edge=groundHeight(world.terrain,ex,ez),t=(lz-d/2)/shelterRamp;
    result.push({feet:h+(edge-h)*t,mode:'outside'});
   }
   continue;
  }
  if(outdoorCatalog[row.kind].category!=='bridge')continue;
  const [a,b]=row.points,segment=segments(row.points)[0];
  if(!segment)continue;
  const [cross,along]=localPoint({...a,angle:segment.angle},x,z);
  if(Math.abs(cross)>row.width/2||along<0||along>segment.length)continue;
  result.push({feet:bridgeProfile(world.terrain,row).deck(along/separation(a,b)),mode:'outside'});
 }
 return result;
}
export function outdoorCollision(world,rows,x,z,feet,radius=.17,ignoreId){
 for(const row of rows){
  const entry=outdoorCatalog[row.kind],type=entry.category;
  if(row.id===ignoreId||type==='road'||type==='farm'||row.kind==='picnic-blanket'||!nearRow(row,x,z,radius))continue;
  if(type==='bridge'||type==='fence'){
   for(const segment of segments(row.points)){
    const opened=type==='fence'&&(row.kind==='gate'||row.gates.includes(segment.index))&&row.open.includes(segment.index);
    const [cross,along]=localPoint({...segment.a,angle:segment.angle+(opened?Math.PI/2:0)},x,z);
    if(along< -radius||along>segment.length+radius)continue;
    if(type==='bridge'){
     const deck=bridgeProfile(world.terrain,row).deck(clamp(along/segment.length));
     if(Math.abs(feet-deck)<.55&&Math.abs(Math.abs(cross)-row.width/2)<radius+.045)return true;
    }else if(Math.abs(cross)<radius+.09&&feet<groundHeight(world.terrain,x,z)+1.12){
     return true;
    }
   }
  }else{
   if(feet>groundHeight(world.terrain,x,z)+2.3)continue;
   const point={...row.points[0],angle:row.angle},[lx,lz]=localPoint(point,x,z);
   const [w,d]=entry.size.map(n=>n/2);
   if(Math.abs(lx)>w+radius||Math.abs(lz)>d+radius)continue;
   if(shelterKinds.has(row.kind)){
    if(Math.abs(lx)>w-.11-radius||lz< -d+.11+radius||lz>d-.1-radius&&Math.abs(lx)>w*.54-radius)return true;
   }else return true;
  }
 }
 return false;
}

