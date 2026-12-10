// Seat measurements are taken from the actual imported glTF meshes.
import {outdoorCatalog} from './outdoor-catalog.mjs?v=3';
import {worldPoint} from './build-transform.mjs?v=1';
import {groundHeight} from './outdoor-site.mjs?v=9';
export function outdoorActivityPoints(row,terrain){
 if(!row||!row.points?.length)return null;
 const spec=outdoorCatalog[row.kind],p={...row.points[0],angle:row.angle},base=groundHeight(terrain,p.x,p.z);
 let seats,actions,ground=false;
 if(row.kind==='park-bench'){seats=[[-.47,.5,.10,0],[.47,.5,.10,0]];actions=['坐下','休息'];}
 else if(row.kind==='garden-swing'){seats=[[0,.50,0,0]];actions=['荡秋千'];}
 else if(row.kind==='garden-seesaw'){seats=[[0,.65,-1.62,0],[0,.65,1.62,Math.PI]];actions=['玩跷跷板'];}
 else if(row.kind==='picnic-blanket'){seats=[[-1.3,.15,0,Math.PI/2],[1.3,.15,0,-Math.PI/2]];actions=['野餐','双人野餐'];ground=true;}
 else return null;
 const scale=spec.scale, spots=seats.map(([x,y,z,facing],i)=>{
  const [px,pz]=worldPoint(p,x*scale,z*scale);
  let ex=x*scale,ez=spec.size[1]/2+.48;
  if(row.kind==='garden-seesaw'||ground){ex=(i===0?-1:1)*(spec.size[0]/2+.45);ez=z*scale;}
  const [entryX,entryZ]=worldPoint(p,ex,ez),feet=groundHeight(terrain,entryX,entryZ);
  const entry={x:entryX,z:entryZ,feet};
  return {x:px,z:pz,y:base+y*scale+(row.kind==='garden-swing'?.034202*scale:0)+(ground?.06:0),facing:row.angle+facing,mode:'sit',ground,entry,exit:entry,entries:[entry],width:spec.size[0],depth:ground?.25:row.kind==='garden-swing'?.42:.48,outdoor:true};
 });
 return {actions,spots,durationSeconds:90,capacity:spots.length,modelId:row.kind,outdoor:true};
}
