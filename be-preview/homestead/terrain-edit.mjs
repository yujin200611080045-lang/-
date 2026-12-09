import {smooth,clamp} from './terrain.mjs?v=10';
export const maxTerrainEdits=128;
export function readTerrainEdits(rows){
 return (Array.isArray(rows)?rows:[]).slice(0,maxTerrainEdits).filter(p=>p&&[p.x,p.z,p.radius,p.target].every(Number.isFinite)&&Math.abs(p.x)<=136&&Math.abs(p.z)<=136&&p.radius>=3&&p.radius<=9&&p.target>=.5&&p.target<=60).map(p=>({x:p.x,z:p.z,radius:p.radius,target:p.target}));
}
// Use the same fixed mesh lattice as V137. Keep coastline and watershed mask
// unchanged; no edits within a conservative protected bank buffer.
export function applyTerrainEdits(ys,shores,edges,side,step,extent,edits){
 const original=ys.slice();
 for(const p of readTerrainEdits(edits)){
  const i0=Math.max(0,Math.ceil((p.x-p.radius+extent)/step)),i1=Math.min(side-1,Math.floor((p.x+p.radius+extent)/step));
  const j0=Math.max(0,Math.ceil((p.z-p.radius+extent)/step)),j1=Math.min(side-1,Math.floor((p.z+p.radius+extent)/step));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const k=j*side+i,x=i*step-extent,z=j*step-extent,d=Math.hypot(x-p.x,z-p.z);
   if(d>=p.radius||shores[k]<4||edges[k]<3.2)continue;
   const w=1-smooth(p.radius*.30,p.radius,d);
   ys[k]=clamp(ys[k]+clamp(p.target-ys[k],-.8,.8)*w,Math.max(.5,original[k]-2.4),original[k]+2.4);
  }
 }
 return original;
}
