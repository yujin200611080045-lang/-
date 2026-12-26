import {poolBlocks,jiangnanGardenPool} from './villa-fixed-infrastructure.mjs?v=4';
import {basementGuards,courtRailHeight,glassCourtCell} from './basement-guards.mjs?v=2';
import {cellSize,cellKey,cellPoint,cellEdges,edgePoint,edgeCells,floorSlab,openingDimensions} from './build-plan.mjs?v=21';
import {localPoint,poseAngle,worldPoint} from './build-transform.mjs?v=1';

import {axisAt,axisIndex,bay,pointAt,cellAt,rectAt,edgeAt,stairAt} from './build-metric.mjs?v=2';
export function roofRectangles(entries){
 const remaining=new Map(entries),rects=[];
 const code=roof=>[roof.type,roof.material,roof.color,roof.pitch].join('|');
 function matches(x,z,spec){
  const point=remaining.get(cellKey(x,z));
  return point&&code(point)===code(spec);
 }
 for(const [key,spec] of entries){
  if(!remaining.has(key))continue;
  const [x,z]=cellPoint(key);
  let w=1,d=1;
  while(matches(x+w,z,spec))w++;
  while(Array.from({length:w},(_,i)=>matches(x+i,z+d,spec)).every(Boolean))d++;
  for(let i=0;i<w;i++)for(let j=0;j<d;j++)remaining.delete(cellKey(x+i,z+j));
  rects.push({x,z,w,d,spec});
 }
 return rects;
}
// Use a deliberate rectangle order for the grand court: main ridge first, then
// the two wing roofs. A small stair corner receives a flush connector cap.
export function grandCourtRoofRectangles(slot){
 if(!slot.level.id.startsWith('jiangnan-grand-court-floor-'))return roofRectangles(slot.roof);
 const remaining=new Map(slot.roof),out=[];
 const upper=slot.level.id.endsWith('-1');
 const take=(x,z,w,d,override={})=>{
  const keys=Array.from({length:d},(_,j)=>Array.from({length:w},(_,i)=>cellKey(x+i,z+j))).flat();
  if(!keys.every(k=>remaining.has(k)))return;
  const spec={...remaining.get(keys[0]),...override};
  for(const k of keys)remaining.delete(k);
  out.push({x,z,w,d,spec});
 };
 // The upper footprint has a single omitted stair corner at 12,0.
 // Cover the entire main body in one gable; the short rear recess shares
 // that roof's slope, without adding a perpendicular ridge.
 // Replanned upper floor is set back one bay from the courtyard and two
 // bays from either side. Separate the main roof from the two lower ridges.
 if(upper&&!Object.hasOwn(slot.level.cells,'0,0')){
  take(5,0,6,5,{pitch:20});
  take(2,0,3,5,{pitch:16});
  take(11,0,2,5,{pitch:16});
 }else if(!upper&&remaining.has('0,0')){
  take(0,0,2,6,{pitch:18});
  take(13,0,2,6,{pitch:18});
  take(0,6,4,6,{pitch:18});
  take(11,6,4,6,{pitch:18});
  take(2,5,11,1,{type:'flat',pitch:10});
 }else if(upper){
  take(0,0,12,6);
  take(12,1,3,5,{type:'flat',pitch:10});
  take(13,0,2,1,{type:'flat',pitch:10});
 }else{
  take(0,6,4,6);
  take(11,6,4,6);
  take(12,0,1,1,{type:'flat',pitch:10});
 }
 return [...out,...roofRectangles(remaining)];
}
export const halfCell=cellSize/2;
export const wallDepth=.132;
export const doorSpan=1.28;
export const frameInset=.065;
export const treadWidth=1.4;
export const entryDepth=.90;
export const entryWidth=1.4;
export const entrySteps=6;
export const entryTread=entryDepth/entrySteps;
export const doorKey=(level,edge)=>level.id+'/'+edge;
export const doorTop=height=>Math.min(2.25,height-.18);
export const canClearPlant=object=>['grass','fern','moss','flower','mushroom'].includes(object.kind)
 ||object.kind==='shrub'&&object.scale<.9;
export const plantFootprint={
 grass:[.69,1],fern:[1.44,.70],moss:[1,.25],flower:[.64,.75],mushroom:[.59,.64],
 shrub:[1.38,1.6],tree:[3.9,10.5],stone:[1.43,1.4],stump:[.84,.70],log:[1.75,.80],fallen:[4.8,2.3],
};
export function edgeCenter(edge,metric){const p=edgeAt(metric,edge);return [p.x,p.z]}
export function doorOutward(level,edge){
 const [axis]=edgePoint(edge);
 const present=edgeCells(edge).map(key=>Object.hasOwn(level.cells,key));
 if(present[0]===present[1])return null;
 const sign=present[0]?1:-1;
 return axis==='h'?[0,sign]:[sign,0];
}
const entryCache=new WeakMap();
export function entryStepsOf(level,walls,metric){
 const known=entryCache.get(walls);
 if(known)return known;
 const entries=[];
 for(const [edge,wall] of walls){
  if(wall.type!=='door')continue;
  const outward=doorOutward(level,edge);
  if(outward)entries.push({edge,outward,center:edgeCenter(edge,metric)});
 }
 entryCache.set(walls,entries);
 return entries;
}
function rectangle(x,z,hw,hd,bottom,top){
 return {x,z,hw,hd,bottom,top};
}
export function localVolumes(description,pose,terrain){
 const boxes=[];
 for(const [index,{level,y,walls,holes,rails,metric}] of description.levels.entries()){
  for(const key of Object.keys(level.cells)){
   const [i,j]=cellPoint(key),{x,z,w,d}=rectAt(metric,i,j);
   if(!holes.has(key))boxes.push(rectangle(x,z,w/2+.012,d/2+.012,index&&!(index===description.grade&&description.grade===1&&!Object.hasOwn(description.levels[0].level.cells,key))?y-.12:-Infinity,index===0&&description.grade===1?Math.max(0,y+level.height):y+level.height));
  }
  for(const key of Object.keys(level.columns)){
   const [i,j]=cellPoint(key);
   boxes.push(rectangle(...pointAt(metric,i+.5,j+.5),.255,.255,index?y:-Infinity,y+level.height));
  }
  for(const edge of new Set([...walls.keys(),...rails])){
   const {x,z,h,length}=edgeAt(metric,edge);
   boxes.push(rectangle(x,z,h?length/2+.02:.105,h?.105:length/2+.02,index?y:-Infinity,y+level.height));
  }
  if(index===(description.grade??0))for(const {center:[x,z],outward:[dx,dz]} of entryStepsOf(level,walls,metric)){
   const depth=pose&&terrain?entryProfile(terrain,pose,x,z,dx,dz).depth:entryDepth;
   boxes.push(rectangle(x+dx*depth/2,z+dz*depth/2,dx?depth/2:entryWidth/2,dz?depth/2:entryWidth/2,-Infinity,.01));
  }
 }
 return boxes;
}
export function siteVolumes(description,pose,boxes=localVolumes(description)){
 const angle=poseAngle(pose);
 return boxes.map(box=>{
  const [x,z]=worldPoint(pose,box.x,box.z);
  return {...box,x,z,angle,bottom:box.bottom+(pose.y??0),top:box.top+(pose.y??0)};
 });
}
export function objectIntersects(box,object){
 const [radius,height]=plantFootprint[object.kind]??[0,0];
 if(!radius)return false;
 const scale=(object.scale??1)*(object.kind==='tree'?(object.landscapeScale??1):1);
 if(Number.isFinite(object.y)&&(object.y+height*scale<box.bottom||object.y>box.top+.2))return false;
 const [x,z]=localPoint(box,object.x,object.z);
 // Trunks and crowns are considered when they touch a wall or floor. Long fallen logs
 // use samples down the trunk so their far tip cannot be built through.
 const count=object.kind==='fallen'||object.kind==='log'?Math.ceil((object.length??2)*2):0;
 const step=object.length??(object.kind==='fallen'?4.3*scale:1.8*scale);
 const a=(object.angle??0)+box.angle;
 for(let i=0;i<=count;i++){
  const distance=count?step*i/count:0;
  const px=x+Math.cos(a)*distance,pz=z+Math.sin(a)*distance;
  const r=count?.53*scale:radius*scale;
  if(Math.hypot(Math.max(0,Math.abs(px)-box.hw),Math.max(0,Math.abs(pz)-box.hd))<=r)return true;
 }
 return false;
}
export function intersectVolumes(a,b){
 if(a.bottom>=b.top||b.bottom>=a.top)return false;
 for(const angle of [a.angle,b.angle]){
  const origin={x:a.x,z:a.z,angle};
  const [dx,dz]=localPoint(origin,b.x,b.z);
  const reach=(shape,across)=>{
   const difference=shape.angle-angle,c=Math.abs(Math.cos(difference)),s=Math.abs(Math.sin(difference));
   return across?shape.hw*s+shape.hd*c:shape.hw*c+shape.hd*s;
  };
  if(Math.abs(dx)>=reach(a,false)+reach(b,false)-.005||Math.abs(dz)>=reach(a,true)+reach(b,true)-.005)return false;
 }
 return true;
}
export function objectsInVolumes(world,boxes,{covered=false}={}){
 const found=new Map();
 for(const box of boxes){
  // Tree crowns extend several metres past their trunk.
  for(const object of world.nearby(box.x,box.z,Math.hypot(box.hw,box.hd)+10,undefined,covered,covered)){
   if(!found.has(object.id)&&objectIntersects(box,object))found.set(object.id,object);
  }
 }
 return [...found.values()];
}
export function houseBounds(description){
 const points=[...description.occupied].map(cellPoint);
 if(!points.length)return {center:[0,0],radius:1};
 const ranges=[0,1].map(axis=>{
  const values=points.map(point=>point[axis]);
  return [Math.min(...values),Math.max(...values)+1];
 });
 const metric=description.metric,world=ranges.map(([lo,hi],i)=>[axisAt(metric,i?'z':'x',lo),axisAt(metric,i?'z':'x',hi)]);return {center:world.map(([lo,hi])=>(lo+hi)/2),radius:Math.hypot(...world.map(([lo,hi])=>(hi-lo)/2))};
}
export const houseCenter=description=>houseBounds(description).center;


function hingePosition(edge,span=doorSpan,metric){
 const [x,z]=edgeCenter(edge,metric);
 const along=edge.startsWith('h:');
 return [x-(along?span/2-.052:0),z-(along?0:span/2-.052)];
}
export function doorHinge(edge,height,wall={},metric){
 const size=openingDimensions({...wall,type:'door'},height,edgeAt(metric,edge).length),[x,z]=hingePosition(edge,size.width,metric),horizontal=edge.startsWith('h:');
 const reverse=wall.hinge==='right',span=size.width-.104;
 return {x:x+(reverse&&horizontal?span:0),z:z+(reverse&&!horizontal?span:0),base:(horizontal?0:-Math.PI/2)+(reverse?Math.PI:0),span,height:size.top-.066};
}
// The inner garden portal is an open arch; the outer wooden gate remains operable.
export function grandCourtLandscape(description){
 const l=description.levels[0]?.level;
 if(l?.id!=='jiangnan-grand-court-floor-0'||!['8,7','9,7','8,8','9,8'].every(k=>l.decks[k]==='terrace'))return null;
 const [x,z]=pointAt(description.metric,9,8);
 return {x,z,rx:1.72,rz:1.38};
}
export const grandCourtFront=(level,edge)=>level.id==='jiangnan-grand-court-floor-0'&&/^h:(4|5|6|7|8|9|10),12$/.test(edge);
export const modernGardenWallHeight=(slot,edge,wall)=>wall?.type==='wall'&&((slot.level.id==='jiangnan-courtyard-floor-0'&&slot.level.height===4.2&&/^h:[3467],8$/.test(edge))||grandCourtFront(slot.level,edge)||slot.level.id==='jiangnan-grand-court-floor-0'&&/^v:10,1[01]$/.test(edge))?1.55:slot.level.height;
export function jiangnanTeaPavilion(description){
 const level=description.levels[0]?.level;
 if(level?.id==='jiangnan-grand-court-floor-0'){
  const p=jiangnanGardenPool(description);if(!p?.deck)return null;
  const x0=p.deck.x0+.25,x1=p.deck.x1-.25,z0=p.deck.z0+.25,z1=p.deck.z1-.25;
  return {x0,z0,x1,z1,height:2.8,posts:[[x0+.12,z0+.12],[x1-.12,z0+.12],[x0+.12,z1-.12],[x1-.12,z1-.12]]};
 }
 if(level?.id!=='jiangnan-courtyard-floor-0'||level.height!==4.2||description.levels.length!==2)return null;
 if(!['3,6','4,6','3,7','4,7'].every(k=>level.decks[k]==='terrace'))return null;
 const [x0,z0]=pointAt(description.metric,3.10,6.10),[x1,z1]=pointAt(description.metric,4.90,7.90);
 return {x0,z0,x1,z1,height:2.8,posts:[[x0+.12,z0+.12],[x1-.12,z0+.12],[x0+.12,z1-.12],[x1-.12,z1-.12]]};
}
export const grandMoonPortal=(level,edge,wall)=>level.id==='jiangnan-grand-court-floor-0'&&edge==='h:10,10'&&wall?.type==='door';
export const modernMoonPortal=(level,edge,wall)=>grandMoonPortal(level,edge,wall)||level.id==='jiangnan-courtyard-floor-0'&&level.height===4.2&&edge==='h:7,8'&&wall?.type==='door';
// A walkable moon gate has a flat threshold, with the lower arc clipped at the jambs.
export const moonPortalHalfWidth=(height,grand=false)=>Math.sqrt(Math.max(0,(grand?.93:.72)**2-((grand?Math.max(.72,height):height)-(grand?1.25:1.12))**2));
export const jiangnanPortal=(level,edge,wall)=>level.id.startsWith('jiangnan-courtyard-floor-')&&edge==='h:4,3'&&wall?.type==='door'&&wall.width===1.35&&wall.openingHeight===2.5;
export function gardenArchHalfWidth(opening,height){
 const spring=opening.top-opening.width/2;
 if(height<=spring)return opening.width/2;
 const t=Math.min(1,Math.max(0,(height-spring)/(opening.top-spring)));
 const band=Math.ceil(t*12)/12;
 return opening.width/2*Math.sqrt(Math.max(0,1-band*band));
}
// Gate leaves swing inward together around their respective jambs.
export function blocksGrandCourtGate(edge,height,angle,x,z,radius,wall={},metric){
 const hinge=doorHinge(edge,height,wall,metric),half=hinge.span/2,a=Math.abs(angle);
 const [u,v]=localPoint({...hinge,angle:hinge.base},x,z);
 const c=Math.cos(a),s=Math.sin(a);
 // The right leaf uses a mirrored local frame.
 for(const d of [u,hinge.span-u]){
  const along=d*c-v*s,across=d*s+v*c;
  if(along>-radius&&along<half+radius&&Math.abs(across)<radius+.055)return true;
 }
 return false;
}
export function blocksDoor(edge,height,angle,x,z,radius,wall={},metric){
 const hinge=doorHinge(edge,height,wall,metric);
 const sliding=wall.mode==='slide';
 const [u,rawAcross]=localPoint({...hinge,angle:hinge.base+(sliding?0:angle)},x,z);
 const across=rawAcross-(sliding?.105:0);
 const along=u-hinge.span*(sliding?Math.min(1,Math.abs(angle)/Math.PI*2):0);
 return along>-radius&&along<hinge.span+radius&&Math.abs(across)<radius+.027;
}
export const doorOpenAngle=-Math.PI/2;
export const doorTarget=wall=>(wall?.swing==='reverse'?1:-1)*(wall?.mode!=='slide'&&wall?.opening===180?Math.PI:Math.PI/2);
export function stairSurface(slot,stair,x,z){
 const {x:sx,z:sz,run}=stairAt(slot.metric,stair);
 const dx=x-sx,dz=z-sz,along=dx*stair.dx+dz*stair.dz,across=Math.abs(dx*stair.dz-dz*stair.dx);
 if(along<0||along>=run||across>treadWidth/2)return null;
 return slot.y+(slot.level.height+floorSlab)*Math.min(1,along/run);
}
export function entryProfile(terrain,pose,x,z,dx,dz,gradedElevation){
 let depth=entryDepth,height=pose.y??0;
 if(terrain.experimental&&pose.foundation==='stilts'){
  // An elevated cabin must have at least one real, dry stair landing,
  // not a stair that ends below a lake. bounded search along the door axis.
  for(let d=entryDepth;d<=12;d+=.30){
   const [wx,wz]=worldPoint(pose,x+dx*d,z+dz*d),s=terrain.sample(wx,wz);
   if(s.shore<.5||s.waterLevel!==null||s.slope>.75||s.y>pose.y+.04)continue;
   const steps=Math.max(entrySteps,Math.ceil(Math.max(0,pose.y-s.y)/.18));
   if(d/steps<.24)continue;
   let clear=true;
   for(let r=.22;r<d;r+=.22){
    const [px,pz]=worldPoint(pose,x+dx*r,z+dz*r),a=terrain.sample(px,pz),w=terrain.waterAt(px,pz),level=pose.y+(s.y-pose.y)*r/d;
    if(a.y>level+.10||w&&(w.depth>2.4||terrain.hydrology(px,pz)?.kind==='river'||level<w.level+.10)){clear=false;break}
   }
   if(!clear)continue;
   return {depth:d,height:s.y,steps,tread:d/steps,valid:true};
  }
  return {depth:entryDepth,height:pose.y-.25,steps:entrySteps,tread:entryTread,valid:false};
 }
 for(let i=0;i<5;i++){
  const [wx,wz]=worldPoint(pose,x+dx*depth,z+dz*depth);
  const raw=terrain.sample(wx,wz).y;height=gradedElevation?.(wx,wz,raw)??raw;
  const required=Math.max(entryDepth,Math.ceil(Math.max(0,pose.y-height)/.18)*.26);
  if(required<=depth+.001)break;
  if(i<4)depth=required;
 }
 const steps=Math.max(entrySteps,Math.ceil(Math.max(0,pose.y-height)/.18));
 return {depth,height,steps,tread:depth/steps};
}
const boundsCache=new WeakMap();
export function nearStructure(description,x,z,padding=0){
 let bounds=boundsCache.get(description);
 if(!bounds){bounds=houseBounds(description);boundsCache.set(description,bounds)}
 return Math.hypot(x-bounds.center[0],z-bounds.center[1])<=bounds.radius+padding;
}
export function surfaceCandidates(description,pose,terrain,px,pz,withModes=false,gradedElevation){
 const [x,z]=localPoint(pose,px,pz);
 if(!nearStructure(description,x,z,32))return [];
 const raw=terrain.sample(px,pz).y,natural=gradedElevation?.(px,pz,raw)??raw;
 const key=cellAt(description.metric,x,z);
 const candidates=[];
 for(const slot of description.levels){
  if(Object.hasOwn(slot.level.cells,key)&&!slot.holes.has(key))candidates.push({feet:pose.y+slot.y,mode:'inside'});
  for(const stair of slot.walks){
   const value=stairSurface(slot,stair,x,z);
   if(value!==null)candidates.push({feet:pose.y+value,mode:'stairs'});
  }
 }
 const first=description.levels[description.grade??0];
 // Exposed flat B1 roofs are visible grade-level paving, not an invisible pit.
 if(description.grade===1&&pose.foundation!=='stilts'&&!Object.hasOwn(first.level.cells,key)&&(description.levels[0].roof.get(key)?.type==='flat'||glassCourtCell(description,key))){
  candidates.push({feet:pose.y,mode:'outside'});
 }
 for(const {center:[cx,cz],outward:[dx,dz]} of entryStepsOf(first.level,first.walls,description.metric)){
  const lx=x-cx,lz=z-cz,along=lx*dx+lz*dz;
  if(along<0||Math.abs(lx*dz-lz*dx)>=entryWidth/2)continue;
  const {depth,height,steps,tread}=entryProfile(terrain,pose,cx,cz,dx,dz,gradedElevation);
  if(along>=depth)continue;
  const progress=along/depth;
  // A basement roof or landing already at grade must not inherit the raw terrain slope.
  const paved=description.grade===1&&pose.foundation!=='stilts'&&(Object.hasOwn(first.level.cells,key)&&!first.holes.has(key)||description.levels[0].roof.get(key)?.type==='flat'||glassCourtCell(description,key));
  if(!paved)candidates.push({feet:pose.y+(height-pose.y)*progress,mode:'stairs'});
 }
 // Outside the footprint, keep the last portion of a real entrance ramp flush with the sill.
 const excavated=description.grade===1&&pose.foundation!=='stilts'&&Object.hasOwn(description.levels[0].level.cells,key);
 const available=candidates.filter(({feet})=>feet>=natural-.015||excavated&&feet>=pose.y+description.levels[0].y-.015);
 return withModes?available:available.map(({feet})=>feet);
}

const courtGuardCache=new WeakMap();
function cachedCourtGuards(description){if(!courtGuardCache.has(description))courtGuardCache.set(description,basementGuards(description));return courtGuardCache.get(description)}
export function blocksHouse(description,pose,px,pz,feet,head,doorAngle,radius=.17){
 const [x,z]=localPoint(pose,px,pz);
 if(!nearStructure(description,x,z,2+radius))return false;
 if(poolBlocks(description,pose,px,pz,feet,head,radius))return true;
 const y=feet-pose.y,top=head-pose.y;
 const garden=grandCourtLandscape(description);
 if(garden&&top>0&&y<2.9&&((x-garden.x)/(garden.rx+radius))**2+((z-garden.z)/(garden.rz+radius))**2<1)return true;
 const pavilion=jiangnanTeaPavilion(description);
 if(pavilion&&top>0&&y<pavilion.height&&pavilion.posts.some(([cx,cz])=>Math.abs(x-cx)<.07+radius&&Math.abs(z-cz)<.07+radius))return true;
 const metric=description.metric,a=Math.floor(axisIndex(metric,'x',x)),b=Math.floor(axisIndex(metric,'z',z)),key=cellKey(a,b);
 if(pose.foundation==='stilts'&&y<-.13&&Object.hasOwn(description.levels[0].level.cells,key)){
  if(Math.abs(x-axisAt(metric,'x',a+.5))<.16+radius&&Math.abs(z-axisAt(metric,'z',b+.5))<.16+radius)return true;
 }
 const edges=new Set(cellEdges(a,b));
 const pad=radius+wallDepth/2+.02;
 for(const i of [-1,1])for(const j of [-1,1]){
  const nearX=Math.abs(x-axisAt(metric,'x',a+(i===1?1:0)))<pad;
  const nearZ=Math.abs(z-axisAt(metric,'z',b+(j===1?1:0)))<pad;
  if(nearX)for(const edge of cellEdges(a+i,b))edges.add(edge);
  if(nearZ)for(const edge of cellEdges(a,b+j))edges.add(edge);
  if(nearX&&nearZ)for(const edge of cellEdges(a+i,b+j))edges.add(edge);
 }
 const grade=description.grade??0;
 if(glassCourtCell(description,key)&&y<-.035&&top>-.122)return true;
 const courtGuards=cachedCourtGuards(description);
 if(grade===1&&y<description.levels[grade].y+courtRailHeight&&top>description.levels[grade].y-.05){
  for(const edge of edges){if(!courtGuards.has(edge))continue;const {x:cx,z:cz,h,length}=edgeAt(metric,edge);if(Math.abs(h?x-cx:z-cz)<length/2+radius&&Math.abs(h?z-cz:x-cx)<.07+radius)return true;}
 }
 for(const slot of description.levels){
  const base=slot.y;
  // The basement wall ends below the grade slab; it cannot block a character standing on grade.
  if(top<=base-.124||y>=base+slot.level.height+.04)continue;
  if(Object.hasOwn(slot.level.cells,key)&&!slot.holes.has(key)&&y<base-.035&&top>base-.122)return true;
  for(const edge of edges){
   const wall=slot.walls.get(edge);
   if(!wall)continue;
   if(y>=base+(grandMoonPortal(slot.level,edge,wall)?2.45:grandCourtFront(slot.level,edge)&&wall.type==='door'?3:modernGardenWallHeight(slot,edge,wall)))continue;
   const {x:cx,z:cz,h:horizontal,length}=edgeAt(metric,edge);
   const dx=x-cx,dz=z-cz;
   const along=horizontal?dx:dz,across=horizontal?dz:dx;
   // At the top of a valid stair the lower partition lies underneath the landing.
   // The actor's capsule can reach that partition before its centre reaches the landing.
   // Permit only the final approach along this stair, not arbitrary wall stepping.
   if(y>=base+slot.level.height-.205&&slot.walks.some(stair=>{
    const cells=edgeCells(edge);
    if(!cells.includes(stair.cells.at(-1))||!cells.includes(stair.exit))return false;
    const p=stairAt(slot.metric,stair),along=(x-p.x)*stair.dx+(z-p.z)*stair.dz;
    const lateral=Math.abs((x-p.x)*stair.dz-(z-p.z)*stair.dx);
    const ramp=stairSurface(slot,stair,x,z);
    return along>=p.run-radius-wallDepth&&along<=p.run&&lateral<=treadWidth/2-radius&&ramp!==null&&Math.abs(y-ramp)<.035;
   }))continue;
   const opening=openingDimensions(wall,slot.level.height,length);
   const portal=jiangnanPortal(slot.level,edge,wall);
   const moon=modernMoonPortal(slot.level,edge,wall);
   const grandMoon=grandMoonPortal(slot.level,edge,wall);
   const clearHalf=moon?Math.min(moonPortalHalfWidth(Math.max(grandMoon?0:.46,y-base+(grandMoon?0:.46)),grandMoon),moonPortalHalfWidth(top-base,grandMoon)):portal?gardenArchHalfWidth(opening,top-base):opening.width/2;
   const inOpening=wall.type==='door'&&Math.abs(along)<clearHalf-frameInset-radius&&top<=base+opening.top+.025;
   if(Math.abs(along)<length/2+radius&&Math.abs(across)<wallDepth/2+radius&&!inOpening)return true;

  }
  if(top>base)for(const [edge,wall] of slot.walls){
   if(wall.type==='door'&&!jiangnanPortal(slot.level,edge,wall)&&!modernMoonPortal(slot.level,edge,wall)&&y<base+openingDimensions(wall,slot.level.height,edgeAt(metric,edge).length).top&&(grandCourtFront(slot.level,edge)?blocksGrandCourtGate:blocksDoor)(edge,slot.level.height,doorAngle(doorKey(slot.level,edge)),x,z,radius,wall,metric))return true;
  }
  for(const edge of edges){
   if(!slot.rails.has(edge))continue;
   const {x:cx,z:cz,h:horizontal,length}=edgeAt(metric,edge);
   if(y<base+(description.grade===1&&slot===description.levels[1]?courtRailHeight:.77)&&Math.abs(horizontal?x-cx:z-cz)<length/2+radius&&Math.abs(horizontal?z-cz:x-cx)<.052+radius)return true;
  }
  if(slot.level.columns[key]){
   const [i,j]=cellPoint(key);
   if(Math.abs(x-axisAt(metric,'x',i+.5))<.17+radius&&Math.abs(z-axisAt(metric,'z',j+.5))<.17+radius)return true;
  }
 }
 return false;
}

