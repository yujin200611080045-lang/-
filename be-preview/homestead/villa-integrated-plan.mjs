import {newLevel,cellKey,cellEdges,edgeCells,cellPoint,describePlan,constructionCost} from './build-plan.mjs';
// One integrated extension, using the existing villa's datum and axes.
// The original 2F plan remains the production preset until construction is enabled.
export function integratedVillaPlan(original){
 const plan=structuredClone(original);plan.basement=true;plan.id='official:modern-canopy-villa-b1';plan.name='绿境 · 下沉庭院别墅';
 const metric=plan.metric;for(let i=-2;i<10;i++)metric.x[i]=2;for(let j=-2;j<12;j++)metric.z[j]=2;
 const ground=plan.levels[0],b={...newLevel(),id:'modern-canopy-villa-floor-b1',height:3.6,wall:'limestone',floor:'limestone',roof:{type:'flat',material:'limestone',color:'#e5dfd1',pitch:10}};
 const labels=new Map();
 function room(name,x,z,w,d,deck=false){for(let j=z;j<z+d;j++)for(let i=x;i<x+w;i++){const k=cellKey(i,j);b.cells[k]='';labels.set(k,name);if(deck)b.decks[k]='terrace'}if(!deck)b.rooms[cellKey(x,z)]=name}
 // Entire existing ground floor is supported; the court is outside its front wall.
 room('开放休闲厅',0,0,8,5);room('开放休闲厅',2,5,4,2);
 room('影音室',-2,0,2,4);room('多功能室',-2,4,2,5);
 room('卫浴',8,0,2,3);room('储藏室',8,3,2,4);
 room('开放休闲厅',0,5,2,2);room('开放休闲厅',6,5,2,2);
 room('开放休闲厅',-2,7,4,4);room('开放休闲厅',6,7,4,4);
 room('开放休闲厅',2,7,4,1);
 room('露天庭院',2,8,4,3,true);
 room('开放休闲厅',-2,11,12,1);
 // Remove the duplicated room labels on the single connected public area.
 for(const k of Object.keys(b.rooms))if(b.rooms[k]==='开放休闲厅'&&k!=='0,0')delete b.rooms[k];
 for(const [k,name] of labels)for(const edge of cellEdges(...cellPoint(k))){
  const other=edgeCells(edge).find(x=>x!==k),neighbor=labels.get(other);
  if(neighbor&&neighbor!==name)b.walls[edge]={type:'wall',material:'limestone',frame:''};
 }
 // Ground floor public area has a second, independent stair, with no separate room.
 b.stairs=[{x:1,z:3,dir:0}];
 // B1 room doors and full-width court connections. Court doors are inside the excavated footprint.
 for(const edge of ['v:0,1','v:0,4','v:8,1','v:8,4','h:3,8','v:2,9','v:6,9','h:3,11'])b.walls[edge]={type:'door',mode:'slide',material:'limestone',frame:'panoramic',width:1.8,openingHeight:3.2};
 for(const edge of ['h:2,8','h:4,8','h:5,8','v:2,8','v:2,10','v:6,8','v:6,10','h:2,11','h:4,11','h:5,11'])b.walls[edge]={type:'window',material:'limestone',frame:'panoramic',width:1.8,openingHeight:3.1};
 // A direct passage between the left wing and public hall uses a shared edge.
 // Any absent ground cell over an indoor B1 room receives a flat roof, not a second house.
 // Keep a compact entrance landing instead of a twelve-bay projecting strip.
 for(let x=3;x<=5;x++){const k=cellKey(x,7);ground.cells[k]='limestone';ground.decks[k]='terrace';}
 // The exterior terrace opens only at the actual entry door; courtyard edge is guarded by the shared rail system.
 plan.levels.unshift(b);
 return plan;
}
export function integratedVillaCandidate(original){const plan=integratedVillaPlan(original),layout=describePlan(plan);return {plan,layout,cost:constructionCost(plan,null,layout)}}
