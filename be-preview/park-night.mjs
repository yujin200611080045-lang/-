import * as T from './park-vendor/three.module.js';

export function lightPark(scene) {
  const world = new T.Mesh(new T.SphereGeometry(175,40,24), new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, fog:false,
    uniforms:{zenith:{value:new T.Color('#100f37')},horizon:{value:new T.Color('#78567f')},nadir:{value:new T.Color('#171a38')}},
    vertexShader:`varying vec3 direction; void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying vec3 direction; uniform vec3 zenith;uniform vec3 horizon;uniform vec3 nadir;
      void main(){float h=normalize(direction).y;vec3 sky=h>0.0?mix(horizon,zenith,smoothstep(0.0,.62,h)):mix(horizon,nadir,smoothstep(0.0,.35,-h));gl_FragColor=vec4(sky,1.0);
      #include <colorspace_fragment>
      }`,
  }));
  world.renderOrder=-2;
  scene.add(world);
  let seed = 18471;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const stars = [];
  for(let i=0;i<350;i++){
    const angle=random()*Math.PI*2;
    const h=.11+random()*.85;
    const r=Math.sqrt(1-h*h)*153;
    stars.push(Math.cos(angle)*r,h*153,Math.sin(angle)*r);
  }
  const starGeometry=new T.BufferGeometry();
  starGeometry.setAttribute('position',new T.Float32BufferAttribute(stars,3));
  scene.add(new T.Points(starGeometry,new T.PointsMaterial({color:0xffdced,size:.27,sizeAttenuation:true,fog:false,transparent:true,opacity:.82})));

  const moon=new T.Mesh(new T.SphereGeometry(4,24,16),new T.MeshBasicMaterial({color:0xffdfbd,fog:false}));
  moon.position.set(-40,41,-121);
  scene.add(moon);
  const colors=['#ffd292','#ff92bf','#8dccff','#bda7ff'];
  const colorsAt=[];
  const positions=[];
  const glowSizes=[];
  const addGlow=(x,y,z,index=0,size=1)=>{
    const c=new T.Color(colors[index%colors.length]);
    positions.push(x,y,z);
    colorsAt.push(c.r,c.g,c.b);
    glowSizes.push(size);
  };
  const bulbs=colors.map(()=>[]);
  const strings=[];
  for(const z of [15,11,7,3,-1]){
    for(let i=0;i<23;i++){
      const t=i/22,x=(t-.5)*13.2,y=4.25-1.15*4*t*(1-t);
      if(i<22) strings.push(x,y,z,(t+1/22-.5)*13.2,4.25-1.15*4*(t+1/22)*(1-t-1/22),z);
      if(i%2===0){
        const color=(i/2+Math.round(z/4)+4)%4;
        bulbs[color].push([x,y,z]);addGlow(x,y,z,color,.80);
      }
    }
  }
  const line=new T.BufferGeometry();
  line.setAttribute('position',new T.Float32BufferAttribute(strings,3));
  scene.add(new T.LineSegments(line,new T.LineBasicMaterial({color:0x59476d})));
  let helper=new T.Object3D();
  const smallBulb=new T.SphereGeometry(.078,8,6);
  bulbs.forEach((set,i)=>{
    const lights=new T.InstancedMesh(smallBulb,new T.MeshBasicMaterial({color:colors[i]}),set.length);
    set.forEach((p,k)=>{helper.position.set(...p);helper.updateMatrix();lights.setMatrixAt(k,helper.matrix)});
    scene.add(lights);
  });

  const poleMat=new T.MeshStandardMaterial({color:0x45445f,roughness:.84});
  const metalGeom=new T.CylinderGeometry(.038,.075,4.29,8);
  const posts=[];
  for(const z of [15,11,7,3,-1]){posts.push([-6.6,z],[6.6,z])}
  for(const z of [-4,-9,-14,-17]){posts.push([-3.7,z],[3.7,z])}
  const poleLights=new T.InstancedMesh(new T.SphereGeometry(.14,8,6),new T.MeshBasicMaterial({color:0xffd392}),posts.length);
  const poles=new T.InstancedMesh(metalGeom,poleMat,posts.length);
  const pools=new T.InstancedMesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0xffbb67,transparent:true,opacity:.12,depthWrite:false}),posts.length);
  const poolHelper=new T.Object3D();poolHelper.rotation.x=-Math.PI/2;poolHelper.scale.set(1.34,1.58,1);
  posts.forEach(([x,z],i)=>{
    helper.position.set(x,2.13,z);helper.updateMatrix();poles.setMatrixAt(i,helper.matrix);
    helper.position.y=4.31;helper.updateMatrix();poleLights.setMatrixAt(i,helper.matrix);
    poolHelper.position.set(x,.055,z);poolHelper.updateMatrix();pools.setMatrixAt(i,poolHelper.matrix);
    addGlow(x,4.31,z,0,2.1);
  });
  scene.add(poles,poleLights,pools);
  for(const [x,z] of [[-5.5,11],[5.5,11],[-7,6],[7,6],[-12,9],[12,9]]){
    addGlow(x,2.55,z,0,1.9);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('tone',new T.Float32BufferAttribute(colorsAt,3));
  geometry.setAttribute('size',new T.Float32BufferAttribute(glowSizes,1));
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{pixelSize:{value:1}},
    vertexShader:`attribute float size;attribute vec3 tone;uniform float pixelSize;varying vec3 tint;
      void main(){vec4 pos=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*pos;tint=tone;gl_PointSize=clamp(size*320.0*pixelSize/max(2.0,-pos.z),2.0,120.0);}`,
    fragmentShader:`varying vec3 tint;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(tint,.44*exp(-r*r*5.5)*(1.0-smoothstep(.50,1.0,r)));
      #include <colorspace_fragment>
      }`,
  });
  const glow=new T.Points(geometry,material);
  glow.frustumCulled=false;
  scene.add(glow);
  return {resolution: ratio=>{material.uniforms.pixelSize.value=ratio}};
}
