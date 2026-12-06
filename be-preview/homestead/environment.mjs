import * as THREE from '../park-vendor/three.module.js';
import {hash} from './terrain.mjs?v=4';

export function createEnvironment(scene,seed){
 scene.background=new THREE.Color('#b5dbe0');
 scene.fog=new THREE.Fog('#b6d9de',685,1040);
 const ambient=new THREE.HemisphereLight('#eef5e3','#a8a284',1.92);
 const sun=new THREE.DirectionalLight('#fff3dc',2.03);
 sun.position.set(-52,86,-22);
 sun.shadow.camera.left=-79;sun.shadow.camera.right=79;
 sun.shadow.camera.top=79;sun.shadow.camera.bottom=-79;
 sun.shadow.camera.far=188;sun.shadow.bias=-.00018;sun.shadow.normalBias=.22;
 sun.shadow.blurSamples=5;
 scene.add(ambient,sun,sun.target);

 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute([
  -.28,.025,0,-.11,.080,.17,0,0,0,
  0,0,0,.11,.080,.17,.28,.025,0,
  -.28,.025,0,0,0,0,-.12,-.013,-.13,
  .28,.025,0,.12,-.013,-.13,0,0,0,
 ],3));
 const material=new THREE.MeshBasicMaterial({color:'#f4dc9f',side:THREE.DoubleSide});
 const insects=Array.from({length:7},()=>new THREE.Mesh(geometry,material));
 scene.add(...insects);
 function update(time,terrain,profile,reduced){
  insects.forEach((body,i)=>{
   body.visible=i<(profile.density>.7?7:3);
   const a=(reduced?0:time)*(.44+.055*i)+i*2.6;
   const x=(-23+44*hash(i,12,seed))+Math.cos(a)*(1.4+hash(i,8,seed)*4);
   const z=6+24*hash(i,16,seed)+Math.sin(a)*3.9;
   body.position.set(x,terrain.sample(x,z).y+1.45+.32*Math.sin(2.6*a),z);
   body.rotation.y=-a;
   body.scale.x=.51+.49*Math.abs(Math.sin((reduced?0:time)*23+i));
  });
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
 function dispose(){geometry.dispose();material.dispose();sun.shadow.dispose()}
 function setFirstPerson(active){
  scene.fog.near=active?30:685;
  scene.fog.far=active?101:1040;
 }
 return {update,setProfile,setFirstPerson,dispose};
}
