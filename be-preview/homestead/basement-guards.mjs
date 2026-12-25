import {cellEdges,cellPoint,edgeCells} from './build-plan.mjs';
export const courtRailHeight=1.1;
// Fixed architectural upgrade applies to existing integrated villas without rewriting saves.
export function glassCourtCell(description,key){
 return description.grade===1&&description.levels[0].level.id==='modern-canopy-villa-floor-b1'&&
 description.levels[0].level.decks[key]==='terrace'&&!Object.hasOwn(description.levels[1].level.cells,key);
}
export function basementGuards(description){
 if(description.grade!==1)return new Set();
 const lower=description.levels[0],ground=description.levels[1],guards=new Set();
 for(const key of Object.keys(lower.level.cells)){
  const open=lower.level.decks[key]&&!Object.hasOwn(ground.level.cells,key);
  if(!open||glassCourtCell(description,key))continue;
  for(const edge of cellEdges(...cellPoint(key))){
   const other=edgeCells(edge).find(k=>k!==key);
   const nextOpen=lower.level.decks[other]&&!Object.hasOwn(ground.level.cells,other);
   if(!nextOpen&&!ground.walls.has(edge)&&!ground.openings?.has(edge))guards.add(edge);
  }
 }
 return guards;
}
