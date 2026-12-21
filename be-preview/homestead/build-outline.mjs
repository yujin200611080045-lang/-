
import {cellSize,gridLimit,cellKey,cellPoint,cellEdges,edgeCells,floorWalls,refreshRoomRecords} from './build-plan.mjs?v=7';

import {roomSpaceReport} from './build-spatial-audit.mjs?v=1';
const has=(o,k)=>Object.hasOwn(o,k);
const same=(a,b)=>a.x===b.x&&a.z===b.z;
export const snapVertex=p=>({x:Math.max(-gridLimit,Math.min(gridLimit+1,Math.round(p.x))),z:Math.max(-gridLimit,Math.min(gridLimit+1,Math.round(p.z)))});
function intersects(a,b,c,d){
 const overlap=(a,b,c,d)=>Math.max(Math.min(a,b),Math.min(c,d))<=Math.min(Math.max(a,b),Math.max(c,d));
 return overlap(a.x,b.x,c.x,d.x)&&overlap(a.z,b.z,c.z,d.z);
}
// The outline is rasterized exactly for orthogonal, grid-aligned polygons,
// never approximated with stair steps. Legacy structure and material bills stay valid.
export function outlineCells(vertices){
 const p=vertices.map(snapVertex);
 if(p.length>1&&same(p[0],p.at(-1)))p.pop();
 if(p.length<4)throw Error('至少绘制四个轮廓顶点');
 if(p.length>80)throw Error('轮廓顶点过多');
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],prev=p[(i+p.length-1)%p.length];
  if(same(a,b)||a.x!==b.x&&a.z!==b.z)throw Error('相邻顶点必须形成水平或垂直墙段');
  if((prev.x===a.x&&a.x===b.x&&(prev.z-a.z)*(b.z-a.z)>0)||(prev.z===a.z&&a.z===b.z&&(prev.x-a.x)*(b.x-a.x)>0))throw Error('轮廓不能折返重叠');
  for(let j=i+2;j<p.length;j++){
   if(i===0&&j===p.length-1)continue;
   if(intersects(a,b,p[j],p[(j+1)%p.length]))throw Error('建筑轮廓不能交叉或接触自身');
  }
 }
 const cells=[];
 for(let z=Math.min(...p.map(a=>a.z));z<Math.max(...p.map(a=>a.z));z++)
 for(let x=Math.min(...p.map(a=>a.x));x<Math.max(...p.map(a=>a.x));x++){
  let inside=false;
  for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];
   if((a.z>z+.5)!==(b.z>z+.5)&&x+.5<a.x+(b.x-a.x)*(z+.5-a.z)/(b.z-a.z))inside=!inside;
  }
  if(inside)cells.push(cellKey(x,z));
 }
 if(!cells.length)throw Error('轮廓没有有效面积');
 return cells;
}
export function applyOutline(plan,index,vertices){
 const next=structuredClone(plan),l=next.levels[index];
 for(const key of outlineCells(vertices))if(!has(l.cells,key))l.cells[key]='';
 next.levels[index]=refreshRoomRecords(l);return next;
}
// A room is a real enclosed partition inside the existing footprint, not merely
// a label applied to floor tiles. A usable doorway is selected on an interior edge.
export function partitionRoom(plan,index,start,end,label=''){
 const next=structuredClone(plan),l=next.levels[index],selected=new Set();
 const ax=Math.floor(start.x),az=Math.floor(start.z),bx=Math.floor(end.x),bz=Math.floor(end.z);
 for(let z=Math.min(az,bz);z<=Math.max(az,bz);z++)for(let x=Math.min(ax,bx);x<=Math.max(ax,bx);x++)selected.add(cellKey(x,z));
 if(selected.size<4)throw Error('建议至少预留 2 × 2 格作为独立房间');
 for(const k of selected)if(!has(l.cells,k)||l.holes[k]||l.decks[k])throw Error('房间必须位于现有室内楼板范围');
 const existing=floorWalls(l),border=new Set(),access=[];
 const stairCells=new Set(l.stairs.map(t=>cellKey(t.x,t.z)));
 for(const k of selected)for(const e of cellEdges(...cellPoint(k))){
  const other=edgeCells(e).find(n=>n!==k);
  if(selected.has(other)){if(existing.has(e))throw Error('所选范围内已有隔墙，请先调整');continue}
  border.add(e);
  if(has(l.cells,other)&&!l.holes[other]&&!l.decks[other]&&!l.columns[other]&&!l.columns[k]&&!stairCells.has(k)&&!stairCells.has(other))access.push(e);
 }
 for(const e of border)if(!existing.has(e))l.walls[e]={type:'wall',material:'',frame:''};
 // If there is already a usable door, retain it. Otherwise add one on the
 // longest open connection, avoiding replacing windows and existing walls.
 if(!access.some(e=>existing.get(e)?.type==='door')){
  const possible=[...new Set(access)].filter(e=>!existing.has(e));
  if(possible.length){const e=possible[Math.floor(possible.length/2)];l.walls[e]={type:'door',material:'',frame:'',mode:'swing',hinge:'left',swing:'normal',opening:90,width:1.4,openingHeight:2.5}}
 }
 if(label){for(const k of selected)delete l.rooms[k];l.rooms[[...selected][0]]=label.slice(0,30)}
 next.levels[index]=refreshRoomRecords(l);return next;
}
export function layoutWarnings(description){
 const graph=new Map(),seeds=[],unreachable=new Map(),warnings=[],space=new Map();
 const node=(i,k)=>i+'/'+k;
 const link=(a,b)=>{if(graph.has(a)&&graph.has(b)){graph.get(a).add(b);graph.get(b).add(a)}};
 for(const [i,slot] of description.levels.entries()){
  const {level,holes,walks,walls}=slot;
  const blocked=new Set([...holes,...walks.flatMap(w=>w.cells),...Object.keys(level.columns)]);
  for(const k of Object.keys(level.cells))if(!blocked.has(k))graph.set(node(i,k),new Set());
  for(const k of Object.keys(level.cells)){
   const a=node(i,k);if(!graph.has(a))continue;
   for(const e of cellEdges(...cellPoint(k))){
    const other=edgeCells(e).find(n=>n!==k),wall=walls.get(e);
    if(!wall||wall.type==='door')link(a,node(i,other));
    if(i===0&&wall?.type==='door'&&!has(level.cells,other))seeds.push(a);
   }
  }
 }
 for(const [i,slot] of description.levels.entries())for(const w of slot.walks)link(node(i,w.enter),node(i+1,w.exit));
 const seen=new Set(seeds),queue=[...seen];for(let j=0;j<queue.length;j++)for(const k of graph.get(queue[j])??[])if(!seen.has(k)){seen.add(k);queue.push(k)}
 for(const [i,slot] of description.levels.entries()){
  const bad=new Set(Object.keys(slot.level.cells).filter(k=>graph.has(node(i,k))&&!seen.has(node(i,k))));
  unreachable.set(i,bad);
  for(const room of slot.rooms??[]){
   const label=(i+1)+'楼 '+(room.name||'未命名空间');
   if(room.cells.some(k=>bad.has(k)))warnings.push(label+'：没有从入口到达的路线');
   const report=roomSpaceReport(slot,room);space.set(room.id,report);
   if(!report.pair)warnings.push(label+'：未找到 1.5 × 1.5 米的双人活动净空');
   else if(room.area<8||Math.min(room.width,room.depth)<cellSize*1.5)warnings.push(label+'：空间较小，建议检查家具通道');
   if(/卧室|寝室|主卧|次卧/.test(room.name)&&!report.bed)warnings.push(label+'：未找到双人床及通行参考空间');
  }
  if(slot.level.height<2.5&&!slot.level.attic)warnings.push((i+1)+'楼：层高偏低');
 }
 return {warnings,unreachable,space};
}
