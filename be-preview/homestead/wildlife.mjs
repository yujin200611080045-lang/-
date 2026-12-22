import {modelDecodeQueue} from './model-decode-queue.mjs?v=1';
import {disposeModelTemplate} from './model-template-disposal.mjs?v=1';
import * as THREE from '../park-vendor/three.module.js';
import {GLTFLoader} from '../park-vendor/GLTFLoader.js';
import {createPetResources} from './pet-resources.mjs?v=3';
import {hash,pond,pondDistance,channelAt,stream} from './terrain.mjs?v=6';

const models=new GLTFLoader();
const resource=name=>new URL('./assets/wildlife/'+name,import.meta.url).href;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
function cloneRig(source){
 const clone=source.clone(true),map=new Map();
 function pair(a,b){map.set(a,b);a.children.forEach((c,i)=>pair(c,b.children[i]))}pair(source,clone);
 source.traverse(o=>{if(o.isSkinnedMesh){map.get(o).bind(new THREE.Skeleton(o.skeleton.bones.map(b=>map.get(b)),o.skeleton.boneInverses),o.bindMatrix)}});
 return clone;
}
export function createWildlife(scene,world,changed=()=>{}){
 const root=new THREE.Group(),pets=createPetResources(),assets=new Map(),actors=[],owned=new Set();
 scene.add(root);let closed=false,fireflyCount=0,flyAnchorAt=-Infinity,flyAnchors=[];
 const random=(a,b)=>hash(a,b,world.seed+171);
 const experimental=world.terrain.experimental===true;
 const treeRows=[...world.objects.values()].filter(o=>o.kind==='tree'&&world.isActive(o));
 const flowerRows=[...world.objects.values()].filter(o=>o.kind==='flower'&&world.isActive(o));
 const surface=(x,z)=>world.terrain.surfaceY?.(x,z)??world.terrain.sample(x,z).y;
 function land(x,z,height=.5){
  const tile=world.terrain.sample(x,z);
  return tile.shore>3&&tile.wet>.4&&(!experimental||tile.waterLevel===null&&tile.slope<.85)&&!world.blocksWalking(x,z)&&!world.blocksStructure?.(x,z,tile.y,tile.y+height);
 }
 function add(kind,x,z,i,tree=null){
  const node=new THREE.Group();
  const actor={kind,x,z,node,home:{x,z},tree,i,next:0,yaw:random(i,1)*Math.PI*2,target:null,elapsed:0,mode:'idle'};
  node.position.set(x,surface(x,z),z);node.visible=false;root.add(node);actors.push(actor);
 }
 // Deterministic habitats, independent of graphics quality. No player inventory or pet records are changed.
 for(const [kind,count] of [['deer',5],['fox',4],['bird',7],['rabbit',experimental?8:0]]){
  for(let i=0;i<count;i++){
   const offset=kind==='deer'?0:kind==='fox'?31:kind==='bird'?62:310;
   const tree=treeRows[Math.floor(random(i+offset,7)*treeRows.length)];if(!tree)continue;
   const x=tree.x+2.1,z=tree.z+1.7;
   if(kind==='bird'||land(x,z,1.4))add(kind,x,z,i+offset,tree);
  }
 }
 if(experimental){
  for(const [j,lake] of world.terrain.lakes.entries()){
   for(let i=0;i<4;i++){
    const a=random(i+j*4,21)*Math.PI*2;
    for(let r=1;r<8;r+=.8){const x=lake.x+Math.cos(a)*(lake.rx+r),z=lake.z+Math.sin(a)*(lake.rz+r);if(land(x,z)&&world.terrain.waterDistance(x,z)<5){add('frog',x,z,100+j*4+i);break}}
   }
   for(let i=0;i<4;i++){
    const a=random(i+j*4,63)*Math.PI*2,r=.18+random(i+j*4,64)*.46,x=lake.x+Math.cos(a)*lake.rx*r,z=lake.z+Math.sin(a)*lake.rz*r;
    if(world.terrain.waterAt(x,z)?.depth>.28)add('koi',x,z,180+j*4+i);
   }
   // Reuse the already licensed farm duck GLB, never the player's farm animal.
   // Each duck is restricted to a shallow-water/shore habitat of the same lake.
   if(lake.level<20&&lake.rx>10)for(let i=0;i<2;i++){
    const a=random(j*2+i,91)*Math.PI*2;
    for(let r=.78;r<1.12;r+=.04){const x=lake.x+Math.cos(a)*lake.rx*r,z=lake.z+Math.sin(a)*lake.rz*r,w=world.terrain.waterAt(x,z);
     if(w&&w.depth>.12&&w.depth<1.6){add('duck',x,z,240+j*2+i);break}}
   }
  }
 }else{
 for(let i=0;i<7;i++){
  const a=random(i,21)*Math.PI*2,x=pond.x+Math.cos(a)*(pond.rx+1.3),z=pond.z+Math.sin(a)*(pond.rz+1.2);
  if(land(x,z))add('frog',x,z,100+i);
 }
 for(let i=0;i<6;i++){
  const a=random(i,63)*Math.PI*2,r=.8+random(i,64)*3.1;
  add('koi',pond.x+Math.cos(a)*r,pond.z+Math.sin(a)*r,130+i);
 }
 for(let i=0;i<3;i++){const a=stream[10+i*7];add('koi',a.x,a.z,141+i)}
 }
 const butterflyAnchors=[];
 for(let i=0;i<18&&flowerRows.length;i++){
  const o=flowerRows[Math.floor(random(i,33)*flowerRows.length)];
  if(!butterflyAnchors.some(a=>distance(a,o)<3))butterflyAnchors.push(o);
 }
 // Source frame atlas: alpha-tested sprite frames, one texture shared across all butterflies.
 const atlas=new THREE.TextureLoader().load(resource('butterfly-atlas.png'),()=>changed(),undefined,()=>{});
 atlas.colorSpace=THREE.SRGBColorSpace;atlas.repeat.set(.2,.25);
 const spriteMaterial=new THREE.SpriteMaterial({map:atlas,transparent:true,alphaTest:.08,depthWrite:false});
 const butterflies=butterflyAnchors.map(anchor=>{
  const sprite=new THREE.Sprite(spriteMaterial);sprite.scale.set(.35,.35,1);sprite.visible=false;root.add(sprite);
  return {anchor,sprite,x:anchor.x,z:anchor.z,target:{x:anchor.x,z:anchor.z},next:0};
 });
 const fireflyGeo=new THREE.BufferGeometry(),fireflyPositions=new Float32Array(36*3);
 fireflyGeo.setAttribute('position',new THREE.BufferAttribute(fireflyPositions,3));
 const fireflyMat=new THREE.PointsMaterial({color:'#edff94',size:.10,transparent:true,opacity:.7,depthWrite:false});
 const fireflies=new THREE.Points(fireflyGeo,fireflyMat);fireflies.visible=false;fireflies.frustumCulled=false;root.add(fireflies);
 async function meshAsset(kind){
  if(!assets.has(kind))assets.set(kind,modelDecodeQueue.run(()=>models.loadAsync(resource(kind+'.glb')),{priority:-5,cancelled:()=>closed}).then(asset=>{
   if(closed){disposeModelTemplate(asset.scene);return null}
   const box=new THREE.Box3().setFromObject(asset.scene,true),s=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3());
   owned.add(asset.scene);return {...asset,scale:(kind==='frog'?.27:kind==='koi'?.23:.3)/s.y,center:c,bottom:box.min.y};
  }).catch(error=>{if(!closed&&error.name!=='AbortError')console.warn('Wildlife asset missing',kind,error);return null}));
  return assets.get(kind);
 }
 function bind(actor){
  if(actor.requested)return;actor.requested=true;
  if(actor.kind==='deer'||actor.kind==='fox'||actor.kind==='duck'){
   const rig=pets.load({id:'wild-'+actor.i,kind:actor.kind});actor.rig=rig;actor.node.add(rig.root);rig.ready.then(()=>changed());return;
  }
  meshAsset(actor.kind).then(asset=>{
   if(!asset||closed)return;
   const rig=cloneRig(asset.scene),offset=new THREE.Group();
   rig.scale.setScalar(asset.scale);offset.position.set(-asset.center.x*asset.scale,-asset.bottom*asset.scale,-asset.center.z*asset.scale);offset.add(rig);actor.node.add(offset);
   actor.body=rig;actor.mixer=new THREE.AnimationMixer(rig);
   const actions=Object.fromEntries(asset.animations.map(clip=>[clip.name.split('|').at(-1).split('_').at(-1).toLowerCase(),actor.mixer.clipAction(clip)]));
   actor.actions=actions;(actions.idle??actions.normal)?.play();changed();
  });
 }
 function waterPoint(x,z){if(experimental){const w=world.terrain.waterAt(x,z);return w&&w.depth>.23?w.level-.20:null}const p=pondDistance(x,z),c=channelAt(x,z),tile=world.terrain.sample(x,z);const level=p<-.4?pond.level:c.edge<-.15?c.level:null;return level!==null&&level-tile.y>.23?level-.20:null}
 const duckPoint=(x,z)=>{const w=world.terrain.waterAt?.(x,z);return w&&w.depth>.08&&w.depth<2.1?w.level-.075:null};
 function choose(actor,player,time){
  const climate=world.climate?.();
  const mammal=actor.kind==='deer'||actor.kind==='fox'||actor.kind==='rabbit';
  if(experimental&&mammal&&climate){
   const nocturnal=actor.kind==='fox',resting=(nocturnal?!climate.night&&climate.localHour>10&&climate.localHour<16:climate.night)||climate.raining||climate.snowing;
   if(resting&&distance(actor,player)>3){
    if(world.liveShade(actor.x,actor.z)>.35){actor.target=null;actor.mode='rest';actor.next=time+6+Math.random()*7;return}
    for(let i=0;i<12;i++){const a=i*2.399,r=2+Math.random()*5,x=actor.x+Math.cos(a)*r,z=actor.z+Math.sin(a)*r;
     if(world.liveShade(x,z)>.40&&land(x,z,actor.kind==='deer'?1.4:.55)){actor.target={x,z};actor.mode='shelter';actor.next=time+6;return}}
   }
   // Habitat loss changes the home range, not the actor's current coordinates.
   if(!world.nearby(actor.home.x,actor.home.z,12,'tree').length){
    const trees=world.nearby(actor.x,actor.z,30,'tree');if(trees.length){const tree=trees[0],x=tree.x+1.8,z=tree.z+1.2;if(land(x,z,.75)){actor.home={x,z};actor.target={x,z};actor.mode='walk';actor.next=time+6;return}}
   }
   if(!resting&&Math.random()<.17&&world.nearby(actor.x,actor.z,3,'shrub').length){actor.target=null;actor.mode='eat';actor.next=time+4;return}
  }

  const flee=player.firstPerson&&distance(actor,player)<5&&(actor.kind==='deer'||actor.kind==='fox'||actor.kind==='rabbit');
  actor.next=time+(flee?1.1:3+Math.random()*5);
  if(experimental&&!flee&&(actor.kind==='deer'||actor.kind==='fox')){
   if(actor.mode==='drink'||actor.mode==='rest'){actor.mode='idle';actor.target=null}
   else if(Math.random()<.22){
    let best=null,score=Infinity;
    for(let i=0;i<16;i++){const a=i*2.399,r=2+Math.random()*5,x=actor.x+Math.cos(a)*r,z=actor.z+Math.sin(a)*r,d=world.terrain.waterDistance(x,z);if(d<score&&d<3.5&&land(x,z,1.4)){best={x,z};score=d}}
    if(best){actor.target=best;actor.mode='drink';return}
    actor.mode='rest';actor.target=null;actor.next=time+4+Math.random()*5;return;
   }
  }
  if(actor.kind==='duck'){
   if(Math.random()<.27){actor.target=null;actor.mode='rest';return}
   for(let i=0;i<18;i++){const a=Math.random()*Math.PI*2,r=.8+Math.random()*2.5,x=actor.x+Math.cos(a)*r,z=actor.z+Math.sin(a)*r;
    if(distance({x,z},actor.home)<10&&(duckPoint(x,z)!==null||land(x,z,.4)&&world.terrain.waterDistance(x,z)<2.5)){actor.target={x,z};actor.mode='walk';return}}
   actor.target=null;return;
  }
  if(actor.kind==='koi'){
   // Local group attraction with a random offset: no forced looping paths.
   if(experimental){const peers=actors.filter(a=>a!==actor&&a.kind==='koi'&&distance(a,actor)<6);if(peers.length&&Math.random()<.48){
    const x=peers.reduce((n,a)=>n+a.x,0)/peers.length+(Math.random()-.5)*2,z=peers.reduce((n,a)=>n+a.z,0)/peers.length+(Math.random()-.5)*2;
    if(waterPoint(x,z)!==null&&distance({x,z},actor.home)<7){actor.target={x,z};return}
   }}
   for(let i=0;i<10;i++){const a=Math.random()*Math.PI*2,r=.8+Math.random()*1.8,x=actor.x+Math.cos(a)*r,z=actor.z+Math.sin(a)*r;if(waterPoint(x,z)!=null&&distance({x,z},actor.home)<7){actor.target={x,z};return}}
   return;
  }
  if(actor.kind==='bird'){
   const trees=world.nearby(actor.x,actor.z,22,'tree').filter(t=>distance(t,actor)>3);
   if(!trees.length)return;
   actor.tree=trees[Math.floor(Math.random()*trees.length)];actor.target={x:actor.tree.x,z:actor.tree.z};return;
  }
  for(let i=0;i<12;i++){
   const angle=flee?Math.atan2(actor.z-player.z,actor.x-player.x)+(Math.random()-.5)*1.1:Math.random()*Math.PI*2;
   const reach=actor.kind==='frog'?.4+Math.random()*.7:2+Math.random()*4;
   const x=actor.x+Math.cos(angle)*reach,z=actor.z+Math.sin(angle)*reach;
   if(distance({x,z},actor.home)>(actor.kind==='frog'?4:19)&&!flee)continue;
   if(!land(x,z,actor.kind==='deer'?1.4:.55)||actor.kind==='frog'&&(experimental?world.terrain.waterDistance(x,z)>4:Math.abs(pondDistance(x,z))>3))continue;
   actor.target={x,z};actor.mode=flee?'run':'walk';return;
  }
  actor.target=null;actor.mode='idle';
 }
 function update(dt,time,player,profile,reduced){
  for(const actor of actors){
   const d=distance(actor,player);
   // An ample rear margin avoids loading and animating actors entirely behind
   // the first-person camera. Stay logically present; resume on approach/turn.
   const rear=experimental&&player.firstPerson&&d>13&&Number.isFinite(player.yaw)&&((actor.x-player.x)*Math.sin(player.yaw)-(actor.z-player.z)*Math.cos(player.yaw))/d<-.65;
   actor.node.visible=!rear&&d<(player.firstPerson?profile.far:Math.min(50,profile.far))&&player.zoom<70;
   if(!actor.node.visible)continue;
   bind(actor);actor.elapsed+=dt;
   const tick=actor.elapsed;if(d>25&&tick<.24||actor.kind==='duck'&&d>12&&tick<.12)continue;actor.elapsed=0;
   actor.rig?.setDistance(d);
   if(reduced)continue;
   if(actor.next<=time)choose(actor,player,time);
   let speed=0;
   if(actor.target){
    const len=distance(actor,actor.target),v=actor.kind==='bird'?3.0:actor.kind==='frog'?.45:actor.kind==='koi'?.65:actor.kind==='duck'?.50:actor.kind==='rabbit'?(actor.mode==='run'?1.25:.60):actor.mode==='run'?1.7:.48;
    if(len<.15){actor.target=null;if(actor.mode==='drink'){actor.next=time+4;actor.mode='rest'}else actor.mode='idle'}
    else{
     const step=Math.min(len,v*tick),x=actor.x+(actor.target.x-actor.x)*step/len,z=actor.z+(actor.target.z-actor.z)*step/len;
     if(actor.kind==='bird'||(actor.kind==='koi'?waterPoint(x,z)!==null:actor.kind==='duck'?(duckPoint(x,z)!==null||land(x,z,.4)):land(x,z,actor.kind==='deer'?1.4:.55))){
      actor.yaw+=turn(actor.yaw,Math.atan2(x-actor.x,z-actor.z))*Math.min(1,tick*5);
      actor.x=x;actor.z=z;speed=step/Math.max(.001,tick);
     }else{actor.target=null;actor.next=time+.5;actor.mode='idle'}
    }
   }
   let y=surface(actor.x,actor.z);
   if(actor.kind==='koi')y=waterPoint(actor.x,actor.z)??actor.node.position.y;
   const swimming=actor.kind==='duck'&&duckPoint(actor.x,actor.z)!==null;
   if(swimming)y=duckPoint(actor.x,actor.z);
   if(actor.kind==='bird')y+=actor.target?6.5+Math.sin(time*.9+actor.i)*.6:Math.max(2.3,(actor.tree?.scale??1)*4.5);
   if(actor.kind==='frog'&&speed>.02)y+=Math.max(0,Math.sin(time*11))*.14;
   actor.node.position.set(actor.x,actor.node.position.y+(y-actor.node.position.y)*Math.min(1,tick*8),actor.z);
   actor.node.rotation.y=actor.yaw;
   actor.rig?.animate({dt:tick,speed,state:swimming?'swim':speed>0?(actor.mode==='run'?'run':'walk'):actor.mode});
   if(actor.mixer){
    const action=actor.kind==='rabbit'?(speed>.02?(actor.actions.run??actor.actions.jump):actor.mode==='rest'?(actor.actions.rest??actor.actions.idle):actor.actions.idle):actor.kind==='koi'?actor.actions.normal:actor.kind==='frog'&&speed>.02?actor.actions.jump:actor.actions.idle;
    if(action&&actor.action!==action){actor.action?.fadeOut(.15);action.reset().fadeIn(.15).play();actor.action=action}
    actor.mixer.update(tick);
   }
  }
  const climate=world.climate?.();
  const frame=Math.floor(time*20)%20;atlas.offset.set((frame%5)/5,1-(Math.floor(frame/5)+1)/4);
  for(const b of butterflies){
   b.sprite.visible=world.isActive(b.anchor)&&distance(b,player)<38&&player.zoom<65&&(!experimental||!climate.night&&!climate.raining&&!climate.snowing&&['spring','summer'].includes(climate.season));
   if(!b.sprite.visible)continue;
   if(time>=b.next){b.next=time+2.5+Math.random()*4;const choices=world.nearby(b.anchor.x,b.anchor.z,6,'flower');b.target=choices[Math.floor(Math.random()*choices.length)]??b.anchor}
   const len=distance(b,b.target);
   if(len>.1&&!reduced){const step=Math.min(len,dt*.55);b.x+=(b.target.x-b.x)*step/len;b.z+=(b.target.z-b.z)*step/len}
   b.sprite.position.set(b.x,surface(b.x,b.z)+.85+Math.sin(time*2+b.anchor.x)*.18,b.z);
  }
  const night=climate?.night??(new Date().getHours()>=20||new Date().getHours()<5);
  const fireflyWeather=!experimental||climate.season==='summer'&&!climate.raining&&!climate.snowing;
  if(time-flyAnchorAt>2){flyAnchorAt=time;flyAnchors=world.nearby(player.x,player.z,24,'fern').filter(o=>world.terrain.sample(o.x,o.z).moisture>.5).slice(0,9)}
  fireflies.visible=night&&fireflyWeather&&player.zoom<35&&!reduced&&flyAnchors.length>0;
  fireflyCount=0;
  if(fireflies.visible){
   fireflyCount=profile.density>.65?36:22;
   for(let i=0;i<fireflyCount;i++){
    const origin=flyAnchors[i%flyAnchors.length],x=origin.x+1.2*Math.sin(time*.35+i*2.3),z=origin.z+1.2*Math.cos(time*.31+i*1.87);
    fireflyPositions.set([x,surface(x,z)+.7+.4*Math.sin(time+i),z],i*3);
   }
   fireflyGeo.setDrawRange(0,fireflyCount);fireflyGeo.attributes.position.needsUpdate=true;fireflyMat.opacity=.68+.17*Math.sin(time);
  }
 }
 function dispose(){
  if(closed)return;closed=true;pets.dispose();
  for(const actor of actors){actor.mixer?.stopAllAction();if(actor.body)actor.mixer?.uncacheRoot(actor.body);actor.body?.traverse(n=>{if(n.skeleton)n.skeleton.dispose()})}
  for(const source of owned)disposeModelTemplate(source);owned.clear();assets.clear();
  atlas.dispose();spriteMaterial.dispose();fireflyGeo.dispose();fireflyMat.dispose();root.removeFromParent();root.clear();
 }
 return {root,update,dispose,stats:()=>({wildlife:actors.length,butterflies:butterflies.length,visibleWildlife:actors.filter(a=>a.node.visible).length,experimentalDucks:actors.filter(a=>a.kind==='duck').length,fireflies:fireflyCount})};
}
