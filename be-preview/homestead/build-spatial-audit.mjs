import {axisAt,axisIndex,bay,pointAt,cellAt,rectAt,edgeAt} from './build-metric.mjs?v=1';
import {cellSize,cellPoint,cellKey,cellEdges,edgePoint,edgeCells} from './build-plan.mjs?v=8';
export const spatialStandard=Object.freeze({wallThickness:.132,actorWidth:.62,pairWidth:1.5,pairDepth:1.5,sample:.15});
const overlap=(a,b)=>a.x0<b.x1-1e-8&&a.x1>b.x0+1e-8&&a.z0<b.z1-1e-8&&a.z1>b.z0+1e-8;
export function roomObstacles(slot,room){
 const cells=new Set(room.cells),edges=new Set(),obstacles=[];
 for(const k of room.cells)for(const e of cellEdges(...cellPoint(k)))if(slot.walls.has(e)||!edgeCells(e).every(n=>cells.has(n)))edges.add(e);
 const h=spatialStandard.wallThickness/2;
 for(const e of edges){const [axis,x,z]=edgePoint(e),[a,b]=pointAt(slot.metric,x,z),length=edgeAt(slot.metric,e).length;
 obstacles.push(axis==='h'?{x0:a-h,x1:a+length+h,z0:b-h,z1:b+h}:{x0:a-h,x1:a+h,z0:b-h,z1:b+length+h});}
 for(const k of Object.keys(slot.level.columns)){if(!cells.has(k))continue;const [x,z]=cellPoint(k),[a,b]=pointAt(slot.metric,x+.5,z+.5);obstacles.push({x0:a-.17,x1:a+.17,z0:b-.17,z1:b+.17});}
 for(const stair of slot.walks)for(const k of [...stair.cells,stair.enter]){if(!cells.has(k))continue;const [x,z]=cellPoint(k);obstacles.push({x0:axisAt(slot.metric,'x',x),x1:axisAt(slot.metric,'x',x+1),z0:axisAt(slot.metric,'z',z),z1:axisAt(slot.metric,'z',z+1)});}
 return obstacles;
}
export function spaceFits(slot,room,{width,depth},obstacles=roomObstacles(slot,room)){
 const points=room.cells.map(cellPoint),cells=new Set(room.cells),eps=1e-7;
 const x0=axisAt(slot.metric,'x',Math.min(...points.map(p=>p[0]))),z0=axisAt(slot.metric,'z',Math.min(...points.map(p=>p[1]))),x1=axisAt(slot.metric,'x',Math.max(...points.map(p=>p[0]))+1),z1=axisAt(slot.metric,'z',Math.max(...points.map(p=>p[1]))+1);
 const inside=r=>{
 for(let z=Math.floor(axisIndex(slot.metric,'z',r.z0+eps));z<=Math.floor(axisIndex(slot.metric,'z',r.z1-eps));z++)for(let x=Math.floor(axisIndex(slot.metric,'x',r.x0+eps));x<=Math.floor(axisIndex(slot.metric,'x',r.x1-eps));x++)if(!cells.has(cellKey(x,z)))return false;
 return !obstacles.some(o=>overlap(r,o));};
 for(const [w,d] of [[width,depth],[depth,width]]){
 const ax=x0+w/2,az=z0+d/2,bx=x1-w/2,bz=z1-d/2;if(bx<ax||bz<az)continue;
 const candidates=(a,b)=>{const n=Math.max(1,Math.ceil((b-a)/spatialStandard.sample));return Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)};
 const xs=candidates(ax,bx),zs=candidates(az,bz),cx=(x0+x1)/2,cz=(z0+z1)/2;
 xs.sort((a,b)=>Math.abs(a-cx)-Math.abs(b-cx));zs.sort((a,b)=>Math.abs(a-cz)-Math.abs(b-cz));
 for(const z of zs)for(const x of xs)if(inside({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2}))return {x,z,width:w,depth:d};
 }return null;
}
export function roomSpaceReport(slot,room){const obstacles=roomObstacles(slot,room);return {roomId:room.id,pair:spaceFits(slot,room,{width:1.5,depth:1.5},obstacles),bed:spaceFits(slot,room,{width:2.2,depth:2.8},obstacles)};}
export function boundaryRuns(slot){
 const exterior=new Set([...slot.walls.keys()].filter(e=>edgeCells(e).filter(k=>Object.hasOwn(slot.level.cells,k)&&!slot.level.decks[k]).length===1)),runs=[];
 for(const e of exterior){const [axis,x,z]=edgePoint(e),dx=axis==='h'?1:0,dz=1-dx;let b=0;
 const at=i=>axis+':'+(x+dx*i)+','+(z+dz*i);let a=0;while(exterior.has(at(a-1)))a--;while(exterior.has(at(b+1)))b++;for(let i=a;i<=b;i++)exterior.delete(at(i));
 runs.push({first:[x+dx*a,z+dz*a],last:[x+dx*(b+1),z+dz*(b+1)],length:axisAt(slot.metric,axis==='h'?'x':'z',(axis==='h'?x:z)+b+1)-axisAt(slot.metric,axis==='h'?'x':'z',(axis==='h'?x:z)+a),axis});}return runs;
}
