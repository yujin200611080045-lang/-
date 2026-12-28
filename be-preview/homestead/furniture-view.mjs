import {moonParts} from './moon-style.mjs?v=6';
import {createMoon} from './moon-model.mjs?v=6';
const isMoon=row=>!!(row.moon?.enabled&&moonParts[row.modelId]);
const cacheKey=row=>isMoon(row)?'moon/'+row.modelId+(row.moon.alternate?'/alt':''):row.modelId;
import {modelDecodeQueue} from './model-decode-queue.mjs?v=1';
import {markHome} from './startup-diagnostics.mjs?v=3';
import {disposeModelTemplate} from './model-template-disposal.mjs?v=1';
import {fixtureLight,rankLights,lampSettings,lampColor} from './light-budget.mjs?v=1';
import * as THREE from '../park-vendor/three.module.js';
import {GLTFLoader} from '../park-vendor/GLTFLoader.js';
import {furnitureCatalog,materialChannel,modelUrl} from './furniture-catalog.mjs?v=8';
import {localPoint,poseAngle,rotateXZ,worldPoint} from './build-transform.mjs?v=1';
import {itemSpec,resolvedPlacement} from './furniture-state.mjs?v=40';

const loader=new GLTFLoader(),now=()=>performance.now();
function pattern(kind){
 const size=64,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const n=kind==='细木纹'?Math.sin(y*.82+Math.sin(x*.12)+Math.sin(x*.29+y*.1)*.55):Math.sin(x*1.57)*Math.sin(y*1.57);
  const shade=Math.round(241+n*13),i=(y*size+x)*4;
  data.set([shade,shade,shade,255],i);
 }
 const map=new THREE.DataTexture(data,size,size);map.wrapS=map.wrapT=THREE.RepeatWrapping;
 map.magFilter=THREE.LinearFilter;map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;
 return map;
}
// Project in local metres once per shared geometry; no per-frame texture work.
function moonFinish(root){
 root.traverse(part=>{
  if(!part.isMesh)return;
  const {material:m,geometry:g}=part;
  if(m.name==='china'){m.roughness=.26;return}
  const wood=m.name==='wood';
  if(!wood&&m.name!=='fabric'&&m.name!=='accent')return;
  const p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),side=Math.abs(n.getX(i))>.68;
   uv[2*i]=(side?z:x)*(wood?1.25:3.2);
   uv[2*i+1]=(Math.abs(n.getY(i))>.68?z:y)*(wood?3:3.2);
  }
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));m.roughness=wood?.62:.93;
 });
}
// One instanced soft contact patch per visible floor object. These are
// decorative only: no picking, no depth writes, no shadow-map pass.
function floorShades(root){
 let batch;
 const geometry=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const pixels=new Uint8Array(32*32*4);
 for(let i=0;i<1024;i++){
  const x=(i%32-15.5)/15.5,z=((i>>5)-15.5)/15.5;
  pixels[i*4+3]=Math.round(255*Math.max(0,1-x**4-z**4)**2);
 }
 const map=new THREE.DataTexture(pixels,32,32);
 map.magFilter=map.minFilter=THREE.LinearFilter;map.needsUpdate=true;
 const material=new THREE.MeshBasicMaterial({map,transparent:true,opacity:.145,depthWrite:false});
 const dummy=new THREE.Object3D();
 function clear(){if(batch){batch.removeFromParent();batch.dispose();batch=null}}
 function update(objects){
  if(!batch&&!objects.size)return;
  if(!batch||batch.instanceMatrix.count<objects.size){
   clear();batch=new THREE.InstancedMesh(geometry,material,Math.max(32,objects.size*2));
   batch.name='floor-contacts';root.add(batch);
  }
  let i=0;
  for(const m of objects.values()){
   if(!m.root.visible||!isMoon(m.row)||m.spec.placement!=='floor')continue;
   dummy.position.copy(m.root.position);dummy.position.y+=.004;
   dummy.rotation.y=m.root.rotation.y;
   dummy.scale.set(m.spec.width+.28,1,m.spec.depth+.28);
   dummy.updateMatrix();batch.setMatrixAt(i++,dummy.matrix);
  }
  batch.count=i;batch.visible=i>0;batch.instanceMatrix.needsUpdate=true;
  if(i)batch.computeBoundingSphere();
 }
 return {update,dispose(){clear();material.dispose();map.dispose();geometry.dispose()}};
}
function flameTexture(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
 const c=canvas.getContext('2d');
 const g=c.createRadialGradient(33,41,0,31,35,27);
 g.addColorStop(0,'#fff5b5');g.addColorStop(.38,'#fdb966');g.addColorStop(.69,'#fe5c21bd');g.addColorStop(1,'#ff592000');
 c.save();c.translate(32,18);c.scale(.66,1.06);c.translate(-32,-18);
 c.fillStyle=g;c.beginPath();c.moveTo(31,6);c.bezierCurveTo(29,24,60,28,49,49);c.bezierCurveTo(38,67,12,61,13,43);
 c.bezierCurveTo(12,30,26,24,31,6);c.fill();c.restore();
 return new THREE.CanvasTexture(canvas);
}
// The original cover has only edge vertices; subdivide its triangles before bending it.
function flexibleCover(source){
 const input=source.index?source.toNonIndexed():source;
 const names=Object.keys(input.attributes),data=Object.fromEntries(names.map(name=>[name,[]]));
 const vertex=i=>Object.fromEntries(names.map(name=>{const a=input.attributes[name];return [name,Array.from({length:a.itemSize},(_,k)=>a.array[i*a.itemSize+k])]}));
 const middle=(a,b)=>Object.fromEntries(names.map(name=>[name,a[name].map((v,k)=>(v+b[name][k])/2)]));
 function triangle(a,b,c,n){
  if(!n){for(const name of names)data[name].push(...a[name],...b[name],...c[name]);return}
  const ab=middle(a,b),bc=middle(b,c),ca=middle(c,a);
  triangle(a,ab,ca,n-1);triangle(ab,b,bc,n-1);triangle(ca,bc,c,n-1);triangle(ab,bc,ca,n-1);
 }
 const geometry=new THREE.BufferGeometry();
 for(let i=0;i<input.attributes.position.count;i+=3)triangle(vertex(i),vertex(i+1),vertex(i+2),2);
 for(const name of names){const a=input.attributes[name];geometry.setAttribute(name,new THREE.BufferAttribute(new a.array.constructor(data[name]),a.itemSize,a.normalized))}
 if(input!==source)input.dispose();
 return geometry;
}
const doorName=/^door(?:Left|Right)?$/i;
function ownsDoors(spec){return spec.doors&&spec.asset.nodes.some(n=>doorName.test(n)||/^drawer/i.test(n))}
export function canUseFurniture(spec){return !!spec&&(!!spec.switch||ownsDoors(spec))}

export function createFurnitureView(scene,changed){
 const root=new THREE.Group(),ghostRoot=new THREE.Group();scene.add(root,ghostRoot);
 const shades=floorShades(root);
 const packages=new Map(),objects=new Map(),patterns=new Map(),lightPool=[];
 let furniture={items:[]},buildings=[],interior=null,movingId=null,disposed=false,ghost=null,lastModels=null,lastBuildings=null;
 let frame=0,lastClock,pendingLoads=0;
 let flameMap;
 for(let i=0;i<3;i++){
  const light=new THREE.PointLight('#ffd89d',0,4,2);light.visible=false;scene.add(light);lightPool.push(light);
 }
 const materialVariant=new THREE.Color();
 // Local transforms of fixed furniture nodes never change between placement edits.
 function freezeLocal(node){node.updateMatrix();node.matrixAutoUpdate=false;return node}
 function cached(row){
  const id=row.modelId,key=cacheKey(row);
  if(packages.has(key))return packages.get(key);
  const record={asset:null,error:null,last:now()};
  if(isMoon(row)){
   record.asset=createMoon(furnitureCatalog[id],true,row.moon.alternate);moonFinish(record.asset);record.promise=Promise.resolve(record.asset);
   packages.set(key,record);return record;
  }
  pendingLoads++;markHome('furniture-model-request',{pending:pendingLoads,cached:packages.size});record.promise=modelDecodeQueue.run(()=>loader.loadAsync(modelUrl(id)),{cancelled:()=>disposed}).then(gltf=>{
   if(disposed){disposeModelTemplate(gltf.scene);return null}
   markHome('furniture-model-loaded',{pending:pendingLoads-1,cached:packages.size});
   record.asset=gltf.scene;
   return record.asset;
  }).catch(error=>{record.error=error;if(!disposed){markHome('furniture-model-error',{pending:pendingLoads-1});if(packages.get(key)===record)packages.delete(key)}return null}).finally(()=>{pendingLoads--});
  packages.set(key,record);return record;
 }
 function texture(name){
  if(!patterns.has(name))patterns.set(name,pattern(name));
  return patterns.get(name);
 }
 function destroy(model){
  if(!model||model.destroyed)return;
  model.destroyed=true;
  model.root.removeFromParent();
  for(const material of model.materials)material.dispose();
  for(const cover of model.covers)cover.part.geometry.dispose();
  for(const item of model.flames)item.material.dispose();
  model.root.clear();
  for(const list of [model.materials,model.covers,model.flames,model.doors,model.curtains])list.length=0;
 }
 function mount(group,row,house,local,isGhost=false){
  const spec=itemSpec(row);
  const anchor=new THREE.Group();
  group.add(anchor);
  const model={root:anchor,row,house,local,spec,materials:[],doors:[],flames:[],curtains:[],covers:[],blanket:row.interaction.blanket==='open'?1:0,drape:0,amount:row.interaction.on?1:0,ready:false};
  const moon=isMoon(row),source=cached(row);source.last=now();
  void source.promise.then(template=>{
   if(model.destroyed||!anchor.parent||disposed)return;
   if(!template){model.failed=true;changed();return}
   const shape=template.clone(true);
   if(moon&&spec.id==='coffee-table'&&!row.moon.tea)shape.getObjectByName('tea')?.removeFromParent();
   const asset=furnitureCatalog[row.modelId].asset;
   const [x,y,z,X,,Z]=asset.bounds;
   const normalized=new THREE.Group();
   normalized.scale.setScalar(moon?1:spec.scale);
   if(!moon)shape.position.set(-(x+X)/2,-y,-(z+Z)/2);
   normalized.add(shape);anchor.add(normalized);
   shape.traverse(part=>{
    if(moon&&part.name==='moonQuilt')model.quilt=part;
    if(ownsDoors(spec)&&(doorName.test(part.name)||/^drawer/i.test(part.name))){
     model.doors.push({part,yaw:part.rotation.y,z:part.position.z,drawer:/^drawer/i.test(part.name),direction:(moon?-1:1)*(/right/i.test(part.name)?-1:1)});
    }
    if(!part.isMesh)return;
    if(spec.profile?.actions.includes('向后摊倒')){
     let ancestor=part;while(ancestor&&ancestor!==shape&&ancestor.name!=='cover')ancestor=ancestor.parent;
     if(ancestor?.name==='cover'){
      part.geometry=flexibleCover(part.geometry);const pos=part.geometry.getAttribute('position');
      model.covers.push({part,original:pos.array.slice()});
     }
    }
    part.castShadow=!isGhost;
    part.receiveShadow=!isGhost;
    part.userData.furniture=row.id;
    const copy=old=>{
     const out=old.clone();model.materials.push(out);
     const name=old.name.toLowerCase(),channel=moon?name:materialChannel(name,spec),saved=moon?{color:row.moon[channel]}:row.materials[channel];
     if(saved?.color){
      const strength=moon?1:Math.max(.33,Math.min(1.15,Math.max(old.color.r,old.color.g,old.color.b)**.45));
      out.color.copy(materialVariant.set(saved.color)).multiplyScalar(strength);
     }
     const grain=moon&&(channel==='wood'?'细木纹':['fabric','accent'].includes(channel)?'细织纹':null);
     const detail=grain?texture(grain):saved?.texture&&saved.texture!=='原材质'?texture(saved.texture):null;
     const overlay=detail&&out.map?detail:null;
     if(detail&&!out.map&&part.geometry.hasAttribute('uv'))out.map=detail;
     if(spec.switch==='lamp'&&/lamp|light|bulb|glass|emissive|paper/.test(name)&&out.emissive&&!out.map){
      out.emissive.set('#ffc478');out.userData.furnitureLamp=true;out.emissiveIntensity=row.interaction.on?.47:0;
     }
     let curtain;
     if(spec.switch==='curtains'&&channel==='fabric'){
      const attribute=part.geometry.getAttribute('position'),bounds=new THREE.Box3().setFromBufferAttribute(attribute);
      const progress={value:model.amount},middle=(bounds.min.x+bounds.max.x)/2,half=(bounds.max.x-bounds.min.x)/2;
      curtain={progress,middle,half};model.curtains.push(progress);
     }
     if(curtain||overlay){
      out.onBeforeCompile=shader=>{
       if(curtain){
        const {progress,middle,half}=curtain;
        shader.uniforms.curtainOpening=progress;
        shader.vertexShader='uniform float curtainOpening;\n'+shader.vertexShader.replace('#include <begin_vertex>',
         '#include <begin_vertex>\nfloat localCurtainX = transformed.x - ('+middle.toFixed(6)+');\n'+
         'transformed.x += (sign(localCurtainX)*'+half.toFixed(6)+' - localCurtainX) * curtainOpening * 0.60;');
       }
       if(overlay){
        shader.uniforms.furnitureDetailMap={value:overlay};
        shader.fragmentShader='uniform sampler2D furnitureDetailMap;\n'+shader.fragmentShader.replace('#include <map_fragment>',
         '#include <map_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0),texture2D(furnitureDetailMap,vMapUv*7.0).rgb,0.40);');
       }
      };
      out.customProgramCacheKey=()=>['furniture',!!overlay,curtain?.middle,curtain?.half].join(':');
     }
     if(isGhost){
      out.transparent=true;out.opacity=.73;out.depthWrite=false;
     }
     return out;
    };
    part.material=Array.isArray(part.material)?part.material.map(copy):copy(part.material);
   });
   if(['fire','flame'].includes(spec.switch)&&!isGhost){
    flameMap??=flameTexture();
    const fire=spec.switch==='fire';
    for(let i=0;i<(fire?3:1);i++){
     const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:flameMap,transparent:true,depthWrite:false,color:i===1?'#ffb17c':'#ffecb8'}));
     sprite.position.set(fire?(i-1)*spec.width*.104:0,spec.height*(fire?.26:1.06),fire?spec.depth*.27:0);
     sprite.scale.setScalar(fire?.35:.125);
     sprite.visible=row.interaction.on;
     anchor.add(sprite);model.flames.push(sprite);
    }
   }
   // Door/drawer transforms remain animated; blanket geometry and curtain uniforms
   // are independent of the fixed nodes' local matrices.
   const movingParts=new Set(model.doors.map(({part})=>part));
   if(model.quilt)movingParts.add(model.quilt);
   normalized.traverse(part=>{if(!movingParts.has(part)&&!part.isSkinnedMesh&&!part.isBone)freezeLocal(part)});
   model.ready=true;appearance(model,true);blanketAppearance(model);if(isGhost)previewAppearance(model);else if(moon)batchSoon();changed();
  });
  pose(model);return model;
 }
 function pose(model,house=model.house,local=model.local){
  const {spec}=model;
  const [x,z]=worldPoint(house,local.x,local.z);
  const y=house.y+local.y+(spec.placement==='rug'?.008:0),angle=poseAngle(house)+local.angle;
  const anchor=model.root;
  if(anchor.matrixAutoUpdate===false&&anchor.position.x===x&&anchor.position.y===y&&anchor.position.z===z&&anchor.rotation.y===angle)return;
  anchor.position.set(x,y,z);anchor.rotation.y=angle;
  freezeLocal(anchor);anchor.updateMatrixWorld(true);
 }
 function appearance(model,immediate=false){
  const {row,doors,curtains}=model;
  if(immediate)model.amount=row.interaction.on?1:0;
  for(const {part,yaw,z,direction,drawer} of doors){
   if(drawer)part.position.z=z+.17*model.amount;
   else part.rotation.y=yaw+direction*model.amount*1.34;
  }
  for(const uniform of curtains)uniform.value=model.amount;
  for(const material of model.materials)if(material.userData.furnitureLamp){material.emissive.set(lampColor(row.interaction));material.emissiveIntensity=row.interaction.on?.65*lampSettings(row.interaction).brightness:0;}
 }
 function blanketAppearance(model){
  if(model.quilt){model.quilt.scale.z=1-.72*model.blanket;model.quilt.position.y=model.spec.height*.64+model.drape*.07*(1-model.blanket)}
  for(const {part,original} of model.covers){
   const pos=part.geometry.getAttribute('position');
   const open=model.blanket,raise=model.drape*(1-open);
   // Kenney cover's local X runs from the pillow to the foot; Z runs across the mattress.
   const foot=1.5647,head=-.05855,mid=model.spec.id==='double-bed'?-.936:-1.321,half=model.spec.id==='double-bed'?.956:.571;
   for(let i=0;i<pos.count;i++){
    const x=original[i*3],y=original[i*3+1],z=original[i*3+2];
    const along=Math.max(0,Math.min(1,(x-head)/(foot-head)));
    const edge=Math.max(0,1-Math.abs(z-mid)/half);
    const ridge=Math.sin(along*Math.PI)*.11;
    pos.setXYZ(i,foot+(x-foot)*(1-.72*open-.12*raise),y+open*(ridge+.035*Math.sin(along*4*Math.PI))+
     raise*(.045+.34*Math.pow(edge,.7))*Math.sin(Math.PI*(.13+.78*along)),z);
   }
   pos.needsUpdate=true;part.geometry.computeVertexNormals();part.geometry.computeBoundingSphere();
  }
 }
 // Static Moon pieces share a draw within a floor and wing. Keep originals
 // for exact per-item picking and unbatch while a drag preview is active.
 const batches=[],hiddenParts=[];
 let queued=false;
 function unbatch(){
  for(const b of batches){b.removeFromParent();b.dispose()}
  for(const part of hiddenParts)part.visible=true;
  batches.length=hiddenParts.length=0;
 }
 function batchSoon(){
  if(disposed||queued||ghost)return;
  queued=true;
  queueMicrotask(()=>{
   queued=false;
   if(disposed||ghost)return;
   unbatch();
   const sets=new Map();
   for(const m of objects.values()){
    if(!m.ready||!m.root.visible||!m.house.fixedLayout||!isMoon(m.row))continue;
    const {buildingId,levelId,x}=m.local;
    const key=buildingId+'/'+levelId+'/'+(x< -6.5?'W':x>6.5?'E':'C');
    m.root.updateMatrixWorld(true);
    m.root.traverseVisible(part=>{
     if(!part.isMesh||part.material.transparent||part.material.userData.furnitureLamp)return;
     for(let p=part.parent;p&&p!==m.root;p=p.parent)if(p===m.quilt||m.doors.some(d=>d.part===p))return;
     const id=key+'/'+part.geometry.uuid+'/'+part.material.color.getHexString();
     if(!sets.has(id))sets.set(id,[]);
     sets.get(id).push(part);
    });
   }
   for(const parts of sets.values()){
    if(parts.length<2)continue;
    const source=parts[0],b=new THREE.InstancedMesh(source.geometry,source.material,parts.length);
    b.castShadow=source.castShadow;b.receiveShadow=source.receiveShadow;b.name='moon-repeat';
    for(const [i,part] of parts.entries()){b.setMatrixAt(i,part.matrixWorld);part.visible=false;hiddenParts.push(part)}
    root.add(b);batches.push(b);
   }
   if(batches.length)changed();
  });
 }
 function visibility(){
  unbatch();
  for(const model of objects.values()){
   const {buildingId,levelId}=model.local;
   const floor=model.house.plan.levels.findIndex(level=>level.id===levelId);
   const attached=ghost&&model.row.placement.parentId===ghost.row.id?resolvedPlacement(model.row,[ghost.row]):null;
   if(attached){pose(model,ghost.house,attached);model.followingPreview=true}
   else if(model.followingPreview){pose(model);model.followingPreview=false}
   model.root.visible=buildingId!==movingId&&
    (interior?.id!==buildingId||floor<=interior.floor)&&model.row.id!==ghost?.row.id;
  }
  shades.update(objects);batchSoon();
 }
 function previewAppearance(model){
  for(const material of model.materials)material.opacity=model.root.userData.valid?.73:.48;
 }
 function sync(next,sites){
  furniture=next;buildings=sites;
  if(lastModels===next&&lastBuildings===sites)return;
  lastModels=next;lastBuildings=sites;
  const poses=new Map(sites.map(house=>[house.id,house]));
  const active=new Set();
  for(const row of next.items){
   const local=resolvedPlacement(row,next.items);
   const house=poses.get(local?.buildingId);
   if(!house||!furnitureCatalog[row.modelId])continue;
   active.add(row.id);
   let model=objects.get(row.id);
   if(!model||model.row.modelId!==row.modelId||model.row.materials!==row.materials||model.row.moon!==row.moon){
    destroy(model);model=mount(root,row,house,local);objects.set(row.id,model);
   }else{model.row=row;model.local=local;model.house=house;pose(model);appearance(model)}
  }
  for(const [id,model] of objects)if(!active.has(id)){destroy(model);objects.delete(id)}
  visibility();changed();
 }
 function preview(row,house,local,valid){
  if(!row||!local){destroy(ghost);ghost=null;visibility();changed();return}
  if(!ghost||ghost.failed||ghost.row.id!==row.id||ghost.row.materials!==row.materials||ghost.row.moon!==row.moon){
   destroy(ghost);ghost=mount(ghostRoot,row,house,local,true);
  }else{ghost.row=row;ghost.house=house;ghost.local=local;pose(ghost)}
  ghost.root.userData.valid=valid;
  previewAppearance(ghost);
  visibility();changed();
 }
 let activeMotion=false;
 function tick(dt,position,clock,occupiedBeds=new Set(),outdoorCandidates=[],inside=null,daylight=0){
  let dirty=false;activeMotion=false;
  const motion=lastClock!==clock;lastClock=clock;
  const candidates=[...outdoorCandidates];
  for(const model of objects.values()){
   if(!model.root.visible||!model.ready)continue;
   const target=model.row.interaction.on?1:0;
   if(Math.abs(target-model.amount)>.001&&(model.doors.length||model.curtains.length)){
    activeMotion=true;model.amount+=Math.sign(target-model.amount)*Math.min(Math.abs(target-model.amount),dt*4.2);
    appearance(model);dirty=true;
   }
   if(model.covers.length||model.quilt){
    const targetOpen=model.row.interaction.blanket==='open'?1:0,targetDrape=occupiedBeds.has(model.row.id)?1:0;
    const move=(value,target)=>value+Math.sign(target-value)*Math.min(Math.abs(target-value),dt*1.85);
    if(Math.abs(targetOpen-model.blanket)>.001||Math.abs(targetDrape-model.drape)>.001){
     activeMotion=true;model.blanket=move(model.blanket,targetOpen);model.drape=move(model.drape,targetDrape);blanketAppearance(model);dirty=true;
    }
   }
   const enabled=model.row.interaction.on;
   const emitsLight=['lamp','fire','flame'].includes(model.spec.switch);
   if(!emitsLight&&!model.flames.length)continue;
   const distance=Math.hypot(position.x-model.root.position.x,position.z-model.root.position.z);
   if(enabled&&distance<17&&emitsLight){
    const {height,depth,switch:kind}=model.spec,{x,y,z}=model.root.position;
    const [dx,dz]=rotateXZ(0,kind==='fire'?depth*.41:model.spec.placement==='wall'?depth*.6:0,model.root.rotation.y);
    const altitude=model.spec.placement==='ceiling'?-.08:height*(kind==='fire'?.29:.87);
    const light=kind==='lamp'?fixtureLight(model.spec,model.row.interaction):{strength:kind==='fire'?12:4,range:kind==='fire'?5:3,color:'#ff9f60'};
    if(kind==='lamp'&&isMoon(model.row))light.strength*=1-.32*Math.max(0,Math.min(1,daylight));
    candidates.push({...light,x:x+dx,y:y+altitude,z:z+dz,id:model.row.id,priority:inside&&inside.id!==model.local.buildingId?8:0});
   }
   for(const [i,m] of model.flames.entries()){
    const visible=enabled&&distance<24;
    dirty||=m.visible!==visible;m.visible=visible;
    if(!m.visible||!motion)continue;
    const size=model.spec.switch==='fire'?.35:.12;
    m.scale.set(size*(.88+.18*Math.sin(clock*7+i)),size*(1+.15*Math.sin(clock*9+i)),size);
    dirty=true;
   }
  }
  const selected=rankLights(candidates,position,lightPool.length);
  for(const [i,light] of lightPool.entries()){
   const item=selected[i],prior=light.intensity;
   // Keep the light count stable to avoid shader recompilation on each switch.
   light.visible=true;
   if(!item){light.intensity=0;dirty||=prior!==0;continue}
   if(Math.abs(prior-item.strength)>.001||light.position.distanceToSquared({x:item.x,y:item.y,z:item.z})>.0001||light.color.getHexString()!==item.color.slice(1))dirty=true;
   light.intensity=item.strength;light.color.set(item.color);light.distance=item.range;
   light.position.set(item.x,item.y,item.z);
  }
  if(++frame%240===0&&packages.size){
   const used=new Set([...objects.values()].map(model=>cacheKey(model.row)));if(ghost)used.add(cacheKey(ghost.row));
   for(const [id,record] of packages)if(record.asset){
    if(used.has(id)){record.last=now();continue}
    if(now()-record.last>30000){disposeModelTemplate(record.asset);record.asset=null;packages.delete(id)}
   }
  }
  return dirty;
 }
 function pick(ray,{buildingId,levelId,exclude}={}){
  const targets=[];
  const byId=new Map();
  for(const model of objects.values()){
   const local=model.local;
   if(!model.root.visible||model.row.id===exclude||buildingId&&local.buildingId!==buildingId||levelId&&local.levelId!==levelId)continue;
   byId.set(model.row.id,model);
   if(isMoon(model.row))model.root.traverse(part=>{if(part.isMesh)targets.push(part)});
   else model.root.traverseVisible(part=>{if(part.isMesh)targets.push(part)});
  }
  const closest=ray.intersectObjects(targets,false)[0];
  if(!closest)return null;
  const model=byId.get(closest.object.userData.furniture);
  return model?{row:model.row,point:closest.point,distance:closest.distance}:null;
 }
 function petBeds(){
  return furniture.items.flatMap(row=>{
   const spec=itemSpec(row),p=row.placement;
   if(!p||!spec?.petBed)return [];
   const house=buildings.find(item=>item.id===p.buildingId);
   if(!house)return [];
   const [x,z]=worldPoint(house,p.x,p.z);
   const [entryX,entryZ]=worldPoint(house,...worldPoint(p,0,spec.depth/2+.3));
   return [{id:row.id,x,z,y:house.y+p.y,restY:house.y+p.y+spec.height*.27,entry:{x:entryX,z:entryZ,y:house.y+p.y},houseId:house.id}];
  });
 }
 return {sync,preview,tick,activeMotion:()=>activeMotion,pick,petBeds,ready:()=>!!ghost?.ready,
  cutaway(value){interior=value;visibility();changed()},
  moving(id){movingId=id;visibility();changed()},
  dispose(){
   if(disposed)return;
   disposed=true;unbatch();shades.dispose();
   for(const model of objects.values())destroy(model);
   destroy(ghost);
   for(const record of packages.values())if(record.asset){disposeModelTemplate(record.asset);record.asset=null}
   objects.clear();packages.clear();ghost=null;lastModels=null;lastBuildings=null;furniture={items:[]};buildings=[];
   if(flameMap){flameMap.dispose();const canvas=flameMap.image;if(canvas){canvas.width=canvas.height=1}flameMap=null;}for(const map of patterns.values())map.dispose();patterns.clear();
   for(const light of lightPool)light.removeFromParent();root.removeFromParent();ghostRoot.removeFromParent();
  },
 };
}

