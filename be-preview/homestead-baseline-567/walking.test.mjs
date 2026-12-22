import assert from 'node:assert/strict';
import {listBuildingPresets} from './build-presets.mjs';
import {cellSize,cellKey,cellPoint,edgeCells} from './build-plan.mjs';
import {surfaceCandidates,blocksHouse,doorTarget,doorKey} from './build-space.mjs';
import {walkingContact} from './walk-contact.mjs';
const spacing=cellSize/11;
for(const p of listBuildingPresets()){
 const d=p.layout,pose={x:0,z:0,y:1,angle:0},terrain={sample:()=>({y:.8,shore:1})};
 const angles=new Map(d.levels.flatMap(s=>[...s.walls].filter(([k,w])=>w.type==='door').map(([k,w])=>[doorKey(s.level,k),doorTarget(w)])));
 const world={terrain,structureFloors:(x,z)=>surfaceCandidates(d,pose,terrain,x,z,true),blocksWalking:()=>false,blocksStructure:(x,z,f,h)=>blocksHouse(d,pose,x,z,f,h,k=>angles.get(k)??0)};
 const first=d.levels[0],entry=[...first.walls].find(([k,w])=>w.type==='door'&&edgeCells(k).filter(c=>Object.hasOwn(first.level.cells,c)).length===1)[0];
 const [a,b]=cellPoint(edgeCells(entry).find(c=>Object.hasOwn(first.level.cells,c)));
 const queue=[[a*11+5,b*11+5,1]],seen=new Set(),reached=new Set();
 for(let n=0;n<queue.length;n++){
  const [i,j,feet]=queue[n],key=i+','+j+','+feet.toFixed(3);
  if(seen.has(key))continue;seen.add(key);
  const x=(i+.5)*spacing,z=(j+.5)*spacing,cell=cellKey(Math.floor(x/cellSize),Math.floor(z/cellSize));
  const slot=d.levels.find(s=>Math.abs(feet-pose.y-s.y)<.01);
  if(slot)reached.add(slot.level.id+'/'+cell);
  for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const u=i+di,v=j+dj,X=(u+.5)*spacing,Z=(v+.5)*spacing;
   if(!d.levels.some(s=>Object.hasOwn(s.level.cells,cellKey(Math.floor(X/cellSize),Math.floor(Z/cellSize)))))continue;
   const contact=walkingContact(world,X,Z,feet);
   if(contact&&contact.mode!=='outside'&&!seen.has(u+','+v+','+contact.feet.toFixed(3)))queue.push([u,v,contact.feet]);
  }
 }
 for(const slot of d.levels)for(const [cell,name] of Object.entries(slot.level.rooms)){
  assert(reached.has(slot.level.id+'/'+cell),p.id+' inaccessible '+name+' '+cell);
 }
 for(const slot of d.levels)for(const stair of slot.walks){
  const sx=(stair.x+.5-stair.dx*.5)*cellSize,sz=(stair.z+.5-stair.dz*.5)*cellSize;
  const run=stair.length*cellSize,upper=pose.y+slot.y+slot.level.height+.16,lower=pose.y+slot.y;
  for(const direction of [1,-1]){
   let feet=direction===1?lower:upper;
   for(let k=0;k<=Math.ceil((run+1.2)/.04);k++){
    const t=direction===1?-.6+k*.04:run+.6-k*.04;
    const contact=walkingContact(world,sx+stair.dx*t,sz+stair.dz*t,feet);
    assert(contact,p.id+' blocked stair at '+t);feet=contact.feet;
   }
   assert(Math.abs(feet-(direction===1?upper:lower))<.01,p.id+' stair endpoint');
  }
 }
 console.log(p.id,'all labeled rooms reachable; stairs pass both directions',reached.size);
}
