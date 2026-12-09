import * as THREE from '../park-vendor/three.module.js';
import {hash} from './terrain.mjs?v=6';
import {ecologyClimate} from './ecology.mjs';

export function createEnvironment(scene,seed,experimental=false){
 scene.background=new THREE.Color('#b5dbe0');
 scene.fog=new THREE.Fog('#b6d9de',experimental?950:685,experimental?1450:1040);
 const ambient=new THREE.HemisphereLight('#eef5e3','#a8a284',1.92);
 const sun=new THREE.DirectionalLight('#fff3dc',2.03);
 sun.position.set(-52,86,-22);
 sun.shadow.camera.left=-79;sun.shadow.camera.right=79;
 sun.shadow.camera.top=79;sun.shadow.camera.bottom=-79;
 sun.shadow.camera.far=188;sun.shadow.bias=-.00018;sun.shadow.normalBias=.22;
 sun.shadow.blurSamples=5;
 scene.add(ambient,sun,sun.target);

 // Lightweight rain only during the deterministic island weather; no save changes.
 const rainGeo=new THREE.BufferGeometry(),rainData=new Float32Array(96*6);
 rainGeo.setAttribute('position',new THREE.BufferAttribute(rainData,3));
 const rainMat=new THREE.LineBasicMaterial({color:'#d9e6e8',transparent:true,opacity:.22,depthWrite:false});
 const rain=new THREE.LineSegments(rainGeo,rainMat);rain.visible=false;rain.frustumCulled=false;scene.add(rain);
 let weather=ecologyClimate(seed),weatherAt=0;
 function update(time,terrain,profile,reduced,position){
  if(Date.now()-weatherAt>60000){weatherAt=Date.now();weather=ecologyClimate(seed,weatherAt);
   if(experimental){
    const hour=new Date(weatherAt).getHours()+new Date(weatherAt).getMinutes()/60;
    const day=.42+.58*Math.max(0,Math.sin((hour-5)*Math.PI/14));
    const season=weather.season==='winter'?.92:1;ambient.intensity=(1.2+.72*day)*season;sun.intensity=(.60+1.43*day)*(weather.raining?.68:1);
    sun.color.set(weather.raining?'#d5e6ef':weather.season==='autumn'?'#ffdfb9':'#fff3dc');
   }
  }
  rain.visible=weather.raining&&!reduced&&position?.firstPerson===true&&!position.inside;
  if(!rain.visible)return;
  const count=Math.round(96*profile.density);
  for(let i=0;i<count;i++){
   const x=position.x+(hash(i,1,seed)-.5)*26,z=position.z+(hash(i,2,seed)-.5)*26;
   const base=terrain.sample(x,z).y+((hash(i,3,seed)*11-time*8)%11+11)%11;
   rainData.set([x,base,z,x+.06,base-.48,z+.02],i*6);
  }
  rainGeo.setDrawRange(0,count*2);rainGeo.attributes.position.needsUpdate=true;
 }
 function setProfile(profile,renderer){
  const active=profile.shadow>0;
  if(renderer.shadowMap.enabled===active&&(!active||sun.shadow.mapSize.x===profile.shadow))return;
  renderer.shadowMap.enabled=active;
  renderer.shadowMap.needsUpdate=active;
  sun.castShadow=active;
  sun.shadow.mapSize.set(profile.shadow||512,profile.shadow||512);
  sun.shadow.map?.dispose();
  sun.shadow.map=null;
  scene.traverse(object=>{if(object.material)object.material.needsUpdate=true});
 }
 function dispose(){rainGeo.dispose();rainMat.dispose();rain.removeFromParent();sun.shadow.dispose()}
 function setFirstPerson(active){
  scene.fog.near=active?(experimental?62:30):(experimental?950:685);
  scene.fog.far=active?(experimental?150:101):(experimental?1450:1040);
 }
 return {update,setProfile,setFirstPerson,dispose};
}
