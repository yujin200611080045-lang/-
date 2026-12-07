import {cellKey,cellPoint,edgeCells,floorStair,floorSlab,newLevel,makeId,describePlan,constructionCost} from './build-plan.mjs?v=3';

const area=(name,x,z,w,d)=>({name,x,z,w,d});
const cottage=['pine','pine','#916149',32];
const stone=['fieldstone','pine','#826654',31];
const green=['pine','thatch','#788050',34];
const slate=['pine','fieldstone','#647778',25];
const specifications=[
 {
  id:'forest-cabin',name:'林间小屋',levels:[{
   style:cottage,entry:'h:0,3',rooms:[
    area('客餐厅',0,1,2,2),area('卧室',0,0,2,1),
    area('厨房',2,1,2,1),area('厨房',2,2,1,1),area('卫浴',2,0,2,1),
   ],doors:[['客餐厅','卧室'],['客餐厅','厨房'],['厨房','卫浴']],
  }],
 },
 {
  id:'country-home',name:'田园住宅',levels:[{
   style:stone,entry:'h:3,4',rooms:[
    area('客厅',0,0,3,2),area('厨房餐厅',0,2,3,2),area('过道',3,0,1,4),
    area('卧室',4,0,2,2),area('卫浴',4,2,2,2),
   ],doors:[['过道','客厅'],['过道','厨房餐厅'],['过道','卧室'],['过道','卫浴']],
  }],
 },
 {
  id:'storybook-house',name:'双层童话屋',levels:[{
   style:cottage,entry:'h:1,4',stair:{x:1,z:0,dir:0},rooms:[
    area('客厅与楼梯',0,0,5,2),area('厨房',0,2,3,1),
    area('卫浴',3,2,2,1),area('门厅',0,3,2,1),area('餐厅',2,3,3,1),
   ],doors:[['客厅与楼梯','厨房'],['客厅与楼梯','卫浴'],['门厅','厨房'],['餐厅','门厅']],
  },{
   style:green,rooms:[
    area('楼梯厅',0,0,5,1),area('楼梯厅',0,1,5,1),
    area('主卧',0,2,2,1),area('卫浴',2,2,2,1),
   ],doors:[['主卧','楼梯厅'],['卫浴','楼梯厅']],
  }],
 },
 {
  id:'garden-cottage',name:'L形花园小屋',levels:[{
   style:green,entry:'h:0,4',rooms:[
    area('客厅',0,2,3,2),area('餐厨',0,0,3,2),area('卧室',4,0,2,2),area('卧室',3,1,1,1),
    area('卫浴',3,0,1,1),
   ],doors:[['客厅','餐厨'],['餐厨','卧室'],['餐厨','卫浴']],
  }],
 },
 {
  id:'woodland-loft',name:'森林阁楼',levels:[{
   style:green,entry:'h:1,4',stair:{x:1,z:0,dir:0},rooms:[
    area('挑高客厅',0,0,5,2),area('餐厨',0,2,3,2),
    area('卧室',3,2,2,1),area('卫浴',3,3,2,1),
   ],doors:[['挑高客厅','餐厨'],['挑高客厅','卧室'],['餐厨','卫浴']],
  },{
   style:cottage,attic:true,voids:[[0,1]],rooms:[
    area('楼梯厅',1,0,4,1),area('阅读阁楼',0,1,5,1),area('阅读阁楼',4,2,1,1),
   ],doors:[['阅读阁楼','楼梯厅']],
  }],
 },
 {
  id:'lakeside-villa',name:'湖畔别墅',levels:[{
   style:slate,entry:'h:3,5',stair:{x:2,z:2,dir:0},rooms:[
    area('客厅与楼梯',0,2,8,1),area('起居室',0,3,3,2),
    area('门厅',3,3,2,2),area('客房',5,3,3,2),area('厨房',0,0,3,2),
    area('餐厅',3,0,3,2),area('卫浴',6,0,2,2),
   ],doors:[['门厅','客厅与楼梯'],['客厅与楼梯','起居室'],['客厅与楼梯','客房'],['客厅与楼梯','餐厅'],['餐厅','厨房'],['客厅与楼梯','卫浴']],
   terrace:[0,4,8,1],
  },{
   style:stone,rooms:[
    area('楼梯厅',0,2,7,1),area('主卧',0,0,3,2),
    area('次卧',3,0,3,2),area('卫浴',6,0,2,1),area('卫浴',6,1,1,1),
    area('书房',0,3,1,1),area('楼梯厅',1,3,5,1),area('家庭厅',6,3,1,1),
   ],doors:[['主卧','楼梯厅'],['次卧','楼梯厅'],['卫浴','楼梯厅'],['书房','楼梯厅'],['家庭厅','楼梯厅']],
  }],
 },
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
