import {cellKey,cellPoint,edgeCells,floorStair,floorSlab,newLevel,makeId,describePlan,constructionCost} from './build-plan.mjs?v=3';

const area=(name,x,z,w,d)=>({name,x,z,w,d});
const cottage=['pine','pine','#916149',32];
const stone=['fieldstone','pine','#826654',31];
const green=['pine','thatch','#788050',34];
const slate=['pine','fieldstone','#647778',25];
const specifications=[
 {id:'forest-cabin',name:'林间小屋',levels:[{style:cottage,entry:'h:1,4',rooms:[
  area('卧室',0,0,3,2),area('卫浴',3,0,1,2),area('客餐厅',0,2,4,2)
 ],doors:[['客餐厅','卧室'],['客餐厅','卫浴']]}]},
 {id:'country-home',name:'田园住宅',levels:[{style:stone,entry:'h:3,5',rooms:[
  area('卧室',0,0,3,3),area('卫浴',3,0,3,2),area('过道',3,2,3,1),area('客厅',0,3,3,2),area('厨房餐厅',3,3,3,2)
 ],doors:[['客厅','卧室'],['卧室','过道'],['过道','卫浴'],['过道','厨房餐厅'],['客厅','厨房餐厅']]}]},
 {id:'garden-cottage',name:'L形花园小屋',levels:[{style:green,entry:'h:1,5',rooms:[
  area('卧室',0,0,3,3),area('卫浴',3,0,2,2),area('餐厨',3,2,4,1),area('餐厨',5,0,2,2),area('客厅',0,3,4,2)
 ],doors:[['卧室','客厅'],['卧室','餐厨'],['餐厨','卫浴'],['餐厨','客厅']]}]},
 {id:'storybook-house',name:'双层童话屋',levels:[{style:cottage,entry:'h:2,5',stair:{x:1,z:0,dir:0},rooms:[
  area('楼梯厅',0,0,5,1),area('客厅',0,1,3,4),area('厨房餐厅',3,1,2,3),area('卫浴',3,4,2,1)
 ],doors:[['楼梯厅','客厅'],['客厅','厨房餐厅'],['客厅','卫浴']]},
 {style:green,rooms:[area('楼梯厅',0,0,5,2),area('主卧',0,2,3,3),area('卫浴',3,2,2,2),area('书房',3,4,2,1)],
 doors:[['楼梯厅','主卧'],['楼梯厅','卫浴'],['主卧','书房']]}]},
 {id:'woodland-loft',name:'森林阁楼',levels:[{style:green,entry:'h:1,5',stair:{x:1,z:0,dir:0},rooms:[
  area('楼梯厅',0,0,5,1),area('挑高客厅',0,1,3,2),area('卧室',0,3,3,2),area('餐厨',3,1,2,3),area('卫浴',3,4,2,1)
 ],doors:[['楼梯厅','挑高客厅'],['挑高客厅','卧室'],['挑高客厅','餐厨'],['餐厨','卫浴']]},
 {style:cottage,attic:true,rooms:[area('楼梯厅',0,0,5,2),area('阅读阁楼',0,2,5,2)],voids:[[0,2],[1,2]],doors:[['阅读阁楼','楼梯厅']]}]},
 {id:'lakeside-villa',name:'湖畔别墅',levels:[{style:slate,entry:'h:3,6',stair:{x:2,z:0,dir:0},rooms:[
  area('楼梯厅',0,0,8,1),area('客厅',0,1,4,3),area('餐厨',4,1,4,3),area('客房',0,4,3,2),area('门厅',3,4,3,2),area('卫浴',6,4,2,2)
 ],doors:[['楼梯厅','客厅'],['楼梯厅','餐厨'],['客厅','客房'],['客厅','门厅'],['餐厨','门厅'],['门厅','卫浴']]},
 {style:stone,rooms:[area('楼梯厅',0,0,8,2),area('主卧',0,2,3,4),area('次卧',3,2,3,4),area('卫浴',6,2,2,2),area('书房',6,4,2,2)],
 doors:[['楼梯厅','主卧'],['楼梯厅','次卧'],['楼梯厅','卫浴'],['次卧','书房']]}]}
];

const wall=(type='wall')=>({type,material:'',frame:''});
function makeLevel(spec,index,id,opened){
 const [material,roofMaterial,color,pitch]=spec.style;
 const level={...newLevel(),id:id+'-floor-'+index,height:spec.attic?1.9:2.7,attic:!!spec.attic,
  wall:material,frame:material==='fieldstone'?'trim':'plain',
  roof:{type:'gable',material:roofMaterial,color,pitch},
 };
 const roomByCell=new Map(),rooms=new Map();
 for(const {name,x,z,w,d} of spec.rooms){
  if(!rooms.has(name))rooms.set(name,[]);
  for(let j=z;j<z+d;j++)for(let i=x;i<x+w;i++){
   const key=cellKey(i,j);
   level.cells[key]=name==='卫浴'?'fieldstone':'';
   roomByCell.set(key,name);rooms.get(name).push(key);
  }
 }
 for(const [x,z] of spec.voids??[])level.holes[cellKey(x,z)]=true;
 for(const [name,keys] of rooms){
  const listed=keys.filter(key=>!opened.has(key)&&!level.holes[key]);
  if(listed.length)level.rooms[listed[Math.floor((listed.length-1)/2)]]=name;
 }
 const borders=new Map(),outside=new Map();
 for(const [key,room] of roomByCell){
  const [x,z]=cellPoint(key);
  for(const edge of ['h:'+cellKey(x,z),'h:'+cellKey(x,z+1),'v:'+cellKey(x,z),'v:'+cellKey(x+1,z)]){
   const other=edgeCells(edge).find(item=>item!==key),neighbor=roomByCell.get(other);
   if(!neighbor){
    if(!outside.has(room))outside.set(room,[]);
    if(!opened.has(key)&&!level.holes[key])outside.get(room).push(edge);
   }else if(room!==neighbor&&!borders.has(edge)){
    level.walls[edge]=wall();
    if(!opened.has(key)&&!opened.has(other)&&!level.holes[key]&&!level.holes[other])borders.set(edge,[room,neighbor]);
   }
  }
 }
 for(const [first,second] of spec.doors){
  const options=[...borders].filter(([,names])=>names.includes(first)&&names.includes(second));
  if(!options.length)throw new Error(id+'：房间之间缺少可用门位 '+first+' / '+second);
  level.walls[options[Math.floor(options.length/2)][0]]=wall('door');
 }
 if(spec.entry)level.walls[spec.entry]=wall('door');
 for(const [name,edges] of outside){
  const available=edges.filter(edge=>edge!==spec.entry);
  const count=Math.min(available.length,rooms.get(name).length>=6?2:1);
  for(let i=0;i<count;i++)level.walls[available[Math.floor((i+.5)*available.length/count)]]=wall('window');
 }
 if(spec.stair)level.stairs=[spec.stair];
 if(spec.terrace){
  const [x,z,w,d]=spec.terrace;
  for(let j=z;j<z+d;j++)for(let i=x;i<x+w;i++)level.zones[cellKey(i,j)]={...level.roof,type:'terrace'};
 }
 return level;
}
function buildPreset(spec){
 let opened=new Set();
 const levels=spec.levels.map((level,index)=>{
  const next=makeLevel(level,index,spec.id,opened);
  // Seed the next level's labels and doors clear of the stair run.
  opened=new Set(next.stairs.flatMap(stair=>floorStair(stair,next.height+floorSlab).cells));
  return next;
 });
 const plan={id:'official:'+spec.id,name:spec.name,levels};
 const layout=describePlan(plan);
 if(layout.errors.length)throw new Error(spec.name+'：'+layout.errors.join('，'));
 return {id:spec.id,plan,layout,cost:constructionCost(plan,null,layout)};
}
export function listBuildingPresets(){return specifications.map(buildPreset)}
export function copyBuildingPreset(preset){
 return {...structuredClone(preset.plan),id:makeId()};
}

