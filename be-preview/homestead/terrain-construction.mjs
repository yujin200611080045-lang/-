import {estateVolumes} from './tingyu-estate-lifecycle.mjs';
import {readTerrainEdits,maxTerrainEdits} from './terrain-edit.mjs?v=3';
import {createOriginalTerrain} from './original-terrain.mjs?v=3';
import {describePlan} from './build-plan.mjs?v=5';
import {siteVolumes,localVolumes,intersectVolumes,canClearPlant} from './build-space.mjs?v=9';
import {outdoorBoxes} from './outdoor-site.mjs?v=11';
const footprint=p=>({x:p.x,z:p.z,hw:p.radius+1.4,hd:p.radius+1.4,angle:0,bottom:-Infinity,top:Infinity});
function obstruction(state,world,p,checkPlants){
 const zone=footprint(p);
 if(estateVolumes(state).some(v=>intersectVolumes(v,zone)))return '地形编辑不能影响听雨水院及地基缓坡';
 if(state.buildings.some(h=>siteVolumes(describePlan(h.plan),h,localVolumes(describePlan(h.plan),h,world.terrain)).some(v=>intersectVolumes(v,zone))))return '地形编辑不能影响已有建筑及入口';
 if(state.outdoor.objects.some(o=>outdoorBoxes(o).some(v=>intersectVolumes(v,zone))))return '地形编辑不能影响道路、农田或户外设施';
 if(state.outdoor.animals.some(a=>Math.hypot(a.x-p.x,a.z-p.z)<p.radius+2))return '附近有玩家动物，请先移开';
 if(checkPlants&&world.nearby(p.x,p.z,p.radius+1).some(o=>!canClearPlant(o)))return '请先开荒，清除树木、岩石和大型杂物';
 return '';
}
export function planTerrainEdit(state,world,{x,z,radius,mode,amount=.6}){
 if(state.map!=='original-v137')throw Error('旧岛仅保留原始地形');
 if(![x,z,radius,amount].every(Number.isFinite)||radius<3||radius>9||amount<=0||amount>.8||!['flatten','raise','lower','slope'].includes(mode))throw Error('无效的地形编辑范围');
 const current=readTerrainEdits(state.terrainEdits);
 if(current.length>=maxTerrainEdits)throw Error('地形编辑记录已达到上限，可撤销最后一次编辑');
 const center=world.terrain.sample(x,z);
 const values=[];
 for(let dx=-radius-1.4;dx<=radius+1.4;dx+=.7)for(let dz=-radius-1.4;dz<=radius+1.4;dz+=.7){
  if(Math.hypot(dx,dz)>radius+1.4)continue;
  const s=world.terrain.sample(x+dx,z+dz);
  if(s.shore<4.4||s.wet<3.7||s.waterLevel!==null)throw Error('保留水系及海岸缓冲区，请选择离水边更远的干地');
  if(Math.hypot(dx,dz)<=radius)values.push(s.y);
 }
 const target=mode==='raise'?center.y+amount:mode==='lower'?center.y-amount:mode==='slope'?values.reduce((a,b)=>a+b,0)/values.length:center.y;
 const p={x,z,radius,target:Math.max(.5,Math.min(60,target))};
 const error=obstruction(state,world,p,true);if(error)throw Error(error);
 const terrainEdits=[...current,p],next=createOriginalTerrain(state.seed,terrainEdits);
 let changed=0;
 for(let dx=-radius-1;dx<=radius+1;dx+=.7)for(let dz=-radius-1;dz<=radius+1;dz+=.7){
  if(Math.hypot(dx,dz)>radius+1)continue;
  const a=world.terrain.sample(x+dx,z+dz),b=next.sample(x+dx,z+dz);
  changed=Math.max(changed,Math.abs(a.y-b.y));
  if(b.slope>1.05&&b.slope>a.slope+.05)throw Error('会形成危险陡坡，请减小改造量或选择更宽缓的区域');
 }
 if(changed<.015)throw Error('这里已接近平整或达到允许的高度上限');
 return {...state,terrainEdits};
}
export function undoTerrainEdit(state,world){
 const rows=readTerrainEdits(state.terrainEdits),p=rows.at(-1);
 if(!p)throw Error('没有可撤销的地形编辑');
 const error=obstruction(state,world,p,false);if(error)throw Error(error);
 return {...state,terrainEdits:rows.slice(0,-1)};
}
