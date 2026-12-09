import {outdoorCatalog} from './outdoor-catalog.mjs?v=1';
import {segments} from './outdoor-site.mjs?v=6';

const key=p=>Math.round(p.x*20)+','+Math.round(p.z*20);
export function insideRegion(points,x,z){
 let inArea=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const a=points[i],b=points[j];
  if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inArea=!inArea;
 }
 return inArea;
}
export function fenceRegions(rows,allowOpen=false){
 const links=new Map(),arcs=new Map();
 for(const row of rows){
  if(outdoorCatalog[row.kind].category!=='fence')continue;
  for(const segment of segments(row.points)){
   if(!allowOpen&&row.open?.includes(segment.index))continue;
   const u=key(segment.a),v=key(segment.b);
   if(u===v)continue;
   if(!links.has(u))links.set(u,new Map());
   if(!links.has(v))links.set(v,new Map());
   links.get(u).set(v,segment.a);links.get(v).set(u,segment.b);
   arcs.set(u+':'+v,row.id);arcs.set(v+':'+u,row.id);
  }
 }
 const visited=new Set(),result=[];
 for(const [start,neighbors] of links){
  for(const next of neighbors.keys()){
   const first=start+':'+next;
   if(visited.has(first))continue;
   let prior=start,current=next;
   const points=[],ids=[];
   while(!visited.has(prior+':'+current)){
    const edge=prior+':'+current;
    visited.add(edge);
    const node=links.get(prior).get(current),arrival=links.get(current).get(prior);
    points.push(node);ids.push(arcs.get(edge));
    const back=Math.atan2(node.z-arrival.z,node.x-arrival.x);
    const exits=[...links.get(current)].map(([id])=>{
     const p=links.get(id).get(current);
     const turn=(back-Math.atan2(p.z-arrival.z,p.x-arrival.x)+4*Math.PI)%(2*Math.PI);
     return {id,turn:turn<.000001?2*Math.PI:turn};
    }).sort((a,b)=>a.turn-b.turn);
    const id=exits[0].id;prior=current;current=id;
   }
   if(prior+':'+current!==first||points.length<3)continue;
   let doubleArea=0,cx=0,cz=0;
   for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],cross=a.x*b.z-b.x*a.z;
    doubleArea+=cross;cx+=(a.x+b.x)*cross;cz+=(a.z+b.z)*cross;
   }
   if(doubleArea<3)continue;
   const signature=points.map(key).sort().join(';');
   let hash=2166136261;
   for(const char of signature)hash=Math.imul(hash^char.charCodeAt(0),16777619);
   const area=doubleArea/2;
   result.push({id:'pen-'+(hash>>>0).toString(36),area,capacity:Math.floor(area/5),points,
    center:{x:cx/(3*doubleArea),z:cz/(3*doubleArea)},rows:[...new Set(ids)].sort()});
  }
 }
 return result;
}

