import {overviewLOD,trianglesOf} from './overview-lod.mjs';
import {landscapeCanopyWidth,landscapeView,landscapeLayerVisible} from './landscape-view.mjs';
import {groundPlantHeight,crownLeafFactor,treeLandscapeScale} from './plant-scale.mjs?v=2';
import {fruitSeason} from './temperate.mjs?v=1';
import * as THREE from '../park-vendor/three.module.js';
import {hash} from './terrain.mjs?v=6';
import {addPaint} from './paint.mjs?v=6';
import {isHarvestable} from './harvest.mjs?v=12';
import {ecologyClimate} from './ecology.mjs?v=4';

const pigments={
 grass:['#8fa752','#a1ae58','#788e43','#a8b766','#839f51','#b1b967'],
 shrub:['#5b8b48','#759748','#638c5d','#90a45c'],
 fern:['#6d9c49','#76a053','#9db45f'],
 flower:['#fcdf9c','#fff4d3','#c6b3dc','#e9abb0'],
 moss:['#7d9652','#829451','#a4a965'],
 mushroom:['#cb815f','#d9a168','#c9a781'],
 stone:['#a69d8c','#98988e','#b2a89a','#888d87'],
 tree:[
  ['#54874f','#6e9b54','#89a963'],
  ['#658d4d','#86a555','#a1b96a'],
  ['#446d56','#5b8360','#71986a'],
  ['#719640','#94ae52','#b0bf68'],
  ['#749a55','#99b76b','#b1ca82'],
  ['#527f4d','#789b55','#9fbb70'],
 ],
};
const circle=new THREE.Vector3(0,1,0);
const dummy=new THREE.Object3D();
const euler=new THREE.Euler();
function material(time,wind=0,options={},paint=0){
 const surface=new THREE.MeshStandardMaterial({roughness:.94,...options});
 if(wind||paint){
  surface.onBeforeCompile=shader=>{
   if(paint)addPaint(shader,paint);
   if(!wind)return;
   shader.uniforms.islandTime=time;
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float islandTime;')
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 anchor=instanceMatrix[3].xyz;
      float gust=sin(islandTime*1.65+anchor.x*.19+anchor.z*.13)+.42*sin(islandTime*2.7-anchor.z*.34);
      transformed.x+=gust*${wind.toFixed(3)}*${options.vertexColors?'max(position.y,0.0)':'smoothstep(-.6,1.,position.y)'};
      transformed.z+=gust*${(wind*.35).toFixed(3)};`);
  };
  surface.customProgramCacheKey=()=>[wind,options.vertexColors,paint].join(':');
 }
 return surface;
}
function tuft(detail){
 const positions=[],colors=[];
 for(let i=0;i<(detail?5:2);i++){
  const angle=i*2.399,dx=Math.cos(angle),dz=Math.sin(angle);
  const y=i===0?1:.56+.38*hash(i,1,49),width=.014+.012*hash(i,1,50);
  const base=[.06*dx,0,.06*dz],bend=[.10*dx,y*.55,.10*dz],tip=[.21*dx,y,.21*dz];
  const side=(p,k)=>[p[0]+dz*width*k,p[1],p[2]-dx*width*k];
  const push=(v,l)=>{positions.push(...v);colors.push(l,l,l*.92)};
  if(detail){
   const a=side(base,-1),b=side(base,1),c=side(bend,-.65),d=side(bend,.65);
   push(a,.43);push(b,.50);push(c,.70);push(c,.70);push(b,.50);push(d,.78);
   push(c,.70);push(d,.78);push(tip,1);
  }else{
   push(side(base,-1.34),.49);push(side(base,1.34),.56);push(tip,1);
  }
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 geo.computeVertexNormals();
 return geo;
}
function fernGeometry(){
 const positions=[],colors=[];
 const vertex=(x,y,z,t)=>{positions.push(x,y,z);colors.push(.55+t*.45,.64+t*.36,.48+t*.47)};
 for(let frond=0;frond<6;frond++){
  const angle=frond*2.399,dx=Math.cos(angle),dz=Math.sin(angle);
  for(let leaf=0;leaf<5;leaf++){
   const t=(leaf+.65)/5;
   const length=.78+hash(frond,1,4)*.42;
   const center=[dx*length*t,Math.sin(t*1.9)*(.41+frond%3*.11),dz*length*t];
   const reach=.23*Math.sin(t*Math.PI*.97)+.045;
   for(const side of [-1,1]){
    vertex(center[0]-dx*.085,center[1]-.03,center[2]-dz*.085,t);
    vertex(center[0]+dz*reach*side+dx*.18,center[1]+.045,center[2]-dx*reach*side+dz*.18,t);
    vertex(center[0]+dx*.15,center[1]+.013,center[2]+dz*.15,t);
   }
  }
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 geo.computeVertexNormals();
 return geo;
}
function organic(detail,seed,sphere=false){
 const geo=sphere?new THREE.SphereGeometry(1,8,4):new THREE.IcosahedronGeometry(1,detail);
 const p=geo.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const r=1+.092*Math.sin(7*x+seed)*Math.cos(5*y+z*4)+.045*Math.sin(12*z+seed+y*8);
  p.setXYZ(i,x*r,y*r,z*r);
  geo.attributes.normal.setXYZ(i,x,y,z);
 }
 return geo;
}
function blossoms(detail=true){
 const positions=[],colors=[],color=new THREE.Color();
 function point(x,y,z){
  positions.push(x,y,z);colors.push(color.r,color.g,color.b);
 }
 color.set('#ffffff');
 if(detail){
  for(let i=0;i<5;i++){
   const angle=i*2*Math.PI/5,c=Math.cos(angle),s=Math.sin(angle);
   const petal=(x,y,z)=>point(x*c-z*s,y,x*s+z*c);
   const rim=[[.018,.026,0],[.095,.043,.065],[.167,.075,.039],[.176,.074,-.031],[.100,.043,-.061]];
   for(let j=0;j<rim.length;j++){
    petal(.097,.070,0);petal(...rim[(j+1)%rim.length]);petal(...rim[j]);
   }
  }
 }else{
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3,b=(i-1)*Math.PI/3;
   point(0,.09,0);point(Math.cos(b)*.16,.045,Math.sin(b)*.16);point(Math.cos(a)*.16,.045,Math.sin(a)*.16);
  }
 }
 color.set('#f6cf77');
 const sides=detail?6:3;
 for(let i=0;i<sides;i++){
  const a=i*2*Math.PI/sides,b=(i-1)*2*Math.PI/sides;
  point(0,.095,0);point(Math.cos(b)*.055,.068,Math.sin(b)*.055);point(Math.cos(a)*.055,.068,Math.sin(a)*.055);
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 geo.computeVertexNormals();
 return geo;
}

export function createVegetation(world,time,dropsOnly=false,{mobile=false}={}){
 const root=new THREE.Group(),overheadGroup=new THREE.Group(),walkGroup=new THREE.Group();
 // Batch nodes are stationary; instance transforms remain independently mutable.
 function freezeLocal(node){node.updateMatrix();node.matrixAutoUpdate=false;return node}
 freezeLocal(overheadGroup);freezeLocal(walkGroup);
 const allBatches=new Map(),regions=new Map(),grassChunks=[],scenery=[],overviewGrass=[];
 const handles=new Map(),dropBatches=new Map(),dropMeshes=[];
 let batches,plantId,selected,lastCamera,lastProfile,diagnostic={},compactOverview=false;
 const poses=new Map(),growthMatrix=new THREE.Matrix4(),scaleMatrix=new THREE.Matrix4();
 const hidden=new THREE.Matrix4().makeTranslation(0,-800,0);
 const transformed=new THREE.Matrix4();
 const climateKey=c=>[c.season,Boolean(c.preview),Math.round(c.leafiness*20),Math.round(c.autumn*20),Math.round(c.snow*5)].join(':');
 let climate=world.climate?.()??ecologyClimate(world.seed),seasonKey=climateKey(climate);
 const seasonalMatrix=new THREE.Matrix4(),seasonScale=new THREE.Vector3(),seasonColor=new THREE.Color(),seasonTarget=new THREE.Color();
 const originalColor=new THREE.Color(),highlightColor=new THREE.Color('#ffe8a0');
 function register(id,mesh,index){
  mesh.userData.ids[index]=id;
  const handle={mesh,index,key:mesh.userData.seasonKey};
  if(mesh.instanceColor&&['crown','bush','fern','bloom','grass','ground'].includes(handle.key)){handle.baseColor=new THREE.Color();mesh.getColorAt(index,handle.baseColor)}
  if(handle.baseColor)seasonTint(handle);
  if(!handles.has(id))handles.set(id,[]);
  handles.get(id).push(handle);
  poseHandle(handle,poses.get(id)??(world.isActive(world.objects.get(id))?null:hidden));
  if(id===selected)tint(handle,true);
 }
 function seasonTint(handle){
  const {mesh,index,baseColor,key}=handle;if(!baseColor||!world.terrain.experimental)return;
  const o=world.objects.get(mesh.userData.ids[index]);if(!o||o.parent)return;
  const c=seasonColor.copy(baseColor);
  if(key==='crown'&&o.species!=='pine'){
   if(climate.season==='autumn'){const tint=o.species==='maple'?'#ce784b':o.species==='birch'?'#dfb65c':o.species==='willow'?'#b7b26c':'#c4a052';c.lerp(seasonTarget.set(tint),.30+.58*climate.autumn)}
   if(climate.season==='spring')c.lerp(seasonTarget.set('#abc477'),climate.greenup*.36);
   if(climate.season==='winter')c.lerp(seasonTarget.set('#b1b5a0'),.45);
  }
  if(key==='crown'&&o.species==='pine'&&climate.snow>0)c.lerp(seasonTarget.set('#c8d8cf'),climate.snow*.45);
  if(['bush','fern','bloom','grass','ground'].includes(key)){
   if(climate.season==='autumn')c.lerp(seasonTarget.set('#b69e65'),.22*climate.autumn);
   if(climate.season==='winter')c.lerp(seasonTarget.set('#c8d0bb'),.34+.20*climate.snow);
   if(climate.season==='spring')c.lerp(seasonTarget.set('#a4c874'),.16);
  }
  handle.color=c.clone();
  if(o.id===selected)c.lerp(highlightColor,.30);
  mesh.setColorAt(index,c);mesh.instanceColor.needsUpdate=true;
 }
 function setClimate(next){
  const key=climateKey(next);
  climate=next;if(key===seasonKey)return false;seasonKey=key;
  for(const [id,list] of handles){const o=world.objects.get(id);if(o?.parent)continue;for(const h of list){seasonTint(h);if(['crown','fruit','fern','bloom','bush','smallWood'].includes(h.key))poseHandle(h,poses.get(id)??(world.isActive(o)?null:hidden))}}
  return true;
 }
 function poseHandle(handle,matrix){
  const {mesh,index}=handle;
  if(!handle.base){handle.base=new THREE.Matrix4();mesh.getMatrixAt(index,handle.base)}
  const o=world.objects.get(mesh.userData.ids[index]),growth=o&&!o.parent?(world.plantGrowth?.(o.id,climate.preview?climate:undefined)??1):1;
  let base=handle.base;
  if(growth<1&&o){growthMatrix.makeTranslation(o.x,o.y,o.z).multiply(scaleMatrix.makeScale(growth,growth,growth)).multiply(scaleMatrix.makeTranslation(-o.x,-o.y,-o.z)).multiply(base);base=growthMatrix}
  if(world.terrain.experimental){
   const e=handle.base.elements;const factor=handle.key==='crown'?crownLeafFactor(climate,o?.species,e[12],e[13],e[14]):handle.key==='fruit'&&!fruitSeason(o?.species,climate.season)?.001:1;
   if(factor<.999){seasonalMatrix.copy(base).scale(seasonScale.setScalar(factor));base=seasonalMatrix}
  }
  mesh.setMatrixAt(index,matrix?transformed.multiplyMatrices(matrix,base):base);
  mesh.instanceMatrix.needsUpdate=true;
 }
 function tint(handle,on){
  const {mesh,index}=handle;
  if(!handle.color){handle.color=new THREE.Color();mesh.getColorAt(index,handle.color)}
  originalColor.copy(handle.color);
  if(on)originalColor.lerp(highlightColor,.30);
  mesh.setColorAt(index,originalColor);
  mesh.instanceColor.needsUpdate=true;
 }
 function select(id){
  for(const h of handles.get(selected)??[])tint(h,false);
  selected=id;
  for(const h of handles.get(selected)??[])tint(h,true);
 }
 function pose(id,matrix=null){
  if(matrix)poses.set(id,matrix.clone());else poses.delete(id);
  for(const h of handles.get(id)??[])poseHandle(h,matrix);
 }
 function restore(id){
  poses.delete(id);for(const h of handles.get(id)??[])poseHandle(h,world.isActive(world.objects.get(id))?null:hidden);
 }
 function canPick(object){
  if(!isHarvestable(object.kind))return false;
  return (handles.get(object.id)??[]).some(({mesh,index})=>{
   if(index>=mesh.count)return false;
   for(let node=mesh;node;node=node.parent)if(!node.visible)return false;
   return true;
  });
 }
 function pick(raycaster,canSelect){
  const targets=[];
  root.traverseVisible(mesh=>{if(mesh.count&&mesh.userData.ids?.length)targets.push(mesh)});
  for(const hit of raycaster.intersectObjects(targets,false)){
   const target=world.objects.get(hit.object.userData.ids[hit.instanceId]);
   if(world.isActive(target)&&isHarvestable(target.kind)&&canSelect(target))return target;
  }
  return null;
 }
 root.add(overheadGroup,walkGroup);
 const foliage=organic(3,7),foliageFar=organic(1,7,true),stone=organic(2,3),shrub=organic(1,4);
 const compactRock=organic(0,3),compactLeaves=organic(0,4);
 const barkFar=new THREE.CylinderGeometry(.65,1,1,4,1);
 const overviewCrown=organic(0,7);
 const overviewTrees=[],overviewTreeGroup=freezeLocal(new THREE.Group());overviewTreeGroup.visible=false;overheadGroup.add(overviewTreeGroup);
 const cone=new THREE.CylinderGeometry(.62,1,1,7,1);
 const twig=new THREE.CylinderGeometry(.68,1,1,5,1);
 const cap=new THREE.SphereGeometry(1,8,5,0,Math.PI*2,0,Math.PI*.56);
 const leaves=material(time,.115,{},.26),ground=material(time,0,{},.15),bark=material(time,0,{},.20);
 const grassMaterial=material(time,.26,{vertexColors:true,side:THREE.DoubleSide});
 const flowerMaterial=material(time,.18,{vertexColors:true,side:THREE.DoubleSide});
 const grassNear=tuft(true),grassFar=tuft(false);
 // Preserve the original Standard/paint material for near objects. Far LOD
 // uses the same geometry palettes with cheaper shared vertex Lambert lighting.
 const farMats=new Map();
 function distantMaterial(surface){if(!farMats.has(surface))farMats.set(surface,new THREE.MeshLambertMaterial({side:surface.side,vertexColors:surface.vertexColors,color:surface.color}));return farMats.get(surface)}
 const meshByName={
  crown:[foliage,leaves,foliageFar,true],branches:[cone,bark,barkFar,true],smallWood:[twig,bark,null],
  rock:[stone,ground,compactRock],bush:[shrub,leaves,compactLeaves],ground:[shrub,ground,compactLeaves],
  fern:[fernGeometry(),grassMaterial,null],bloom:[blossoms(),flowerMaterial,blossoms(false)],
  mushroom:[cap,ground,null], fruit:[compactLeaves,ground,null],dropWood:[cone,bark],dropCut:[twig,bark],
 };
 function stamp(key,x,y,z,sx,sy,sz,color,az=0,tilt=0){
  if(!batches.has(key))batches.set(key,[]);
  dummy.position.set(x,y,z);
  dummy.quaternion.setFromEuler(euler.set(0,az,tilt,'YXZ'));
  dummy.scale.set(sx,sy,sz);
  dummy.updateMatrix();
  batches.get(key).push([dummy.matrix.clone(),color,plantId]);
 }
 function limb(key,x,y,z,dx,dy,dz,width,pigment){
  dummy.position.set(x+dx/2,y+dy/2,z+dz/2);
  const vector=new THREE.Vector3(dx,dy,dz);
  dummy.scale.set(width,vector.length(),width);
  dummy.quaternion.setFromUnitVectors(circle,vector.normalize());
  dummy.updateMatrix();
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push([dummy.matrix.clone(),pigment,plantId]);
 }
 function plant(o){
  plantId=o.id;
  const {kind,x,y,z,variant,scale:baseScale,angle:a}=o;
  const s=kind==='tree'&&world.terrain.horizontal?baseScale*treeLandscapeScale(variant):baseScale;
  const rand=n=>hash(Math.round(x*225),Math.round(z*225),world.seed+n);
  switch(kind){
   case 'tree':{
    const palette=pigments.tree[variant]??pigments.tree[0],narrow=variant===2?.65:variant===4?.72:variant===5?1.08:1;
    const height=(variant===2?7.3:variant===1?4.9:variant===4?6.5:variant===5?5.9:5.6)*s*(world.terrain.experimental?1.45:1);
    const lean=Math.cos(a)*.55*s,drift=Math.sin(a)*.55*s;
    limb('branches',x,y-.14,z,lean,height*.86,drift,(variant===4?.23:.38)*s,variant===4?'#ded8c6':'#827056');
    for(let i=0;i<3;i++){
     const b=a+i*2.10,ux=Math.cos(b),uz=Math.sin(b);
     limb('branches',x+lean*.4,y+height*.42,z+drift*.4,ux*1.70*s,height*.36,uz*1.70*s,.20*s,variant===4?'#c6bcac':'#867254');
     limb('smallWood',x,y+.37*s,z,ux*.85*s,-.38*s,uz*.85*s,.25*s,'#827056');
     if(o.species!=='pine'&&variant!==2){
      const bx=x+lean*.4+ux*1.45*s,by=y+height*.74,bz=z+drift*.4+uz*1.45*s;
      for(const sign of [-1,1]){const d=b+sign*.66;limb('smallWood',bx,by,bz,Math.cos(d)*1.05*s,height*.15,Math.sin(d)*1.05*s,.075*s,variant===4?'#c6bcac':'#867254')}
     }
    }
    const width=world.terrain.horizontal?landscapeCanopyWidth(variant):1;
    const crown=2.23*s*narrow*width;
    if(mobile)overviewTrees.push({id:o.id,x:x+lean,y:y+height*.88,z:z+drift,sx:crown*1.38,sy:Math.max(2.1*s,height*.26),sz:crown*1.30,angle:a,color:palette[1]});
    stamp('crown',x+lean,y+height*.87,z+drift,crown,2.05*s,crown*.91,palette[1],a,.10);
    for(let i=0;i<4;i++){
     const b=a+i*2.29,rad=(1.2+.45*rand(i))*s*narrow*width;
     const cx=x+lean+Math.cos(b)*rad,cz=z+drift+Math.sin(b)*rad;
     const lobe=1.62*s*narrow*width*(.83+.27*rand(10+i));
     stamp('crown',cx,y+height*(i===3?1.075:.72+i*.087),cz,lobe,lobe*(variant===2?1.56:variant===4?1.14:.86),lobe*.84,palette[i===3?2:i%2],b,.13);
    }
    break;
   }
   case 'grass':break;
   case 'stone':
    stamp('rock',x,y+.30*s,z,1.05*s,.63*s,.80*s,pigments.stone[variant],a,.22);
    if(s>1.45)stamp('rock',x+.69*s,y+.18*s,z-.52*s,.49*s,.43*s,.52*s,pigments.stone[(variant+1)%4],-a,.17);
    break;
   case 'fern':{const g=meshByName.fern[0];if(!g.boundingBox)g.computeBoundingBox();const f=groundPlantHeight(kind,s,variant)/g.boundingBox.max.y;stamp('fern',x,y,z,f,f,f,pigments.fern[variant],a);break}
   case 'moss':stamp('ground',x,y+.018,z,.87*s,.18*s,.71*s,pigments.moss[variant],a);break;
   case 'shrub':
    for(let i=0;i<3;i++){
     const b=a+i*2.09,dx=Math.cos(b)*.55*s,dz=Math.sin(b)*.55*s;
     stamp('bush',x+dx,y+.31*s+i*.10*s,z+dz,.68*s,(.53+i*.14)*s,.61*s,pigments.shrub[(variant+i)%4],b);
     if(['blueberry','blackberry'].includes(o.species))for(let j=0;j<3;j++){const c=b+j*.65;stamp('fruit',x+dx+Math.cos(c)*.49*s,y+(.63+i*.08)*s,z+dz+Math.sin(c)*.49*s,.073*s,.065*s,.073*s,o.species==='blueberry'?'#667ca4':'#514553',c)}

    }
    break;
   case 'flower':{const f=groundPlantHeight(kind,s,variant)/.59;
    for(let i=0;i<3;i++){
     const b=a+i*2.4,dx=Math.cos(b)*(.14+i*.09)*f,dz=Math.sin(b)*(.14+i*.09)*f,height=(.27+i*.095)*f;
     limb('smallWood',x,y,z,dx,height,dz,.019*f,'#75934d');
     const pigment=o.species==='clover'?'#d8c0d4':o.species==='lily-valley'?'#fff4e6':o.species==='wild-strawberry'?'#fff3e6':pigments.flower[variant];
     stamp('bloom',x+dx,y+height,z+dz,f*(o.species==='clover'?.72:1),f,f,pigment,b,.12*i);
     if(o.species==='wild-strawberry')stamp('fruit',x+dx,y+.16*f,z+dz,.095*f,.085*f,.095*f,'#be5149',b);

    }
    break;}
   case 'log':{
    const dx=Math.cos(a)*3.45*s,dz=Math.sin(a)*3.45*s;
    const end=world.terrain.sample(x+dx,z+dz).y;
    limb('branches',x,y+.31*s,z,dx,end-y,dz,.38*s,'#8f7052');
    limb('smallWood',x+dx*.4,y+.37*s,z+dz*.4,dz*.26,.42*s,-dx*.26,.13*s,'#8f7052');
    stamp('ground',x+dx*.72,y+(end-y)*.72+.50*s,z+dz*.72,.82*s,.15*s,.40*s,'#7c9561',a);
    break;
   }
   case 'stump':
    limb('dropWood',x,y-.055,z,0,.52*s,0,.43*s,'#80644b');
    limb('dropCut',x,y+.42*s,z,0,.062*s,0,.29*s,'#dfb984');
    for(let i=0;i<3;i++){
     const b=a+i*2.09;
     limb('dropWood',x,y+.17*s,z,Math.cos(b)*.64*s,-.26*s,Math.sin(b)*.64*s,.20*s,'#80644b');
    }
    break;
   case 'fallen':{
    const dx=Math.cos(a)*o.length,dz=Math.sin(a)*o.length;
    const dy=world.terrain.sample(x+dx,z+dz).y-y;
    limb('dropWood',x,y+.32*s,z,dx,dy,dz,.45*s,'#927052');
    limb('dropCut',x-dx*.018,y+.32*s-dy*.018,z-dz*.018,dx*.025,dy*.025,dz*.025,.41*s,'#e2be8b');
    limb('dropWood',x+dx*.63,y+.37*s+dy*.63,z+dz*.63,dz*.15,.46*s,-dx*.15,.14*s,'#88674c');
    break;
   }
   case 'mushroom':{
    const ms=s*(world.terrain.experimental?.32:1);
    for(let i=0;i<3;i++){
     const b=a+i*2.3,dx=Math.cos(b)*.3*ms,dz=Math.sin(b)*.3*ms,h=(.26+i*.105)*ms;
     limb('smallWood',x+dx,y,z+dz,0,h,0,.052*ms,'#e5d2a9');
     stamp('mushroom',x+dx,y+h,z+dz,.23*ms,.14*ms,.21*ms,pigments.mushroom[variant],b,.12);
    }
    break;
   }
  }
 }
 const color=new THREE.Color(),season=ecologyClimate(world.seed).season,flowerTint=new THREE.Color(season==='winter'?'#d3e2ff':season==='spring'?'#ffe7ef':season==='autumn'?'#eace9f':'#ffffff');
 for(const chunk of dropsOnly?[]:world.chunks.values()){
  const ix=Math.floor(chunk.x/15),iz=Math.floor(chunk.z/15),regionKey=ix+':'+iz;
  if(!regions.has(regionKey))regions.set(regionKey,{x:(ix+.5)*15,z:(iz+.5)*15,batches:new Map(),meshes:[]});
  batches=regions.get(regionKey).batches;
  const grass=[];
  for(const object of chunk.objects){
   if(object.kind==='grass')grass.push(object);
   else if(!object.parent)plant(object);
  }
  if(!grass.length)continue;
  const priority=o=>hash(Math.floor(o.x*90),Math.floor(o.z*90),17);
  grass.sort((a,b)=>priority(a)-priority(b));overviewGrass.push(...grass);
  const mesh=new THREE.InstancedMesh(grassNear,grassMaterial,grass.length);
  grass.forEach((o,i)=>{
   dummy.position.set(o.x,o.y,o.z);
   dummy.rotation.set(0,o.angle,0);
   dummy.scale.set(.48*o.scale,groundPlantHeight('grass',o.scale,o.variant),.48*o.scale);
   dummy.updateMatrix();
   mesh.setMatrixAt(i,dummy.matrix);
   mesh.setColorAt(i,color.set(pigments.grass[o.variant]));
  });
  mesh.computeBoundingSphere();
  mesh.userData.ids=[];mesh.userData.seasonKey="grass";
  grass.forEach((o,i)=>register(o.id,mesh,i));
  grassChunks.push({mesh,x:chunk.x,z:chunk.z,size:grass.length});
  root.add(freezeLocal(mesh));
 }
 // Full-island view has one shared grass batch rather than hundreds of
 // tiny draw submissions. Actual world objects and walking batches stay intact.
 let grassOverview=null;
 const overviewGrassCount=overviewGrass.length;
 if(overviewGrassCount){
  overviewGrass.sort((a,b)=>hash(Math.floor(a.x*90),Math.floor(a.z*90),17)-hash(Math.floor(b.x*90),Math.floor(b.z*90),17));
  grassOverview=new THREE.InstancedMesh(grassFar,grassMaterial,overviewGrass.length);grassOverview.userData.ids=[];grassOverview.userData.seasonKey="grass";
  for(let i=0;i<overviewGrass.length;i++){
   const o=overviewGrass[i];dummy.position.set(o.x,o.y,o.z);dummy.rotation.set(0,o.angle,0);dummy.scale.set(.48*o.scale,groundPlantHeight('grass',o.scale,o.variant),.48*o.scale);dummy.updateMatrix();grassOverview.setMatrixAt(i,dummy.matrix);grassOverview.setColorAt(i,color.set(pigments.grass[o.variant]));register(o.id,grassOverview,i);
  }
  grassOverview.computeBoundingSphere();overheadGroup.add(freezeLocal(grassOverview));
 }
 // Instance matrices, colors and IDs now own the runtime representation.
 overviewGrass.length=0;
 function instance(key,items,group){
  const [geometry,surface,far,shadows]=meshByName[key];
  const mesh=new THREE.InstancedMesh(geometry,surface,items.length);
  items.forEach(([matrix,pigment],i)=>{
   mesh.setMatrixAt(i,matrix);
   mesh.setColorAt(i,key==='bloom'?color.set(pigment).multiply(flowerTint):color.set(pigment));
  });
  mesh.castShadow=Boolean(shadows);
  mesh.receiveShadow=key!=='smallWood';
  mesh.computeBoundingSphere();
  mesh.userData.ids=[];mesh.userData.seasonKey=key;
  items.forEach(([, ,id],i)=>register(id,mesh,i));
  group.add(freezeLocal(mesh));
  return {key,mesh,geometry,far,surface,farSurface:distantMaterial(surface)};
 }
 for(const region of regions.values()){
  for(const [key,items] of region.batches){
   if(!allBatches.has(key))allBatches.set(key,[]);
   allBatches.get(key).push(...items);
  }
 }
 for(const [key,items] of allBatches)scenery.push(instance(key,items,overheadGroup));
 allBatches.clear();
 let overviewTreeMesh=null;
 if(overviewTrees.length){
  overviewTreeMesh=new THREE.InstancedMesh(overviewCrown,distantMaterial(leaves),overviewTrees.length);overviewTreeMesh.userData.ids=[];overviewTreeMesh.userData.seasonKey='crown';
  for(const [i,o] of overviewTrees.entries()){dummy.position.set(o.x,o.y,o.z);dummy.rotation.set(0,o.angle,0);dummy.scale.set(o.sx,o.sy,o.sz);dummy.updateMatrix();overviewTreeMesh.setMatrixAt(i,dummy.matrix);overviewTreeMesh.setColorAt(i,color.set(o.color));register(o.id,overviewTreeMesh,i)}
  overviewTreeMesh.computeBoundingSphere();overviewTreeGroup.add(freezeLocal(overviewTreeMesh));
 }
 overviewTrees.length=0;
 batches=dropBatches;
 for(const object of world.objects.values())if(object.parent)plant(object);
 for(const [key,items] of dropBatches){
  const [geometry,surface]=meshByName[key];
  const mesh=new THREE.InstancedMesh(geometry,surface,items.length);
  mesh.receiveShadow=true;
  dropMeshes.push({mesh,items});
  root.add(freezeLocal(mesh));
 }
 function updateDrops(){
  for(const object of world.objects.values())if(object.parent)handles.delete(object.id);
  for(const {mesh,items} of dropMeshes){
   mesh.count=0;
   mesh.userData.ids=[];
   for(const [matrix,pigment,id] of items){
    if(!world.isActive(world.objects.get(id)))continue;
    const index=mesh.count++;
    mesh.setMatrixAt(index,matrix);
    mesh.setColorAt(index,color.set(pigment));
    register(id,mesh,index);
   }
   mesh.visible=mesh.count>0;
   mesh.instanceMatrix.needsUpdate=true;
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   if(mesh.visible)mesh.computeBoundingSphere();
  }
 }
 updateDrops();
 // Keep deterministic placement rows for rebuilding; only nearby regions own
 // walking instance buffers and handles. Shared geometry/materials stay alive.
 const resident=new Set();let evictions=0;
 function buildRegion(region){
  if(resident.has(region))return;
  region.group=freezeLocal(new THREE.Group());
  for(const [key,items] of region.batches)region.meshes.push(instance(key,items,region.group));
  walkGroup.add(region.group);resident.add(region);
 }
 function releaseRegion(region){
  if(!resident.has(region))return;
  for(const {mesh} of region.meshes){
   for(const id of new Set(mesh.userData.ids)){
    const list=handles.get(id);if(!list)continue;
    const keep=list.filter(h=>h.mesh!==mesh);if(keep.length)handles.set(id,keep);else handles.delete(id);
   }
   mesh.removeFromParent();mesh.dispose();
  }
  region.meshes.length=0;region.group.removeFromParent();region.group.clear();region.group=null;resident.delete(region);evictions++;
 }
 const small=new Set(['fern','mushroom','smallWood','bloom','ground','fruit']);
 function update(camera,profile){
  lastCamera=camera;lastProfile=profile;
  const expanded=Boolean(world.terrain.horizontal),view=landscapeView(camera,profile);
  const walking=expanded?view.walking:Boolean(camera.firstPerson);
  // The experimental island is much larger than the legacy map: a zoomed-in
  // orbit must not switch every tree on the entire island to full detail.
  const chunked=walking||world.terrain.experimental&&camera.zoom<105;
  const visibleRange=expanded?view.range:walking?profile.far+12:Math.max(profile.far+12,camera.zoom*.76+18);
  compactOverview=overviewLOD({mobile,chunked,zoom:camera.zoom,previous:compactOverview});
  overheadGroup.visible=!chunked;
  overviewTreeGroup.visible=compactOverview&&!diagnostic.hideFoliage;
  walkGroup.visible=chunked;
  if(chunked){
   const releaseRange=visibleRange+30;
   for(const region of resident)if(Math.hypot(region.x-camera.x,region.z-camera.z)>=releaseRange)releaseRegion(region);
   for(const region of regions.values()){
    const distance=Math.hypot(region.x-camera.x,region.z-camera.z);
    if(distance<visibleRange+15)buildRegion(region);
    if(!resident.has(region))continue;
    region.group.visible=distance<visibleRange;
    if(!region.group.visible)continue;
    for(const {key,mesh,geometry,far,surface,farSurface} of region.meshes){
     const near=Math.hypot(distance,walking?0:camera.zoom*.42)<(mesh.geometry===geometry?20:16);
     if(far)mesh.geometry=near&&profile.density>.5?geometry:far;
     mesh.material=near?surface:farSurface;
     mesh.castShadow=!!profile.shadow&&near&&(!expanded||distance<view.shadowRange)&&(key==='crown'||key==='branches');
     mesh.visible=(expanded?landscapeLayerVisible(key,distance,view):!small.has(key)||distance<profile.far)&&!(diagnostic.hideFoliage&&['crown','bush','fern','bloom'].includes(key));
    }
   }
  }else{
   for(const region of resident)releaseRegion(region);
   const overhead=camera.zoom>105||compactOverview;
   for(const {mesh,key,geometry,far,surface,farSurface} of scenery){
    if(far)mesh.geometry=camera.zoom<50&&profile.density>.5?geometry:far;
    mesh.material=camera.zoom<50?surface:farSurface;
    mesh.castShadow=!!profile.shadow&&!overhead&&(key==='crown'||key==='branches');
    mesh.visible=!(compactOverview&&['crown','branches','bush'].includes(key))&&(!(key==='fern'||key==='mushroom'||key==='smallWood'||key==='bloom'||key==='ground'||key==='fruit')||!overhead)&&!(diagnostic.hideFoliage&&['crown','bush','fern','bloom'].includes(key));
   }
  }
  if(grassOverview){
   grassOverview.visible=!chunked&&!diagnostic.hideFoliage&&!compactOverview;
   if(grassOverview.visible){
    grassOverview.geometry=camera.zoom<55?grassNear:grassFar;grassOverview.material=camera.zoom<55?grassMaterial:distantMaterial(grassMaterial);
    grassOverview.count=Math.max(1,Math.round(overviewGrassCount*profile.density*(camera.zoom<55?1:.39)));
   }
  }
  for(const {mesh,x,z,size} of grassChunks){
   const distance=Math.hypot(x-camera.x,z-camera.z,camera.zoom*.45);
   const close=distance<27&&camera.zoom<57;
   mesh.visible=chunked&&!diagnostic.hideFoliage&&distance<(expanded?view.groundRange:walking?profile.far+9:visibleRange);
   if(!mesh.visible)continue;
   mesh.geometry=close?grassNear:grassFar;mesh.material=close?grassMaterial:distantMaterial(grassMaterial);
   mesh.count=Math.max(1,Math.round(size*profile.density*(close?1:distance<profile.far?.69:.39)));
  }
 }
 let disposed=false;
 function dispose(){
  if(disposed)return;disposed=true;
  // One shared geometry per variant, including the currently inactive grass tier.
  root.traverse(mesh=>{if(mesh.isInstancedMesh)mesh.dispose()});
  new Set([grassNear,grassFar,overviewCrown,...Object.values(meshByName).flatMap(([geo,,far])=>far?[geo,far]:[geo])]).forEach(geo=>geo.dispose());
  new Set([grassMaterial,...Object.values(meshByName).map(([,surface])=>surface),...farMats.values()]).forEach(surface=>surface.dispose());
  resident.clear();overheadGroup.clear();walkGroup.clear();root.clear();root.removeFromParent();
  for(const index of [allBatches,regions,handles,dropBatches,poses,farMats])index.clear();
  for(const list of [grassChunks,scenery,overviewGrass,overviewTrees,dropMeshes])list.length=0;
  grassOverview=null;overviewTreeMesh=null;
 }
 const farGeometries=new Set([grassFar,...Object.values(meshByName).map(([, ,far])=>far).filter(Boolean)]);
 function renderStats(){
  let batches=0,instances=0,triangles=0;const tiers={};
  root.traverseVisible(n=>{if(!n.isInstancedMesh||!n.count)return;batches++;instances+=n.count;triangles+=trianglesOf(n.geometry)*n.count;
   const tier=n.geometry===overviewCrown?'overview':farGeometries.has(n.geometry)?'far':'high';tiers[tier]=(tiers[tier]??0)+n.count});
  return {batches,instances,alphaBatches:0,tiers,triangles,compactOverview,overviewTreeCount:overviewTreeGroup.visible?overviewTreeMesh?.count??0:0};
 }
 return {root,update,dispose,setClimate,pick,canPick,select,pose,restore,updateDrops,renderStats,stats:()=>({loaded:0,failed:0,pending:0,source:'original',chunkSize:15,residentRegions:resident.size,evictedRegions:evictions}),setDiagnostic(flags){diagnostic=flags;if(lastCamera)update(lastCamera,lastProfile)}};
}
