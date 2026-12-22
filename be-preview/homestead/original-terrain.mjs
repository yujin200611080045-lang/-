import {islandScaleTarget,islandGridPlan,surveyBuildableGround} from './island-scale.mjs';
import {applyTerrainEdits} from './terrain-edit.mjs?v=3';
// Experimental island v2. Deterministic authored watershed, no third-party island
// mesh and no access to player saves. All distances/heights in metres.
import {hash,noise,smooth,clamp} from './terrain.mjs?v=8';
const mix=(a,b,t)=>a+(b-a)*t;
export const islandSize={extent:154,segments:224,overviewSpan:133,exploreRadius:136};
const lakes=[
 {id:'high-lake',name:'云岭湖',x:-9,z:-65,rx:22,rz:15,level:29,depth:4.0},
 {id:'west-lake',name:'松影湖',x:-62,z:-11,rx:21,rz:19,level:17,depth:3.1},
 {id:'main-lake',name:'月牙湖',x:-8,z:1,rx:34,rz:27,level:10,depth:4.7},
 {id:'east-lake',name:'石谷湖',x:59,z:-14,rx:21,rz:19,level:15,depth:3.6},
 {id:'wetland',name:'南泽湿地',x:17,z:59,rx:27,rz:14,level:3.4,depth:.85},
 {id:'forest-pool',name:'林中水潭',x:-58,z:44,rx:9,rz:7,level:7.8,depth:1.45},
 {id:'spring',name:'山泉',x:49,z:-60,rx:5,rz:4,level:29,depth:1.4},
];
const routes=[
 {id:'north',nodes:[[-10,-51,29,2.4],[-6,-44,28.6,2.6],[-13,-39,28.3,2.8],[-14,-35,23,2.8],[-5,-31,22.7,3.2],[-3,-27,16.5,3.1],[-8,-22,10,3.6],[-8,-18,10,3.6]]},
 {id:'west',nodes:[[-43,-9,17,2.8],[-38,-18,16.8,2.6],[-32,-14,10,2.5],[-30,-7,10,3.1],[-26,0,10,3.1]]},
 {id:'spring',nodes:[[49,-58,29,1.5],[55,-52,28.7,1.8],[51,-45,23,2.1],[60,-39,21,2.5],[59,-32,15,3],[59,-26,15,3]]},
 {id:'east',nodes:[[40,-12,15,3],[35,-7,14.6,2.5],[32,1,13.4,2.8],[26,6,10,3.0],[19,6,10,3.0]]},
 {id:'south',nodes:[[-7,24,10,3.8],[-2,31,9.7,3.4],[10,35,7.3,3.4],[12,42,3.4,3.8],[17,50,3.4,4]]},
 {id:'pool',nodes:[[-49,44,7.8,1.6],[-40,50,7.5,1.7],[-29,46,5.4,1.9],[-18,53,3.4,2.4],[-6,58,3.4,2.7]]},
 {id:'estuary',nodes:[[28,67,3.4,3.3],[33,73,2.4,3.8],[35,80,.65,4.5],[39,88,0,5.2],[43,105,0,7]]},
];
// Natural benches, away from the existing watershed. Broad flat cores blend
// into the surrounding hillside; the shoreline and watershed footprint stay intact.
export const platforms=[
 {name:'西南林台',x:-36,z:30,rx:13,rz:9,level:14.3},
 {name:'北岭山台',x:-47,z:-65,rx:10,rz:8,level:33},
 {name:'东岭林台',x:29,z:-41,rx:10,rz:9,level:43},
 {name:'东南湖畔',x:46,z:29,rx:13,rz:9,level:17},
 {name:'西岸河谷',x:-85,z:15,rx:10,rz:9,level:13},
];
const hill=(x,z,cx,cz,wx,wz,h)=>h*Math.exp(-(((x-cx)/wx)**2+((z-cz)/wz)**2));
const catmull=(a,b,c,d,t)=>.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
function makeSegments(){
 const rows=[],falls=[];
 for(const route of routes){
  const nodes=route.nodes;
  let last,flow=0;
  for(let i=0;i<nodes.length-1;i++){
   const a=nodes[Math.max(0,i-1)],b=nodes[i],c=nodes[i+1],d=nodes[Math.min(nodes.length-1,i+2)];
   const drop=b[2]-c[2],steps=Math.max(3,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/1.4));
   const at=t=>({x:catmull(a[0],b[0],c[0],d[0],t),z:catmull(a[1],b[1],c[1],d[1],t)});
   // The shelf at the lip and the plunge pool are part of the same channel,
   // not a detached decorative waterfall. Keep the original banks and endpoints.
   const height=t=>mix(b[2],c[2],drop>=3?smooth(.30,.70,t):t);
   if(drop>=3){const lip=at(.30),foot=at(.70),mid=at(.50);falls.push({id:route.id+'-'+i,...mid,top:b[2],bottom:c[2],width:Math.min(b[3],c[3]),a:lip,b:foot,upstream:at(0),downstream:at(1)});}
   for(let j=0;j<=steps;j++){
    if(i&&j===0)continue;
    const t=j/steps;
    const p={x:catmull(a[0],b[0],c[0],d[0],t),z:catmull(a[1],b[1],c[1],d[1],t),level:height(t),width:mix(b[3],c[3],t)};
    if(last){const len=Math.hypot(p.x-last.x,p.z-last.z);rows.push({id:route.id,a:last,b:p,depth:route.id==='estuary'?1.5:drop>=3?1.05+.48*smooth(.60,.85,j/steps):.73+.32*noise(p.x*.14,p.z*.14,78),flow,len});flow+=len}
    last=p;
   }
  }
 }
 return {rows,falls};
}
const {rows,falls}=makeSegments(),bins=new Map(),binSize=12;
for(const r of rows){
 const pad=Math.max(r.a.width,r.b.width)+10;
 for(let x=Math.floor((Math.min(r.a.x,r.b.x)-pad)/binSize);x<=Math.floor((Math.max(r.a.x,r.b.x)+pad)/binSize);x++)
 for(let z=Math.floor((Math.min(r.a.z,r.b.z)-pad)/binSize);z<=Math.floor((Math.max(r.a.z,r.b.z)+pad)/binSize);z++){
  const k=x+':'+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(r);
 }
}
function lakeInfo(l,x,z){
 const a=Math.atan2((z-l.z)/l.rz,(x-l.x)/l.rx),scale=Math.min(1,l.rx/20),phase=l.x*.07;
 const edge=(Math.hypot((x-l.x)/l.rx,(z-l.z)/l.rz)-1)*Math.min(l.rx,l.rz)-scale*(2.1*Math.sin(3*a+.7+phase)+1.3*Math.cos(2*a+phase)+.8*Math.sin(5*a));
 return {id:l.id,kind:l.id==='wetland'?'wetland':'lake',edge,level:l.level,depth:l.depth,flow:0};
}
function hydrology(x,z){
 let best=null;
 for(const l of lakes){
  if(Math.abs(x-l.x)>l.rx+12||Math.abs(z-l.z)>l.rz+12)continue;
  const v=lakeInfo(l,x,z);if(!best||v.edge<best.edge)best=v;
 }
 // Inside a lake, keep its horizontal surface stable. Rivers meet the same
 // exact level at their inlet/outlet; do not cut across the lake.
 if(best?.edge<-.5)return best;
 for(const r of bins.get(Math.floor(x/binSize)+':'+Math.floor(z/binSize))??[]){
  const dx=r.b.x-r.a.x,dz=r.b.z-r.a.z,t=clamp(((x-r.a.x)*dx+(z-r.a.z)*dz)/(r.len*r.len));
  const edge=Math.hypot(x-r.a.x-t*dx,z-r.a.z-t*dz)-mix(r.a.width,r.b.width,t);
  if(!best||edge<best.edge)best={id:r.id,kind:'river',edge,level:mix(r.a.level,r.b.level,t),depth:r.depth,flow:r.flow+t*r.len};
 }
 return best;
}
export function createOriginalTerrain(seed,edits=[],candidateSegments=islandSize.segments){
 // Alternate resolutions are only for unsaved terrain candidates. The V137
 // lattice and terrain-edit replay must remain exactly as before.
 if(!Number.isInteger(candidateSegments)||candidateSegments<islandSize.segments||candidateSegments>448)throw new RangeError('Invalid terrain grid resolution');
 if(edits.length&&candidateSegments!==islandSize.segments)throw new RangeError('Saved edits require the original terrain grid');
 const extent=islandSize.extent,segments=candidateSegments,step=2*extent/segments,side=segments+1,size=side*side;
 const ys=new Float32Array(size),shores=new Float32Array(size),patches=new Float32Array(size),levels=new Float32Array(size),edges=new Float32Array(size),flows=new Float32Array(size);
 levels.fill(NaN);edges.fill(999);
 const phase=hash(1,9,seed)*.55;
 function raw(x,z){
  const a=Math.atan2(z/.86,x),radius=109+8*Math.sin(3*a+.7+phase)+5*Math.cos(5*a-.2)+4*Math.sin(7*a+phase);
  const shore=radius-Math.hypot(x,z/.86)+3*(noise(x*.055,z*.055,seed+8)-.5);
  const patch=noise(x*.09,z*.09,seed+33),broad=noise(x*.025,z*.025,seed+3);
  const rise=smooth(0,24,shore);
  let y=shore<0?Math.max(-16,.3*shore):.34*shore*(1-.70*rise);
  y+=rise*(3+3*broad+1.9*patch+hill(x,z,-49,-52,25,27,36)+hill(x,z,33,-51,25,28,46)+hill(x,z,77,-35,15,22,24)+hill(x,z,-78,22,19,28,18)+hill(x,z,54,33,25,22,14));
  // broad natural benches and basin rims, continuous rather than stepped mesh
  const plateau=hill(x,z,-33,34,22,16,1);
  y=mix(y,14.3+patch*1.2,plateau*.72*rise);
  // Multiscale ridges and weathered outcrops, with no change to the coastline.
  const ridgeNoise=noise(x*.072,z*.072,seed+207);
  y+=rise*smooth(7,24,y)*(2.4*(ridgeNoise-.5)+.85*(noise(x*.19,z*.19,seed+209)-.5));
  for(const p of platforms){
   const d=Math.hypot((x-p.x)/p.rx,(z-p.z)/p.rz);
   if(d<1.9)y=mix(y,p.level+.6*(patch-.5),1-smooth(.80,1.75,d));
  }
  // Rocky north/east and flatter southern beaches, fixed shoreline position.
  const bluff=smooth(.1,.85,Math.cos(a+.65))*.65+smooth(.25,.9,-Math.sin(a))*.35;
  if(shore>0&&shore<16)y+=Math.min(shore,6)*bluff*(1-smooth(7,16,shore))*.82;
  const water=hydrology(x,z);
  if(water&&water.edge<12&&shore>-3){
   const edge=water.edge,bed=water.level-(water.depth*(1-smooth(-Math.max(2,water.depth*2.5),0,edge))+.12);
   const canyon=water.kind==='river'&&water.level>12?smooth(0,1,Math.max(0,y-water.level)/9):0;
   const bank=water.level+Math.max(0,edge)*(.34+patch*.10+canyon*.44);
   y=mix(edge<0?bed:bank,y,smooth(.0,11.5-canyon*3.4,edge));
   // Tidal channel meets ocean floor at zero.
   if(shore<0&&water.level<=.1)y=Math.min(y,shore*.27);
  }
  return {y,shore,patch,water};
 }
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){
  const k=j*side+i,x=i*step-extent,z=j*step-extent,v=raw(x,z);
  ys[k]=v.y;shores[k]=v.shore;patches[k]=v.patch;
  if(v.water&&v.water.edge<11&&v.shore>-7){levels[k]=v.water.level;edges[k]=v.water.edge;flows[k]=v.water.flow}
 }
 const baseYs=edits.length?applyTerrainEdits(ys,shores,edges,side,step,extent,edits):ys;
 function interp(array,i,j,u,v){
  const k=j*side+i,a=array[k],b=array[k+1],c=array[k+side],d=array[k+side+1];
  return u+v<1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
 }
 function sample(x,z,heights=ys){
  const ix=(x+extent)/step,iz=(z+extent)/step,i=Math.floor(ix),j=Math.floor(iz);
  if(i<0||j<0||i>=segments||j>=segments)return {y:-16,shore:-40,wet:99,patch:.5,ridge:0,slope:0,biome:'ocean',moisture:0};
  const u=ix-i,v=iz-j,k=j*side+i, y=interp(heights,i,j,u,v),shore=interp(shores,i,j,u,v),patch=interp(patches,i,j,u,v);
  const slope=Math.hypot(heights[k+1]-heights[k],heights[k+side]-heights[k])/step; // actual mesh slope, used by walking
  const normalSlope=Math.hypot(heights[j*side+Math.min(i+1,segments)]-heights[j*side+Math.max(0,i-1)],heights[Math.min(j+1,segments)*side+i]-heights[Math.max(0,j-1)*side+i])/(2*step);
  const wet=interp(edges,i,j,u,v),level=interp(levels,i,j,u,v);
  const water=shore>0&&wet<.2&&Number.isFinite(level)&&level-y>.08;
  const moisture=clamp(1-smooth(0,19,wet)*.65+patch*.08);
  const biome=shore<0?'ocean':water?(wet>-3||y<4?'wetland':'lake'):shore<5?'coast':wet<4?'riverbank':y>24||slope>1.05?'mountain':moisture>.74?'wetland':'forest';
  return {y,shore,wet,patch,ridge:clamp(normalSlope/1.5),slope,normalSlope,moisture,biome,waterLevel:water?level:null};
 }
 function waterAt(x,z){const s=sample(x,z);return s.waterLevel===null||s.waterLevel===undefined?null:{level:s.waterLevel,depth:s.waterLevel-s.y,edge:s.wet}}
 function survey(){
  let land=0,wet=0,high=0;const biomes={};
  for(let i=0;i<size;i++){if(shores[i]<=0)continue;land++;if(edges[i]<0&&levels[i]-ys[i]>.08)wet++;high=Math.max(high,ys[i]);}
  for(let z=-extent;z<extent;z+=3)for(let x=-extent;x<extent;x+=3){const s=sample(x,z);if(s.shore>0)biomes[s.biome]=(biomes[s.biome]??0)+1}
  return {waterRatio:wet/land,landArea:land*step*step,waterArea:wet*step*step,maxElevation:high,biomes,lakes:lakes.length,streams:routes.length,waterfalls:falls.length};
 }
 return {...islandSize,segments,experimental:true,platforms,sample,baseSample:(x,z)=>sample(x,z,baseYs),waterAt,hydrology,waterDistance:(x,z)=>Math.min(Math.abs(hydrology(x,z)?.edge??999),Math.abs(sample(x,z).shore)),lakes,falls,routes,grid:{ys,shores,levels,edges,flows,side,step},survey};
}

// Candidate generator is intentionally not selected by production world/state.
// Preserve topology and water levels relative to terrain; maintain the original
// grid vertex budget. Physical actor/furniture dimensions remain unchanged.
export function createScaledTerrainCandidate(seed,scale=islandScaleTarget,tier='overview'){
 const size=islandGridPlan(islandSize,scale,tier),{horizontal:h,vertical:v}=size;
 const source=createOriginalTerrain(seed,[],size.segments);
 const point=p=>({...p,x:p.x*h,z:p.z*h});
 const water=w=>w?{...w,level:w.level*v,depth:w.depth*v,edge:w.edge*h,...(Number.isFinite(w.flow)?{flow:w.flow*h}:{})}:null;
 const sample=(x,z)=>{const s=source.sample(x/h,z/h);return {...s,y:s.y*v,shore:s.shore*h,wet:s.wet*h,slope:s.slope*v/h,normalSlope:(s.normalSlope??s.slope)*v/h,ridge:clamp((s.normalSlope??s.slope)*v/h/1.5),waterLevel:s.waterLevel==null?null:s.waterLevel*v}};
 const grid=source.grid,scaled=(array,factor)=>Float32Array.from(array,n=>n*factor);
 const lakes=source.lakes.map(l=>({...point(l),rx:l.rx*h,rz:l.rz*h,level:l.level*v,depth:l.depth*v}));
 const falls=source.falls.map(f=>({...point(f),top:f.top*v,bottom:f.bottom*v,width:f.width*h,a:point(f.a),b:point(f.b),upstream:point(f.upstream),downstream:point(f.downstream)}));
 const routes=source.routes.map(r=>({...r,nodes:r.nodes.map(([x,z,y,w])=>[x*h,z*h,y*v,w*h])}));
 const platforms=source.platforms.map(p=>({...point(p),rx:p.rx*h,rz:p.rz*h,level:p.level*v}));
 return {...size,experimental:true,platforms,lakes,falls,routes,sample,baseSample:sample,waterAt:(x,z)=>water(source.waterAt(x/h,z/h)),hydrology:(x,z)=>water(source.hydrology(x/h,z/h)),waterDistance:(x,z)=>source.waterDistance(x/h,z/h)*h,grid:{...grid,step:grid.step*h,ys:scaled(grid.ys,v),shores:scaled(grid.shores,h),levels:scaled(grid.levels,v),edges:scaled(grid.edges,h),flows:scaled(grid.flows,h)},survey(){const s=source.survey();return {...s,landArea:s.landArea*h*h,waterArea:s.waterArea*h*h,maxElevation:s.maxElevation*v,...surveyBuildableGround(this)}}};
}
