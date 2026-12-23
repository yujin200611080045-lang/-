import {cellEdges,cellPoint,edgeCells} from './build-plan.mjs';
export const courtRailHeight=1.1;
export function basementGuards(description){
 if(description.grade!==1)return new Set();
 const lower=description.levels[0],ground=description.levels[1],guards=new Set();
 for(const key of Object.keys(lower.level.cells)){
  const open=lower.level.decks[key]&&!Object.hasOwn(ground.level.cells,key);
  if(!open)continue;
  for(const edge of cellEdges(...cellPoint(key))){
   const other=edgeCells(edge).find(k=>k!==key);
   const nextOpen=lower.level.decks[other]&&!Object.hasOwn(ground.level.cells,other);
   if(!nextOpen&&!ground.walls.has(edge)&&!ground.openings?.has(edge))guards.add(edge);
  }
 }
 return guards;
}
