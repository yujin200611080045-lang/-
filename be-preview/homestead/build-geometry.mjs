import * as THREE from '../park-vendor/three.module.js';
import {materials} from './build-materials.mjs?v=1';
import {cellSize,cellKey,cellPoint,edgePoint,edgeCells,cellEdges,floorSlab,describePlan,rotatePoint} from './build-plan.mjs?v=1';

const trim='#876344',cutWood='#e2b989';
const width=.132;
const half=cellSize/2;
const makeKey=(id,color)=>id+'|'+(color??'');
function createTexture(kind){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=96;
 const ctx=canvas.getContext('2d');
 let seed=17;
 const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 ctx.fillStyle='#eee6d7';ctx.fillRect(0,0,96,96);
 if(kind==='grain'||kind==='weave'){
  for(let i=0;i<92;i++){
   const y=next()*96,x=next()*96;
   ctx.strokeStyle=i%3===0?'#fff6e872':'#9a786232';ctx.lineWidth=.4+next()*1.6;
   ctx.beginPath();ctx.moveTo(x-32,y);
   ctx.bezierCurveTo(x-10,y-4*next(),x+16,y+5*next(),x+58,y-5*next());
   ctx.stroke();
  }
  for(let i=0;i<4;i++) {ctx.fillStyle='#89705a44';ctx.fillRect(0,i*24,96,1)}
 }else{
  for(let i=0;i<220;i++){
   ctx.fillStyle=i%5===0?'#ffffff58':'#797b681b';
   ctx.beginPath();ctx.ellipse(next()*96,next()*96,1+next()*9,1+next()*5,next()*4,0,Math.PI*2);ctx.fill();
  }
 }
 const texture=new THREE.CanvasTexture(canvas);
 texture.colorSpace=THREE.SRGBColorSpace;
 return texture;
}
export function createBuildAssets(){
 const textures=new Map(),surfaces=new Map();
 const box=new THREE.BoxGeometry(1,1,1);
 // A tapered prism closes each sloped roof at its ends.
 const wedge=new THREE.BufferGeometry();
 wedge.setAttribute('position',new THREE.Float32BufferAttribute([
  -.5,0,-.5,.5,0,-.5,.5,1,-.5,
  -.5,0,.5,.5,1,.5,.5,0,.5,
 ],3));wedge.computeVertexNormals();
 const oppositeWedge=wedge.clone().scale(-1,1,1);
 const good=new THREE.MeshStandardMaterial({color:'#8ecaa3',transparent:true,opacity:.56,depthWrite:false});
 const bad=new THREE.MeshStandardMaterial({color:'#df957f',transparent:true,opacity:.54,depthWrite:false});
 function surface(id,color){
  const key=makeKey(id,color);
  if(!surfaces.has(key)){
   const entry=materials[id]??materials.pine;
   if(!textures.has(entry.texture))textures.set(entry.texture,createTexture(entry.texture));
   surfaces.set(key,new THREE.MeshStandardMaterial({color:color??entry.color,map:textures.get(entry.texture),roughness:.92,side:THREE.DoubleSide}));
  }
  return surfaces.get(key);
 }
 function dispose(){
  box.dispose();wedge.dispose();oppositeWedge.dispose();good.dispose();bad.dispose();
  for(const item of surfaces.values())item.dispose();
  for(const item of textures.values())item.dispose();
 }
 return {box,wedge,oppositeWedge,good,bad,surface,dispose};
}
function roofRectangles(entries){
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
export function createHouse(assets,plan,{description=describePlan(plan),terrain,pose,ghost}={}){
 const root=new THREE.Group(),sections=[],meshes=[],batches=new Map();
 const dummy=new THREE.Object3D();
 let levelIndex=0;
 function block(stage,material,cx,y,cz,w,h,d,{color,rz=0,ry=0,shape='box',occluding=false}={}){
  if(![cx,y,cz,w,h,d].every(Number.isFinite)||w===0||h===0||d===0)return;
  const surface=ghost??assets.surface(material,color);
  const tag=[levelIndex,stage,shape,surface.id,occluding].join(':');
  if(!batches.has(tag))batches.set(tag,{levelIndex,stage,shape,surface,occluding,items:[]});
  dummy.position.set(cx,y,cz);dummy.rotation.set(0,ry,rz,'YXZ');dummy.scale.set(w,h,d);
  dummy.updateMatrix();
  batches.get(tag).items.push(dummy.matrix.clone());
 }
 function across(stage,mat,edge,y,w,h,d,shift=0,color,occluding=true){
  const [axis,x,z]=edgePoint(edge),isX=axis==='h';
  block(stage,mat,x*cellSize+(isX?half+shift:0),y,z*cellSize+(isX?0:half+shift),
   isX?w:d,h,isX?d:w,{color,occluding});
 }
 function rail(edge,y){
  across(2,'pine',edge,y+.75,cellSize,.09,.09,0,trim,false);
  for(const offset of [-.70,-.35,0,.35,.70])across(2,'pine',edge,y+.36,.065,.74,.065,offset,trim,false);
 }
 for(const [index,slot] of description.levels.entries()){
  levelIndex=index;
  const {level,y,walls,holes,walks,roof,rails}=slot;
  const floorY=y;
  for(const [key,material] of Object.entries(level.cells)){
   const [x,z]=cellPoint(key),cx=(x+.5)*cellSize,cz=(z+.5)*cellSize;
   if(index===0){
    let height=.38;
    if(terrain&&pose){
     const [wx,wz]=rotatePoint(cx,cz,pose.turn);
     height=Math.max(.16,pose.y-terrain.sample(pose.x+wx,pose.z+wz).y+.12);
    }
    block(0,'fieldstone',cx,floorY-height/2-.09,cz,cellSize+.008,height,cellSize+.008);
   }
   if(!holes.has(key))block(1,material||level.floor,cx,floorY-.055,cz,cellSize+.016,.13,cellSize+.016);
  }
  for(const [key,material] of Object.entries(level.columns)){
   const [x,z]=cellPoint(key),cx=(x+.5)*cellSize,cz=(z+.5)*cellSize;
   if(!index&&!Object.hasOwn(level.cells,key)){
    const [wx,wz]=rotatePoint(cx,cz,pose?.turn??0);
    const h=terrain&&pose?Math.max(.21,pose.y-terrain.sample(pose.x+wx,pose.z+wz).y+.1):.30;
    block(0,'fieldstone',cx,y-h/2,cz,.51,h,.51);
   }
   block(2,material,cx,y+level.height/2,cz,.25,level.height,.25);
   block(2,material,cx,y+level.height-.09,cz,.34,.16,.34);
  }
  const wallHeight=level.height;
  for(const [edge,wall] of walls){
   const mat=wall.material||level.wall,style=wall.frame||level.frame;
   if(wall.type==='wall')across(2,mat,edge,y+wallHeight/2,cellSize+.016,wallHeight,width);
   else{
    const door=wall.type==='door';
    const span=door?.89:.93;
    const openingLow=door?0:Math.min(.76,wallHeight*.38);
    const openingHigh=Math.min(door?2.03:openingLow+.86,wallHeight-.18);
    const remainder=(cellSize-span)/2;
    for(const side of [-1,1]){
     across(2,mat,edge,y+wallHeight/2,remainder+.014,wallHeight,width,side*(span/2+remainder/2));
     across(3,'pine',edge,y+(openingHigh+openingLow)/2,style==='trim'?.11:.077,openingHigh-openingLow+.04,.182,side*(span/2-.038),trim);
    }
    if(openingLow>0)across(2,mat,edge,y+openingLow/2,span+.014,openingLow,width);
    const crown=wallHeight-openingHigh;
    across(2,mat,edge,y+openingHigh+crown/2,span+.014,crown,width);
    across(3,'pine',edge,y+openingHigh-.025,span+.09,style==='trim'?.115:.078,.194,0,trim);
    if(door&&index===0){
     const outward=doorOutward(level,edge);
     if(outward){
      const [axis,gx,gz]=edgePoint(edge),isX=axis==='h';
      const sx=gx*cellSize+(isX?half:0),sz=gz*cellSize+(isX?0:half);
      for(let step=1;step<=3;step++){
       const offset=step*.23;
       const bx=sx+outward[0]*offset,bz=sz+outward[1]*offset;
       const [wx,wz]=rotatePoint(bx,bz,pose?.turn??0);
       const diff=terrain&&pose?Math.max(.08,pose.y-terrain.sample(pose.x+wx,pose.z+wz).y):.33;
       const height=diff*(1-offset/.90);
       block(0,'fieldstone',bx,-diff+height*.5,bz,isX?1.04:.24,height,isX?.24:1.04);
      }
     }
    }
    if(!door){
     across(3,'pine',edge,y+openingLow+.035,span+.15,.073,.226,0,cutWood);
     if(style==='lattice'){
      across(3,'pine',edge,y+(openingLow+openingHigh)/2,span,.046,.077,0,trim);
      across(3,'pine',edge,y+(openingLow+openingHigh)/2,.046,openingHigh-openingLow,.077,0,trim);
     }
    }
   }
   across(2,'pine',edge,y+wallHeight-.075,cellSize+.033,.135,.179,0,trim);
   if(wall.type!=='door')across(2,'pine',edge,y+.068,cellSize+.022,.092,.168,0,trim);
  }
  for(const edge of rails)rail(edge,y);
  for(const stair of walks){
   const steps=stair.steps,run=stair.length*cellSize;
   const rise=(wallHeight+floorSlab)/steps;
   for(let n=0;n<steps;n++){
    const distance=(n+.5)*run/steps-.5*cellSize;
    const cx=(stair.x+.5)*cellSize+stair.dx*distance,cz=(stair.z+.5)*cellSize+stair.dz*distance;
    const top=y+rise*(n+1);
    block(2,'pine',cx,top-.064,cz,stair.dx?run/steps+.016:1.02,.126,stair.dz?run/steps+.016:1.02);
    // Thin risers and side posts keep the stair readable in the cutaway.
    block(2,'pine',cx,top-.16,cz,stair.dx?.084:.98,.17,stair.dz?.084:.98,{color:trim});
    if(n%4===0)block(2,'pine',cx+stair.dz*.50,top+.30,cz-stair.dx*.50,.075,.62,.075,{color:trim});
   }
  }
  const top=y+wallHeight+floorSlab*.35;
  for(const {x,z,w,d,spec} of roofRectangles(roof)){
   const x0=x*cellSize,z0=z*cellSize,length=w*cellSize,depth=d*cellSize;
   const cx=x0+length/2,cz=z0+depth/2;
   if(spec.type==='terrace'){
    block(4,spec.material,cx,top,cz,length+.012,.105,depth+.012,{color:spec.color});
    for(let a=x;a<x+w;a++)for(let b=z;b<z+d;b++){
     for(const edge of cellEdges(a,b)){
      const other=edgeCells(edge).find(key=>key!==cellKey(a,b));
      if(roof.get(other)?.type!=='terrace'&&!Object.hasOwn(description.levels[index+1]?.level.cells??{},other))rail(edge,top);
     }
    }
    continue;
   }
   // Small eaves stay on the exterior edges; neighboring roof zones meet at their base edges.
   const exterior=(side)=>side.every(key=>!Object.hasOwn(level.cells,key));
   const west=exterior(Array.from({length:d},(_,i)=>cellKey(x-1,z+i)))?.09:0;
   const east=exterior(Array.from({length:d},(_,i)=>cellKey(x+w,z+i)))?.09:0;
   const north=exterior(Array.from({length:w},(_,i)=>cellKey(x+i,z-1)))?.10:0;
   const south=exterior(Array.from({length:w},(_,i)=>cellKey(x+i,z+d)))?.10:0;
   const ez=cz+(south-north)/2,ed=depth+north+south;
   if(spec.type==='flat'){
    block(4,spec.material,cx+(east-west)/2,top,ez,length+west+east,.16,ed,{color:spec.color});
    block(4,'pine',cx+(east-west)/2,top-.087,ez,length+west+east,.055,ed,{color:trim});
    continue;
   }
   const slope=spec.pitch*Math.PI/180;
   const run=spec.type==='gable'?length/2:length;
   const rise=run*Math.tan(slope);
   function pane(start,base,run,sign,eave,outer){
    const actual=run+eave+outer;
    const mid=start+(run-eave+outer)*.5;
    block(4,spec.material,mid,base+Math.tan(slope)*sign*(run-eave+outer)*.5,ez,actual/Math.cos(slope),.107,ed,{color:spec.color,rz:sign*slope});
    for(const end of [z0-north,z0+depth+south]){
     block(4,'pine',mid,base+Math.tan(slope)*sign*(run-eave+outer)*.5-.072,end,actual/Math.cos(slope)+.025,.095,.095,{color:trim,rz:sign*slope});
    }
   }
   pane(x0,top,run,1,west,spec.type==='shed'?east:0);
   if(spec.type==='gable')pane(x0+run,top+rise,run,-1,0,east);
   // The gable triangles sit under the roof instead of the wall above floor height.
   for(const end of [z0+.038,z0+depth-.038]){
    block(4,level.wall,x0+run/2,top,end,run,rise,.080,{shape:'wedge'});
    if(spec.type==='gable')block(4,level.wall,x0+run+run/2,top,end,run,rise,.080,{shape:'oppositeWedge'});
   }
   if(spec.type==='shed')block(4,level.wall,x0+length-.041,top+rise/2,cz,.082,rise,depth);
   if(spec.type==='gable')block(4,spec.material,x0+run,top+rise+.009,ez,.103,.11,ed,{color:spec.color});
  }
 }
 for(const batch of batches.values()){
  const {stage,levelIndex,shape,surface,occluding,items}=batch;
  const mesh=new THREE.InstancedMesh(assets[shape],surface,items.length);
  for(let i=0;i<items.length;i++)mesh.setMatrixAt(i,items[i]);
  mesh.castShadow=!ghost;mesh.receiveShadow=!ghost;
  mesh.computeBoundingSphere();
  root.add(mesh);sections.push({stage,levelIndex,occluding,mesh});meshes.push(mesh);
 }
 let maxStage=4,view={floor:-1,roof:true,walls:true};
 function visibility(){
  for(const {mesh,stage,levelIndex,occluding} of sections){
   const levelVisible=view.floor<0||levelIndex<=view.floor;
   const roofVisible=stage!==4||view.roof&&(view.floor<0||levelIndex<view.floor);
   const wallVisible=!occluding||view.walls;
   mesh.visible=stage<=maxStage&&levelVisible&&roofVisible&&wallVisible;
  }
 }
 function setPose(value){
  root.position.set(value.x,value.y,value.z);root.rotation.y=value.turn*Math.PI/2;
 }
 function dispose(){for(const mesh of meshes)mesh.dispose();root.removeFromParent()}
 if(pose)setPose(pose);
 return {
  root,description,setPose,dispose,
  setStage(value){maxStage=value;visibility()},
  setView(value){view={...view,...value};visibility()},
  setGhost(valid){for(const mesh of meshes)mesh.material=valid?assets.good:assets.bad},
 };
}
function doorOutward(level,key){
 const [axis]=edgePoint(key),neighbors=edgeCells(key);
 const present=neighbors.map(cell=>Object.hasOwn(level.cells,cell));
 if(present[0]===present[1])return null;
 const sign=present[0]?1:-1;
 return axis==='h'?[0,sign]:[sign,0];
}
export function createSiteBuildings(scene,world){
 const assets=createBuildAssets(),models=new Map();
 let ghost,clock=0,needsShadow=false;
 function sync(buildings,animateId){
  const ids=new Set(buildings.map(item=>item.id));
  for(const [id,old] of models){
   if(!ids.has(id)){old.house.dispose();models.delete(id);needsShadow=true}
  }
  for(const building of buildings){
   const old=models.get(building.id);
   if(old?.building===building)continue;
   old?.house.dispose();
   const pose=building;
   const house=createHouse(assets,building.plan,{terrain:world.terrain,pose});
   scene.add(house.root);
   const animating=building.id===animateId;
   if(animating)house.setStage(0);
   models.set(building.id,{house,building,animating,started:clock,stage:animating?0:4});
   needsShadow=true;
  }
 }
 function preview(plan,description,pose,valid){
  if(!plan){ghost?.house.dispose();ghost=undefined;return}
  if(ghost?.plan!==plan){
   ghost?.house.dispose();
   const house=createHouse(assets,plan,{description,ghost:assets.good});
   scene.add(house.root);ghost={plan,house};
  }
  ghost.house.setPose(pose);ghost.house.setGhost(valid);
 }
 function advance(dt){
  clock+=dt;
  for(const value of models.values()){
   if(!value.animating)continue;
   const stage=Math.min(4,Math.floor((clock-value.started)/.25));
   if(stage!==value.stage){value.stage=stage;value.house.setStage(stage);needsShadow=true}
   if(stage>=4)value.animating=false;
  }
  const changed=needsShadow;needsShadow=false;
  return changed;
 }
 function at(x,z){
  const result=[];
  for(const {building,house} of models.values()){
   const [px,pz]=rotatePoint(x-building.x,z-building.z,(4-building.turn)%4);
   result.push({building,slot:house.description.levels[0],x:px,z:pz});
  }
  return result;
 }
 function floorAt(x,z,natural){
  for(const value of at(x,z)){
   const key=cellKey(Math.floor(value.x/cellSize),Math.floor(value.z/cellSize));
   if(Object.hasOwn(value.slot.level.cells,key))return Math.max(natural,value.building.y);
   for(const [edge,wall] of value.slot.walls){
    if(wall.type!=='door')continue;
    const vector=doorOutward(value.slot.level,edge);
    if(!vector)continue;
    const [axis,x,z]=edgePoint(edge),isX=axis==='h';
    const dx=value.x-x*cellSize-(isX?half:0),dz=value.z-z*cellSize-(isX?0:half);
    const along=dx*vector[0]+dz*vector[1],cross=Math.abs(isX?dx:dz);
    if(along>=0&&along<.9&&cross<.52)return Math.max(natural,value.building.y+(natural-value.building.y)*along/.9);
   }
  }
  return natural;
 }
 function collision(x,z){
  for(const value of at(x,z)){
   for(const [key,wall] of value.slot.walls){
    const [axis,ex,ez]=edgePoint(key),horizontal=axis==='h';
    const along=horizontal?value.x-ex*cellSize:value.z-ez*cellSize;
    const across=horizontal?value.z-ez*cellSize:value.x-ex*cellSize;
    if(Math.abs(across)>.205||along<-.11||along>cellSize+.11)continue;
    if(wall.type==='door'&&Math.abs(along-half)<.29)continue;
    return true;
   }
   const cell=cellKey(Math.floor(value.x/cellSize),Math.floor(value.z/cellSize));
   if(value.slot.level.columns[cell]&&Math.abs(value.x/cellSize-Math.floor(value.x/cellSize)-.5)<.15&&Math.abs(value.z/cellSize-Math.floor(value.z/cellSize)-.5)<.15)return true;
  }
  return false;
 }
 function dispose(){
  ghost?.house.dispose();for(const value of models.values())value.house.dispose();
  assets.dispose();
 }
 return {sync,preview,advance,floorAt,collision,dispose};
}
