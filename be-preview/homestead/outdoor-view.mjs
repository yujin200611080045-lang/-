import {modelDecodeQueue} from './model-decode-queue.mjs?v=1';
import {disposeModelTemplate} from './model-template-disposal.mjs?v=1';
import {GLTFLoader} from '../park-vendor/GLTFLoader.js';
import {expansionAssets} from './furniture-expansion-assets.mjs?v=1';
import {duskIntensity} from './light-budget.mjs?v=1';
import * as THREE from '../park-vendor/three.module.js';
import {worldPoint} from './build-transform.mjs?v=1';
import {crops} from './farm-catalog.mjs?v=2';
import {cropStage,tileKey} from './farm-state.mjs?v=26';
import {outdoorCatalog,shelterKinds} from './outdoor-catalog.mjs?v=4';
import {bridgeProfile,groundHeight,sampleLine,segments,shelterRamp,tilledSize} from './outdoor-site.mjs?v=9';

export function createOutdoorView(scene,world,changed=()=>{}){
 const root=new THREE.Group();
 scene.add(root);
 const box=new THREE.BoxGeometry(1,1,1),round=new THREE.CylinderGeometry(.5,.5,1,12),ball=new THREE.SphereGeometry(.5,9,6),roof=new THREE.CylinderGeometry(0,.72,1,4,1);
 const materials=new Map(),models=new Map(),assets=new Map(),loader=new GLTFLoader();let disposed=false;
 const matrix=new THREE.Object3D();
 let ghost=null,valid=true,plantModels=[],farmData=null,lastCheck=0,lastSignature='';
 function clearCrops(){
  for(const mesh of plantModels){mesh.dispose();mesh.removeFromParent()}
  plantModels=[];
 }
 function farm(prefs){farmData=prefs;lastCheck=0}
 function grow(now=Date.now()){
  if(now-lastCheck<1800||!farmData)return false;
  lastCheck=now;
  const signature=Object.entries(farmData.plants).map(([id,p])=>id+':'+p.crop+':'+cropStage(p,now)).sort().join('|');
  if(signature===lastSignature)return false;
  lastSignature=signature;clearCrops();
  const cropBatches=new Map();
  function plantPart(geo,color,x,y,z,w,h,d,yaw,tilt){
   const key=geo.id+color;
   if(!cropBatches.has(key))cropBatches.set(key,{geo,color,parts:[]});
   matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.set(0,yaw,tilt);
   matrix.updateMatrix();cropBatches.get(key).parts.push(matrix.matrix.clone());
  }
  for(const {row} of models.values()){
   if(row.kind!=='soil')continue;
   for(const p of row.points){
    const planted=farmData.plants[tileKey(p)];
    if(!planted)continue;
    const age=cropStage(planted,now),crop=crops[planted.crop],base=ground(p.x,p.z),t=(age+1)/4;
    const stature=(crop.shape==='sun'?.88:crop.shape==='grain'?.65:crop.shape==='vine'?.55:.33)*t;
    for(let i=0;i<(crop.shape==='grain'?5:3);i++){
     const angle=i*2.399,dx=Math.cos(angle)*.19,dz=Math.sin(angle)*.19;
     const x=p.x+dx,z=p.z+dz;
     plantPart(round,crop.leaf,x,base+stature*.49,z,.027,stature,.027,angle,.10);
     plantPart(ball,crop.leaf,x+dx*.36,base+stature*.56,z+dz*.36,.13*t,.044,.21*t,angle,.22);
     if(age<2)continue;
     if(crop.shape==='grain')plantPart(ball,age===3?crop.fruit:'#a4a05b',x,base+stature,z,.085,.23*t,.08,angle,.15);
     else if(crop.shape==='sun'){
      plantPart(round,crop.fruit,x,base+stature,z,.23*t,.04,.23*t,angle,1.20);
      plantPart(ball,'#866243',x-.019,base+stature+.008,z,.11*t,.075,.11*t,angle,0);
     }else{
      const size=(crop.shape==='gourd'?.28:crop.shape==='vine'?.14:.095)*t;
      const y=base+(crop.shape==='vine'?stature*.55:crop.shape==='berry'?.13:.067);
      plantPart(ball,age===3?crop.fruit:'#9d9f65',x,y,z,size,size*(crop.shape==='root'?1.4:.79),size,angle,0);
     }
    }
   }
  }
  for(const {geo,color,parts} of cropBatches.values()){
   const mesh=new THREE.InstancedMesh(geo,material(color),parts.length);
   parts.forEach((pose,i)=>mesh.setMatrixAt(i,pose));mesh.castShadow=true;mesh.receiveShadow=true;
   root.add(mesh);plantModels.push(mesh);
  }
  return true;
 }
 const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=32;
 const glowCtx=glowCanvas.getContext('2d'),gradient=glowCtx.createRadialGradient(16,16,0,16,16,16);gradient.addColorStop(0,'rgba(255,231,175,.9)');gradient.addColorStop(.26,'rgba(255,210,140,.45)');gradient.addColorStop(1,'rgba(255,190,100,0)');glowCtx.fillStyle=gradient;glowCtx.fillRect(0,0,32,32);
 const glowTexture=new THREE.CanvasTexture(glowCanvas),glowMaterial=new THREE.SpriteMaterial({map:glowTexture,transparent:true,depthWrite:false,opacity:0,blending:THREE.AdditiveBlending});
 function addGlow(group,height){const glow=new THREE.Sprite(glowMaterial);glow.position.y=height;glow.scale.setScalar(.65);glow.visible=false;group.add(glow);return glow}
 const material=color=>{
  if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.88,side:THREE.DoubleSide}));
  return materials.get(color);
 };
 const ghostMaterials=[new THREE.MeshBasicMaterial({color:'#d68b78',transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide}),
  new THREE.MeshBasicMaterial({color:'#a5c991',transparent:true,opacity:.65,depthWrite:false,side:THREE.DoubleSide})];
 const ground=(x,z)=>groundHeight(world.terrain,x,z);
 function make(row,preview=false){
  const entry=outdoorCatalog[row.kind],type=entry.category,group=new THREE.Group(),disposable=[],batches=new Map();
  if(entry.asset){
   const p=row.points[0],bounds=expansionAssets[entry.asset].bounds;
   group.position.set(p.x,ground(p.x,p.z),p.z);group.rotation.y=row.angle;let alive=true;
   const motion={part:null,phase:0,angle:0};
   if(!assets.has(entry.asset))assets.set(entry.asset,modelDecodeQueue.run(()=>loader.loadAsync(new URL('./assets/furniture/'+entry.asset+'.glb',import.meta.url).href),{cancelled:()=>disposed}).then(g=>{if(disposed){disposeModelTemplate(g.scene);return null}return g.scene}).catch(()=>{assets.delete(entry.asset);return null}));
   assets.get(entry.asset).then(template=>{
    if(!alive||!template||disposed)return;
    const shape=template.clone(true),normalized=new THREE.Group();normalized.scale.setScalar(entry.scale);
    shape.position.set(-(bounds[0]+bounds[3])/2,-bounds[1],-(bounds[2]+bounds[5])/2);normalized.add(shape);group.add(normalized);
    shape.traverse(part=>{if(!part.isMesh)return;if(/(?:swing_A_small|seesaw_small)_seat/.test(part.name))motion.part=part;part.userData.id=row.id;part.userData.segment=0;part.castShadow=!preview;part.receiveShadow=!preview;if(preview)part.material=ghostMaterials[Number(valid)];});changed();
   });
   const glow=entry.light&&!preview?addGlow(group,entry.height*.82):null;
   return {group,row,glow,motion,dispose(){alive=false;group.removeFromParent()}};
  }
  const color=entry.color,trim='#755d48',straw='#ceb571',green='#8f9d71',stone='#99977f';
  function add(geo,color,x,y,z,w,h,d,angle=0,pitch=0,segment=-1){
   const key=[geo.id,color,segment].join(':');
   if(!batches.has(key))batches.set(key,{geo,color,segment,transforms:[]});
   matrix.position.set(x,y,z);matrix.rotation.set(pitch,angle,0,'YXZ');matrix.scale.set(w,h,d);matrix.updateMatrix();
   batches.get(key).transforms.push(matrix.matrix.clone());
  }
  const b=(color,x,y,z,w,h,d,a=0,p=0,i=-1)=>add(box,color,x,y,z,w,h,d,a,p,i);
  const c=(color,x,y,z,w,h,d,a=0)=>add(round,color,x,y,z,w,h,d,a);
  const s=(color,x,y,z,w,h,d,a=0)=>add(ball,color,x,y,z,w,h,d,a);
  function surface(vertices,indices,shade,segment=-1){
   const geo=new THREE.BufferGeometry();
   geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();
   const mesh=new THREE.Mesh(geo,preview?ghostMaterials[Number(valid)]:material(shade));
   mesh.receiveShadow=true;mesh.userData={id:row.id,segment};group.add(mesh);disposable.push(geo);
  }
  function roadStrip(seg,width,shade,i){
   const vertices=[],indices=[];
   const locations=sampleLine(seg.a,seg.b,.30),dx=(seg.b.z-seg.a.z)/seg.length,dz=-(seg.b.x-seg.a.x)/seg.length;
   const lift=row.kind==='boardwalk'?.055:.026;
   locations.forEach((p,n)=>{
    for(const side of [-1,1]){
     const spread=width/2*(1+.035*Math.sin(p.x*9+p.z*13));
     const x=p.x+side*dx*spread,z=p.z+side*dz*spread;
     vertices.push(x,ground(x,z)+lift,z);
    }
    if(n)indices.push(2*n-2,2*n-1,2*n,2*n-1,2*n+1,2*n);
   });
   surface(vertices,indices,shade,i);
  }
  function disk(p,r,shade,i=-1){
   const vertices=[p.x,ground(p.x,p.z)+.029,p.z],faces=[];
   for(let j=0;j<14;j++){
    const a=j*2*Math.PI/14,x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r;
    vertices.push(x,ground(x,z)+.031,z);
    faces.push(0,j+1,(j+1)%14+1);
   }
   surface(vertices,faces,shade,i);
  }
  function rail(a,b,y1,y2,shade,height,depth,segment){
   const horizontal=Math.hypot(a.x-b.x,a.z-b.z);
   const angle=Math.atan2(b.x-a.x,b.z-a.z),pitch=-Math.atan2(y2-y1,horizontal);
   add(box,shade,(a.x+b.x)/2,(y1+y2)/2,(a.z+b.z)/2,depth,height,Math.hypot(horizontal,y2-y1)+.024,angle,pitch,segment);
  }
  if(type==='road'){
   for(const seg of segments(row.points)){
    const shade=row.kind==='flagstone'&&seg.index%2?'#a8a998':color;
    roadStrip(seg,row.width,shade,seg.index);
    if(row.kind==='boardwalk'||row.kind==='flagstone'){
     for(const point of sampleLine(seg.a,seg.b,.33).slice(1)){
      b(row.kind==='boardwalk'?'#bd9465':'#a2a493',point.x,ground(point.x,point.z)+.042,point.z,row.width*.96,.035,.23,seg.angle,0,seg.index);
     }
    }else if(row.kind==='gravel')for(const point of sampleLine(seg.a,seg.b,.62).slice(1)){
     const x=point.x+Math.sin(point.z*8)*row.width*.34;
     s('#cec4aa',x,ground(x,point.z)+.037,point.z,.16,.045,.12,seg.angle);
    }
   }
   row.points.forEach((p,i)=>disk(p,row.width*.49,color,Math.min(i,row.points.length-2)));
  }else if(type==='farm'){
   for(const p of row.points){
    disk(p,tilledSize*.68,color);
    for(let i=-1;i<=1;i++){
     const a={x:p.x-tilledSize*.35,z:p.z+i*.19},end={x:p.x+tilledSize*.35,z:p.z+i*.19};
     roadStrip({a,b:end,length:tilledSize*.7},.065,i===0?'#a77855':'#6b503a',-1);
    }
   }
  }else if(type==='bridge'&&row.points.length===2){
   const profile=bridgeProfile(world.terrain,row),segment=segments(row.points)[0],loc=sampleLine(segment.a,segment.b,.24);
   const dx=Math.cos(segment.angle),dz=-Math.sin(segment.angle);
   const offset=(p,side)=>({x:p.x+dx*side,z:p.z+dz*side});
   loc.forEach((p,i)=>{
    const t=i/(loc.length-1),y=profile.deck(t),prev=loc[i-1],dy=i?profile.deck((i-1)/(loc.length-1)):y;
    if(!prev)return;
    const thickness=row.kind==='stonebridge'?.19:.085;
    rail(prev,p,dy-thickness/2,y-thickness/2,i%3===1?'#bd9a71':color,thickness,row.width,i-1);
    for(const side of [-row.width/2,row.width/2]){
     rail(offset(prev,side),offset(p,side),dy+.64,y+.64,trim,.075,.09,i-1);
     if(i===1||i%4===0||i===loc.length-1){
      const q=offset(p,side),floor=ground(q.x,q.z),h=Math.max(.15,y-floor);
      b(trim,q.x,y+.29,q.z,.105,.68,.105,segment.angle);
      if((i%8===0||i===loc.length-1)&&t>.14&&t<.86)b(trim,q.x,y-h/2-.03,q.z,.14,h,.14,segment.angle);
     }
    }
   });
  }else if(type==='fence'){
   for(const seg of segments(row.points)){
    const ya=ground(seg.a.x,seg.a.z),yb=ground(seg.b.x,seg.b.z);
    const gated=row.kind==='gate'||row.gates?.includes(seg.index);
    const isOpen=gated&&row.open?.includes(seg.index);
    const first=seg.a,last=isOpen?{x:first.x+Math.cos(seg.angle)*seg.length,z:first.z-Math.sin(seg.angle)*seg.length}:seg.b;
    const height=row.kind==='stonewall'&&!gated?.58:.87;
    for(const q of [seg.a,seg.b])b(trim,q.x,ground(q.x,q.z)+height*.47,q.z,.15,height+.09,.15,seg.angle);
    if(row.kind==='stonewall'&&!gated){
     rail(first,last,ya+.22,yb+.22,stone,.49,.25,seg.index);
     rail(first,last,ya+.48,yb+.48,'#bab6a0',.12,.29,seg.index);
    }else{
     rail(first,last,ya+.34,(isOpen?ya:yb)+.34,color,.095,.10,seg.index);
     rail(first,last,ya+.69,(isOpen?ya:yb)+.69,color,.11,.11,seg.index);
     if(gated)for(let n=1;n<=3;n++){
      const t=n/4;
      b(color,first.x+(last.x-first.x)*t,ya+((isOpen?ya:yb)-ya)*t+.46,first.z+(last.z-first.z)*t,.075,.62,.085,seg.angle+(isOpen?Math.PI/2:0),0,seg.index);
     }
    }
   }
  }else if(entry.size){
   const [w,d]=entry.size,[p]=row.points;
   group.position.set(p.x,ground(p.x,p.z),p.z);group.rotation.y=row.angle;
   if(shelterKinds.has(row.kind)){
    const h=row.kind==='kennel'?.92:row.kind==='coop'?1.75:2.06;
    b(trim,0,.075,0,w,.15,d);
    const [ex,ez]=worldPoint({...p,angle:row.angle},0,d/2+shelterRamp);
    const lip=ground(ex,ez)-ground(p.x,p.z);
    rail({x:0,z:d/2},{x:0,z:d/2+shelterRamp},.11,lip-.029,trim,.075,w*.78,-1);
    for(const x of [-w/2+.09,w/2-.09]){
     b(color,x,h/2,0,.15,h,d);
     b(trim,x,h*.51,d/2-.08,.18,h,.18);
    }
    b(color,0,h/2,-d/2+.08,w,h,.15);
    b(color,0,h-.21,d/2-.08,w,.42,.15);
    for(const side of [-1,1]){
     const pitch=side*.31;
     b('#94805f',0,h+.14,side*d*.27,w+.24,.13,d*.61,0,pitch);
    }
    if(row.kind!=='kennel')b(straw,-w*.18,.17,-d*.24,w*.48,.14,d*.42);
   }else if(entry.canopyRadius){
    const h=entry.height,cr=entry.canopyRadius,pine=row.kind==='villa-pine';
    c('#827460',0,h*.42,0,pine?.37:.55,h*.84,pine?.37:.55);
    for(let i=0;i<3;i++){const a=i*2.094,dx=Math.cos(a),dz=Math.sin(a);rail({x:0,z:0},{x:dx*cr*.48,z:dz*cr*.48},h*.48,h*.73,'#827460',.16,.16,-1)}
    s(color,0,h*.76,0,cr*1.65,h*.39,cr*1.65);
    for(let i=0;i<4;i++){const a=i*2.399,rad=cr*(pine?.26:.48);s(['#72946a','#63845d','#8ba47a','#597b56'][i],Math.cos(a)*rad,h*(.69+i*.045),Math.sin(a)*rad,cr*(pine?1.1:1.25),h*(pine?.30:.24),cr*1.15)}
   }else if(row.kind==='reflection-pool'){
    b('#dfdbcf',0,.12,0,w,.24,d);
    b('#769b98',0,.247,0,w-.32,.012,d-.32);
    for(const x of [-w/2+.09,w/2-.09])b(color,x,.30,0,.18,.14,d);
    for(const z of [-d/2+.09,d/2-.09])b(color,0,.30,z,w-.32,.14,.18);
   }else if(row.kind==='villa-planter'){
    b(color,0,.21,0,w,.42,d);b('#625f48',0,.425,0,w-.12,.015,d-.12);
    for(let i=0;i<7;i++){const x=(i-3)*w/8;s(green,x,.54,0,.38,.30,.48);s('#a6bd8d',x,.66,.07,.23,.24,.26)}
   }else if(row.kind==='villa-seat'){
    for(const x of [-w*.36,w*.36])b('#d8d3c4',x,.22,0,.22,.44,d*.9);
    for(let i=0;i<4;i++)b(color,0,.47,(i-1.5)*d/4,w,.085,d*.22);
   }else if(['bench','picnic'].includes(row.kind)){
    const top=row.kind==='picnic'?.74:.47;
    for(const x of [-w*.34,w*.34])for(const z of [-d*.26,d*.26])b(trim,x,top/2,z,.12,top,.12);
    for(let i=-1;i<=1;i++)b(color,0,top,i*d*.18,w,.1,d*.2);
    if(row.kind==='bench')b(color,0,.76,-d*.34,w,.18,.09);
    else for(const z of [-d*.44,d*.44]){b(color,0,.42,z,w,.1,.24);for(const x of [-w*.35,w*.35])b(trim,x,.2,z,.10,.4,.11)}
   }else if(row.kind==='flowerbed'||row.kind==='planter'){
    if(row.kind==='planter')c(color,0,.21,0,w,.4,d);
    else b(color,0,.16,0,w,.28,d);
    for(let i=0;i<7;i++){
     const x=Math.sin(i*5.1)*w*.35,z=Math.cos(i*4.9)*d*.33;
     s(green,x,.40,z,.10,.25,.14);
     s(['#dfb891','#e2cdd2','#d9bc68'][i%3],x,.51+i%2*.09,z,.15,.12,.15);
    }
   }else if(row.kind==='well'||row.kind==='barrel'){
    c(color,0,.37,0,w*.95,.74,d*.95);c(trim,0,.73,0,w,.09,d);
    if(row.kind==='well'){
     c('#879fa0',0,.775,0,w*.75,.022,d*.75);
     for(const x of [-.46,.46])b(trim,x,1.12,0,.085,.83,.09);
     add(roof,'#8a775f',0,1.63,0,w*.93,.48,d*.92,Math.PI/4);
    }else c('#bc986c',0,.77,0,w*.92,.07,d*.93);
   }else if(row.kind==='lantern'){
    c(stone,0,.12,0,.53,.23,.53);c(trim,0,.79,0,.11,1.54,.11);
    b('#efd497',0,1.61,0,.29,.33,.27);
    add(roof,trim,0,1.86,0,.35,.27,.35,Math.PI/4);
   }else if(row.kind==='firepit'){
    c('#776956',0,.12,0,w,.19,d);
    for(let i=0;i<9;i++)s(stone,Math.sin(i*.698)*.49,.19,Math.cos(i*.698)*.49,.29,.24,.29);
    s('#be764f',0,.3,0,.41,.52,.34);s('#e7ad68',.025,.37,0,.21,.48,.18);
   }else if(row.kind==='hay'||row.kind==='rest'){
    b(trim,0,.064,0,w,.125,d);
    s(straw,0,row.kind==='hay'?.33:.16,0,w*.96,row.kind==='hay'?.62:.26,d*.96);
   }else{
    b(trim,0,.12,0,w,.22,d);
    for(const z of [-d*.45,d*.45])b(color,0,.31,z,w,.27,.11);
    for(const x of [-w*.46,w*.46])b(color,x,.31,0,.11,.27,d);
    b(row.kind==='drinker'?'#8ea8ab':straw,0,.24,0,w*.8,.035,d*.69);
   }
  }
  group.userData.outdoor=row.id;
  for(const {geo,color:shade,segment,transforms} of batches.values()){
   const mesh=new THREE.InstancedMesh(geo,preview?ghostMaterials[Number(valid)]:material(shade),transforms.length);
   transforms.forEach((m,i)=>mesh.setMatrixAt(i,m));
   mesh.userData={id:row.id,segment};mesh.receiveShadow=true;mesh.castShadow=!preview&&!entry.canopyRadius;
   group.add(mesh);
  }
  const glow=row.kind==='lantern'&&!preview?addGlow(group,1.64):null;
  return {group,row,glow,dispose(){for(const child of group.children)if(child.isInstancedMesh)child.dispose();disposable.forEach(geo=>geo.dispose());group.removeFromParent()}};
 }
 function sync(rows){
  const keep=new Set(rows.map(row=>row.id));
  for(const [id,model] of models)if(!keep.has(id)){model.dispose();models.delete(id)}
  for(const row of rows){
   if(models.get(row.id)?.row===row)continue;
   models.get(row.id)?.dispose();const model=make(row);models.set(row.id,model);root.add(model.group);
  }
 }
 function preview(row,allowed){
  ghost?.dispose();ghost=null;
  if(!row?.points.length)return;
  valid=allowed;ghost=make(row,true);root.add(ghost.group);
 }
 function pick(ray){
  root.updateMatrixWorld(true);
  const meshes=[...models.values()].flatMap(model=>model.group.children.filter(child=>!child.isSprite));
  const hit=ray.intersectObjects(meshes,true)[0];
  if(!hit)return null;
  return {row:models.get(hit.object.userData.id)?.row,segment:hit.object.userData.segment,distance:hit.distance};
 }
 function animateActivity(actors,dt){
  let changedMotion=false;
  for(const {row,group,motion} of models.values()){
   if(!motion?.part)continue;
   const active=actors.filter(([,actor])=>{const a=actor.snapshot().activity;return a?.id===row.id&&a.phase==='active'});
   const swinging=row.kind==='garden-swing'&&active.length>0||row.kind==='garden-seesaw'&&active.length===2;
   motion.phase=swinging?motion.phase+dt:0;
   const target=swinging?Math.sin(motion.phase*(row.kind==='garden-swing'?2.2:1.6))*(row.kind==='garden-swing'?.18:.16):0;
   const previous=motion.angle;motion.angle+=(target-motion.angle)*Math.min(1,dt*7);if(Math.abs(motion.angle)<.0001&&!swinging)motion.angle=0;
   motion.part.rotation.x=motion.angle;
   changedMotion||=Math.abs(previous-motion.angle)>.0001;
   if(!active.length)continue;
   // Apply the same hinge transform to a seated avatar, not an independent animation.
   const spec=outdoorCatalog[row.kind],bounds=expansionAssets[spec.asset].bounds,part=motion.part,hinge=new THREE.Vector3(part.position.x-(bounds[0]+bounds[3])/2,part.position.y-bounds[1],part.position.z-(bounds[2]+bounds[5])/2).multiplyScalar(spec.scale);
   group.updateMatrixWorld(true);
   for(const [,actor] of active){
    const a=actor.snapshot().activity;
    if(!a?.spot)continue;
    const local=group.worldToLocal(actor.group.position.clone()).sub(hinge);local.applyAxisAngle(new THREE.Vector3(1,0,0),motion.angle).add(hinge);actor.group.position.copy(group.localToWorld(local));
   }
  }
  return changedMotion;
 }
 function lightCandidates(daylight,position){
  const strength=duskIntensity(daylight);glowMaterial.opacity=strength*.72;
  for(const {glow} of models.values())if(glow)glow.visible=strength>0;
  if(!strength)return [];
  return [...models.values()].flatMap(({row,group})=>{const spec=outdoorCatalog[row.kind];if(!spec.light&&row.kind!=='lantern')return [];const {x,y,z}=group.position;if(Math.hypot(x-position.x,z-position.z)>17)return [];return [{id:row.id,x,y:y+(spec.height??2)*.82,z,strength:38*strength,range:8,color:'#ffcb8e',priority:2}]});
 }
 function dispose(){
  if(disposed)return;disposed=true;glowTexture.dispose();glowCanvas.width=glowCanvas.height=1;glowMaterial.dispose();for(const promise of assets.values())void promise.then(scene=>disposeModelTemplate(scene));assets.clear();
  ghost?.dispose();ghost=null;for(const model of models.values())model.dispose();models.clear();
  for(const geo of [box,round,ball,roof])geo.dispose();
  for(const mat of [...materials.values(),...ghostMaterials])mat.dispose();
  clearCrops();materials.clear();farmData=null;lastSignature='';root.removeFromParent();root.clear();
 }
 return {sync,preview,pick,farm,grow,animateActivity,lightCandidates,dispose};
}

