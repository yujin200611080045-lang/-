import {gradeIndex,levelBase} from './basement-contract.mjs?v=1';
import {materialFor,materials,roofTypes,frameStyles} from './build-materials.mjs?v=4';
import {poseAngle,worldPoint} from './build-transform.mjs?v=1';

import {cleanMetric,bay,axisAt,rectAt,edgeAt,pointAt,stairAt,cellAt} from './build-metric.mjs?v=2';
export const cellSize=1.65;
export const editorLevelLimit=5;
export const gridLimit=18;
export const floorSlab=.16;
const clampOpening=(v,a,b)=>Math.min(b,Math.max(a,v));
export function openingDimensions(wall={},height=2.7,span=cellSize){
 const door=wall.type==='door';
 const glassDoor=door&&wall.frame==='panoramic';
 const width=Math.min(span-.20,Number.isFinite(wall.width)?clampOpening(wall.width,door?.80:.45,3.8):glassDoor?span-.20:door?1.28:.93);
 const panoramic=!door&&wall.frame==='panoramic';
 const low=door?0:panoramic?.06:Math.min(.76,height*.38);
 const top=door?Math.min(Number.isFinite(wall.openingHeight)?clampOpening(wall.openingHeight,1.85,glassDoor?3.8:2.8):glassDoor?height-.18:2.25,height-.18):Math.min(low+(Number.isFinite(wall.openingHeight)?clampOpening(wall.openingHeight,.45,panoramic?3.8:1.45):panoramic?height-.24:.86),height-.18);
 return {width,low,top,height:Math.max(0,top-low)};
}
export function openingSizeFields(wall){
 if(!['door','window'].includes(wall?.type))return {};
 return {...(Number.isFinite(wall.width)?{width:Math.round(clampOpening(wall.width,wall.type==='door'?.8:.45,3.8)*100)/100}:{}),...(Number.isFinite(wall.openingHeight)?{openingHeight:Math.round(clampOpening(wall.openingHeight,wall.type==='door'?1.85:.45,wall.frame==='panoramic'?3.8:wall.type==='door'?2.8:1.45)*100)/100}:{})};
}
export const directions=[[1,0],[0,1],[-1,0],[0,-1]];
const rounded=(value,min,max,fallback)=>Number.isFinite(value)?Math.min(max,Math.max(min,Math.round(value*10)/10)):fallback;
const keyPattern=/^(-?\d+),(-?\d+)$/;
const edgePattern=/^([hv]):(-?\d+),(-?\d+)$/;
export const cellKey=(x,z)=>x+','+z;
export const edgeKey=(axis,x,z)=>axis+':'+x+','+z;
export const cellPoint=key=>key.split(',').map(Number);
export function edgePoint(key){
 const [axis,coords]=key.split(':');
 return [axis,...cellPoint(coords)];
}
export function cellEdges(x,z){
 return [edgeKey('h',x,z),edgeKey('v',x+1,z),edgeKey('h',x,z+1),edgeKey('v',x,z)];
}
export function edgeCells(key){
 const [axis,x,z]=edgePoint(key);
 return axis==='h'?[cellKey(x,z-1),cellKey(x,z)]:[cellKey(x-1,z),cellKey(x,z)];
}
const opposite=(a,b)=>{
 const [x,z]=cellPoint(a),[u,v]=cellPoint(b);
 return x===u?edgeKey('h',x,Math.max(z,v)):edgeKey('v',Math.max(x,u),z);
};
export const makeId=()=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+Math.random().toString(36).slice(2,10);
export function newLevel(){
 return {id:makeId(),height:3.2,attic:false,floor:'pine',wall:'pine',frame:'plain',roof:{type:'gable',material:'pine',color:'#8a674f',pitch:29},cells:{},walls:{},holes:{},decks:{},columns:{},rooms:{},roomRecords:[],zones:{},stairs:[]};
}
export function newPlan(name='新图纸'){
 return {id:makeId(),name,levels:[newLevel()]};
}
function validPosition(x,z){return Number.isInteger(x)&&Number.isInteger(z)&&Math.abs(x)<=gridLimit&&Math.abs(z)<=gridLimit}
function cleanDictionary(input,fn,pattern=keyPattern){
 const result={};
 for(const [key,value] of Object.entries(input??{})){
  const match=pattern.exec(key);
  if(!match)continue;
  const x=Number(match.at(-2)),z=Number(match.at(-1));
  const maxX=gridLimit+(pattern===edgePattern&&match[1]==='v'?1:0);
  const maxZ=gridLimit+(pattern===edgePattern&&match[1]==='h'?1:0);
  if(x<-gridLimit||z<-gridLimit||x>maxX||z>maxZ)continue;
  const item=fn(value,key);
  if(item!==undefined)result[key]=item;
 }
 return result;
}
function text(value,max){return typeof value==='string'?value.trim().slice(0,max):''}
function cleanRoof(input,fallback={}){
 const type=Object.hasOwn(roofTypes,input?.type)?input.type:fallback.type??'gable';
 const color=/^#[a-f0-9]{6}$/i.test(input?.color)?input.color:fallback.color??'#8a674f';
 return {type,color,pitch:rounded(input?.pitch,10,48,fallback.pitch??29),material:materialFor(input?.material,'roof',fallback.material??'pine')};
}
function readLevel(raw,index){
 const cells=cleanDictionary(raw?.cells,value=>value===true?'':value===''?'':materialFor(value,'floor'));
 const roof=cleanRoof(raw?.roof);
 return {
  id:text(raw?.id,100)||'level-'+index, height:rounded(raw?.height,1.5,4.2,2.7),attic:raw?.attic===true,
  floor:materialFor(raw?.floor,'floor'),wall:materialFor(raw?.wall,'wall'),roof,
  frame:Object.hasOwn(frameStyles,raw?.frame)?raw.frame:'plain',
  cells,
  walls:cleanDictionary(raw?.walls,value=>{
   if(value===null)return null;
   if(!value||typeof value!=='object')return;
   return {type:['wall','door','window'].includes(value.type)?value.type:'wall',material:value.material?materialFor(value.material,'wall'):'',frame:Object.hasOwn(frameStyles,value.frame)?value.frame:'',...openingSizeFields(value),...(value.type==='door'?{mode:value.mode==='slide'?'slide':'swing',hinge:value.hinge==='right'?'right':'left',swing:value.swing==='reverse'?'reverse':'normal',opening:value.opening===180?180:90}:{})};
  },edgePattern),
  holes:cleanDictionary(raw?.holes,(value,key)=>value&&Object.hasOwn(cells,key)?true:undefined),
  decks:cleanDictionary(raw?.decks,(value,key)=>Object.hasOwn(cells,key)&&['balcony','terrace'].includes(value)?value:undefined),
  columns:cleanDictionary(raw?.columns,value=>materialFor(value,'column')),
  rooms:cleanDictionary(raw?.rooms,(value,key)=>Object.hasOwn(cells,key)?text(value,30)||undefined:undefined),
  zones:cleanDictionary(raw?.zones,(value,key)=>value&&Object.hasOwn(cells,key)?cleanRoof(value,roof):undefined),
  stairs:Array.isArray(raw?.stairs)?raw.stairs.filter(s=>validPosition(s?.x,s?.z)).map(s=>({x:s.x,z:s.z,dir:Number.isInteger(s.dir)?(s.dir%4+4)%4:0})):[],
 };
}
export function readPlan(raw){
 if(!raw||typeof raw!=='object'||!text(raw.id,100)||!Array.isArray(raw.levels)||!raw.levels.length)return null;
 const metric=cleanMetric(raw.metric),ids=new Set(),levels=raw.levels.map((rawLevel,index)=>{
  let level=readLevel(rawLevel,index);
  if(ids.has(level.id))level.id='level-'+index+'-'+level.id;
  ids.add(level.id);
  const rawRecords=Array.isArray(rawLevel?.roomRecords)?rawLevel.roomRecords:[];
  level.roomRecords=rawRecords.slice(0,1500).filter(r=>typeof r?.id==='string'&&r.id.length<=180&&Array.isArray(r.cells)).map(r=>({id:r.id,name:text(r.name,30),cells:[...new Set(r.cells.filter(k=>typeof k==='string'&&keyPattern.test(k)))].slice(0,1400)}));
  return refreshRoomRecords(level,metric);
 });
 return {id:text(raw.id,100),name:text(raw.name,60)||'未命名图纸',metric,levels,...(raw.basement===true?{basement:true}:{})};
}
function placed(raw){
 const plan=readPlan(raw?.plan);
 if(!plan||!text(raw?.id,100)||![raw.x,raw.z,raw.y].every(Number.isFinite))return null;
 const result={...raw,id:text(raw.id,100),plan,angle:poseAngle({...raw,turn:Number.isInteger(raw.turn)?raw.turn:0}),doors:{},windows:{}};
 delete result.turn;
 for(const level of plan.levels)for(const [edge,wall] of Object.entries(level.walls)){
  const field=wall?.type==='door'?'doors':wall?.type==='window'?'windows':null;
  const key=level.id+'/'+edge;
  if(field&&raw[field]?.[key]===true)result[field][key]=true;
 }
 return result;
}
export function readBuildingData(input){
 return {
  blueprints:Array.isArray(input?.blueprints)?input.blueprints.map(readPlan).filter(Boolean):[],
  buildings:Array.isArray(input?.buildings)?input.buildings.map(placed).filter(Boolean):[],
 };
}
export function floorWalls(level){
 const walls=new Map();
 for(const key of Object.keys(level.cells)){
  if(level.decks[key])continue;
  const [x,z]=cellPoint(key);
  for(const edge of cellEdges(x,z)){
   if(edgeCells(edge).some(other=>!Object.hasOwn(level.cells,other)||level.decks[other]))walls.set(edge,{type:'wall',material:'',frame:''});
  }
 }
 for(const [edge,wall] of Object.entries(level.walls)){
  if(wall)walls.set(edge,wall);else walls.delete(edge);
 }
 return walls;
}

// Stable room identities are metadata over the legacy geometry. A split retains
// the identity only on the largest overlapping component; a merge retains one.
// Other components receive new IDs, never aliases of a deleted room.
export function reconcileRooms(level,holes=new Set(Object.keys(level.holes||{})),metric){
 const walls=floorWalls(level),pending=new Set(Object.keys(level.cells).filter(k=>!holes.has(k)&&!level.decks[k])),parts=[];
 while(pending.size){
  const first=pending.values().next().value,queue=[first];pending.delete(first);
  for(let i=0;i<queue.length;i++)for(const edge of cellEdges(...cellPoint(queue[i]))){
   if(walls.has(edge))continue;
   const next=edgeCells(edge).find(k=>k!==queue[i]);if(pending.delete(next))queue.push(next);
  }
  parts.push(queue.sort());
 }
 const previous=(Array.isArray(level.roomRecords)?level.roomRecords:[]).filter(r=>r&&typeof r.id==='string'&&Array.isArray(r.cells));
 const candidates=[],priorByCell=new Map();
 for(let j=0;j<previous.length;j++)for(const key of previous[j].cells){let list=priorByCell.get(key);if(!list)priorByCell.set(key,list=[]);list.push(j)}
 for(let i=0;i<parts.length;i++){const counts=new Map();for(const key of parts[i])for(const j of priorByCell.get(key)??[])counts.set(j,(counts.get(j)??0)+1);for(const [j,overlap] of counts)candidates.push({i,j,overlap})}
 candidates.sort((a,b)=>b.overlap-a.overlap||a.i-b.i||a.j-b.j);
 const assigned=new Map(),used=new Set();
 for(const c of candidates)if(!assigned.has(c.i)&&!used.has(previous[c.j].id)){assigned.set(c.i,previous[c.j]);used.add(previous[c.j].id)}
 return parts.map((cells,i)=>{
  const old=assigned.get(i),label=cells.map(k=>level.rooms?.[k]).find(Boolean);
  const points=cells.map(cellPoint);
  return {id:old?.id||level.id+':room:'+cells[0],name:label||old?.name||'',cells,
   area:Math.round(points.reduce((sum,[x,z])=>sum+bay(metric,'x',x)*bay(metric,'z',z),0)*100)/100,
   width:axisAt(metric,'x',Math.max(...points.map(p=>p[0]))+1)-axisAt(metric,'x',Math.min(...points.map(p=>p[0]))),
   depth:axisAt(metric,'z',Math.max(...points.map(p=>p[1]))+1)-axisAt(metric,'z',Math.min(...points.map(p=>p[1])))};
 });
}
export function refreshRoomRecords(level,metric){
 const records=reconcileRooms(level,undefined,metric),seen=new Set();
 // Prevent an old retained ID from colliding with a newly created anchor ID.
 for(const row of records){if(seen.has(row.id))row.id=makeId();seen.add(row.id)}
 return {...level,roomRecords:records};
}

export function floorStair(stair,height){
 const steps=Math.ceil(height/.183);
 const length=Math.ceil(steps*.24/cellSize);
 const [dx,dz]=directions[stair.dir];
 const cells=Array.from({length},(_,i)=>cellKey(stair.x+dx*i,stair.z+dz*i));
 const enter=cellKey(stair.x-dx,stair.z-dz);
 const exit=cellKey(stair.x+dx*length,stair.z+dz*length);
 return {...stair,dx,dz,cells,enter,exit,length,steps};
}
export function describePlan(plan){
 let y=levelBase(plan);const metric=cleanMetric(plan.metric),grade=gradeIndex(plan);
 const levels=plan.levels.map(level=>{
  const walks=level.stairs.map(stair=>floorStair(stair,level.height+floorSlab));
  const entry={level,y,metric,walls:floorWalls(level),holes:new Set(Object.keys(level.holes)),walks,roof:new Map(),rails:new Set()};
  y+=level.height+floorSlab;
  return entry;
 });
 const errors=new Set(),occupied=new Set();
 if(plan.basement===true&&!grade)errors.add('地下层需要至少一层地上建筑');
 const ensure=(condition,message)=>{if(!condition)errors.add(message)};
 for(let i=0;i<levels.length;i++){
  const slot=levels[i],{level,holes,walks,walls}=slot;
  const upstairs=levels[i+1];
  const support=levels[i-1];
  const below=support?.level;
  const name=i<grade?'B1':String(i-grade+1)+' 楼';
  if(i<grade){for(const key of Object.keys(level.cells))for(const edge of cellEdges(...cellPoint(key))){const adjacent=edgeCells(edge).find(k=>k!==key);if(!Object.hasOwn(level.cells,adjacent)){const wall=walls.get(edge);if(wall&&wall.type!=='wall')errors.add('B1 外围挡土墙不能开门窗');walls.set(edge,{type:'wall',material:'limestone',frame:''});}}}
  const occupiedStairs=new Set();
  const openStairEdges=new Set();
  const landingKeys=new Set(),upperLandings=new Set();
  for(const key of [...Object.keys(level.cells),...Object.keys(level.columns)])occupied.add(key);
  ensure(Object.keys(level.cells).length>0,name+'需要地板');
  if(i===0)ensure(!holes.size,'一楼楼板不能挑空');
  if(below){
   for(const key of [...Object.keys(level.cells),...Object.keys(level.columns)]){
    const [x,z]=cellPoint(key);
    const carries=at=>Object.hasOwn(below.columns,at)||Object.hasOwn(below.cells,at)&&!support.holes.has(at);
    // A framed edge can bridge one adjacent bay; wider overhangs need a column below.
    const directly=(grade===1&&i===grade&&!Object.hasOwn(below.cells,key))||carries(key)||support.holes.has(key)&&Object.hasOwn(support.level.cells,key)&&levels[i-2]?.walks.some(w=>w.cells.includes(key));
    const onEdge=(level.decks[key]||holes.has(key)||support.holes.has(key))&&directions.some(([dx,dz])=>carries(cellKey(x+dx,z+dz)));
    ensure(directly||onEdge,name+'有缺少下层支撑的区域');
   }
  }
  if(upstairs&&Object.keys(upstairs.level.cells).length)ensure(walks.length>0,name+'需要连接上一层的楼梯');
  for(const walk of walks){
   if(i<grade&&upstairs){
    ensure(!level.decks[walk.enter]&&![...walk.cells].some(k=>level.decks[k]),'地下楼梯必须位于室内');
    ensure(!upstairs.level.decks[walk.exit]&&walk.cells.every(k=>!upstairs.level.decks[k]),'地下楼梯必须从地上一层室内进入');
   }
   if(!upstairs){errors.add(name+'楼梯需要上层');continue}
   const path=[walk.enter,...walk.cells,walk.exit];
   ensure(Object.hasOwn(level.cells,walk.enter)&&!holes.has(walk.enter),name+'楼梯下口需要地板');
   ensure(Object.hasOwn(upstairs.level.cells,walk.exit)&&!upstairs.holes.has(walk.exit),name+'楼梯上口需要落脚地板');
   ensure(!upperLandings.has(walk.exit),name+'楼梯上口冲突');
   upperLandings.add(walk.exit);
   for(const key of walk.cells){
    ensure(Object.hasOwn(level.cells,key)&&Object.hasOwn(upstairs.level.cells,key),name+'楼梯范围需要上下两层轮廓');
    ensure(stairAt(metric,walk).run>=walk.steps*.20,name+'楼梯进深不足');
    ensure(!holes.has(key)&&!level.columns[key]&&!upstairs.level.columns[key]&&!occupiedStairs.has(key),name+'楼梯与楼板开口、立柱或其他楼梯冲突');
    occupiedStairs.add(key);upstairs.holes.add(key);
   }
   for(let j=1;j<path.length;j++){
    const edge=opposite(path[j-1],path[j]);
    const throughLower=j<path.length-1&&walls.has(edge);
    const throughUpper=j>1&&upstairs.walls.has(edge);
    ensure(!throughLower&&!throughUpper,name+'楼梯与墙、门或窗冲突');
    if(j===path.length-1)openStairEdges.add(edge);
   }
   ensure(!landingKeys.has(walk.enter)&&!occupiedStairs.has(walk.enter),name+'楼梯下口冲突');
   landingKeys.add(walk.enter);
   if(!upstairs.openings)upstairs.openings=new Set();
   for(const edge of openStairEdges)upstairs.openings.add(edge);
  }
  for(const key of landingKeys)ensure(!occupiedStairs.has(key),name+'楼梯下口冲突');
  for(const key of upperLandings)ensure(!occupiedStairs.has(key),name+'楼梯上口冲突');
  for(const [edge,wall] of walls){
   const links=edgeCells(edge);
   ensure(links.some(key=>Object.hasOwn(level.cells,key)),name+'有脱离楼层的墙体');
   if(wall.type!=='wall'){ensure(links.some(key=>Object.hasOwn(level.cells,key)&&!holes.has(key)),name+'有脱离地板的门窗');ensure(edgeAt(metric,edge).length>=(wall.type==='door'?1:.65),name+'门窗所在墙段过窄');}
  }
  if(i===grade)ensure([...walls].some(([edge,wall])=>wall.type==='door'&&edgeCells(edge).filter(key=>Object.hasOwn(level.cells,key)&&!level.decks[key]).length===1),'一楼需要至少一扇入口门');
  for(const key of Object.keys(level.cells)){
   const [x,z]=cellPoint(key);
   if(!level.decks[key]&&!(upstairs&&Object.hasOwn(upstairs.level.cells,key)))slot.roof.set(key,i<grade?{...level.roof,type:'flat'}:level.zones[key]??level.roof);
   if(level.decks[key]||holes.has(key)){
    for(const edge of cellEdges(x,z)){
     if(walls.has(edge)||slot.openings?.has(edge))continue;
     const other=edgeCells(edge).find(k=>k!==key);
     const exposed=level.decks[key]&&!Object.hasOwn(level.cells,other);
     const atrium=holes.has(key)&&Object.hasOwn(level.cells,other)&&!holes.has(other);
     if(exposed||atrium){
      const basementExit=grade===1&&i===grade&&level.decks[key]&&exposed&&!Object.hasOwn(below.cells,other);
      const gardenExit=i===0&&grade===0&&levels.length===2&&level.id==='jiangnan-courtyard-floor-0'&&level.height===4.2&&level.decks[key]==='terrace'&&exposed&&!atrium;
      if(!basementExit&&!gardenExit)slot.rails.add(edge);
     }
    }
   }
  }
 }
 for(const slot of levels)slot.rooms=reconcileRooms(slot.level,slot.holes,metric);
 return {levels,occupied,metric,errors:[...errors],...(plan.basement===true?{grade}: {})};
}
function roofArea(roof){
 return roof.type==='flat'||roof.type==='terrace'?1:1/Math.cos(roof.pitch*Math.PI/180);
}
export function billParts(plan,description=describePlan(plan)){
 const result=new Map();
 const part=(key,signature,stock,amount)=>result.set(key,{signature,stock,amount});
 const use=(key,signature,id,type,amount)=>part(key,signature+'|'+id,materials[id].stock,materials[id].rates[type]*amount);
 for(const [index,slot] of description.levels.entries()){
  const {level,holes,roof,rails,walls,walks,metric}=slot;
  const tag=level.id+':';
  for(const [key,selected] of Object.entries(level.cells)){
   if(holes.has(key))continue;
   if(index===0||index===(description.grade??0)&&!Object.hasOwn(description.levels[index-1]?.level.cells??{},key)){
    const [x,z]=cellPoint(key),ratio=bay(metric,'x',x)*bay(metric,'z',z)/(cellSize**2);part(tag+'base:'+key,ratio.toFixed(6),'stone',.21*ratio);
   }
   const mat=selected||level.floor;
   const [x,z]=cellPoint(key),area=bay(metric,'x',x)*bay(metric,'z',z);use(tag+'floor:'+key,'slab:'+area.toFixed(6),mat,'floor',area*.52);
  }
  for(const [edge,wall] of walls){
   const mat=wall.material||level.wall,height=level.height;
   const custom=wall.type!=='wall'&&(Number.isFinite(wall.width)||Number.isFinite(wall.openingHeight)),span=edgeAt(metric,edge).length,dim=openingDimensions(wall,height,span);
   const coverage=custom?Math.max(.1,1-dim.width*dim.height/(span*height)):wall.type==='door'?.62:wall.type==='window'?.78:1;
   use(tag+'wall:'+edge,[height,wall.type,span,...(custom?[dim.width,dim.height]:[])].join('/'),mat,'wall',span*height*coverage);
   if(wall.type!=='wall')part(tag+'frame:'+edge,wall.type+'|'+(wall.frame||level.frame)+(custom?'|'+dim.width+'|'+dim.height:''),'plank',(wall.type==='door'?1.1:.72)*(custom?(dim.width+dim.height)/(wall.type==='door'?3.53:1.79):1));
  }
  for(const [key,mat] of Object.entries(level.columns))use(tag+'column:'+key,String(level.height),mat,'column',level.height);
  for(const [key,spec] of roof){const [x,z]=cellPoint(key),area=bay(metric,'x',x)*bay(metric,'z',z);use(tag+'roof:'+key,[spec.type,spec.pitch,spec.color,area].join('/'),spec.material,'roof',area*roofArea(spec)*.50);}
  for(const edge of rails){const span=edgeAt(metric,edge).length;part(tag+'rail:'+edge,'guard:'+span,'branch',.74*span/cellSize);}
  for(const stair of walks)part(tag+'stair:'+cellKey(stair.x,stair.z),[stair.dir,stair.steps,level.height].join('/'),'plank',stair.steps*.44);
 }
 if(description.grade===1&&description.levels[0].level.id==='modern-canopy-villa-floor-b1'&&['3,9','4,9'].every(k=>description.levels[0].level.decks[k]&&!Object.hasOwn(description.levels[1].level.cells,k)))part('b1:fixed-pool','limestone-pool-v1','stone',12);
 return result;
}
export function constructionCost(plan,previous,description){
 const old=previous?billParts(previous):new Map();
 const sums={};
 for(const [key,part] of billParts(plan,description)){
  if(old.get(key)?.signature===part.signature)continue;
  sums[part.stock]=(sums[part.stock]??0)+part.amount;
 }
 return Object.fromEntries(Object.entries(sums).map(([id,value])=>[id,Math.ceil(value-1e-8)]));
}
export function rotatePoint(x,z,turn){
 switch(turn){case 1:return [z,-x];case 2:return [-x,-z];case 3:return [-z,x];default:return [x,z]}
}
export function footprint(description,pose){
 const map=new Map();
 for(const key of description.occupied){
  const [cx,cz]=cellPoint(key),[x,z]=worldPoint(pose,...pointAt(description.metric,cx+.5,cz+.5));
  map.set(key,{x,z,key:cellKey(Math.floor(x/cellSize+1e-6),Math.floor(z/cellSize+1e-6))});
 }
 return map;
}

