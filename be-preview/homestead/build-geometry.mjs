import {roomComponents,duskIntensity,lampSettings} from './light-budget.mjs?v=1';
import {furnitureCatalog} from './furniture-catalog.mjs?v=8';
import {resolvedPlacement} from './furniture-state.mjs?v=33';
import * as THREE from '../park-vendor/three.module.js';
import {gothicParts} from './build-heritage-mesh.mjs?v=1';
import {materials} from './build-materials.mjs?v=2';
import {cellSize,cellKey,cellPoint,edgePoint,edgeCells,cellEdges,floorSlab,describePlan,openingDimensions} from './build-plan.mjs?v=8';

import {localPoint,poseAngle,worldPoint} from './build-transform.mjs?v=1';
import {roofRectangles,blocksHouse,doorHinge,doorKey,doorOpenAngle,doorTarget,doorOutward,doorSpan,doorTop,edgeCenter,entryDepth,entrySteps,entryTread,entryProfile,entryWidth,houseCenter,surfaceCandidates,treadWidth,wallDepth} from './build-space.mjs?v=12';

import {axisAt,bay,pointAt,rectAt,edgeAt,stairAt,cellAt} from './build-metric.mjs?v=1';
import {roofProfile} from './build-roof-profile.mjs?v=1';
import {wallCourses} from './build-wall-profile.mjs?v=1';
import {createDetailBudget} from './build-render-budget.mjs?v=1';
import {makeInteriorStyler,normalizeInteriorStyle} from './interior-style.mjs?v=1';
import {floorFinish,foundationCourses,roofBattens} from './build-surface-profile.mjs?v=1';
const trim='#92765b',cutWood='#d7bd97';
const width=wallDepth;
const half=cellSize/2;
const makeKey=(id,color)=>id+'|'+(color??'');
// Neutral, gently patterned surfaces receive the same daylight as the island.
// Material IDs, inventory rates and collision geometry are intentionally unchanged.
const islandSurfaces={
 log:{kind:'logs',color:'#a58060'},pine:{kind:'planks',color:'#bf9b72'},
 fieldstone:{kind:'stone',color:'#a4a294'},thatch:{kind:'weave',color:'#b8a16b'},
 twig:{kind:'twigs',color:'#ab8963'},masonry:{kind:'brick',color:'#b79783'},
 hardwood:{kind:'planks',color:'#94775d'},marble:{kind:'marble',color:'#ddd9cc'},
 ceramic:{kind:'tile',color:'#e1d4bf'},tile:{kind:'roofTile',color:'#aa765c'},
 glass:{kind:'smooth',color:'#bdd4d5'},stained:{kind:'smooth',color:'#9dbfc0'},
 metal:{kind:'smooth',color:'#a7a9a1'}
};
function createTexture(kind){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d');let seed=17;
 const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const tone=(v,a=1)=>'rgba('+v+','+v+','+v+','+a+')';
 ctx.fillStyle='#f4f4f4';ctx.fillRect(0,0,128,128);
 if(kind==='logs'||kind==='planks'||kind==='twigs'||kind==='weave'||kind==='roofTile'){
  const rows={logs:8,planks:5,twigs:15,weave:16,roofTile:6}[kind],step=128/rows;
  for(let i=0;i<rows;i++){
   const y=i*step,base=225+Math.floor(next()*20);
   ctx.fillStyle=tone(base);ctx.fillRect(0,y,128,step);
   const grad=ctx.createLinearGradient(0,y,0,y+step);
   grad.addColorStop(0,tone(140,.18));grad.addColorStop(.33,tone(255,.45));grad.addColorStop(1,tone(135,.12));
   ctx.fillStyle=grad;ctx.fillRect(0,y,128,step);
   ctx.fillStyle=tone(120,kind==='logs'?.32:.18);ctx.fillRect(0,y,128,kind==='logs'?1.2:.8);
   if(kind==='weave'||kind==='twigs')for(let x=0;x<128;x+=5){ctx.fillStyle=tone(125,.12+next()*.1);ctx.fillRect(x+(i%2)*2,y,1.2,step)}
   if(kind==='roofTile')for(let x=(i%2)*16-32;x<128;x+=32){ctx.fillStyle=tone(125,.22);ctx.fillRect(x,y,1.1,step)}
   if(kind==='planks'||kind==='logs')for(let j=0;j<4;j++){
    const x=next()*128,cy=y+step*(.2+next()*.65);
    ctx.strokeStyle=tone(j%2?130:255,.13);ctx.lineWidth=.7;
    ctx.beginPath();ctx.moveTo(x-25,cy);ctx.bezierCurveTo(x-4,cy-1,x+14,cy+1,x+42,cy);ctx.stroke();
   }
  }
 }else if(kind==='stone'||kind==='brick'||kind==='tile'){
  const rows=kind==='brick'?5:kind==='tile'?4:4,step=128/rows;
  ctx.fillStyle='#d8d8d8';ctx.fillRect(0,0,128,128);
  for(let i=0;i<rows;i++){
   const span=kind==='stone'?42:kind==='brick'?64:32;
   for(let x=(i%2&&kind!=='tile'?-span/2:0);x<128;x+=span){
    const gap=kind==='stone'?2.4:1.5,y=i*step;
    ctx.fillStyle=tone(219+Math.floor(next()*30));
    ctx.beginPath();ctx.roundRect(x+gap,y+gap,span-gap*2,step-gap*2,kind==='stone'?4:1);ctx.fill();
    ctx.fillStyle=tone(255,.45);ctx.fillRect(x+gap+3,y+gap+2,span-gap*2-6,.8);
   }
  }
 }else if(kind==='marble'){
  for(let i=0;i<5;i++){const x=next()*128;ctx.strokeStyle=tone(130,.11);ctx.lineWidth=1+next();ctx.beginPath();ctx.moveTo(x-30,0);ctx.bezierCurveTo(x+20,35,x-25,90,x+35,128);ctx.stroke()}
 }
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}
export function createBuildAssets({mobile=false}={}){
 const textures=new Map(),surfaces=new Map();
 const box=new THREE.BoxGeometry(1,1,1);
 const roundPost=mobile?box:new THREE.CylinderGeometry(.5,.5,1,8,1,false);
 const roundCourse=mobile?box:roundPost.clone().rotateZ(Math.PI/2);
 // Chamfered box with broad faces and narrow edges, low-poly and bounded.
 function bevelBlock(){
  const shape=new THREE.Shape(),p=[[-.44,-.5],[.44,-.5],[.5,-.44],[.5,.44],[.44,.5],[-.44,.5],[-.5,.44],[-.5,-.44]];
  shape.moveTo(...p[0]);for(const point of p.slice(1))shape.lineTo(...point);shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:.88,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.025,bevelThickness:.06});
  g.translate(0,0,-.44);g.computeBoundingBox();
  const b=g.boundingBox;g.scale(1/(b.max.x-b.min.x),1/(b.max.y-b.min.y),1/(b.max.z-b.min.z));return g;
 }
 const bevelCourse=mobile?box:bevelBlock();
 // A tapered prism closes each sloped roof at its ends.
 const wedge=new THREE.BufferGeometry();
 const a=[-.5,0,-.5],b=[.5,0,-.5],c=[.5,1,-.5],d=[-.5,0,.5],e=[.5,0,.5],f=[.5,1,.5];
 const vertices=[],uv=[];
 for(const face of [[a,c,b],[d,e,f],[a,b,e],[a,e,d],[a,d,f],[a,f,c],[b,c,f],[b,f,e]]){
  for(const p of face){vertices.push(...p);uv.push(p[0]+.5,p[1]||p[2]+.5)}
 }
 wedge.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));wedge.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));wedge.computeVertexNormals();
 const oppositeWedge=wedge.clone().scale(-1,1,1);
 // Roof geometry is shared across preset/user-built houses. Unit mesh, y=0 at eaves.
 function roofShape(kind){
  const verts=[],uvs=[];
  const quad=(a,b,c,d)=>{for(const p of [a,b,c,a,c,d]){verts.push(...p);uvs.push(p[0]+.5,p[2]+.5)}};
  const ring=(r,y,rz=r)=>[[-r,y,-rz],[r,y,-rz],[r,y,rz],[-r,y,rz]];
  const bottom=ring(.5,0);
  const levels=kind==='mansard'?[ring(.36,.68,.36),ring(.10,1,.22)]:[ring(.001,1,.22)];
  let lower=bottom;for(const upper of levels){for(let i=0;i<4;i++)quad(lower[i],lower[(i+1)%4],upper[(i+1)%4],upper[i]);lower=upper}
  quad(lower[0],lower[1],lower[2],lower[3]);quad(bottom[3],bottom[2],bottom[1],bottom[0]);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.computeVertexNormals();return g;
 }
 const hipRoof=roofShape('hip'),mansardRoof=roofShape('mansard');
 const gothic=gothicParts.map(part=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(part.position,3));g.setIndex(part.index);g.computeVertexNormals();return {geometry:g,glass:/Glass/i.test(part.name)}});
 const sashHit=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});
 const good=new THREE.MeshStandardMaterial({color:'#8ecaa3',transparent:true,opacity:.56,depthWrite:false});
 const bad=new THREE.MeshStandardMaterial({color:'#df957f',transparent:true,opacity:.54,depthWrite:false});
 function surface(id,color,instanced=false){
  const entry=islandSurfaces[id]??islandSurfaces.pine;
  const shared=mobile&&instanced;
  const kind=shared?(color?'smooth':entry.kind):entry.kind;
  const key=shared?'instance:'+kind:makeKey(id,color);
  if(!surfaces.has(key)){
   if(!textures.has(kind)&&!(shared&&kind==='smooth'))textures.set(kind,createTexture(kind));
   surfaces.set(key,new THREE.MeshStandardMaterial({color:shared?'#ffffff':color??entry.color,map:textures.get(kind)??null,roughness:.96,metalness:0,side:THREE.DoubleSide}));
  }
  return surfaces.get(key);
 }
 function dispose(){
  for(const g of new Set([box,roundPost,roundCourse,bevelCourse]))g.dispose();hipRoof.dispose();mansardRoof.dispose();for(const p of gothic)p.geometry.dispose();wedge.dispose();oppositeWedge.dispose();good.dispose();bad.dispose();sashHit.dispose();
  for(const item of surfaces.values())item.dispose();
  for(const item of textures.values())item.dispose();
 }
 return {mobile,box,roundPost,roundCourse,bevelCourse,wedge,oppositeWedge,hipRoof,mansardRoof,gothic,good,bad,sashHit,surface,dispose};
}
export function createHouse(assets,plan,{description=describePlan(plan),terrain,pose,ghost,detailBudget=createDetailBudget()}={}){
 const root=new THREE.Group(),sections=[],meshes=[],batches=new Map(),openings=new Map();
 const roomMaps=description.levels.map(slot=>roomComponents(slot.level.cells,slot.walls));
 const windowMaterial=new THREE.MeshBasicMaterial({color:"#ffc98b",transparent:true,opacity:.68,depthWrite:false});
 const center=houseCenter(description),metric=description.metric;
 function wallSide(edge){
  const [x,z]=edgeCenter(edge,metric);
  return edge.startsWith('h:')?(z<center[1]?'north':'south'):(x<center[0]?'west':'east');
 }
 function makeOpening(edge,level,y,low,high,isDoor){
  const hinge=doorHinge(edge,level.height,isDoor?level.walls[edge]:{},metric),span=isDoor?hinge.span:openingDimensions({...level.walls[edge],type:'window'},level.height,edgeAt(metric,edge).length).width-.10;
  const [cx,cz]=edgeCenter(edge,metric),h=edge.startsWith('h:');
  const anchor=new THREE.Group(),pivot=new THREE.Group();
  const bottom=y+low+.019,openingHeight=isDoor?hinge.height:high-low-.045;
  anchor.position.set(isDoor?hinge.x:cx-(h?span/2:0),bottom,isDoor?hinge.z:cz-(h?0:span/2));
  anchor.rotation.y=hinge.base;
  if(isDoor&&level.walls[edge]?.mode==='slide')anchor.translateZ(.105);
  anchor.add(pivot);root.add(anchor);
  function piece(cx,cy,cz,w,height,d,color=trim){
   const mesh=new THREE.Mesh(assets.box,assets.surface('pine',color));
   mesh.position.set(cx,cy,cz);mesh.scale.set(w,height,d);
   mesh.castShadow=true;mesh.receiveShadow=true;
   mesh.userData.opening=key;
   pivot.add(mesh);
  }
  const key=doorKey(level,edge);
  let pane=null;
  if(isDoor){
   piece(span/2,openingHeight/2,0,span,openingHeight,.055,'#af8052');
   for(const x of [span*.25,span*.5,span*.75])piece(x,openingHeight/2,.028,.018,openingHeight-.025,.012,'#c59764');
   for(const y of [.23,openingHeight*.72])piece(span*.5,y,.034,span-.045,.092,.035);
   for(const z of [-.054,.054])piece(span-.105,Math.min(1.03,openingHeight*.55),z,.076,.051,.07,'#d4ac57');
  }else{
   const heritage=(level.walls[edge]?.frame||level.frame)==='heritage';
   if(heritage){
    for(const part of assets.gothic){
     const mesh=new THREE.Mesh(part.geometry,assets.surface('pine',part.glass?'#96bbc1':'#765a43'));
     mesh.position.set(span/2,openingHeight/2,0);mesh.scale.set(span,openingHeight,.068);mesh.userData.opening=key;pivot.add(mesh);
    }
   }else{
   for(const x of [.029,span-.029])piece(x,openingHeight/2,0,.058,openingHeight,.068);
   for(const y of [.035,openingHeight-.035])piece(span/2,y,0,span,.07,.066);
   piece(span/2,openingHeight/2,0,.041,openingHeight,.07);
   piece(span/2,openingHeight/2,0,span,.045,.068);
   }
   if(!ghost){
    pane=new THREE.Group();
    if(heritage){for(const part of assets.gothic)if(part.glass){const glow=new THREE.Mesh(part.geometry,windowMaterial);glow.position.set(span/2,openingHeight/2,0);glow.scale.set(span,openingHeight,.071);pane.add(glow)}}
    else{const glow=new THREE.Mesh(assets.box,windowMaterial);glow.position.set(span/2,openingHeight/2,0);glow.scale.set(span-.09,openingHeight-.1,.01);pane.add(glow)}
    pane.visible=false;pane.traverse(mesh=>{if(mesh.isMesh){mesh.userData.opening=key;mesh.raycast=()=>{}}});pivot.add(pane);
   }
   const hit=new THREE.Mesh(assets.box,assets.sashHit);
   hit.position.set(span/2,openingHeight/2,0);hit.scale.set(span,openingHeight,.015);
   hit.userData.opening=key;pivot.add(hit);
  }
  const state=isDoor?pose?.doors:pose?.windows,target=state?.[key]?(isDoor?doorTarget(level.walls[edge]):doorOpenAngle):0;
  pivot.userData.progress=target;
  pivot.rotation.y=isDoor&&level.walls[edge]?.mode==='slide'?0:target;
  if(isDoor&&level.walls[edge]?.mode==='slide')pivot.position.x=span*Math.min(1,Math.abs(target)*2/Math.PI);
  openings.set(key,{anchor,pivot,target,kind:isDoor?'door':'window',wall:isDoor?level.walls[edge]:null,edge,levelIndex,side:wallSide(edge),floor:y,base:bottom,pane});
 }

 const dummy=new THREE.Object3D();
 let levelIndex=0;
 function block(stage,material,cx,y,cz,w,h,d,{color,rz=0,ry=0,shape='box',occluding=false,side=''}={}){
  if(![cx,y,cz,w,h,d].every(Number.isFinite)||w===0||h===0||d===0)return;
  const instanceTint=!ghost&&assets.mobile?new THREE.Color(color??(islandSurfaces[material]??islandSurfaces.pine).color):null;
  const surface=ghost??assets.surface(material,color,true);
  const tag=[levelIndex,stage,shape,surface.id,occluding,side].join(':');
  if(!batches.has(tag))batches.set(tag,{levelIndex,stage,shape,surface,occluding,side,items:[],colors:[]});
  dummy.position.set(cx,y,cz);dummy.rotation.set(0,ry,rz,'YXZ');dummy.scale.set(w,h,d);
  dummy.updateMatrix();
  const batch=batches.get(tag);batch.items.push(dummy.matrix.clone());if(instanceTint)batch.colors.push(instanceTint);
 }
 function across(stage,mat,edge,y,w,h,d,shift=0,color,occluding=true){
  const [axis,x,z]=edgePoint(edge),isX=axis==='h';
  const p=edgeAt(metric,edge);
  block(stage,mat,p.x+(isX?shift:0),y,p.z+(isX?0:shift),
   isX?w:d,h,isX?d:w,{color,occluding,side:occluding?wallSide(edge):''});
 }
 function wallPanel(mat,edge,y,w,h,d,shift=0){
  if(w<=0||h<=0)return;
  const candidate=!ghost&&detailBudget.remaining>0?wallCourses(mat,w,h,d):null;
  const parts=candidate&&detailBudget.take(candidate.length,mat==='fieldstone'||mat==='masonry'?4:2)?candidate:null;
  if(!parts){across(2,mat,edge,y,w,h,d,shift);return}
  // A continuous narrow backing avoids see-through cracks; relief is
  // confined to the same wall thickness used by character/furniture collision.
  across(2,mat,edge,y,w,h,d*.58,shift);
  const p=edgeAt(metric,edge),isX=p.h,side=wallSide(edge);
  for(const item of parts){
   const along=shift+item.x;
   block(2,mat,p.x+(isX?along:0),y+item.y,p.z+(isX?0:along),item.w,item.h,item.d,
    {color:item.color,shape:item.shape,ry:isX?0:-Math.PI/2,occluding:true,side});
  }
 }
 function rail(edge,y){
  const length=edgeAt(metric,edge).length;
  across(2,'pine',edge,y+.75,length,.09,.09,0,trim,false);
  for(const offset of Array.from({length:Math.max(2,Math.ceil(length/.35))},(_,i)=>-length/2+.08+i*(length-.16)/(Math.max(2,Math.ceil(length/.35))-1)))across(2,'pine',edge,y+.36,.065,.74,.065,offset,trim,false);
 }
 for(const [index,slot] of description.levels.entries()){
  levelIndex=index;
  const {level,y,walls,holes,walks,roof,rails}=slot;
  const floorY=y;
  for(const [key,material] of Object.entries(level.cells)){
   const [x,z]=cellPoint(key),{x:cx,z:cz,w,d}=rectAt(metric,x,z);
   if(index===0){
    let height=.38;
    if(terrain&&pose){
     const [wx,wz]=worldPoint(pose,cx,cz);
     height=Math.max(.16,pose.y-terrain.sample(wx,wz).y+.12);
    }
    if(terrain?.experimental&&pose?.foundation==='stilts'){
     block(0,'pine',cx,floorY-height/2-.09,cz,.31,height,.31);
     block(0,'fieldstone',cx,floorY-height+.06,cz,.47,.26,.47);
     }else{
     block(0,'fieldstone',cx,floorY-height/2-.09,cz,w+.008,height,d+.008);
     // Only exposed foundation sides receive raised courses.
     if(!ghost&&detailBudget.remaining>0)for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){
      if(Object.hasOwn(level.cells,cellKey(x+dx,z+dz)))continue;
      const courses=foundationCourses(dx?d:w,Math.min(height,.84));if(!detailBudget.take(courses.length,4))continue;
      for(const p of courses){
       const sideX=cx+dx*(w/2-.018),sideZ=cz+dz*(d/2-.018);
       block(0,'fieldstone',sideX+(dz?p.x:0),floorY-.09-Math.min(height,.84)/2+p.y,sideZ+(dx?p.x:0),p.w,p.h,.036,{color:p.color,shape:'bevelCourse',ry:dx?Math.PI/2:0});
      }
     }
    }
   }
   if(!holes.has(key)){
    const mat=material||level.floor,candidate=!ghost&&detailBudget.remaining>0?floorFinish(mat,w,d):null,finish=candidate&&detailBudget.take(candidate.length)?candidate:null;
    if(!finish)block(1,mat,cx,floorY-.055,cz,w+.016,.13,d+.016);
    else{
     block(1,mat,cx,floorY-.065,cz,w+.008,.11,d+.008);
     for(const p of finish)block(1,mat,cx+p.x,floorY-.009,cz+p.z,p.w,.036,p.d,{color:p.color,shape:'box'});
    }
   }
  }
  for(const [key,material] of Object.entries(level.columns)){
   const [x,z]=cellPoint(key),[cx,cz]=pointAt(metric,x+.5,z+.5);
   if(!index&&!Object.hasOwn(level.cells,key)){
    const [wx,wz]=worldPoint(pose??{x:0,z:0},cx,cz);
    const h=terrain&&pose?Math.max(.21,pose.y-terrain.sample(wx,wz).y+.1):.30;
    block(0,'fieldstone',cx,y-h/2,cz,.51,h,.51);
   }
   block(2,material,cx,y+level.height/2,cz,.25,level.height,.25,{shape:material==='log'||material==='twig'?'roundPost':'box'});
   block(2,material,cx,y+level.height-.09,cz,.34,.16,.34);
  }
  const wallHeight=level.height;
  for(const [edge,wall] of walls){
   const mat=wall.material||level.wall,style=wall.frame||level.frame,wallLength=edgeAt(metric,edge).length;
   if(style==='timber'&&wall.type==='wall'){
    for(const i of [-1,1])across(3,'pine',edge,y+wallHeight/2,.10,wallHeight,.19,i*(wallLength/2-.12),trim);
    const [cx,cz]=edgeCenter(edge,metric),h=edge.startsWith('h:'),height=wallHeight*.87,run=wallLength*.82;
    block(3,'pine',cx,y+wallHeight/2,cz,Math.hypot(height,run),.095,.195,{rz:Math.atan2(height,run),ry:h?0:-Math.PI/2,color:trim,occluding:true,side:wallSide(edge)});
   }
   if(wall.type==='wall')wallPanel(mat,edge,y+wallHeight/2,wallLength+.016,wallHeight,width);
   else{
    const door=wall.type==='door';
    const dimensions=openingDimensions(wall,wallHeight,wallLength),span=dimensions.width;
    const openingLow=dimensions.low,openingHigh=dimensions.top;
    if(!ghost)makeOpening(edge,level,y,openingLow,openingHigh,door);
    const remainder=(wallLength-span)/2;
    for(const side of [-1,1]){
     wallPanel(mat,edge,y+wallHeight/2,remainder+.014,wallHeight,width,side*(span/2+remainder/2));
     across(3,'pine',edge,y+(openingHigh+openingLow)/2,style==='trim'?.11:.077,openingHigh-openingLow+.04,.182,side*(span/2-.038),trim);
    }
    if(openingLow>0)wallPanel(mat,edge,y+openingLow/2,span+.014,openingLow,width);
    const crown=wallHeight-openingHigh;
    wallPanel(mat,edge,y+openingHigh+crown/2,span+.014,crown,width);
    across(3,'pine',edge,y+openingHigh-.025,span+.09,style==='trim'?.115:.078,.194,0,trim);
    if(door&&index===0){
     const outward=doorOutward(level,edge);
     if(outward){
      const [axis,gx,gz]=edgePoint(edge),isX=axis==='h';
      const [sx,sz]=edgeCenter(edge,metric);
      const profile=terrain&&pose?entryProfile(terrain,pose,sx,sz,...outward):{depth:entryDepth,steps:entrySteps,tread:entryTread,height:-.33};
      const diff=terrain&&pose?Math.max(.08,pose.y-profile.height):.33;
      for(let step=0;step<profile.steps;step++){
       const offset=(step+.5)*profile.tread;
       const bx=sx+outward[0]*offset,bz=sz+outward[1]*offset;
       const height=Math.max(.046,diff*(1-step/profile.steps));
       if(terrain?.experimental&&pose?.foundation==='stilts'){
        block(0,'pine',bx,-diff+height-.065,bz,isX?entryWidth:profile.tread+.012,.13,isX?profile.tread+.012:entryWidth);
        if(step%4===0){const [wx,wz]=worldPoint(pose,bx,bz),bottom=terrain.sample(wx,wz).y-pose.y,top=-diff+height-.13,h=Math.max(.08,top-bottom);block(0,'pine',bx,bottom+h/2,bz,.22,h,.22)}
       }else block(0,'fieldstone',bx,-diff+height*.5,bz,isX?entryWidth:profile.tread+.012,height,isX?profile.tread+.012:entryWidth);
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
   across(2,'pine',edge,y+wallHeight-.055,wallLength+.025,.10,.164,0,trim);
   if(wall.type!=='door')across(2,'pine',edge,y+.048,wallLength+.018,.070,.154,0,trim);
  }
  for(const edge of rails)rail(edge,y);
  for(const stair of walks){
   const steps=stair.steps,{x:sx,z:sz,run}=stairAt(metric,stair);
   const rise=(wallHeight+floorSlab)/steps;
   for(let n=0;n<steps;n++){
    const distance=(n+.5)*run/steps;
    const cx=sx+stair.dx*distance,cz=sz+stair.dz*distance;
    const top=y+rise*(n+1);
    block(2,'pine',cx,top-.064,cz,stair.dx?run/steps+.016:treadWidth,.126,stair.dz?run/steps+.016:treadWidth);
    // Thin risers and side posts keep the stair readable in the cutaway.
    block(2,'pine',cx,top-.16,cz,stair.dx?.084:treadWidth-.04,.17,stair.dz?.084:treadWidth-.04,{color:trim});
    if(n%4===0)block(2,'pine',cx+stair.dz*(treadWidth/2-.04),top+.30,cz-stair.dx*(treadWidth/2-.04),.075,.62,.075,{color:trim});
   }
  }
  const top=y+wallHeight+floorSlab*.35;
  for(const {x,z,w,d,spec} of roofRectangles(roof)){
   const [x0,z0]=pointAt(metric,x,z),[x1,z1]=pointAt(metric,x+w,z+d),length=x1-x0,depth=z1-z0;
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
   const west=exterior(Array.from({length:d},(_,i)=>cellKey(x-1,z+i)))?.19:0;
   const east=exterior(Array.from({length:d},(_,i)=>cellKey(x+w,z+i)))?.19:0;
   const north=exterior(Array.from({length:w},(_,i)=>cellKey(x+i,z-1)))?.20:0;
   const south=exterior(Array.from({length:w},(_,i)=>cellKey(x+i,z+d)))?.20:0;
   const ez=cz+(south-north)/2,ed=depth+north+south;
   if(spec.type==='flat'){
    block(4,spec.material,cx+(east-west)/2,top,ez,length+west+east,.16,ed,{color:spec.color});
    block(4,'pine',cx+(east-west)/2,top-.087,ez,length+west+east,.055,ed,{color:trim});
    continue;
   }
   const slope=spec.pitch*Math.PI/180;
   if(spec.type==='hip'||spec.type==='mansard'){
    const a=length+west+east,b=ed,rot=a>b,short=Math.min(a,b),long=Math.max(a,b);
    const rise=Math.max(.32,short*.5*Math.tan(slope)*(spec.type==='mansard'?1.18:1));
    block(4,spec.material,cx+(east-west)/2,top,ez,short,rise,long,{color:spec.color,shape:spec.type==='hip'?'hipRoof':'mansardRoof',ry:rot?Math.PI/2:0});
    for(const dz of [-1,1])block(4,'pine',cx+(east-west)/2,top-.045,ez+dz*b/2,a,.095,.10,{color:trim});
    for(const dx of [-1,1])block(4,'pine',cx+(east-west)/2+dx*a/2,top-.045,ez,.10,.095,b,{color:trim});
    continue;
   }
   const profile=roofProfile({x,z,w,d,spec},metric),rot=profile.rotate,short=profile.short,long=profile.long;
   const acrossEave=rot?[north,south]:[west,east],alongEave=rot?[west,east]:[north,south];
   const acrossStart=rot?z0:x0,alongStart=rot?x0:z0;
   const alongCenter=alongStart+long/2+(alongEave[1]-alongEave[0])/2,alongLength=long+alongEave[0]+alongEave[1];
   const rotation=rot?-Math.PI/2:0;
   function roofBlock(u,v,y0,w0,h0,d0,opts={}){
    block(4,opts.mat??spec.material,rot?v:u,y0,rot?u:v,w0,h0,d0,{...opts,ry:rotation+(opts.ry??0)});
   }
   const run=spec.type==='gable'?short/2:short,rise=run*Math.tan(slope);
   function pane(a,b,yA,yB){
    const u=(a+b)/2,dy=yB-yA,angle=Math.atan2(dy,b-a),span=Math.hypot(b-a,dy);
    roofBlock(u,alongCenter,top+(yA+yB)/2,span,.107,alongLength,{color:spec.color,rz:angle});
    const battens=!ghost&&detailBudget.remaining>0?roofBattens(spec.material,span,alongLength):[];
    if(detailBudget.take(battens.length))for(const p of battens){
     roofBlock(u+p.x*Math.cos(angle)-.06*Math.sin(angle),alongCenter,top+(yA+yB)/2+p.x*Math.sin(angle)+.06*Math.cos(angle),p.w,p.h,p.d,{color:spec.color,rz:angle});
    }
    for(const v of [alongStart-alongEave[0],alongStart+long+alongEave[1]])
     roofBlock(u,v,top+(yA+yB)/2-.072,span+.025,.095,.095,{mat:'pine',color:trim,rz:angle});
   }
   pane(acrossStart-acrossEave[0],acrossStart+run+(spec.type==='shed'?acrossEave[1]:0),-acrossEave[0]*Math.tan(slope),rise+(spec.type==='shed'?acrossEave[1]*Math.tan(slope):0));
   if(spec.type==='gable')pane(acrossStart+run,acrossStart+short+acrossEave[1],rise,-acrossEave[1]*Math.tan(slope));
   for(const v of [alongStart+.038,alongStart+long-.038]){
    roofBlock(acrossStart+run/2,v,top,run,rise,.080,{mat:level.wall,shape:'wedge'});
    if(spec.type==='gable')roofBlock(acrossStart+run*1.5,v,top,run,rise,.080,{mat:level.wall,shape:'oppositeWedge'});
   }
   if(spec.type==='shed')roofBlock(acrossStart+short-.041,alongStart+long/2,top+rise/2,.082,rise,long,{mat:level.wall});
   if(spec.type==='gable')roofBlock(acrossStart+run,alongCenter,top+rise+.009,.103,.11,alongLength,{color:spec.color});

  }
 }
 for(const batch of batches.values()){
  const {stage,levelIndex,shape,surface,occluding,side,items,colors}=batch;
  const mesh=new THREE.InstancedMesh(assets[shape],surface,items.length);
  for(let i=0;i<items.length;i++){mesh.setMatrixAt(i,items[i]);if(colors[i])mesh.setColorAt(i,colors[i])}
  mesh.castShadow=!ghost&&(!assets.mobile||stage===2||stage===4);mesh.receiveShadow=!ghost;
  mesh.computeBoundingSphere();
  root.add(mesh);sections.push({stage,levelIndex,occluding,mesh,side});meshes.push(mesh);
 }
 const interiorStyler=makeInteriorStyler(root);
 let maxStage=4,view={floor:-1,roof:true,walls:true,cut:'full',near:null,style:'natural'};
 function nearSide(side){
  return Boolean(view.near&&view.near.has(side));
 }
 function visibility(){
  for(const {mesh,stage,levelIndex,occluding,side} of sections){
   const levelVisible=view.floor<0||levelIndex<=view.floor;
   const roofVisible=stage!==4||view.roof&&(view.floor<0||levelIndex<view.floor);
   const cut=occluding&&levelIndex===view.floor&&nearSide(side);
   const wallVisible=!occluding||view.walls&&(!cut||view.cut!=='cut');
   const scale=cut&&view.cut==='half'?.5:1;
   mesh.visible=stage<=maxStage&&levelVisible&&roofVisible&&wallVisible;
   mesh.scale.y=scale;mesh.position.y=description.levels[levelIndex].y*(1-scale);
  }
  for(const {anchor,levelIndex,side,floor,base} of openings.values()){
   const cut=levelIndex===view.floor&&nearSide(side);
   const scale=cut&&view.cut==='half'?.5:1;
   anchor.visible=maxStage>=3&&(view.floor<0||levelIndex<=view.floor)&&view.walls&&(!cut||view.cut!=='cut');
   anchor.scale.y=scale;anchor.position.y=floor+(base-floor)*scale;
  }
 }
 function setPose(value){
  root.position.set(value.x,value.y,value.z);root.rotation.y=poseAngle(value);
 }
 function setOpeningStates(building){
  for(const [key,opening] of openings){
   const state=opening.kind==='door'?building.doors:building.windows;
   opening.target=state?.[key]?(opening.kind==='door'?doorTarget(opening.wall):doorOpenAngle):0;
  }
 }
 function animateOpenings(dt){
  let changed=false;
  for(const {pivot,target,wall,edge,levelIndex} of openings.values()){
   const current=pivot.userData.progress??pivot.rotation.y;
   const error=target-current;
   if(!error)continue;
   const progress=Math.abs(error)<.004?target:current+error*(1-Math.exp(-dt*15));
   pivot.userData.progress=progress;
   if(wall?.mode==='slide'){pivot.rotation.y=0;pivot.position.x=doorHinge(edge,plan.levels[levelIndex].height,wall,metric).span*Math.min(1,Math.abs(progress)*2/Math.PI)}else pivot.rotation.y=progress;
   changed=true;
  }
  return changed;
 }
 function dispose(){interiorStyler.dispose();for(const mesh of meshes)mesh.dispose();windowMaterial.dispose();root.removeFromParent()}
 if(pose)setPose(pose);
 return {
  root,description,openings,roomMaps,setPose,dispose,setOpeningStates,animateOpenings,
  setStage(value){maxStage=value;visibility()},
  setView(value){view={...view,...value};interiorStyler.set(view.style);visibility()},
  setGhost(valid){for(const mesh of meshes)mesh.material=valid?assets.good:assets.bad},
 };
}
export function createSiteBuildings(scene,world,{mobile=false,recovery=false}={}){
 const assets=createBuildAssets({mobile}),models=new Map();
 let ghost,clock=0,needsShadow=false,movingId;
 function sync(buildings,animateId){
  lastFurniture=null;
  const detailBudget=createDetailBudget({mobile,recovery});
  const ids=new Set(buildings.map(item=>item.id));
  for(const [id,old] of models){
   if(!ids.has(id)){old.house.dispose();models.delete(id);needsShadow=true}
  }
  for(const building of buildings){
   const old=models.get(building.id);
   if(old?.building===building)continue;
   if(old?.building.plan===building.plan&&old.building.x===building.x&&old.building.z===building.z&&old.building.y===building.y&&poseAngle(old.building)===poseAngle(building)&&old.building.foundation===building.foundation){
    old.building=building;old.house.setOpeningStates(building);needsShadow=true;continue;
   }
   old?.house.dispose();if(inside===building.id)lastView='';
   const pose=building;
   const house=createHouse(assets,building.plan,{terrain:world.terrain,pose,detailBudget});
   scene.add(house.root);
   house.root.visible=building.id!==movingId;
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
   if(value.house.animateOpenings(dt))needsShadow=true;
   if(!value.animating)continue;
   const stage=Math.min(4,Math.floor((clock-value.started)/.25));
   if(stage!==value.stage){value.stage=stage;value.house.setStage(stage);needsShadow=true}
   if(stage>=4)value.animating=false;
  }
  const changed=needsShadow;needsShadow=false;
  return changed;
 }
 function floors(x,z){
  return [...models.values()].flatMap(({building,house})=>surfaceCandidates(house.description,building,world.terrain,x,z,true));
 }
 function collision(x,z,feet,head,radius){
  return [...models.values()].some(({building,house})=>blocksHouse(house.description,building,x,z,feet,head,
   key=>house.openings.get(key)?.pivot.userData.progress??0,radius));
 }
 function pick(raycaster){
  const targets=[];
  for(const model of models.values()){
   if(!model.house.root.visible)continue;
   model.house.root.updateMatrixWorld(true);
   model.house.root.traverseVisible(mesh=>{if(mesh.isMesh)targets.push(mesh)});
  }
  const hit=raycaster.intersectObjects(targets,false)[0];
  if(!hit)return null;
  let node=hit.object;
  while(node&&node.parent!==scene)node=node.parent;
  for(const {building,house} of models.values()){
   if(house.root!==node)continue;
   const key=hit.object.userData.opening;
   return {building,key,point:hit.point,distance:hit.distance};
  }
  return null;
 }
 let inside=null,lastView='';
 function cutaway(id,floor,cut,position,style='natural'){
  if(inside!==id){
   models.get(inside)?.house.setView({floor:-1,roof:true,walls:true,cut:'full',near:null,style:'natural'});
   inside=id;lastView='';
  }
  const model=models.get(id);
  if(!model)return false;
  const {house,building}=model,[cx,cz]=houseCenter(house.description);
  const [x,z]=localPoint(building,position.x,position.z);
  const near=new Set();
  if(Math.abs(x-cx)>.12)near.add(x<cx?'west':'east');
  if(Math.abs(z-cz)>.12)near.add(z<cz?'north':'south');
  const state=[floor,cut,normalizeInteriorStyle(style),...near].join(':');
  if(state===lastView)return false;
  lastView=state;
  house.setView({floor,roof:false,walls:true,cut,near,style});
  return true;
 }
 function entry(id){
  const model=models.get(id);
  if(!model)return null;
  const {building,house}=model,slot=house.description.levels[0];
  for(const [edge,wall] of slot.walls){
   if(wall.type!=='door')continue;
   const out=doorOutward(slot.level,edge);
   if(!out)continue;
   const [x,z]=edgeCenter(edge,house.description.metric),run=entryProfile(world.terrain,building,x,z,...out).depth+.35,[px,pz]=worldPoint(building,x+out[0]*run,z+out[1]*run);
   const [tx,tz]=worldPoint(building,x,z);
   return {x:px,z:pz,yaw:Math.atan2(tx-px,pz-tz)};
  }
  return null;
 }
 function setMoving(id){
  if(movingId===id)return;
  const prior=models.get(movingId);
  if(prior)prior.house.root.visible=true;
  movingId=id;
  const current=models.get(id);
  if(current)current.house.root.visible=false;
  needsShadow=true;
 }
 let lastFurniture=null,lastNight=null,lastModelCount=-1;
 function windowLighting(furniture,daylight){
  const night=duskIntensity(daylight)>.05;
  if(lastFurniture===furniture&&lastNight===night&&lastModelCount===models.size)return false;
  lastFurniture=furniture;lastNight=night;lastModelCount=models.size;
  const lampRooms=new Set();if(night)for(const row of furniture.items){
   if(!row.interaction.on||furnitureCatalog[row.modelId]?.switch!=='lamp'||lampSettings(row.interaction).brightness<=0)continue;
   const p=resolvedPlacement(row,furniture.items),model=models.get(p?.buildingId);if(!model)continue;
   const index=model.building.plan.levels.findIndex(l=>l.id===p.levelId);if(index<0)continue;
   const room=model.house.roomMaps[index].get(cellAt(model.house.description.metric,p.x,p.z));if(room!==undefined)lampRooms.add(p.buildingId+':'+index+':'+room);
  }
  let changed=false;
  for(const {building,house} of models.values())for(const {pane,edge,levelIndex} of house.openings.values()){
   if(!pane)continue;const rooms=house.roomMaps[levelIndex],visible=night&&edgeCells(edge).some(key=>lampRooms.has(building.id+':'+levelIndex+':'+rooms.get(key)));
   if(pane.visible!==visible){pane.visible=visible;changed=true}
  }
  return changed;
 }
 function opening(id,key){return models.get(id)?.house.openings.get(key)}
 function dispose(){
  ghost?.house.dispose();for(const value of models.values())value.house.dispose();
  assets.dispose();
 }
 return {sync,preview,advance,floors,collision,pick,cutaway,entry,opening,setMoving,windowLighting,dispose};
}

