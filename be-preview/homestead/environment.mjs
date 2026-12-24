import {indoorDaylightAdjustment} from './window-daylight.mjs?v=2';
import * as THREE from '../park-vendor/three.module.js';
import {hash} from './terrain.mjs?v=6';
import {ecologyClimate} from './ecology.mjs?v=4';
export function createEnvironment(scene,seed,experimental=false){
 scene.background=new THREE.Color('#b5dbe0');
 scene.fog=new THREE.Fog('#b6d9de',experimental?950:685,experimental?1450:1040);
 const ambient=new THREE.HemisphereLight('#eef5e3','#a8a284',1.92);
 const sun=new THREE.DirectionalLight('#fff3dc',2.03);
 sun.position.set(-52,86,-22);
 sun.shadow.camera.left=-79;sun.shadow.camera.right=79;
 sun.shadow.camera.top=79;sun.shadow.camera.bottom=-79;
 sun.shadow.camera.far=188;sun.shadow.bias=-.00018;sun.shadow.normalBias=.22;sun.shadow.blurSamples=5;
 scene.add(ambient,sun,sun.target);
 const rainGeo=new THREE.BufferGeometry(),rainData=new Float32Array(96*6);
 rainGeo.setAttribute('position',new THREE.BufferAttribute(rainData,3).setUsage(THREE.DynamicDrawUsage));
 const rainMat=new THREE.LineBasicMaterial({color:'#d9e6e8',transparent:true,opacity:.30,depthWrite:false});
 const rain=new THREE.LineSegments(rainGeo,rainMat);rain.visible=false;rain.frustumCulled=false;scene.add(rain);
 const snowGeo=new THREE.BufferGeometry(),snowData=new Float32Array(80*3);
 snowGeo.setAttribute('position',new THREE.BufferAttribute(snowData,3).setUsage(THREE.DynamicDrawUsage));
 const snowMat=new THREE.PointsMaterial({color:'#f0f6f8',size:.10,opacity:.80,transparent:true,depthWrite:false});
 const flakes=new THREE.Points(snowGeo,snowMat);flakes.frustumCulled=false;flakes.visible=false;scene.add(flakes);
 // Particle seed offsets never change; keep them outside the frame loop.
 const rainSeeds=Array.from({length:96},(_,i)=>[(hash(i,1,seed)-.5)*24,(hash(i,2,seed)-.5)*24,hash(i,3,seed)*10]);
 const snowSeeds=Array.from({length:80},(_,i)=>[(hash(i,4,seed)-.5)*23,(hash(i,5,seed)-.5)*23,hash(i,6,seed)*10]);
 function uploadPositions(geometry,count){const attribute=geometry.attributes.position;if(!count)return;attribute.clearUpdateRanges();attribute.addUpdateRange(0,count*3);attribute.needsUpdate=true}
 const sky=new THREE.Color(),sunColor=new THREE.Color(),ambientColor=new THREE.Color(),tmp=new THREE.Color(),fog=new THREE.Color();
 let priorPhotoTarget=null;let priorPreview=null;let weather=ecologyClimate(seed),weatherAt=0,walking=false,frameTime=0,first=true,amb=1.9,light=2;
 function update(time,terrain,profile,reduced,position){
  const dt=Math.max(.015,Math.min(.1,time-frameTime));frameTime=time;
  if(Date.now()-weatherAt>60000||first||priorPreview!==position.climate){weatherAt=Date.now();priorPreview=position.climate;weather=position.climate??ecologyClimate(seed,weatherAt);
   if(experimental){
    priorPhotoTarget=null;const d=weather.daylight,twilight=Math.max(weather.dawn,weather.dusk),overcast=weather.cloudy||weather.raining||weather.snowing;
    sky.set('#14273d').lerp(tmp.set(overcast?'#aabfc7':'#b5dbe0'),d).lerp(tmp.set('#dfb5a0'),twilight*.36);
    fog.copy(sky).lerp(tmp.set('#ccd8cb'),weather.mist?.45:0);
    ambientColor.set('#95afc6').lerp(tmp.set('#eef5e3'),d);
    sunColor.set('#a5b8e1').lerp(tmp.set(overcast?'#d5e2e5':'#fff3dc'),d).lerp(tmp.set('#ffd1a0'),twilight*.48);
    amb=.65+1.25*d;light=.28+1.76*d*(overcast?.60:1);
    if(weather.snowing)light*=.8;
    const a=(weather.localHour-6)*Math.PI/12,elevation=Math.max(.22,Math.sin(a));
    sun.position.set(Math.cos(a)*70,25+elevation*70,-35);
   }
  }
  if(experimental){
   const k=first?1:1-Math.exp(-dt*.55);
   scene.background.lerp(sky,k);scene.fog.color.lerp(fog,k);ambient.color.lerp(ambientColor,k);sun.color.lerp(sunColor,k);
   const adjustment=position.inside?indoorDaylightAdjustment(weather.daylight,position.windowExposure,position.villaInterior===true):{ambient:1,sun:1};
   ambient.intensity+=(amb*adjustment.ambient-ambient.intensity)*k;sun.intensity+=(light*adjustment.sun-sun.intensity)*k;
   const close=walking?weather.mist?14:weather.raining||weather.snowing?35:62:weather.mist?75:weather.raining?350:950;
   const far=walking?weather.mist?94:weather.raining||weather.snowing?110:150:weather.mist?420:weather.raining?750:1450;
   scene.fog.near+=(close-scene.fog.near)*k;scene.fog.far+=(far-scene.fog.far)*k;
  }
  first=false;
  if(position.photoTarget){const p=position.photoTarget;if(!priorPhotoTarget||Math.hypot(p.x-priorPhotoTarget.x,p.z-priorPhotoTarget.z,(p.feet??0)-(priorPhotoTarget.feet??0))>.08){priorPhotoTarget={...p};sun.target.position.set(p.x,p.feet??0,p.z);sun.position.set(p.x-12,(p.feet??0)+18,p.z-7);sun.shadow.camera.left=-9;sun.shadow.camera.right=9;sun.shadow.camera.top=9;sun.shadow.camera.bottom=-9;sun.shadow.camera.far=55;sun.shadow.normalBias=.035;sun.shadow.camera.updateProjectionMatrix();sun.target.updateMatrixWorld()}}
  else if(sun.shadow.camera.right!==79){priorPhotoTarget=null;sun.target.position.set(0,0,0);sun.position.set(-52,86,-22);sun.shadow.camera.left=-79;sun.shadow.camera.right=79;sun.shadow.camera.top=79;sun.shadow.camera.bottom=-79;sun.shadow.camera.far=188;sun.shadow.normalBias=.22;sun.shadow.camera.updateProjectionMatrix();sun.target.updateMatrixWorld();first=true}
  const active=!reduced&&position?.firstPerson===true&&!position.inside;
  rain.visible=weather.raining&&active;flakes.visible=experimental&&weather.snowing&&active;
  if(rain.visible){
   const count=Math.round(96*profile.density*(profile.idleFps<=12?.72:1));
   for(let i=0;i<count;i++){
    const offsets=rainSeeds[i],x=position.x+offsets[0],z=position.z+offsets[1],base=terrain.sample(x,z).y+((offsets[2]-time*8)%10+10)%10;
    const j=i*6;rainData[j]=x;rainData[j+1]=base;rainData[j+2]=z;rainData[j+3]=x+.06*weather.wind;rainData[j+4]=base-.65;rainData[j+5]=z+.025;
   }
   rainGeo.setDrawRange(0,count*2);uploadPositions(rainGeo,count*2);
  }
  if(flakes.visible){
   const count=Math.round(80*profile.density*(profile.idleFps<=12?.72:1));
   for(let i=0;i<count;i++){const offsets=snowSeeds[i],x=position.x+offsets[0]+Math.sin(time*.7+i)*.45,z=position.z+offsets[1];
    const y=terrain.sample(x,z).y+((offsets[2]-time*1.15)%10+10)%10,j=i*3;snowData[j]=x;snowData[j+1]=y;snowData[j+2]=z}
   snowGeo.setDrawRange(0,count);uploadPositions(snowGeo,count);
  }
 }
 function setProfile(profile,renderer){
  const active=profile.shadow>0;
  if(renderer.shadowMap.enabled===active&&(!active||sun.shadow.mapSize.x===profile.shadow))return;
  renderer.shadowMap.enabled=active;renderer.shadowMap.needsUpdate=active;sun.castShadow=active;
  sun.shadow.mapSize.set(profile.shadow||512,profile.shadow||512);sun.shadow.map?.dispose();sun.shadow.map=null;
  scene.traverse(object=>{if(object.material)object.material.needsUpdate=true});
 }
 function dispose(){rainGeo.dispose();rainMat.dispose();rain.removeFromParent();snowGeo.dispose();snowMat.dispose();flakes.removeFromParent();sun.shadow.dispose()}
 function setFirstPerson(active){
  walking=active;scene.fog.near=active?(experimental?62:30):(experimental?950:685);
  scene.fog.far=active?(experimental?150:101):(experimental?1450:1040);
 }
 return {update,setProfile,setFirstPerson,dispose};
}
