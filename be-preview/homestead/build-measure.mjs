import {axisAt,axisIndex,bay,pointAt,cellAt,rectAt,edgeAt} from './build-metric.mjs?v=1';
import {cellSize,cellEdges,edgeCells,edgeKey,edgePoint,cellPoint} from './build-plan.mjs?v=5';

export const areaText=count=>(Math.round(count*Math.round(cellSize*100)**2/1000)/10).toFixed(1)+' m²';
export function floorArea(slot){
 return Object.keys(slot.level.cells).filter(key=>!slot.holes.has(key)).length;
}

export function roomAreas({level,walls,holes}){
 const sizes=new Map();
 const unmeasured=new Set(Object.keys(level.cells).filter(key=>!holes.has(key)&&!level.decks[key]));
 for(const start of unmeasured){
  const room=[start];unmeasured.delete(start);
  for(const key of room){
   for(const edge of cellEdges(...cellPoint(key))){
    if(walls.has(edge))continue;
    const neighbor=edgeCells(edge).find(cell=>cell!==key);
    if(unmeasured.delete(neighbor))room.push(neighbor);
   }
  }
  for(const key of room)sizes.set(key,room.length);
 }
 return sizes;
}

export function wallMeasure(walls,key,metric){
 if(!walls.has(key))return null;
 const [axis,x,z]=edgePoint(key);
 const dx=axis==='h'?1:0,dz=1-dx;
 let start=0,end=0;
 while(walls.has(edgeKey(axis,x+dx*(start-1),z+dz*(start-1))))start--;
 while(walls.has(edgeKey(axis,x+dx*(end+1),z+dz*(end+1))))end++;
 return {line:[x+dx*start,z+dz*start,x+dx*(end+1),z+dz*(end+1)],length:axisAt(metric,axis==='h'?'x':'z',(axis==='h'?x:z)+end+1)-axisAt(metric,axis==='h'?'x':'z',(axis==='h'?x:z)+start)};
}


export function metricFloorArea(slot){return Object.keys(slot.level.cells).filter(k=>!slot.holes.has(k)).reduce((sum,k)=>{const [x,z]=cellPoint(k);return sum+bay(slot.metric,'x',x)*bay(slot.metric,'z',z)},0)}
export const metricAreaText=n=>n.toFixed(1)+' m²';
