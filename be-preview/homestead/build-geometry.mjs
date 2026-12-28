import {villaDetail} from './villa-detail.mjs?v=1';
import {contactMap,finishSurface,finishGlass} from './villa-finish.mjs?v=3';
import {villaPool,jiangnanGardenPool} from './villa-fixed-infrastructure.mjs?v=4';
import {basementGuards,courtRailHeight,glassCourtCell} from './basement-guards.mjs?v=2';
import {roomDaylight} from './window-daylight.mjs?v=2';
import {markHome} from './startup-diagnostics.mjs?v=1';
import {roomComponents,duskIntensity,lampSettings} from './light-budget.mjs?v=1';
import {furnitureCatalog} from './furniture-catalog.mjs?v=8';
import {resolvedPlacement} from './furniture-state.mjs?v=33';
import * as THREE from '../park-vendor/three.module.js';
import {gothicParts} from './build-heritage-mesh.mjs?v=1';
import {materials} from './build-materials.mjs?v=2';
import {cellSize,cellKey,cellPoint,edgePoint,edgeCells,cellEdges,floorSlab,describePlan,openingDimensions} from './build-plan.mjs?v=21';

import {localPoint,poseAngle,worldPoint} from './build-transform.mjs?v=1';
import {blocksDoor,blocksGrandCourtGate,grandCourtRoofRectangles,grandCourtLandscape,grandMoonPortal,grandCourtFront,jiangnanTeaPavilion,modernMoonPortal,moonPortalHalfWidth,modernGardenWallHeight,jiangnanPortal,gardenArchHalfWidth,roofRectangles,blocksHouse,doorHinge,doorKey,doorOpenAngle,doorTarget,doorOutward,doorSpan,doorTop,edgeCenter,entryDepth,entrySteps,entryTread,entryProfile,entryWidth,houseCenter,surfaceCandidates,treadWidth,wallDepth} from './build-space.mjs?v=40';

import {axisAt,bay,pointAt,rectAt,edgeAt,stairAt,cellAt} from './build-metric.mjs?v=2';
import {roofProfile} from './build-roof-profile.mjs?v=1';
const trim='#92765b',cutWood='#d7bd97';
const width=wallDepth;
const half=cellSize/2;
const makeKey=(id,color)=>id+'|'+(color??'');
// Neutral, gently patterned surfaces receive the same daylight as the island.
// Material IDs, inventory rates and collision geometry are intentionally unchanged.
const islandSurfaces={
 limestone:{kind:'smooth',color:'#e5dfd1'},walnut:{kind:'planks',color:'#654b3d'},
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
export function createBuildAssets(){
 const textures=new Map(),surfaces=new Map();
 const box=new THREE.BoxGeometry(1,1,1);
 const gardenStone=new THREE.IcosahedronGeometry(.5,1),gardenFoliage=new THREE.IcosahedronGeometry(.5,1),gardenBed=new THREE.CylinderGeometry(.5,.5,1,40),gardenBranch=new THREE.CylinderGeometry(.34,.5,1,7);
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
 // Shared low-poly curved hip: four slope bands, with the corner tips raised.
 // The central ridge stays at the same datum as the ordinary hip roof.
 const jiangnanRoof=(()=>{
  const pos=[],uv=[];
  const tri=(a,b,c)=>{for(const p of [a,b,c]){pos.push(...p);uv.push(p[0]+.5,p[2]+.5)}};
  const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)};
  const bands=[0,.18,.42,.70,1];
  const rings=bands.map(t=>{
   const x=.5-.499*t,z=.5-.28*t,y=t*t*.42+t*.58;
   const cornerLift=.075*(1-t)**3;
   return [[-x,y+cornerLift,-z],[0,y,-z],[x,y+cornerLift,-z],[x,y,0],[x,y+cornerLift,z],[0,y,z],[-x,y+cornerLift,z],[-x,y,0]];
  });
  for(let j=1;j<rings.length;j++)for(let i=0;i<8;i++)quad(rings[j-1][i],rings[j-1][(i+1)%8],rings[j][(i+1)%8],rings[j][i]);
  const ridge=rings.at(-1);for(let i=0;i<8;i++)tri([0,1,0],ridge[i],ridge[(i+1)%8]);
  // Thin closed eave underside, matching the elevated corner contour.
  const base=rings[0];for(let i=0;i<8;i++){const a=base[i],b=base[(i+1)%8];quad(a,b,[b[0],-.035,b[2]],[a[0],-.035,a[2]]);tri([0,-.035,0],[a[0],-.035,a[2]],[b[0],-.035,b[2]])}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
 })();
 const gothic=gothicParts.map(part=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(part.position,3));g.setIndex(part.index);g.computeVertexNormals();return {geometry:g,glass:/Glass/i.test(part.name)}});
 const floorGlass=new THREE.MeshBasicMaterial({color:'#b6d6d5',transparent:true,opacity:.20,depthWrite:false,side:THREE.FrontSide});
 const clearGlass=new THREE.MeshBasicMaterial({color:'#dcece7',transparent:true,opacity:.075,depthWrite:false,side:THREE.FrontSide});
 const privacyGlass=new THREE.MeshStandardMaterial({color:'#d7ded7',roughness:.92,metalness:0});
 const sashHit=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});
 const good=new THREE.MeshStandardMaterial({color:'#8ecaa3',transparent:true,opacity:.56,depthWrite:false});
 const bad=new THREE.MeshStandardMaterial({color:'#df957f',transparent:true,opacity:.54,depthWrite:false});
 function surface(id,color){
  const key=makeKey(id,color);
  if(!surfaces.has(key)){
   const entry=islandSurfaces[id]??islandSurfaces.pine;
   const kind=entry.kind;
   if(!textures.has(kind))textures.set(kind,createTexture(kind));
   surfaces.set(key,new THREE.MeshStandardMaterial({color:color??entry.color,map:textures.get(kind),roughness:.96,metalness:0,side:THREE.DoubleSide}));
  }
  return surfaces.get(key);
 }
 function dispose(){
  box.dispose();gardenStone.dispose();gardenFoliage.dispose();gardenBed.dispose();gardenBranch.dispose();hipRoof.dispose();mansardRoof.dispose();jiangnanRoof.dispose();for(const p of gothic)p.geometry.dispose();wedge.dispose();oppositeWedge.dispose();good.dispose();bad.dispose();sashHit.dispose();clearGlass.dispose();floorGlass.dispose();privacyGlass.dispose();
  for(const item of surfaces.values())item.dispose();
  for(const item of textures.values()){item.dispose();const canvas=item.image;if(canvas){canvas.width=canvas.height=1}}
  textures.clear();surfaces.clear();
 }
 return {box,gardenStone,gardenFoliage,gardenBed,gardenBranch,wedge,oppositeWedge,hipRoof,mansardRoof,jiangnanRoof,gothic,good,bad,sashHit,clearGlass,floorGlass,privacyGlass,surface,dispose};
}
export function createHouse(assets,plan,{description=describePlan(plan),terrain,pose,ghost}={}){
 const integrated=!ghost&&description.levels[0]?.level.id==='modern-canopy-villa-floor-b1';
 const finish=integrated?contactMap(description.levels.map(s=>s.y),[-6,-4,22,26]):null;
 const clearGlass=finish?finishGlass(assets.clearGlass.clone()):assets.clearGlass;
 const floorGlass=finish?finishGlass(assets.floorGlass.clone()):assets.floorGlass;
 // Keep pick proxies in the scene for raycasting. A hidden material
 // suppresses render submission without hiding the pickable object.
 const hitMaterial=integrated?assets.sashHit.clone():assets.sashHit;
 if(integrated)hitMaterial.visible=false;
 const hardware=[];
 const finishes=new Map();
 const waterBounds=finish?villaPool(description):null;
 const poolWater=waterBounds?finishSurface(new THREE.MeshStandardMaterial({color:0xffffff}),'coveredPool',finish,
  [waterBounds.x0,waterBounds.z0,waterBounds.x1,waterBounds.z1]):null;
 function surfaceFor(id,color){
  const shared=assets.surface(id,color);
  if(!finish)return shared;
  if(!finishes.has(shared))finishes.set(shared,finishSurface(shared.clone(),id,finish));
  return finishes.get(shared);
 }
 const root=new THREE.Group(),sections=[],meshes=[],batches=new Map(),openings=new Map();
 // Cache local transforms; explicitly refresh nodes whenever their pose changes.
 function cacheLocal(node){node.updateMatrix();node.matrixAutoUpdate=false;return node}
 cacheLocal(root);
 const roomMaps=description.levels.map(slot=>roomComponents(slot.level.cells,slot.walls));
 if(finish)for(const [index,slot] of description.levels.entries()){
  const spans=[];
  for(const [edge,wall] of slot.walls){
   const {x,z,length,h}=edgeAt(slot.metric,edge);
   const cells=edgeCells(edge),inside=cells.filter(k=>Object.hasOwn(slot.level.cells,k)&&!slot.level.decks[k]);
   const outside=cells.find(k=>k!==inside[0]);
   const glazed=wall.type==='window'||(wall.type==='door'&&wall.frame==='panoramic');
   const openSky=index!==0||(slot.level.decks[outside]&&!Object.hasOwn(description.levels[1].level.cells,outside));
   const lit=glazed&&inside.length===1&&openSky;
   const width=lit?openingDimensions(wall,slot.level.height,length).width:length;
   const a=h?width/2:0,b=h?0:width/2;
   spans.push([x-a,z-b,x+a,z+b,lit?(width<1?.4:1):0]);
  }
  finish.bake(index,spans);
 }
 const windowMaterial=new THREE.MeshBasicMaterial({color:"#ffc98b",transparent:true,opacity:.68,depthWrite:false});
 const center=houseCenter(description),metric=description.metric;
 function wallSide(edge){
  const [x,z]=edgeCenter(edge,metric);
  return edge.startsWith('h:')?(z<center[1]?'north':'south'):(x<center[0]?'west':'east');
 }
 function makeOpening(edge,level,y,low,high,isDoor){
  const hinge=doorHinge(edge,level.height,isDoor?level.walls[edge]:{},metric),span=isDoor?hinge.span:openingDimensions({...level.walls[edge],type:'window'},level.height,edgeAt(metric,edge).length).width-.10;
  const [cx,cz]=edgeCenter(edge,metric),h=edge.startsWith('h:');
  const anchor=new THREE.Group(),pivot=new THREE.Group(),doubleGate=isDoor&&grandCourtFront(level,edge),leaves=doubleGate?[new THREE.Group(),new THREE.Group()]:null;
  if(leaves){pivot.add(...leaves);leaves[1].position.x=span;}
  const bottom=y+low+.019,openingHeight=isDoor?hinge.height:high-low-.045;
  anchor.position.set(isDoor?hinge.x:cx-(h?span/2:0),bottom,isDoor?hinge.z:cz-(h?0:span/2));
  anchor.rotation.y=hinge.base;
  if(isDoor&&!doubleGate&&level.walls[edge]?.mode==='slide')anchor.translateZ(.105);
  anchor.add(pivot);root.add(anchor);
  // Batch opaque pieces per moving sash, never across independently moving doors.
  const pieces=new Map();let leafIndex=0;
  function piece(cx,cy,cz,w,height,d,color=trim){
   const surface=assets.surface('pine',color);
   const group=leaves?leaves[leafIndex]:pivot;
   if(!pieces.has(group))pieces.set(group,new Map());const batch=pieces.get(group);
   if(!batch.has(surface))batch.set(surface,[]);
   batch.get(surface).push(new THREE.Matrix4().makeScale(w,height,d).setPosition(cx-(leaves&&leafIndex===1?span:0),cy,cz));
  }
  const key=doorKey(level,edge);
  let pane=null;
  if(isDoor&&grandCourtFront(level,edge)){
   // Two vertically ribbed leaves hinged at opposite jambs.
   const half=span/2,gap=.025;
   for(const side of [0,1]){
    leafIndex=side;
    const start=side*half+gap/2,w=half-gap;
    piece(start+w/2,openingHeight/2,0,w,openingHeight-.025,.045,'#514238');
    const count=Math.max(4,Math.floor(w/.085));
    for(let i=0;i<count;i++)for(const z of [-.032,.032])
     piece(start+(i+.5)*w/count,openingHeight/2,z,.035,openingHeight-.04,.018,'#77604c');
    for(const z of [-.052,.052])piece(side?start+.075:start+w-.075,openingHeight*.48,z,.024,.23,.035,'#383a36');
   }
  }else if(isDoor&&level.walls[edge]?.frame==='panoramic'){
   for(const x of [.028,span-.028])piece(x,openingHeight/2,0,.056,openingHeight,.065,'#424846');
   for(const y of [.028,openingHeight-.028])piece(span/2,y,0,span,.056,.065,'#424846');
   const glass=new THREE.Mesh(assets.box,clearGlass);glass.position.set(span/2,openingHeight/2,0);glass.scale.set(span-.058,openingHeight-.058,.008);glass.raycast=()=>{};pivot.add(glass);
   const hit=new THREE.Mesh(assets.box,hitMaterial);hit.position.copy(glass.position);hit.scale.set(span,openingHeight,.015);hit.userData.opening=key;pivot.add(hit);
   for(const z of [-.047,.047])piece(span-.12,Math.min(1.05,openingHeight*.5),z,.035,.20,.045,'#857968');
  }else if(isDoor&&level.walls[edge]?.material==='walnut'){
   const chinese=level.id.startsWith('jiangnan-courtyard-floor-');
   const paleVilla=level.id.startsWith('modern-canopy-villa-floor-');
   piece(span/2,openingHeight/2,0,span,openingHeight,.055,chinese?'#593e30':paleVilla?'#c6b9a4':'#9b8069');
   if(chinese){for(const z of [-.033,.033]){for(const y of [openingHeight*.24,openingHeight*.76])piece(span/2,y,z,span-.14,.045,.018,'#795643');piece(span*.5,openingHeight*.5,z,.045,openingHeight*.52,.018,'#795643');}}
   for(const x of [.025,span-.025])piece(x,openingHeight/2,0,.05,openingHeight,.065,paleVilla?'#b6ab9b':'#514943');
   for(const y of [.025,openingHeight-.025])piece(span/2,y,0,span,.05,.065,paleVilla?'#b6ab9b':'#514943');
   for(const z of [-.045,.045])piece(span-.15,openingHeight*.48,z,.028,.32,.04,'#514943');
  }else if(isDoor){
   piece(span/2,openingHeight/2,0,span,openingHeight,.055,'#af8052');
   for(const x of [span*.25,span*.5,span*.75])piece(x,openingHeight/2,.028,.018,openingHeight-.025,.012,'#c59764');
   for(const y of [.23,openingHeight*.72])piece(span*.5,y,.034,span-.045,.092,.035);
   for(const z of [-.054,.054])piece(span-.105,Math.min(1.03,openingHeight*.55),z,.076,.051,.07,'#d4ac57');
  }else{
   const frame=level.walls[edge]?.frame||level.frame,heritage=frame==='heritage',panoramic=frame==='panoramic';
   if(heritage){
    for(const part of assets.gothic){
     const mesh=new THREE.Mesh(part.geometry,assets.surface('pine',part.glass?'#96bbc1':'#765a43'));
     mesh.position.set(span/2,openingHeight/2,0);mesh.scale.set(span,openingHeight,.068);mesh.userData.opening=key;pivot.add(mesh);
    }
   }else if(panoramic){
    for(const x of [.022,span-.022])piece(x,openingHeight/2,0,.044,openingHeight,.055,'#424846');
    for(const y of [.022,openingHeight-.022])piece(span/2,y,0,span,.044,.055,'#424846');
    const privateWindow=level.id.startsWith('modern-canopy-villa-floor-')&&span<.9;
    const glass=new THREE.Mesh(assets.box,privateWindow?assets.privacyGlass:clearGlass);glass.position.set(span/2,openingHeight/2,0);glass.scale.set(span-.048,openingHeight-.048,.008);glass.raycast=()=>{};pivot.add(glass);
   }else{
   for(const x of [.029,span-.029])piece(x,openingHeight/2,0,.058,openingHeight,.068);
   for(const y of [.035,openingHeight-.035])piece(span/2,y,0,span,.07,.066);
   piece(span/2,openingHeight/2,0,.041,openingHeight,.07);
   piece(span/2,openingHeight/2,0,span,.045,.068);
   if(level.id.startsWith('jiangnan-courtyard-floor-')&&frame==='lattice'){
    // Interlocking rectangular lattice: four short bars, same mesh budget.
    for(const sign of [-1,1]){
     piece(span*(.5+sign*.25),openingHeight*(.5+sign*.25),0,.028,openingHeight*.5-.035,.058,'#654635');
     piece(span*(.5-sign*.25),openingHeight*(.5+sign*.25),0,span*.5-.029,.028,.058,'#654635');
    }
   }
   }
   if(!ghost&&!panoramic){
    pane=new THREE.Group();
    if(heritage){for(const part of assets.gothic)if(part.glass){const glow=new THREE.Mesh(part.geometry,windowMaterial);glow.position.set(span/2,openingHeight/2,0);glow.scale.set(span,openingHeight,.071);pane.add(glow)}}
    else{const glow=new THREE.Mesh(assets.box,windowMaterial);glow.position.set(span/2,openingHeight/2,0);glow.scale.set(span-.09,openingHeight-.1,.01);pane.add(glow)}
    pane.visible=false;pane.traverse(mesh=>{if(mesh.isMesh){mesh.userData.opening=key;mesh.raycast=()=>{}}});pivot.add(pane);
   }
   const hit=new THREE.Mesh(assets.box,hitMaterial);
   hit.position.set(span/2,openingHeight/2,0);hit.scale.set(span,openingHeight,.015);
   hit.userData.opening=key;pivot.add(hit);
  }
  for(const [group,batch] of pieces)for(const [surface,matrices] of batch){
   const mesh=new THREE.InstancedMesh(assets.box,surface,matrices.length);
   for(let i=0;i<matrices.length;i++)mesh.setMatrixAt(i,matrices[i]);
   mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
   if(integrated&&isDoor&&matrices.every(({elements:e})=>e[0]<.10&&e[5]<.35&&e[10]<.10))hardware.push(mesh);
   mesh.castShadow=true;mesh.receiveShadow=false;mesh.userData.opening=key;
   group.add(mesh);meshes.push(mesh);
  }
  const state=isDoor?pose?.doors:pose?.windows,target=state?.[key]?(isDoor?doorTarget(level.walls[edge]):doorOpenAngle):0;
  pivot.userData.progress=target;
  if(leaves){leaves[0].rotation.y=Math.abs(target);leaves[1].rotation.y=-Math.abs(target);}
  else{pivot.rotation.y=isDoor&&level.walls[edge]?.mode==='slide'?0:target;
  if(isDoor&&level.walls[edge]?.mode==='slide')pivot.position.x=span*Math.min(1,Math.abs(target)*2/Math.PI);}
  // The pivot remains live for opening animation; its children are fixed.
  pivot.traverse(node=>{if(node!==pivot&&!leaves?.includes(node))cacheLocal(node)});
  cacheLocal(anchor);
  openings.set(key,{anchor,pivot,leaves,target,kind:isDoor?'door':'window',wall:isDoor?level.walls[edge]:null,edge,levelIndex,side:wallSide(edge),floor:y,base:bottom,pane});
 }

 const dummy=new THREE.Object3D();
 let levelIndex=0;
 function block(stage,material,cx,y,cz,w,h,d,{color,rz=0,ry=0,shape='box',occluding=false,side=''}={}){
  if(![cx,y,cz,w,h,d].every(Number.isFinite)||w===0||h===0||d===0)return;
  const surface=ghost??(material==='coveredPool'?poolWater:material==='guard-glass'?clearGlass:material==='floor-glass'?floorGlass:surfaceFor(material,color));
  if(finish&&stage===2&&shape==='box'&&!rz&&!ry&&material!=='guard-glass')finish.stamp(cx,y,cz,w,h,d);
  const tag=[levelIndex,stage,shape,surface.id,occluding,side].join(':');
  if(!batches.has(tag))batches.set(tag,{levelIndex,stage,shape,surface,occluding,side,items:[]});
  dummy.position.set(cx,y,cz);dummy.rotation.set(0,ry,rz,'YXZ');dummy.scale.set(w,h,d);
  dummy.updateMatrix();
  batches.get(tag).items.push(dummy.matrix.clone());
 }
 function across(stage,mat,edge,y,w,h,d,shift=0,color,occluding=true){
  const [axis,x,z]=edgePoint(edge),isX=axis==='h';
  const p=edgeAt(metric,edge);
  block(stage,mat,p.x+(isX?shift:0),y,p.z+(isX?0:shift),
   isX?w:d,h,isX?d:w,{color,occluding,side:occluding?wallSide(edge):''});
 }
 function rail(edge,y){
  const length=edgeAt(metric,edge).length;
  across(2,'pine',edge,y+.75,length,.09,.09,0,trim,false);
  for(const offset of Array.from({length:Math.max(2,Math.ceil(length/.35))},(_,i)=>-length/2+.08+i*(length-.16)/(Math.max(2,Math.ceil(length/.35))-1)))across(2,'pine',edge,y+.36,.065,.74,.065,offset,trim,false);
 }
 const courtGuards=basementGuards(description);
 const modernVilla=description.levels.some(s=>s.level.id.startsWith('modern-canopy-villa-floor-'));
 const grandCourt=description.levels[0]?.level.id==='jiangnan-grand-court-floor-0';
 const jiangnan=description.levels.some(s=>s.level.id.startsWith('jiangnan-courtyard-floor-'));
 const modernJiangnan=jiangnan&&description.levels.length===2;
 function grandCourtGuard(edge,y){
  const length=edgeAt(metric,edge).length;
  across(2,'walnut',edge,y+.75,length,.09,.11,0,'#51443a',false);
  across(2,'walnut',edge,y+.09,length,.065,.085,0,'#51443a',false);
  const count=Math.max(3,Math.ceil(length/.25));
  for(let i=0;i<count;i++)across(2,'walnut',edge,y+.42,.042,.66,.055,-length/2+.08+i*(length-.16)/(count-1),'#695546',false);
 }
 function modernGuard(edge,y){
  const length=edgeAt(metric,edge).length;
  across(2,'metal',edge,y+courtRailHeight-.018,length+.012,modernVilla?.032:.05,.045,0,'#514943',false);
  across(2,'limestone',edge,y+.06,length+.012,.12,.12,0,'#d9d9d4',false);
  if(modernVilla){
   across(2,'guard-glass',edge,y+.60,length-.025,.94,.018,0,undefined,false);
   for(const offset of [-length/2+.035,length/2-.035])across(2,'metal',edge,y+.59,.045,.98,.045,offset,'#514943',false);
  }else{
   const count=Math.max(2,Math.ceil(length/.12));
   for(let i=0;i<count;i++)across(2,'metal',edge,y+.60,.025,.96,.035,-length/2+.045+i*(length-.09)/(count-1),'#514943',false);
  }
 }
 for(const [index,slot] of description.levels.entries()){
  levelIndex=index;
  const {level,y,walls,holes,walks,roof,rails}=slot;
  const floorY=y;
  const pool=index===0?(villaPool(description)??jiangnanGardenPool(description)):null;
  if(pool?.deck){
   const p=pool,deck=p.deck,depth=p.depth;
   for(const r of p.water)block(2,'limestone',(r.x0+r.x1)/2,y+.035,(r.z0+r.z1)/2,r.x1-r.x0,.025,r.z1-r.z0,{color:'#344f50'});
   // Flush deck avoids a step at the open east approach. No coping across the dry entrance.
   block(1,'walnut',(deck.x0+deck.x1)/2,y+.017,(deck.z0+deck.z1)/2,deck.x1-deck.x0,.04,deck.z1-deck.z0,{color:'#c8b194'});
   const rim=(x,z,w,d)=>block(2,'limestone',x,y+.052,z,w,.074,d,{color:'#7e8580'});
   rim(p.x0+.055,(p.z0+p.z1)/2,.11,p.z1-p.z0);
   for(const z of [p.z0+.055,p.z1-.055])rim((p.x0+p.x1)/2,z,p.x1-p.x0,.11);
   for(const [a,b] of [[p.z0,deck.z0],[deck.z1,p.z1]])rim(p.x1-.055,(a+b)/2,.11,b-a);
  }else if(pool){const {x0,x1,z0,z1,depth}=pool,cx=(x0+x1)/2,cz=(z0+z1)/2,w=x1-x0,d=z1-z0;
   // The coping stays entirely within the existing pool collision rectangle.
   for(const z of [z0+.06,z1-.06]){
    block(2,'limestone',cx,y+depth/2-.025,z,w,depth-.05,.12,{color:'#d6cfc1'});
    block(2,'limestone',cx,y+depth-.025,z,w,.05,.12,{color:'#e5dfd1'});
   }
   for(const x of [x0+.06,x1-.06]){
    block(2,'limestone',x,y+depth/2-.025,cz,.12,depth-.05,d-.24,{color:'#d6cfc1'});
    block(2,'limestone',x,y+depth-.025,cz,.12,.05,d-.24,{color:'#e5dfd1'});
   }
   block(2,poolWater?'coveredPool':'limestone',cx,y+depth-.14,cz,w-.24,.025,d-.24,{color:'#89b4bb'});
  }
  if(index===1&&description.grade===1){
   for(const key of Object.keys(description.levels[0].level.decks)){
    if(!glassCourtCell(description,key))continue;
    const [a,b]=cellPoint(key),{x:cx,z:cz,w,d}=rectAt(metric,a,b);
    // Flush, structural glass panels supported by slim metal mullions.
    block(1,'floor-glass',cx,y-.055,cz,w-.045,.11,d-.045);
    for(const sign of [-1,1]){
     block(1,'metal',cx+sign*(w/2-.018),y-.06,cz,.036,.12,d,{color:'#53615e'});
     block(1,'metal',cx,y-.06,cz+sign*(d/2-.018),w-.072,.12,.036,{color:'#53615e'});
    }
   }
  }
  for(const [key,material] of Object.entries(level.cells)){
   const [x,z]=cellPoint(key),{x:cx,z:cz,w,d}=rectAt(metric,x,z);
   const grade=description.grade??0;
   if(index===0||index===grade&&!Object.hasOwn(description.levels[index-1]?.level.cells??{},key)){
    let height=.38;
    if(index>=grade&&terrain&&pose){
     const [wx,wz]=worldPoint(pose,cx,cz);
     height=Math.max(.16,pose.y-terrain.sample(wx,wz).y+.12);
    }
    if(terrain?.experimental&&pose?.foundation==='stilts'){
     block(0,'pine',cx,floorY-height/2-.09,cz,.31,height,.31);
     block(0,'fieldstone',cx,floorY-height+.06,cz,.47,.26,.47);
    }else block(0,modernVilla||grandCourt?'limestone':'fieldstone',cx,floorY-height/2-.09,cz,w,height,d,grandCourt?{color:'#e9e5dc'}:modernVilla?{color:'#d6cfc1'}:{});
   }
   if(!holes.has(key)){
    const courtPaving=modernVilla&&index===0&&description.grade===1&&level.decks[key]==='terrace';
    const exteriorPaving=modernVilla&&level.decks[key];
    if(finish&&index>=grade&&exteriorPaving&&!Object.hasOwn(description.levels[index+1]?.level.cells??{},key))
     finish.expose([cx-w/2,cz-d/2,cx+w/2,cz+d/2],floorY+.01);
    const woodInterior=modernVilla&&index>=(description.grade??0)&&!exteriorPaving&&!material&&level.floor==='pine';
    // Jiangnan court paving stays at the existing slab height.
    const gardenCourt=(jiangnan||grandCourt)&&index===0&&level.decks[key]==='terrace'&&material==='fieldstone';
    const gardenWalk=jiangnan&&index===0&&material==='walnut'&&(modernJiangnan?[2,8]:[2,6]).includes(x)&&z>=3&&z<=6;
    if(gardenCourt&&(modernJiangnan&&[3,4].includes(x)&&[6,7].includes(z))){
     block(1,'walnut',cx,floorY-.055,cz,w,.13,d,{color:'#92745c'});
     for(let i=1;i<5;i++)block(1,'walnut',cx-w/2+i*w/5,floorY+.016,cz,.014,.004,d,{color:'#67584a'});
    }else if(gardenCourt&&grandCourt){
     // Single large slab per bay, with a fine recessed joint, no coplanar overlay.
     block(1,'limestone',cx,floorY-.064,cz,w,.112,d,{color:'#777b77'});
     block(1,'limestone',cx,floorY+.001,cz,w-.018,.018,d-.018,{color:['#b8bab4','#b4b7b1','#bcbeb8'][(x+z*2)%3]});
    }else if(gardenCourt){
     const border=modernJiangnan?x===5:x===3||x===5;
     block(1,'fieldstone',cx,floorY-.055,cz,w,.13,d,{color:border?'#818781':'#959b96'});
     // Flush rectangular paving joints: no raised edges or extra collision.
     for(const dx of [-1,1])for(const dz of [-1,1])block(1,'limestone',cx+dx*w/4,floorY+.013,cz+dz*d/4,w/2-.025,.004,d/2-.025,{color:border?'#90978f':'#a5aaa4'});
    }else if(grandCourt&&!level.decks[key]&&['walnut','pine','limestone','fieldstone',''].includes(material)){
     const wood=index>0&&(material==='walnut'||material==='pine');
     block(1,wood?'pine':'limestone',cx,floorY-.055,cz,w,.13,d,{color:wood?'#e0cdb1':'#e2ded3'});
    }else if(gardenWalk){
     block(1,'walnut',cx,floorY-.055,cz,w,.13,d,{color:'#917965'});
    }else
    // Same floor volume and cached surface types; no new texture or raised trim.
    block(1,courtPaving||exteriorPaving?'limestone':woodInterior?'walnut':material||level.floor,cx,floorY-.055,cz,w,.13,d,courtPaving?{color:'#d6cfc1'}:exteriorPaving?{color:'#e5dfd1'}:woodInterior?{color:'#a98b72'}:{});
   }
  }
  for(const [key,material] of Object.entries(level.columns)){
   const [x,z]=cellPoint(key),[cx,cz]=pointAt(metric,x+.5,z+.5);
   if(!index&&!Object.hasOwn(level.cells,key)){
    const [wx,wz]=worldPoint(pose??{x:0,z:0},cx,cz);
    const h=terrain&&pose?Math.max(.21,pose.y-terrain.sample(wx,wz).y+.1):.30;
    block(0,'fieldstone',cx,y-h/2,cz,.51,h,.51);
   }
   block(2,material,cx,y+level.height/2,cz,.25,level.height,.25);
   block(2,material,cx,y+level.height-.09,cz,.34,.16,.34);
  }
  const wallHeight=level.height;
  // Exterior slab fascia is visual only: never extend the walkable floor.
  if((modernVilla||grandCourt&&index===1)&&index>=(description.grade??0)){
   for(const key of Object.keys(level.cells)){
    if(holes.has(key))continue;
    for(const edge of cellEdges(...cellPoint(key))){
     const other=edgeCells(edge).find(k=>k!==key);
     if(Object.hasOwn(level.cells,other))continue;
     const length=edgeAt(metric,edge).length;
     across(1,'limestone',edge,y-.16,length+.10,.32,.23,0,grandCourt?'#d8d4ca':'#bfc3bf',false);
     if(grandCourt)across(1,'walnut',edge,y-.035,length+.10,.07,.25,0,'#51443a',false);
    }
   }
  }
  for(const [edge,wall] of walls){
   const style=wall.frame||level.frame,wallLength=edgeAt(metric,edge).length;
   // Opening materials describe the movable sash, not the surrounding masonry.
   // Keep existing plans and saves intact; intentional solid-wall finishes remain.
   const mat=wall.type==='door'||wall.type==='window'?level.wall:modernVilla&&style==='slatted'?'limestone':wall.material||level.wall;
   if(modernMoonPortal(level,edge,wall)){
    // Flat-bottom circular portal, with the same profile used by walking collision.
    const grandMoon=grandMoonPortal(level,edge,wall),archTop=grandMoon?2.18:1.84,bands=grandMoon?64:40,step=archTop/bands;
    for(let i=0;i<bands;i++){
     const lo=i*step,hi=(i+1)*step;
     const low=grandMoon?0:.46,half=Math.min(moonPortalHalfWidth(Math.max(low,lo),grandMoon),moonPortalHalfWidth(Math.max(low,hi),grandMoon));
     const fill=Math.max(.01,wallLength/2-half);
     for(const sign of [-1,1]){
      across(2,'limestone',edge,y+(lo+hi)/2,grandMoon?fill:fill+.008,grandMoon?step:step+.004,width,sign*(half+fill/2),'#e9e5dc');
      if(half>.02)across(3,'limestone',edge,y+(lo+hi)/2,grandMoon?.042:.055,grandMoon?step:step+.004,width+.055,sign*(half+(grandMoon?.021:.027)),grandMoon?'#454b48':'#555b59');
     }
    }
    across(2,'limestone',edge,y+archTop+.10,wallLength+.016,.20,width,0,'#e9e5dc');
    across(2,'limestone',edge,y+archTop+.225,wallLength+.04,.05,width+.09,0,'#454a49');
    continue;
   }
   if(grandCourtFront(level,edge)&&wall.type==='door'){
    const e=edgeAt(metric,edge),dims=openingDimensions(wall,3,e.length),span=dims.width,pier=(e.length-span)/2;
    for(const sign of [-1,1]){
     across(2,'limestone',edge,y+1.5,pier,3,width+.12,sign*(span/2+pier/2),'#eeeae1');
    }
    if(!ghost)makeOpening(edge,level,y,0,dims.top,true);
    across(2,'limestone',edge,y+2.84,e.length,.30,width+.12,0,'#eeeae1');
    block(3,'limestone',e.x,y+3.04,e.z,e.length+.96,.19,1.20,{color:'#434947'});
    continue;
   }
   const gardenHeight=modernGardenWallHeight({level},edge,wall);
   if(gardenHeight<wallHeight){
    across(2,'limestone',edge,y+gardenHeight/2,wallLength,gardenHeight,width,0,'#e9e5dc');
    if(!grandCourt)across(2,'limestone',edge,y+.12,wallLength,.24,width+.035,0,'#a3a6a1');
    across(2,'limestone',edge,y+gardenHeight-.045,wallLength+.04,.09,width+.09,0,'#454a49');
    continue;
   }
   if(style==='slatted'&&wall.type==='wall'&&!modernVilla){
    const count=Math.max(2,Math.floor(wallLength/(modernVilla?.18:.24)));
    for(let i=0;i<count;i++)across(3,'walnut',edge,y+wallHeight/2,modernVilla?.09:.075,wallHeight,.21,(i+.5)*wallLength/count-wallLength/2,modernVilla?'#493e35':'#654b3d');
   }
   if(style==='timber'&&wall.type==='wall'){
    for(const i of [-1,1])across(3,'pine',edge,y+wallHeight/2,.10,wallHeight,.19,i*(wallLength/2-.12),trim);
    const [cx,cz]=edgeCenter(edge,metric),h=edge.startsWith('h:'),height=wallHeight*.87,run=wallLength*.82;
    block(3,'pine',cx,y+wallHeight/2,cz,Math.hypot(height,run),.095,.195,{rz:Math.atan2(height,run),ry:h?0:-Math.PI/2,color:trim,occluding:true,side:wallSide(edge)});
   }
   if(wall.type==='wall')across(2,mat,edge,y+wallHeight/2,wallLength,wallHeight,width,0,grandCourt&&mat==='limestone'?'#e9e5dc':undefined);
   else{
    const door=wall.type==='door';
    const dimensions=openingDimensions(wall,wallHeight,wallLength),span=dimensions.width;
    const openingLow=dimensions.low,openingHigh=dimensions.top;
    if(jiangnanPortal(level,edge,wall)){
     const spring=openingHigh-span/2,step=(openingHigh-spring)/12;
     for(const sign of [-1,1]){
      const pier=(wallLength-span)/2;
      across(2,mat,edge,y+wallHeight/2,pier+.008,wallHeight,width,sign*(span/2+pier/2));
      for(let i=0;i<12;i++){
       const half=gardenArchHalfWidth(dimensions,spring+(i+1-.00001)*step),fill=span/2-half;
       if(fill>.001)across(2,mat,edge,y+spring+(i+.5)*step,fill+.002,step+.002,width,sign*(half+fill/2));
      }
     }
     across(2,mat,edge,y+(openingHigh+wallHeight)/2,span+.008,wallHeight-openingHigh,width);
     continue;
    }
    if(!ghost)makeOpening(edge,level,y,openingLow,openingHigh,door);
    const remainder=(wallLength-span)/2;
    for(const side of [-1,1]){
     across(2,mat,edge,y+wallHeight/2,remainder,wallHeight,width,side*(span/2+remainder/2),grandCourt&&mat==='limestone'?'#e9e5dc':undefined);
     if(modernVilla||grandCourt&&style==='panoramic')across(3,'metal',edge,y+(openingHigh+openingLow)/2,grandCourt?.024:.04,openingHigh-openingLow,.146,side*(span/2-(grandCourt?.012:.020)),'#514943');
     else across(3,'pine',edge,y+(openingHigh+openingLow)/2,style==='trim'?.11:.077,openingHigh-openingLow+.04,.182,side*(span/2-.038),trim);
    }
    if(openingLow>0)across(2,mat,edge,y+openingLow/2,span,openingLow,width,0,grandCourt&&mat==='limestone'?'#e9e5dc':undefined);
    // Continuous narrow sill for modern glazing, inside the existing wall envelope.
    if((modernVilla||grandCourt)&&!door&&style==='panoramic')across(3,'metal',edge,y+openingLow+.012,span+.04,.024,.132,0,'#514943');
    const crown=wallHeight-openingHigh;
    across(2,mat,edge,y+openingHigh+crown/2,span,crown,width,0,grandCourt&&mat==='limestone'?'#e9e5dc':undefined);
    if(modernVilla||grandCourt&&style==='panoramic')across(3,'metal',edge,y+openingHigh-.018,span+.04,.038,.146,0,'#514943');
    else across(3,'pine',edge,y+openingHigh-.025,span+.09,style==='trim'?.115:.078,.194,0,trim);
    if(door&&index===(description.grade??0)){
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
     if(grandCourt&&index===1&&style==='panoramic'){
      // Thin glazing dividers are decorative and do not change the opening.
      across(3,'walnut',edge,y+(openingLow+openingHigh)/2,.035,openingHigh-openingLow,.15,0,'#51443a');
      across(3,'walnut',edge,y+openingHigh-.36,span,.032,.15,0,'#51443a');
     }
     if(style!=='panoramic')across(3,'pine',edge,y+openingLow+.035,span+.15,.073,.226,0,cutWood);
     if(style==='lattice'){
      across(3,'pine',edge,y+(openingLow+openingHigh)/2,span,.046,.077,0,trim);
      across(3,'pine',edge,y+(openingLow+openingHigh)/2,.046,openingHigh-openingLow,.077,0,trim);
     }
    }
   }
   // Garden-facing corridor timberwork: only solid window jambs and crown.
   // Keep the existing opening and walking collision envelope unchanged.
   if(!modernJiangnan&&level.id.startsWith('jiangnan-courtyard-floor-')&&wall.type==='window'&&/^v:(3|6),[46]$/.test(edge)){
    const {width:span,top}=openingDimensions(wall,wallHeight,wallLength);
    const jamb=(wallLength-span)/2,post=Math.min(.13,jamb*.55);
    const crown=wallHeight-top,beam=Math.min(.16,crown*.35);
    if(post>.025&&beam>.025){
     for(const sign of [-1,1]){
      const shift=sign*(span/2+jamb/2);
      across(3,'walnut',edge,y+wallHeight/2,post,wallHeight,width+.016,shift,'#654b3d');
      across(3,'limestone',edge,y+.065,Math.min(jamb*.85,post+.06),.13,width+.024,shift,'#d6cfc1');
      across(3,'walnut',edge,y+wallHeight-beam*1.6,Math.min(jamb*.9,post+.10),beam*.70,width+.022,shift,'#654b3d');
     }
     across(3,'walnut',edge,y+wallHeight-beam/2,wallLength,beam,width+.020,0,'#654b3d');
    }
   }
   if(modernVilla){
    across(2,'limestone',edge,y+wallHeight-.045,wallLength+.012,.08,.145,0,'#d6cfc1');
    if(wall.type==='wall')across(2,'limestone',edge,y+.038,wallLength+.012,.055,.145,0,'#d6cfc1');
    else if(wall.type==='window'){const span=openingDimensions(wall,wallHeight,wallLength).width,sideWidth=(wallLength-span)/2;for(const sign of [-1,1])across(2,'limestone',edge,y+.038,sideWidth+.006,.055,.145,sign*(span/2+sideWidth/2),'#d6cfc1');}
   }else{
    across(2,'pine',edge,y+wallHeight-.055,wallLength+.025,.10,.164,0,trim);
    if(wall.type!=='door')across(2,'pine',edge,y+.048,wallLength+.018,.070,.154,0,trim);
   }
  }
  // Jiangnan stepped gable parapets on the solid entry wings, never above a door.
  if(jiangnan&&!modernJiangnan&&index===0){
   for(const edge of ['h:3,7','h:5,7']){
    if(walls.get(edge)?.type!=='wall')continue;
    const L=edgeAt(metric,edge).length,sign=edge==='h:3,7'?-1:1;
    for(let i=0;i<3;i++){
     const w=L*(1-i*.24),base=y+wallHeight+i*.18,shift=sign*(L-w)/2;
     across(4,'limestone',edge,base+.09,w,.18,.15,shift,'#e5dfd1');
     across(4,'pine',edge,base+.19,w+.045,.045,.21,shift,'#41494c');
    }
   }
  }
  if(grandCourt&&index===0){
   // Court-facing timber beam bands sit entirely above existing openings.
   // Follow only the three sides of the U-shaped indoor wings, not the pool.
   const courtEdges=[...Array.from({length:7},(_,i)=>'h:'+(4+i)+',6'),...Array.from({length:6},(_,i)=>'v:4,'+(6+i)),...Array.from({length:6},(_,i)=>'v:11,'+(6+i))];
   for(const edge of courtEdges){
    const wall=walls.get(edge);
    if(!wall)continue;
    const length=edgeAt(metric,edge).length;
    // Keep full-height glazing and door openings unobstructed.
    const openingTop=wall.type==='wall'?0:openingDimensions(wall,wallHeight,length).top;
    const beamHeight=Math.min(.14,Math.max(0,wallHeight-openingTop-.015));
    if(beamHeight>.025)across(3,'walnut',edge,y+wallHeight-beamHeight/2,length+.012,beamHeight,.22,0,'#51443a');
   }
   // Keep the external detailing within the already levelled 1.5m dry-land apron.
   // Low planting only, with a clear central entrance corridor and no new obstacles.
   if(pose?.foundation!=='stilts'&&level.walls['h:7,12']?.type==='door'){
    const gate=edgeAt(metric,'h:7,12');
    const dry=(x,z)=>{if(!terrain||!pose)return true;const [wx,wz]=worldPoint(pose,x,z),q=terrain.sample(wx,wz);return q.waterLevel==null&&q.shore>=.5&&q.y>=.18&&(q.wet??1)>=.27};
    for(let i=0;i<3;i++){
     const z=gate.z+.24+i*.45;
     if(dry(gate.x,z)&&dry(gate.x-.78,z)&&dry(gate.x+.78,z))
      block(1,'limestone',gate.x,y-.002,z,1.58,.024,.42,{color:'#b8bab4'});
    }
    for(const side of [-1,1])for(let i=0;i<4;i++){
     const x=gate.x+side*(2.2+i*.78),z=gate.z+.48+(i%2)*.28;
     if(!dry(x,z))continue;
     block(2,'limestone',x,y+.065,z,.65,.15+(i%2)*.06,.48,{shape:'gardenFoliage',ry:side*i*.7,color:['#65764c','#798663','#526947'][i%3]});
     if(i===1||i===3)block(2,'limestone',x+side*.22,y+.07,z+.28,.36,.16,.27,{shape:'gardenStone',ry:i*.8,color:'#999b90'});
    }
   }
   const g=grandCourtLandscape(description);
   if(g){
    const {x,z,rx,rz}=g;
    // Low, softly edged planting bed; no prominent raised circular stone planter.
    block(2,'limestone',x,y+.025,z,2*rx,.05,2*rz,{shape:'gardenBed',color:'#8a8d78'});
    block(2,'limestone',x,y+.073,z,2*rx-.09,.08,2*rz-.09,{shape:'gardenBed',color:'#6d7952'});
    const twig=(a,b,r)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz),horizontal=Math.hypot(dx,dz);
     block(3,'walnut',x+(a[0]+b[0])/2,y+(a[1]+b[1])/2,z+(a[2]+b[2])/2,r,len,r,{shape:'gardenBranch',rz:-Math.atan2(horizontal,dy),ry:-Math.atan2(dz,dx),color:'#655043'});
    };
    twig([.12,.10,.04],[-.10,1.13,.02],.19);
    twig([-.10,1.13,.02],[.13,2.04,.14],.13);
    const crowns=[[-1.00,2.00,-.14],[.80,2.35,-.32],[.15,2.71,.18],[-.53,2.46,.57],[.98,1.87,.48]];
    for(const [i,c] of crowns.entries()){
     const fork=[c[0]*.64,c[1]-.35,c[2]*.56];
     twig([-.08,1.06+i*.12,.06],fork,.085);
     twig(fork,c,.045);
     // Unequal flattened sprays with open gaps, rather than round red balls.
     for(let j=0;j<5;j++){
      const a=j*2.399963+i*.8,k=.21+(j%3)*.09;
      block(3,'limestone',x+c[0]+Math.cos(a)*k,y+c[1]+Math.sin(j*2.2)*.13,z+c[2]+Math.sin(a)*k,.62+(j%3)*.16,.20+(j%2)*.07,.48+(j%2)*.15,{shape:'gardenFoliage',ry:a,color:['#98433a','#b35343','#a84a3d'][ (i+j)%3]});
     }
    }
    for(const [dx,dz,w,h,d] of [[-1.05,.15,.79,1.10,.64],[-.70,.59,.56,.36,.53],[.87,.60,.72,.52,.62],[.96,-.45,.44,.40,.51]]){
     block(2,'fieldstone',x+dx,y+.09+h/2,z+dz,w,h,d,{shape:'gardenStone',color:'#93948a',ry:dx});
    }
    for(let i=0;i<12;i++){
     const a=i*2.399963,r=.42+(i%4)*.14;
     block(2,'limestone',x+Math.cos(a)*rx*r,y+.15,z+Math.sin(a)*rz*r,.52+(i%3)*.13,.16+(i%2)*.10,.43,{shape:'gardenFoliage',ry:a,color:['#74835b','#526c45','#879264'][i%3]});
    }
   }
  }
  if((modernJiangnan||grandCourt)&&index===0){
   const p=jiangnanTeaPavilion(description);
   if(p){
    const cx=(p.x0+p.x1)/2,cz=(p.z0+p.z1)/2,w=p.x1-p.x0,d=p.z1-p.z0;
    for(const [px,pz] of p.posts){
     block(3,'walnut',px,y+p.height/2,pz,grandCourt?.12:.14,p.height,grandCourt?.12:.14,{color:'#51463e'});
     block(3,'limestone',px,y+.04,pz,grandCourt?.16:.19,.08,grandCourt?.16:.19,{color:'#9da39e'});
    }
    for(const z of [p.z0+.12,p.z1-.12])block(3,'walnut',cx,y+p.height-.12,z,w,grandCourt?.14:.22,.16,{color:'#514338'});
    for(const x of [p.x0+.12,p.x1-.12])block(3,'walnut',x,y+p.height-.12,cz,.16,grandCourt?.14:.22,d,{color:'#514338'});
    block(4,'walnut',cx,y+p.height+.025,cz,w+.30,grandCourt?.065:.09,d+.30,{color:'#78634f'});
    block(4,'limestone',cx,y+p.height+.12,cz,w+(grandCourt?.56:.44),grandCourt?.075:.12,d+(grandCourt?.56:.44),{color:'#414745'});
   }
  }
  if(modernJiangnan&&index===0&&level.walls['h:5,8']?.type==='door'){
   const e=edgeAt(metric,'h:5,8');
   block(3,'walnut',e.x,y+2.96,e.z+.18,e.length+.42,.12,.90,{color:'#51443a'});
   block(3,'limestone',e.x,y+3.06,e.z+.18,e.length+.50,.10,1.04,{color:'#424846'});
   for(const sign of [-1,1])block(3,'walnut',e.x+sign*(e.length/2-.035),y+1.43,e.z,.10,2.86,.18,{color:'#54443a'});
  }
  if(description.grade===1&&index===1){for(const edge of new Set([...rails,...courtGuards]))modernGuard(edge,y);}
  else for(const edge of rails){if(grandCourt&&index===1)grandCourtGuard(edge,y);else if(modernVilla&&index>(description.grade??0))modernGuard(edge,y);else rail(edge,y);}
  // Lightweight cantilever canopy: entirely above the existing entrance landing.
  if(modernVilla&&index===(description.grade??0)&&level.walls['h:4,7']?.type==='door'&&['3,7','4,7','5,7'].every(k=>level.decks[k]==='terrace')){
   const e=edgeAt(metric,'h:4,7');
   block(3,'limestone',e.x,y+wallHeight-.19,e.z+.65,Math.min(4.6,e.length*2.3),.18,1.3,{color:'#e5dfd1'});
   block(3,'walnut',e.x,y+wallHeight-.30,e.z+.65,Math.min(4.5,e.length*2.25),.045,1.25,{color:'#9b8069'});
  }
  for(const stair of walks){
   const steps=stair.steps,{x:sx,z:sz,run}=stairAt(metric,stair);
   const rise=(wallHeight+floorSlab)/steps;
   const openVillaStair=index<(description.grade??0)||level.id.startsWith('modern-canopy-villa-floor-');
   if(grandCourt&&!openVillaStair){
    const total=wallHeight+floorSlab,offset=treadWidth/2-.04;
    block(2,'walnut',sx+stair.dx*run/2+stair.dz*offset,y+total/2+rise/2+.70,sz+stair.dz*run/2-stair.dx*offset,Math.hypot(run,total),.075,.09,{color:'#51443a',ry:Math.atan2(-stair.dz,stair.dx),rz:Math.atan2(total,run)});
   }
   if(openVillaStair){
    const total=wallHeight+floorSlab,angle=Math.atan2(total,run),heading=Math.atan2(-stair.dz,stair.dx),length=Math.hypot(run,total);
    // Instanced central steel spine and continuous slim rails; no new textures or renderer.
    block(2,'metal',sx+stair.dx*run/2,y+total/2-.19,sz+stair.dz*run/2,length,.18,.20,{color:'#514943',ry:heading,rz:angle});
    for(const sign of [-1,1]){
     const offset=sign*(treadWidth/2-.035);
     block(2,'metal',sx+stair.dx*run/2+stair.dz*offset,y+total/2+rise/2+.84,sz+stair.dz*run/2-stair.dx*offset,length,.045,.045,{color:'#514943',ry:heading,rz:angle});
    }
   }
   for(let n=0;n<steps;n++){
    const distance=(n+.5)*run/steps;
    const cx=sx+stair.dx*distance,cz=sz+stair.dz*distance;
    const top=y+rise*(n+1);
    if(openVillaStair){
     block(2,'walnut',cx,top-.035,cz,stair.dx?run/steps+.012:treadWidth,.07,stair.dz?run/steps+.012:treadWidth,{color:'#a98b72'});
     if(n===0||n%3===0||n===steps-1)for(const sign of [-1,1])block(2,'metal',cx+stair.dz*sign*(treadWidth/2-.035),top+.42,cz-stair.dx*sign*(treadWidth/2-.035),.035,.84,.035,{color:'#514943'});
     continue;
    }
    block(2,grandCourt?'walnut':'pine',cx,top-.064,cz,stair.dx?run/steps+.016:treadWidth,.126,stair.dz?run/steps+.016:treadWidth,grandCourt?{color:'#92765d'}:{});
    // Thin risers and side posts keep the stair readable in the cutaway.
    block(2,'pine',cx,top-.16,cz,stair.dx?.084:treadWidth-.04,.17,stair.dz?.084:treadWidth-.04,{color:trim});
    if(grandCourt){
     if(n%3===0||n===steps-1)block(2,'walnut',cx+stair.dz*(treadWidth/2-.04),top+.35,cz-stair.dx*(treadWidth/2-.04),.055,.70,.055,{color:'#51443a'});
    }else if(n%4===0)block(2,'pine',cx+stair.dz*(treadWidth/2-.04),top+.30,cz-stair.dx*(treadWidth/2-.04),.075,.62,.075,{color:trim});
   }
  }
  const gradeRoof=description.grade===1&&index===0;
  const top=gradeRoof?description.levels[1].y-.08:y+wallHeight+floorSlab*.35;
  for(const {x,z,w,d,spec} of (grandCourt?grandCourtRoofRectangles(slot):roofRectangles(roof))){
   const [x0,z0]=pointAt(metric,x,z),[x1,z1]=pointAt(metric,x+w,z+d),length=x1-x0,depth=z1-z0;
   const cx=x0+length/2,cz=z0+depth/2;
   if(spec.type==='terrace'){
    block(4,spec.material,cx,top,cz,length,.105,depth,{color:spec.color});
    for(let a=x;a<x+w;a++)for(let b=z;b<z+d;b++){
     for(const edge of cellEdges(a,b)){
      const other=edgeCells(edge).find(key=>key!==cellKey(a,b));
      if(roof.get(other)?.type!=='terrace'&&!Object.hasOwn(description.levels[index+1]?.level.cells??{},other)){if(modernVilla)modernGuard(edge,top);else rail(edge,top);}
     }
    }
    continue;
   }
   // Small eaves stay on the exterior edges; neighboring roof zones meet at their base edges.
   const exterior=(side)=>side.every(key=>!Object.hasOwn(level.cells,key));
   const eave=(side,normal)=>exterior(side)?(grandCourt?.62:modernJiangnan?.56:jiangnan?.36:modernVilla&&index>=(description.grade??0)?.64:normal):(jiangnan&&side.every(k=>level.decks[k])||grandCourt&&side.every(k=>level.decks[k]))?(grandCourt?.58:modernJiangnan?.48:.30):0;
   const west=eave(Array.from({length:d},(_,i)=>cellKey(x-1,z+i)),.19);
   const east=eave(Array.from({length:d},(_,i)=>cellKey(x+w,z+i)),.19);
   const north=eave(Array.from({length:w},(_,i)=>cellKey(x+i,z-1)),.20);
   const south=eave(Array.from({length:w},(_,i)=>cellKey(x+i,z+d)),.20);
   const ez=cz+(south-north)/2,ed=depth+north+south;
   if(spec.type==='flat'){
    if(gradeRoof){finish?.expose([cx-length/2,cz-depth/2,cx+length/2,cz+depth/2],top+.08);block(4,spec.material,cx,top,cz,length,.16,depth,{color:spec.color});continue;}
    block(4,spec.material,cx+(east-west)/2,top+(modernVilla?.07:0),ez,length+west+east,modernVilla?.30:.16,ed,{color:modernVilla?'#c5c8c4':spec.color});
    block(4,modernVilla?'limestone':'pine',cx+(east-west)/2,top-.087,ez,length+west+east,modernVilla?.035:.055,ed,{color:modernVilla?'#e2dfd7':trim});
    continue;
   }
   const slope=spec.pitch*Math.PI/180;
   if(spec.type==='hip'||spec.type==='mansard'){
    const a=length+west+east,b=ed,rot=a>b,short=Math.min(a,b),long=Math.max(a,b);
    const rise=Math.max(.32,short*.5*Math.tan(slope)*(spec.type==='mansard'?1.18:1));
    block(4,spec.material,cx+(east-west)/2,top,ez,short,rise,long,{color:spec.color,shape:spec.type==='hip'?(jiangnan?'jiangnanRoof':'hipRoof'):'mansardRoof',ry:rot?Math.PI/2:0});
    for(const dz of [-1,1])block(4,'pine',cx+(east-west)/2,top-.045,ez+dz*b/2,a,.095,.10,{color:jiangnan?'#434748':trim});
    for(const dx of [-1,1])block(4,'pine',cx+(east-west)/2+dx*a/2,top-.045,ez,.10,.095,b,{color:jiangnan?'#434748':trim});
    if(jiangnan&&spec.type==='hip'){
     const mx=cx+(east-west)/2,ridge=Math.max(.16,long-short);
     block(4,spec.material,mx,top+rise+.035,ez,rot?ridge:.12,.13,rot?.12:ridge,{color:'#41494c'});
     // Corner lift is part of the shared roof mesh, not separate blocks.
    }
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
    roofBlock(u,alongCenter,top+(yA+yB)/2,span,grandCourt?.095:modernJiangnan?.16:.107,alongLength,{color:grandCourt?'#484d4e':spec.color,rz:angle});
    if(modernJiangnan||grandCourt){
     const count=Math.max(1,Math.ceil(alongLength/(grandCourt?.34:.32)));
     for(let i=0;i<count;i++)roofBlock(u,alongCenter-alongLength/2+(i+.5)*alongLength/count,top+(yA+yB)/2+(grandCourt?.062:.078),span,grandCourt?.025:.035,grandCourt?.10:.045,{color:grandCourt?'#414747':'#434947',rz:angle});
    }
    for(const v of [alongStart-alongEave[0],alongStart+long+alongEave[1]])
     roofBlock(u,v,top+(yA+yB)/2-.072,span+.025,grandCourt?.065:.095,grandCourt?.075:.095,{mat:'pine',color:grandCourt?'#50483f':trim,rz:angle});
   }
   pane(acrossStart-acrossEave[0],acrossStart+run+(spec.type==='shed'?acrossEave[1]:0),-acrossEave[0]*Math.tan(slope),rise+(spec.type==='shed'?acrossEave[1]*Math.tan(slope):0));
   if(spec.type==='gable')pane(acrossStart+run,acrossStart+short+acrossEave[1],rise,-acrossEave[1]*Math.tan(slope));
   for(const v of [alongStart+.038,alongStart+long-.038]){
    roofBlock(acrossStart+run/2,v,top,run,rise,.080,{mat:level.wall,shape:'wedge'});
    if(spec.type==='gable')roofBlock(acrossStart+run*1.5,v,top,run,rise,.080,{mat:level.wall,shape:'oppositeWedge'});
   }
   if(spec.type==='shed')roofBlock(acrossStart+short-.041,alongStart+long/2,top+rise/2,.082,rise,long,{mat:level.wall});
   if(spec.type==='gable')roofBlock(acrossStart+run,alongCenter,top+rise+.009,grandCourt?.145:.103,grandCourt?.115:.11,alongLength,{color:grandCourt?'#353e3d':spec.color});
   // Grand court: continuous dark drip edge and recessed timber fascia only
   // at genuine projecting eaves. No collision or floor-plan changes.
   if(grandCourt&&spec.type==='gable'){
    for(const side of [0,1]){
     const overhang=acrossEave[side];
     if(overhang<=0)continue;
     const u=side===0?acrossStart-overhang:acrossStart+short+overhang;
     const y0=top-overhang*Math.tan(slope);
     roofBlock(u,alongCenter,y0-.035,.10,.085,alongLength,{color:'#39413f'});
     roofBlock(u+(side===0?.12:-.12),alongCenter,y0-.115,.10,.09,alongLength,{mat:'walnut',color:'#57483d'});
    }
   }

  }
 }
 for(const batch of batches.values()){
  const {stage,levelIndex,shape,surface,occluding,side,items}=batch;
  const mesh=new THREE.InstancedMesh(assets[shape],surface,items.length);
  for(let i=0;i<items.length;i++)mesh.setMatrixAt(i,items[i]);
  mesh.castShadow=!ghost&&surface!==clearGlass&&surface!==floorGlass;
  // Stabilization: thin, adjacent architectural solids must not sample the coarse island shadow map.
  // Buildings still cast shadows onto the island; opaque walls/floors use direct and ambient light.
  mesh.receiveShadow=false;
  mesh.computeBoundingSphere();
  root.add(cacheLocal(mesh));sections.push({stage,levelIndex,occluding,mesh,side});meshes.push(mesh);
 }
 let maxStage=4,view={floor:-1,roof:true,walls:true,cut:'full',near:null};
 function nearSide(side){
  return Boolean(view.near&&view.near.has(side));
 }
 function visibility(){
  for(const {mesh,stage,levelIndex,occluding,side} of sections){
   const levelVisible=view.floor<0||levelIndex<=view.floor;
   // Exposed basement ceilings form the walkable ground plaza, not an overhead roof.
   const gradePaving=description.grade===1&&levelIndex===0&&view.floor>=1;
   const roofVisible=stage!==4||gradePaving||view.roof&&(view.floor<0||levelIndex<view.floor);
   const cut=occluding&&levelIndex===view.floor&&nearSide(side);
   const wallVisible=!occluding||view.walls&&(!cut||view.cut!=='cut');
   const scale=cut&&view.cut==='half'?.5:1;
   mesh.visible=stage<=maxStage&&levelVisible&&roofVisible&&wallVisible;
   const y=description.levels[levelIndex].y*(1-scale);
   if(mesh.scale.y!==scale||mesh.position.y!==y){mesh.scale.y=scale;mesh.position.y=y;mesh.updateMatrix()}
  }
  for(const {anchor,levelIndex,side,floor,base} of openings.values()){
   const cut=levelIndex===view.floor&&nearSide(side);
   const scale=cut&&view.cut==='half'?.5:1;
   anchor.visible=maxStage>=3&&(view.floor<0||levelIndex<=view.floor)&&view.walls&&(!cut||view.cut!=='cut');
   const y=floor+(base-floor)*scale;
   if(anchor.scale.y!==scale||anchor.position.y!==y){anchor.scale.y=scale;anchor.position.y=y;anchor.updateMatrix()}
  }
 }
 function setPose(value){
  const angle=poseAngle(value);
  if(root.position.x===value.x&&root.position.y===value.y&&root.position.z===value.z&&root.rotation.y===angle)return;
  root.position.set(value.x,value.y,value.z);root.rotation.y=angle;root.updateMatrix();
 }
 function setOpeningStates(building){
  for(const [key,opening] of openings){
   const state=opening.kind==='door'?building.doors:building.windows;
   opening.target=state?.[key]?(opening.kind==='door'?doorTarget(opening.wall):doorOpenAngle):0;
  }
 }
 function animateOpenings(dt){
  let changed=false;
  for(const {pivot,leaves,target,wall,edge,levelIndex} of openings.values()){
   const current=pivot.userData.progress??pivot.rotation.y;
   const error=target-current;
   if(!error)continue;
   const progress=Math.abs(error)<.004?target:current+error*(1-Math.exp(-dt*15));
   pivot.userData.progress=progress;
   if(leaves){leaves[0].rotation.y=Math.abs(progress);leaves[1].rotation.y=-Math.abs(progress);}
   else if(wall?.mode==='slide'){pivot.rotation.y=0;pivot.position.x=doorHinge(edge,plan.levels[levelIndex].height,wall,metric).span*Math.min(1,Math.abs(progress)*2/Math.PI)}else pivot.rotation.y=progress;
   changed=true;
  }
  return changed;
 }
 function dispose(){
  if(finish){
   hitMaterial.dispose();finish.dispose();poolWater?.dispose();clearGlass.dispose();floorGlass.dispose();
   for(const mat of finishes.values())mat.dispose();
  }
  for(const mesh of meshes)mesh.dispose();windowMaterial.dispose();root.removeFromParent()}
 const updateDetail=integrated?villaDetail(root,center[0],1,center[1],far=>{
  for(const mesh of hardware)mesh.visible=!far;
 }):null;
 if(pose)setPose(pose);
 return {
  root,description,openings,roomMaps,updateDetail,setWeather:finish?.setWeather,setDaylight:finish?.setDaylight,setPose,dispose,setOpeningStates,animateOpenings,
  setStage(value){maxStage=value;visibility()},
  setView(value){view={...view,...value};visibility()},
  setGhost(valid){for(const mesh of meshes)mesh.material=valid?assets.good:assets.bad},
 };
}
export function createSiteBuildings(scene,world){
 const assets=createBuildAssets(),models=new Map();
 let ghost,clock=0,needsShadow=false,movingId;
 function sync(buildings,animateId){
  lastFurniture=null;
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
   old?.house.dispose();
   const pose=building;
   markHome('house-create',{levels:building.plan.levels.length,cells:building.plan.levels.reduce((n,l)=>n+Object.keys(l.cells).length,0)});
   const house=createHouse(assets,building.plan,{terrain:world.terrain,pose});markHome('house-done',{children:house.root.children.length});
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
 function daylightAt(position){for(const {building,house} of models.values()){if(Math.hypot(position.x-building.x,position.z-building.z)>65)continue;const result=roomDaylight(house.description,house.roomMaps,building,position);if(result)return result}return null}
 function floors(x,z){
  return [...models.values()].flatMap(({building,house})=>surfaceCandidates(house.description,building,world.terrain,x,z,true,world.gradedElevation));
 }
 function collision(x,z,feet,head,radius,routeDoors=false){
  return [...models.values()].some(({building,house})=>blocksHouse(house.description,building,x,z,feet,head,
   key=>{const opening=house.openings.get(key);return routeDoors&&opening?.kind==='door'?doorTarget(opening.wall):opening?.pivot.userData.progress??0},radius));
 }
 // Find only the nearby leaf that obstructs the actor's next contact.
 function routeDoor(x,z,feet,head,radius){
  for(const {building,house} of models.values()){
   const [lx,lz]=localPoint(building,x,z);
   for(const [key,o] of house.openings){
    if(o.kind!=='door')continue;
    const slot=house.description.levels[o.levelIndex],base=building.y+slot.y;
    if(head<=base||feet>=base+openingDimensions(o.wall,slot.level.height,edgeAt(house.description.metric,o.edge).length).top)continue;
    const [cx,cz]=edgeCenter(o.edge,house.description.metric);
    if(Math.hypot(lx-cx,lz-cz)>2.6)continue;
    const blocks=grandCourtFront(slot.level,o.edge)?blocksGrandCourtGate:blocksDoor;
    const args=[lx,lz,radius,o.wall,house.description.metric],target=doorTarget(o.wall);
    if(blocks(o.edge,slot.level.height,o.pivot.userData.progress??0,...args)&&!blocks(o.edge,slot.level.height,target,...args))return {id:building.id,key,opening:Math.abs(o.target-target)<.001};
   }
  }
  return null;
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
 let inside=null,lastView='',lastCutawayHouse=null;
 function cutaway(id,floor,cut,position){
  if(inside!==id){
   models.get(inside)?.house.setView({floor:-1,roof:true,walls:true,cut:'full',near:null});
   inside=id;lastView='';
  }
  const model=models.get(id);
  if(!model)return false;
  const {house,building}=model,[cx,cz]=houseCenter(house.description);
  const [x,z]=localPoint(building,position.x,position.z);
  const near=new Set();
  if(Math.abs(x-cx)>.12)near.add(x<cx?'west':'east');
  if(Math.abs(z-cz)>.12)near.add(z<cz?'north':'south');
  const state=[floor,cut,...near].join(':');
  if(state===lastView&&house===lastCutawayHouse)return false;
  lastView=state;lastCutawayHouse=house;
  house.setView({floor,roof:false,walls:true,cut,near});
  return true;
 }
 function entry(id){
  const model=models.get(id);
  if(!model)return null;
  const {building,house}=model,slot=house.description.levels[house.description.grade??0];
  for(const [edge,wall] of slot.walls){
   if(wall.type!=='door')continue;
   let out=doorOutward(slot.level,edge);
   if(!out&&house.description.grade===1){const keys=edgeCells(edge),present=keys.map(k=>Object.hasOwn(slot.level.cells,k)&&!slot.level.decks[k]);if(present[0]!==present[1]){const sign=present[0]?1:-1;out=edge.startsWith('h:')?[0,sign]:[sign,0];}}
   if(!out)continue;
   const [x,z]=edgeCenter(edge,house.description.metric),run=entryProfile(world.terrain,building,x,z,...out,world.gradedElevation).depth+.35,[px,pz]=worldPoint(building,x+out[0]*run,z+out[1]*run);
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
 function updateDetail(camera,full){
  for(const {house} of models.values())house.updateDetail?.(camera,full);
 }
 function windowLighting(furniture,daylight,climate,time){
  let changed=false;
  for(const {house} of models.values()){
   if(house.setDaylight?.(daylight))changed=true;
   if(house.setWeather?.(climate,time))changed=true;
  }
  const night=duskIntensity(daylight)>.05;
  if(lastFurniture===furniture&&lastNight===night&&lastModelCount===models.size)return changed;
  lastFurniture=furniture;lastNight=night;lastModelCount=models.size;
  const lampRooms=new Set();if(night)for(const row of furniture.items){
   if(!row.interaction.on||furnitureCatalog[row.modelId]?.switch!=='lamp'||lampSettings(row.interaction).brightness<=0)continue;
   const p=resolvedPlacement(row,furniture.items),model=models.get(p?.buildingId);if(!model)continue;
   const index=model.building.plan.levels.findIndex(l=>l.id===p.levelId);if(index<0)continue;
   const room=model.house.roomMaps[index].get(cellAt(model.house.description.metric,p.x,p.z));if(room!==undefined)lampRooms.add(p.buildingId+':'+index+':'+room);
  }
  for(const {building,house} of models.values())for(const {pane,edge,levelIndex} of house.openings.values()){
   if(!pane)continue;const rooms=house.roomMaps[levelIndex],visible=night&&edgeCells(edge).some(key=>lampRooms.has(building.id+':'+levelIndex+':'+rooms.get(key)));
   if(pane.visible!==visible){pane.visible=visible;changed=true}
  }
  return changed;
 }
 function opening(id,key){return models.get(id)?.house.openings.get(key)}
 function dispose(){
  ghost?.house.dispose();ghost=undefined;for(const value of models.values())value.house.dispose();
  models.clear();assets.dispose();
 }
 return {sync,updateDetail,preview,advance,floors,collision,routeDoor,pick,cutaway,entry,opening,setMoving,windowLighting,daylightAt,dispose};
}

