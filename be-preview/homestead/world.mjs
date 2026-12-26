import {treeLandscapeScale} from './plant-scale.mjs?v=2';
import {habitatWeights,speciesFor} from './temperate.mjs?v=1';
import {ecologyClimate,plantPhenology} from './ecology.mjs?v=4';
import {createOriginalTerrain,createScaledTerrainCandidate} from './original-terrain.mjs?v=4';
import {expandedMap,expandedGridTier} from './island-map-ids.mjs';
import {islandEcologyPolicy,ecologyRegionKeys} from './island-ecology-policy.mjs';
import {clamp,createTerrain,extent,hash,noise,smooth} from './terrain.mjs?v=6';

const cellSize=15;
export function createWorld(state,options={}){
 const {seed}=state;
 // Opt-in diagnostic world only: never reinterpret a saved V137 map.
 if(options.scaledCandidate&&(Object.keys(state.objects??{}).length||state.terrainEdits?.length||state.buildings?.length||state.estates?.length||state.outdoor?.objects?.length||state.outdoor?.animals?.length||state.furniture?.items?.some(row=>row.placement)))throw new Error('Expanded candidate requires an isolated empty island');
 const terrain=state.map===expandedMap?createScaledTerrainCandidate(seed,undefined,expandedGridTier):options.scaledCandidate?createScaledTerrainCandidate(seed,options.scale,options.gridTier):options.experimental||state.map==='original-v137'?createOriginalTerrain(seed,state.terrainEdits??[]):createTerrain(seed);
 const ecologyBudget=islandEcologyPolicy(terrain.horizontal??1);
 const experimental=terrain.experimental===true,mapExtent=terrain.extent??extent;
 const objects=new Map(),chunks=new Map();
 let edits=state.objects??{},cover=new Set(),supplementBlocked=new Set(),ecologyNow=Date.now(),phenologyAt=ecologyNow,climate=experimental?ecologyClimate(seed,ecologyNow):null;
 const regrows=kind=>['grass','fern','moss','flower','mushroom','shrub'].includes(kind);
 function removed(object){const edit=edits[object.id];return edit?.removed===true&&!(regrows(object.kind)&&Number.isFinite(edit.regrowAt)&&edit.regrowAt<=ecologyNow)}
 function isActive(object,includeCovered=false){
  return !!object&&(includeCovered||!cover.has(object.id)&&!supplementBlocked.has(object.id)&&!supplementBlocked.has(object.parent))&&!removed(object)&&(!object.parent||edits[object.parent]?.removed===true);
 }
 function place(placement){
  objects.set(placement.id,placement);
  const cx=Math.floor(placement.x/cellSize),cz=Math.floor(placement.z/cellSize),key=cx+':'+cz;
  if(!chunks.has(key))chunks.set(key,{x:(cx+.5)*cellSize,z:(cz+.5)*cellSize,objects:[]});
  chunks.get(key).objects.push(placement);
 }
 const put=(kind,i,j,x,z,y,variant,scale,angle)=>{
  const id=kind+':'+i+':'+j;
  place({id,kind,x,y,z,variant,scale,angle,...(kind==='tree'&&terrain.horizontal?{landscapeScale:treeLandscapeScale(variant)}:{})});
 };
 const grove=(x,z)=>(
  noise(x*.051,z*.051,seed+3)*.66+noise(x*.15,z*.15,seed+19)*.34+
  .24*Math.exp(-((x+29)**2+(z+18)**2)/800)+.17*Math.exp(-((x-26)**2+(z+19)**2)/520)-
  .15*smooth(10,45,z)
 );
 // Plot size fixes IDs independently of quality, visibility, and save edits.
 function scatter(kind,spacing,salt,visit){
  spacing*=ecologyBudget.spacing(kind);
  const size=Math.ceil((mapExtent-8)/spacing);
  for(let i=-size;i<=size;i++)for(let j=-size;j<=size;j++){
   const random=offset=>hash(i,j,seed+salt+offset);
   const x=(i+.13+.74*random(0))*spacing,z=(j+.13+.74*random(1))*spacing;
   const tile=terrain.baseSample?.(x,z)??terrain.sample(x,z);
   if(tile.shore<-2)continue;
   const density=grove(x,z);
   const placement=visit(tile,density,random,x,z);
   if(placement)put(kind,i,j,x,z,terrain.sample(x,z).y,placement[0],placement[1],random(13)*Math.PI*2);
  }
 }
 scatter('tree',4.8,200,(s,d,r,x,z)=>{
  if(experimental){
   if(s.shore<5||s.wet<1.8||s.waterLevel!==null||s.slope>1.05||r(2)>(s.biome==='mountain'?.66:s.biome==='riverbank'?.73:.92))return;
   return [s.biome==='mountain'?2:s.wet<5?3:Math.floor(r(7)*3),.64+r(3)*.8];
  }
  if(s.shore<7||s.wet<2||r(2)>.58+.42*smooth(.18,.72,d))return;
  const kind=s.wet<5&&r(7)<.65?3:Math.floor(r(7)*3);
  return [kind,.72+r(3)*.72];
 });
 const treeBins=new Map();
 for(const chunk of chunks.values()){
  const key=Math.round(chunk.x/cellSize-.5)+':'+Math.round(chunk.z/cellSize-.5);
  treeBins.set(key,chunk.objects.slice());
 }
 function shade(x,z,live=false){
  const i=Math.floor(x/cellSize),j=Math.floor(z/cellSize);
  let result=0;
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   for(const tree of treeBins.get(a+':'+b)??[]){
    if(live&&!isActive(tree))continue;
    const reach=tree.scale*3.9*(tree.landscapeScale??1);
    const d=((tree.x+.6-x)**2+(tree.z+.8-z)**2)/(reach*reach);
    result=Math.max(result,1-clamp(d));
   }
  }
  return result;
 }
 scatter('grass',experimental?.86:.58,300,(s,d,r,x,z)=>{
  if(experimental){if(s.shore<2||s.slope>1.05)return;if(s.waterLevel!==null){if(s.biome!=='wetland'||s.waterLevel-s.y>.36||r(2)>.35)return;return [2,1.05+r(6)*.9]}if(r(2)<(s.biome==='mountain'?.43:.09)+.20*shade(x,z))return;return [Math.floor(r(5)*6),.62+r(6)*.96]}
  if(s.shore<4.9||s.wet<.33||r(2)<.08+.25*shade(x,z))return;
  return [Math.floor(r(5)*6),.62+r(6)*.91];
 });
 scatter('fern',2.2,400,(s,d,r,x,z)=>{
  if(experimental){if(s.shore<4||s.waterLevel!==null||s.slope>.9||r(2)>.12+.38*shade(x,z)+.22*(s.wet<4))return;return [Math.floor(r(4)*3),.68+r(5)*.86]}
  if(s.shore<7||s.wet<.35||r(2)>.09+.39*shade(x,z)+.12*(s.wet<2.8))return;
  return [Math.floor(r(4)*3),.68+r(5)*.86];
 });
 scatter('shrub',3.6,500,(s,d,r,x,z)=>{
  if(experimental){if(s.shore<4||s.waterLevel!==null||s.slope>1.05||r(2)>.18+.44*shade(x,z))return;return [Math.floor(r(4)*4),.58+r(5)*.98]}
  if(s.shore<5.5||s.wet<.75||r(2)>.15+.49*shade(x,z))return;
  return [Math.floor(r(4)*4),.58+r(5)*.98];
 });
 scatter('flower',1.23,600,(s,d,r,x,z)=>{
  const patch=noise(x*.195,z*.195,seed+115);
  if(experimental){if(s.shore<3||s.waterLevel!==null||s.slope>1||shade(x,z)>.75||patch<(s.biome==='riverbank'?.40:.58)||r(2)>.86)return;return [Math.floor(r(4)*4),.58+r(5)*.72]}
  if(s.shore<6||s.wet<.55||shade(x,z)>.55||patch<.59||r(2)>.86)return;
  return [Math.floor(noise(x*.10,z*.10,seed+116)*4),.58+r(5)*.72];
 });
 scatter('stone',3.45,700,(s,d,r)=>{
  if(experimental){if(s.shore<-1||s.waterLevel!==null||r(2)>(s.biome==='mountain'||s.biome==='coast'?.47:.13))return;return [Math.floor(r(3)*4),.55+r(5)*(s.biome==='mountain'?2.3:1.38)]}
  if(s.shore<-2||s.wet<-.45||r(2)>(s.shore<6?.48:.16))return;
  return [Math.floor(r(3)*4),.55+r(5)*(s.shore<6?2.3:1.38)];
 });
 scatter('moss',2.65,800,(s,d,r,x,z)=>{
  if(experimental){if(s.shore<3||s.waterLevel!==null||r(2)>.10+.38*shade(x,z)+.23*(s.wet<5))return;return [Math.floor(r(3)*3),.45+r(5)*.74]}
  if(s.shore<5||s.wet<-.08||r(2)>.08+.45*shade(x,z))return;
  return [Math.floor(r(3)*3),.45+r(5)*.74];
 });
 scatter('log',6.4,900,(s,d,r,x,z)=>{
  if(experimental){if(s.shore<2||s.waterLevel!==null||s.slope>.75||r(2)>(s.biome==='coast'?.36:.05+.18*shade(x,z)))return;return [Math.floor(r(3)*2),.70+r(5)*.78]}
  if(s.shore<8||s.wet<2.6||r(2)>.045+.15*shade(x,z))return;
  return [Math.floor(r(3)*2),.70+r(5)*.78];
 });
 scatter('mushroom',1.75,1000,(s,d,r,x,z)=>{
  if(experimental){if(s.shore<4||s.waterLevel!==null||s.moisture<.55||shade(x,z)<.35||noise(x*.29,z*.29,seed+604)<.57||r(2)>.62)return;return [Math.floor(r(3)*3),.55+r(5)*.78]}
  if(s.shore<8||s.wet<.4||shade(x,z)<.42||noise(x*.29,z*.29,seed+604)<.64||r(2)>.55)return;
  return [Math.floor(r(3)*3),.55+r(5)*.78];
 });
 function blocksWalking(x,z){
  const i=Math.floor(x/cellSize),j=Math.floor(z/cellSize);
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   for(const tree of treeBins.get(a+':'+b)??[]){
    if(isActive(tree)&&(x-tree.x)**2+(z-tree.z)**2<(.38*tree.scale*(tree.landscapeScale??1)+.30)**2)return true;
   }
  }
  return false;
 }
 function obstructsView(x,z){
  const i=Math.floor(x/cellSize),j=Math.floor(z/cellSize);
  const footprints={tree:1,shrub:1.05,stone:.92,log:1.15};
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   for(const object of chunks.get(a+':'+b)?.objects??[]){
    const radius=footprints[object.kind];
    if(radius&&isActive(object)&&(x-object.x)**2+(z-object.z)**2<(object.scale*radius*(object.kind==='tree'?(object.landscapeScale??1):1)+.37)**2)return true;
   }
  }
  return false;
 }
 function nearby(x,z,radius,kind,includeCovered=false,includeRemoved=false){
  const results=[];
  for(let i=Math.floor((x-radius)/cellSize);i<=Math.floor((x+radius)/cellSize);i++){
   for(let j=Math.floor((z-radius)/cellSize);j<=Math.floor((z+radius)/cellSize);j++){
    for(const object of chunks.get(i+':'+j)?.objects??[]){
     if((!kind||kind===object.kind)&&(includeRemoved||isActive(object,includeCovered))&&Math.hypot(x-object.x,z-object.z)<=radius)results.push(object);
    }
   }
  }
  return results;
 }
 // Deterministic drops use stable IDs and reserve an unobstructed direction when possible.
 for(const trees of treeBins.values())for(const tree of trees){
  const length=4.35*tree.scale;
  let angle=tree.angle,best=Infinity;
  const i=Math.floor(tree.x/cellSize),j=Math.floor(tree.z/cellSize);
  const neighbors=[];
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   neighbors.push(...(treeBins.get(a+':'+b)??[]).filter(other=>other!==tree));
  }
  for(let step=0;step<12;step++){
   const tryAngle=tree.angle+step*Math.PI/6;
   const dx=Math.cos(tryAngle),dz=Math.sin(tryAngle);
   const end=terrain.sample(tree.x+length*dx,tree.z+length*dz);
   let score=Math.abs(end.y-tree.y)*.7+(end.shore<2||end.wet<0?30:0)+step*.007;
   for(const other of neighbors){
    const ox=other.x-tree.x,oz=other.z-tree.z;
    const along=ox*dx+oz*dz,cross=Math.abs(oz*dx-ox*dz);
    if(along>.5&&along<length+1&&cross<.80+other.scale*.35)score+=8;
   }
   if(score<best){angle=tryAngle;best=score}
  }
  const dx=Math.cos(angle),dz=Math.sin(angle);
  const x=tree.x+.62*tree.scale*dx,z=tree.z+.62*tree.scale*dz;
  place({...tree,id:'stump:'+tree.id,kind:'stump',parent:tree.id});
  place({...tree,id:'fallen:'+tree.id,kind:'fallen',parent:tree.id,x,z,y:terrain.sample(x,z).y,angle,length});
 }
 // Incremental patch: old object IDs, positions, drop locations and terrain are untouched.
 // A cleared legacy plot protects new ecology even if it has no structure yet.
 if(experimental){
  const removedBins=new Map();
  for(const [id,e] of Object.entries(edits)){const o=objects.get(id);if(!o||!e?.removed||Number.isFinite(e.regrowAt))continue;const k=Math.floor(o.x/5)+':'+Math.floor(o.z/5);if(!removedBins.has(k))removedBins.set(k,[]);removedBins.get(k).push(o)}
  const protectedAt=(x,z,r)=>{for(let i=Math.floor((x-r)/5);i<=Math.floor((x+r)/5);i++)for(let j=Math.floor((z-r)/5);j<=Math.floor((z+r)/5);j++)if((removedBins.get(i+':'+j)??[]).some(o=>Math.hypot(o.x-x,o.z-z)<r))return true;return false};
  for(const o of objects.values())if(!o.parent)o.species=speciesFor(o,hash(Math.round(o.x*17),Math.round(o.z*17),seed+771));
  const supplement=(kind,spacing,salt,placeAt)=>{
   spacing*=ecologyBudget.spacing(kind);
   const count=Math.ceil(mapExtent/spacing);
   for(let i=-count;i<=count;i++)for(let j=-count;j<=count;j++){
    const r=n=>hash(i,j,seed+salt+n),x=(i+.16+r(0)*.68)*spacing,z=(j+.16+r(1)*.68)*spacing,t=terrain.baseSample(x,z);
    if(t.waterLevel!==null||t.shore<3||t.slope>(kind==='moss'?1.85:kind==='shrub'?1.38:1.25))continue;
    const h=habitatWeights(t,shade(x,z)),data=placeAt(t,h,r,x,z);if(!data)continue;
    const id=kind+':temperate:'+i+':'+j, o={id,kind,x,z,y:terrain.sample(x,z).y,variant:data[0],scale:data[1],angle:r(9)*Math.PI*2};
    o.species=speciesFor(o,r(7));if(kind==='tree'&&terrain.horizontal)o.landscapeScale=treeLandscapeScale(o.variant);place(o);if(protectedAt(x,z,kind==='tree'?3.4:1.65))supplementBlocked.add(id);
    if(kind==='tree'){
     const bin=Math.floor(x/cellSize)+':'+Math.floor(z/cellSize);if(!treeBins.has(bin))treeBins.set(bin,[]);treeBins.get(bin).push(o);
     const dx=Math.cos(o.angle),dz=Math.sin(o.angle),a=x+.62*o.scale*dx,b=z+.62*o.scale*dz;
     place({...o,id:'stump:'+id,kind:'stump',parent:id});
     place({...o,id:'fallen:'+id,kind:'fallen',parent:id,x:a,z:b,y:terrain.sample(a,b).y,length:4.35*o.scale});
    }
   }
  };
  // Only sparse sunny slopes and ridge gaps get new trees; no new canopy in already dense forests.
  supplement('tree',3.65,2100,(t,h,r,x,z)=>h.mountain>.18&&t.slope<=1.05&&t.wet>2&&r(2)<.95*h.mountain&&nearby(x,z,2.5,'tree',true,true).length===0?[r(6)<.57?2:r(6)<.82?4:5,.56+r(3)*.48]:null);
  supplement('fern',3.05,2200,(t,h,r)=>t.slope<1.05&&r(2)<.31*h.understory+.18*h.river+.18*h.mountain?[Math.floor(r(4)*3),.6+r(5)*.60]:null);
  supplement('moss',3.4,2250,(t,h,r)=>r(2)<.42*h.mountain+.18*h.understory+.12*h.river?[Math.floor(r(4)*3),.72+r(5)*.64]:null);
  supplement('shrub',5.8,2300,(t,h,r,x,z)=>t.slope<1.28&&r(2)<.48*h.mountain+.18*h.understory&&nearby(x,z,1.8,'shrub',true,true).length===0?[Math.floor(r(4)*4),.6+r(5)*.68]:null);
 }
 function surveyFootprint(x,z,width,depth){
  if(![x,z,width,depth].every(Number.isFinite)||width<=0||depth<=0||width>2*mapExtent||depth>2*mapExtent)throw new Error('无效的用地范围');
  let dry=true,minHeight=Infinity,maxHeight=-Infinity;
  const nx=Math.ceil(width),nz=Math.ceil(depth);
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
   const s=terrain.sample(x+(i/nx-.5)*width,z+(j/nz-.5)*depth);
   minHeight=Math.min(minHeight,s.y);maxHeight=Math.max(maxHeight,s.y);
   dry&&=s.shore>1&&s.wet>.3;
  }
  const occupied=nearby(x,z,Math.hypot(width,depth)/2+.8).filter(o=>Math.abs(o.x-x)<=width/2+.5&&Math.abs(o.z-z)<=depth/2+.5);
  return {dry,minHeight,maxHeight,occupied:occupied.map(o=>o.id)};
 }
 return {seed,terrain,objects,chunks,ecologyBudget,regionsNear(x,z,radius){return ecologyRegionKeys(x,z,radius,cellSize).map(key=>chunks.get(key)).filter(Boolean)},shade,liveShade:(x,z)=>shade(x,z,true),habitat:(x,z)=>habitatWeights(terrain.sample(x,z),shade(x,z)),climate:()=>climate??ecologyClimate(seed),isCovered:id=>cover.has(id)||supplementBlocked.has(id),plantGrowth(id,visualClimate){const start=edits[id]?.plantedAt;return Number.isFinite(start)?clamp(.18+.82*(ecologyNow-start)/(21*86400000),.18,1):experimental?plantPhenology(seed,objects.get(id),phenologyAt,visualClimate??climate).scale:1},blocksWalking,obstructsView,nearby,surveyFootprint,isActive,setEdits(value){edits=value},
  phenology(now=phenologyAt){if(!experimental)return null;const counts={},c=ecologyClimate(seed,now);for(const o of objects.values())if(!o.parent&&isActive(o)){const p=plantPhenology(seed,o,now,c);counts[p.stage]=(counts[p.stage]??0)+1}return counts},
  regrowth(now=Date.now()){const old=ecologyNow;ecologyNow=Math.max(old,now);const changed=Object.entries(edits).filter(([id,e])=>!cover.has(id)&&(regrows(objects.get(id)?.kind)&&e.removed&&Number.isFinite(e.regrowAt)&&e.regrowAt>old&&e.regrowAt<=ecologyNow||!e.removed&&Number.isFinite(e.plantedAt)&&ecologyNow-e.plantedAt<21*86400000)).map(([id])=>id);
   if(experimental&&now-phenologyAt>=600000){const nextClimate=ecologyClimate(seed,now);for(const o of objects.values())if(!o.parent&&['tree','flower','mushroom','shrub','fern'].includes(o.kind)&&isActive(o)&&plantPhenology(seed,o,phenologyAt,climate).scale!==plantPhenology(seed,o,now,nextClimate).scale)changed.push(o.id);phenologyAt=now;climate=nextClimate}
   return changed},
  setCover(next){
   const changed=new Set([...cover].filter(id=>!next.has(id)));
   for(const id of next)if(!cover.has(id))changed.add(id);
   cover=next;return changed;
  }};

}
