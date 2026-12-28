// Furniture-only projection of the continuous estate. Never put this adapter
// into the editable building list or serialize its derived collision shapes.
import {teaEdges,court,circulation,contains,doorMotion} from './tingyu-watercourt-plan.mjs?v=10';
import {estateDoors} from './tingyu-estate-walk.mjs?v=5';
import {readEstatePlacement} from './tingyu-estate-site.mjs?v=7';
let fixed;
function makeFloor(index){
 const y=court.floorY[index],height=court.heights[index];
 const slabs=index?court.floors[index]:[...court.floors[index],court.tea];
 const supports=(x,z)=>slabs.some(r=>contains(r,x,z));
 const level={id:String(index),height};
 const walls=new Map(),faces=[],furniture={walls:[],columns:[],access:[],roofRects:[]};
 const rect=(x,z,hw,hd,angle=0)=>({x,z,hw,hd,angle,bottom:y,top:y+height});
 function segment(a,b,c,d,type){
  const h=b===d,x=(a+c)/2,z=(b+d)/2,length=Math.hypot(c-a,d-b);
  if(length<.001)return;
  const edge=(h?'h:':'v:')+walls.size;
  const window=type!=='solid';
  walls.set(edge,{type:window?'window':'wall'});
  furniture.walls.push({...rect(x,z,h?length/2:.08,h?.08:length/2),edge});
  for(const side of [-1,1]){
   const dx=h?0:side,dz=h?side:0;
   if(supports(x+dx*.2,z+dz*.2))faces.push({edge,x,z,side,dx,dz,angle:Math.atan2(dx,dz),length,window});
  }
 }
 for(const [a,b,c,d,type,open=[]] of [...court.partitions[index],...court.facades[index]]){
  const length=Math.hypot(c-a,d-b),ux=(c-a)/length,uz=(d-b)/length;
  let start=0;
  for(const [lo,hi] of [...open,[length,length]]){
   segment(a+start*ux,b+start*uz,a+lo*ux,b+lo*uz,type);
   start=hi;
  }
 }
 if(!index){
  // Fixed rails are neither glass nor valid supports for wall decorations.
  for(const [x,z,u,v] of teaEdges)furniture.columns.push(rect((x+u)/2,(z+v)/2,Math.abs(u-x)/2+.085,Math.abs(v-z)/2+.085));
  furniture.access.push(rect(0,court.tea[1],court.bridge[2],.65));
  const s=court.stair;
  furniture.access.push(rect(s.cx,s.cz,s.outer+.48,s.outer+.48));
 }else{
  for(const [a,b,c,d] of circulation.rails)furniture.columns.push(rect((a+c)/2,(b+d)/2,Math.abs(c-a)/2+.05,Math.abs(d-b)/2+.05));
  const [a,b,c,d]=court.stair.landing;
  furniture.access.push(rect((a+c)/2-.45,(b+d)/2,(c-a)/2+.55,(d-b)/2+.55));
 }
 for(const door of estateDoors()){
  if(door.floor!==index||door.group==='gate')continue;
  const {x1,z1,x2,z2,width}=door,ux=(x2-x1)/width,uz=(z2-z1)/width;
  furniture.access.push(rect((x1+x2)/2,(z1+z2)/2,width/2+.14,.67,-Math.atan2(uz,ux)));
  const motion=doorMotion(door);
  for(const leaf of motion.leaves){
   const count=leaf.rotation===leaf.closedRotation?1:8;
   for(let i=1;i<=count;i++){
    const f=i/count,angle=leaf.closedRotation+(leaf.rotation-leaf.closedRotation)*f;
    const u=leaf.closedX+(leaf.x-leaf.closedX)*f+Math.cos(angle)*motion.span/2;
    const v=leaf.closedZ+(leaf.z-leaf.closedZ)*f-Math.sin(angle)*motion.span/2;
    furniture.access.push(rect(x1+ux*u-uz*v,z1+uz*u+ux*v,motion.span/2+.06,.18,angle-Math.atan2(uz,ux)));
   }
  }
 }
 const ceiling=(x,z)=>{
  if(!supports(x,z))return null;
  if(index)return y+height-.12;
  if(contains(court.tea,x,z))return y+2.8;
  return court.floors[1].some(r=>contains(r,x,z))?court.floorY[1]-.21:null;
 };
 return {level,y,walls,faces,furniture,supports,ceiling,anchor:{x:0,z:index?2:7}};
}
export function estateFurnitureHouse(raw){
 const estate=readEstatePlacement(raw);if(!estate)return null;
 if(!fixed){
  const levels=[makeFloor(0),makeFloor(1)];
  fixed={layout:{levels},plan:{levels:levels.map(s=>s.level)}};
 }
 return {...estate,name:'听雨 · 水院',fixedLayout:fixed.layout,plan:fixed.plan};
}
export function furnitureSites(buildings,estates){
 return estates?.length?[...buildings,...estates.map(estateFurnitureHouse).filter(Boolean)]:buildings;
}
export function furnishingTarget(state,id){
 return state.buildings.find(b=>b.id===id)??estateFurnitureHouse(state.estates?.find(e=>e.id===id));
}
