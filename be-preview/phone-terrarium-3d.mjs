import * as T from './park-vendor/three.module.js';
import {terrariumGrowth} from './phone-terrarium.mjs?v=1';
const palettes={
 forest:['#30431f','#65813b','#97ad64','#536d39','#baddc6'],
 winter:['#48574a','#dce5e1','#f4f6ee','#395747','#c4e8e8'],
 spring:['#414d26','#739648','#abbd76','#588a4d','#a8ded2'],
 autumn:['#513e24','#9b7b38','#ba9a5c','#b76d32','#b8d7cf'],
 night:['#17342b','#3c6954','#7bb49a','#4b8e72','#79c7c9'],
 alpine:['#514e40','#7d9258','#bcc5a2','#566b41','#b4dce1']
};
let renderer, users=0;
function getRenderer(){
 if(!renderer){renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;renderer.setPixelRatio(1)}
 return renderer;
}
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
export function createTerrariumScene(a){
 getRenderer();users++;
 const random=rng(a.seed), pal=palettes[a.theme]||palettes.forest;
 const scene=new T.Scene(), group=new T.Group();scene.add(group);
 const camera=new T.OrthographicCamera(-1.04,1.04,1.04,-1.04,.1,12);camera.position.set(0,1.05,4);camera.lookAt(0,0,0);
 const hemi=new T.HemisphereLight(0xf2f5d9,0x534831,2.1),sun=new T.DirectionalLight(0xfff0cd,2.8),fill=new T.DirectionalLight(0xc5ebef,.65);
 sun.position.set(-3,5,4);fill.position.set(3,2,-4);scene.add(hemi,sun,fill);
 const mat=(color,props={})=>new T.MeshStandardMaterial({color,roughness:.86,...props});
 const soil=mat('#443626',{vertexColors:true}), moss=mat('#ffffff',{vertexColors:false}), rock=mat('#ffffff'), leaves=mat('#ffffff',{side:T.DoubleSide}), stalk=mat('#ffffff'), cap=mat('#ffffff'), flower=mat('#ffffff'), water=mat(pal[4],{roughness:.24,metalness:.23,transparent:true,opacity:.84});
 const g=(x,z)=>-.51+.16*Math.exp(-((x+.47)**2+(z+.07)**2)*14)+.12*Math.exp(-((x-.5)**2+(z-.17)**2)*13)+.037*Math.sin(x*13+z*8)*Math.cos(z*11)-.10*Math.exp(-((x-.08*Math.sin(z*6))**2)*100);
 const stream=z=>.08*Math.sin(z*6);
 const radius=.82, rings=31, angles=80, positions=[],colors=[],indices=[];
 const dark=new T.Color('#28221b'), light=new T.Color(pal[0]);
 // Curved earth base and uneven moss surface. All coordinates are in globe-local meters.
 for(let layer=0;layer<2;layer++){
  for(let i=0;i<=rings;i++)for(let j=0;j<=angles;j++){
   const r=radius*i/rings,theta=j/angles*2*Math.PI,x=r*Math.cos(theta),z=r*Math.sin(theta);
   const y=layer?-.98+(.46)*(r/radius)**2:g(x,z);
   positions.push(x,y,z);
   const c=(layer?dark:light).clone().multiplyScalar(.62+random()*.65);colors.push(c.r,c.g,c.b);
  }
  const offset=layer*(rings+1)*(angles+1);
  for(let i=0;i<rings;i++)for(let j=0;j<angles;j++){
   const p=offset+i*(angles+1)+j,q=p+angles+1;indices.push(...(layer?[p,q,p+1,p+1,q,q+1]:[p,p+1,q,p+1,q+1,q]));
  }
 }
 const edge=rings*(angles+1), bottom=(rings+1)*(angles+1)+edge;
 for(let j=0;j<angles;j++)indices.push(edge+j,bottom+j,edge+j+1,edge+j+1,bottom+j,bottom+j+1);
 const ground=new T.BufferGeometry();ground.setAttribute('position',new T.Float32BufferAttribute(positions,3));ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));ground.setIndex(indices);ground.computeVertexNormals();soil.color.set('#ffffff');soil.side=T.DoubleSide;group.add(new T.Mesh(ground,soil));
 const tmp=new T.Object3D(), color=new T.Color(), v=new T.Vector3(), up=new T.Vector3(0,1,0);
 const make=(geometry,material,count)=>{const m=new T.InstancedMesh(geometry,material,count);m.count=0;m.frustumCulled=false;group.add(m);return m};
 function inst(m,x,y,z,sx,sy,sz,col,rx=0,ry=0,rz=0){
  if(m.count>=m.instanceMatrix.count)return;tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz);tmp.scale.set(sx,sy,sz);tmp.updateMatrix();m.setMatrixAt(m.count,tmp.matrix);m.setColorAt(m.count,color.set(col));m.count++;
 }
 const mossMesh=make(new T.IcosahedronGeometry(1,1),moss,4200), rockMesh=make(new T.IcosahedronGeometry(1,1),rock,110);
 const stems=make(new T.CylinderGeometry(.6,1,1,5),stalk,650), leafMesh=make(new T.SphereGeometry(1,6,4),leaves,2500);
 const caps=make(new T.SphereGeometry(1,12,7,0,Math.PI*2,0,Math.PI*.56),cap,30), blossoms=make(new T.SphereGeometry(1,6,4),flower,520);
 const growth=terrariumGrowth(a), mossColors=[pal[0],pal[1],pal[1],pal[2],'#4d5b2b'];
 for(let i=0;i<4000*a.density;i++){
  const r=Math.sqrt(random())*.8,t=random()*Math.PI*2,x=r*Math.cos(t),z=r*Math.sin(t);
  if(a.water&&Math.abs(x-stream(z))<.105)continue;
  const s=.012+random()*.023;inst(mossMesh,x,g(x,z)+.006,z,s,.009+random()*.018,s,mossColors[Math.floor(random()*mossColors.length)],random(),t,random());
 }
 for(let i=0;i<90;i++){
  const r=Math.sqrt(random())*.72,t=random()*Math.PI*2,x=r*Math.cos(t),z=r*Math.sin(t),s=i<9?.055+random()*.12:.013+random()*.04;
  if(a.water&&Math.abs(x-stream(z))<.06)continue;
  inst(rockMesh,x,g(x,z)+s*.22,z,s,s*(.45+random()*.7),s*(.7+random()*.6),['#777a65','#5a5b4e','#989383','#484b43'][i%4],random(),random()*6,random());
  if(i<9)for(let n=0;n<14;n++){const f=random()*6.28,h=random()*s*.8;inst(mossMesh,x+Math.cos(f)*h,g(x,z)+s*.7-h*.3,z+Math.sin(f)*h,.022,.012,.021,pal[1],0,f)}
 }
 function segment(m,p,q,r,c){
  if(m.count>=m.instanceMatrix.count)return;v.subVectors(q,p);tmp.position.copy(p).addScaledVector(v,.5);tmp.quaternion.setFromUnitVectors(up,v.clone().normalize());tmp.scale.set(r,v.length(),r);tmp.updateMatrix();m.setMatrixAt(m.count,tmp.matrix);m.setColorAt(m.count,color.set(c));m.count++;
 }
 function fern(x,z,h){
  const y=g(x,z);for(let i=0;i<6;i++){
   const angle=i*Math.PI/3+random()*.6, dx=Math.cos(angle),dz=Math.sin(angle),length=h*(.72+random()*.35);
   let p=new T.Vector3(x,y,z);
   for(let n=1;n<=10;n++){
    const t=n/10, spread=length*.65*t*t;
    const q=new T.Vector3(x+dx*spread,y+length*(Math.sin(t*1.9)*.93),z+dz*spread);
    segment(stems,p,q,.0026,'#69794b');p=q;
    const s=length*.23*Math.sin(Math.PI*t)*(.95+random()*.12);
    for(const sign of [-1,1])inst(leafMesh,q.x-dz*s*.65*sign,q.y+.004,q.z+dx*s*.65*sign,s,.0038,s*.28,n%3?pal[3]:pal[2],.12,-angle+Math.PI/2,sign*.24);
   }
  }
 }
 for(let i=0;i<Math.round(12*a.density);i++){
  const r=.21+random()*.47,t=random()*6.28,x=r*Math.cos(t),z=r*Math.sin(t);
  if(a.water&&Math.abs(x-stream(z))<.16)continue;
  fern(x,z,(.18+random()*.36)*growth);
 }
 for(let i=0;i<Math.round(34*a.density);i++){
  const r=.2+random()*.49,t=random()*6.28,x=r*Math.cos(t),z=r*Math.sin(t),y=g(x,z);
  if(a.water&&Math.abs(x-stream(z))<.12)continue;
  const h=(.05+random()*.10)*growth;
  segment(stems,new T.Vector3(x,y,z),new T.Vector3(x,y+h,z),.0025,'#788954');
  for(let k=0;k<3;k++){const f=k*2.094+t;inst(leafMesh,x+Math.cos(f)*.024,y+h,z+Math.sin(f)*.024,.031,.004,.022,pal[3],-.1,-f,.15)}
  if(a.theme==='spring'&&i%2===0){for(let k=0;k<5;k++){const f=k*1.257;inst(blossoms,x+Math.cos(f)*.018,y+h+.012,z+Math.sin(f)*.018,.015,.009,.011,'#e8bcb9',0,f)}}
 }
 for(let i=0;i<13;i++){
  const x=(i%2?-.47:.45)+(random()-.5)*.17,z=.18+(random()-.5)*.35,y=g(x,z),h=.055+random()*.09;
  segment(stems,new T.Vector3(x,y,z),new T.Vector3(x,y+h,z),.007,'#e0d8b6');
  inst(caps,x,y+h,z,h*.35,h*.19,h*.35,a.theme==='night'?'#a6e7b2':i%3?'#c7b78c':'#e7ddbd',0,random()*6,0);
 }
 let flow=null,ripples=[];
 if(a.water){
  const p=[],idx=[];for(let i=0;i<=70;i++){const z=-.72+i/70*1.44,x=stream(z),w=.058+.02*Math.sin(i*.1)**2;for(const side of [-1,1])p.push(x+side*w,g(x,z)+.047,z);if(i<70){const k=i*2;idx.push(k,k+2,k+1,k+1,k+2,k+3)}}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals();water.side=T.DoubleSide;group.add(new T.Mesh(geo,water));
  flow=make(new T.SphereGeometry(1,5,3),mat('#d5f7e8',{emissive:'#5d8e88',emissiveIntensity:.2}),23);
  for(let i=0;i<23;i++)ripples.push({z:-.68+i/23*1.36});
 }
 const fire=make(new T.SphereGeometry(1,5,4),new T.MeshBasicMaterial({color:0xf3efae}),19);
 const flakes=make(new T.SphereGeometry(1,5,4),new T.MeshBasicMaterial({color:0xe9f5f3,transparent:true,opacity:.8}),42);
 let disposed=false; 
 function draw(canvas,angle,options={}){
  if(disposed)return;const r=getRenderer(),size=Math.max(128,Math.min(480,Math.ceil((canvas.clientWidth||180)*Math.min(1.5,globalThis.devicePixelRatio||1))));
  if(canvas.width!==size||canvas.height!==size){canvas.width=size;canvas.height=size}
  if(r.domElement.width!==size||r.domElement.height!==size)r.setSize(size,size,false);
  group.rotation.y=angle*Math.PI/180;
  const hr=new Date().getHours(),night=a.theme==='night'||a.daylight&&(hr<6||hr>=19),weather=a.weather?options.weather:'',t=options.motion?performance.now()/1000:0;
  hemi.intensity=night?.9:2.1;sun.intensity=night?.72:weather==='rain'||weather==='storm'?1.3:2.8;sun.color.set(night?'#aec9fc':'#fff0cd');
  if(flow){flow.count=0;for(const f of ripples){const z=((f.z+.72+t*.055)%1.44)-.72,x=stream(z);inst(flow,x,g(x,z)+.056,z,.017,.002,.006,'#e1f8ed',0,0,0)}flow.instanceMatrix.needsUpdate=true}
  fire.count=0;if(night)for(let i=0;i<14;i++){const x=Math.sin(i*2.8+t*.13)*.6,z=Math.cos(i*1.8+t*.16)*.58,y=-.22+Math.sin(i*2+t*.35)*.19;inst(fire,x,y,z,.007,.007,.007,'#f4efab')};fire.instanceMatrix.needsUpdate=true;
  flakes.count=0;if(a.theme==='winter'||weather==='snow')for(let i=0;i<35;i++){const y=.65-((i*.071+t*.035)%1.16),r=Math.sqrt(Math.max(0,.92**2-y*y))*.85,x=Math.sin(i*2.4+t*.14)*r,z=Math.cos(i*3.1)*r;inst(flakes,x,y,z,.008,.008,.008,'#ffffff')};flakes.instanceMatrix.needsUpdate=true;
  r.render(scene,camera);const ctx=canvas.getContext('2d');ctx.clearRect(0,0,size,size);ctx.drawImage(r.domElement,0,0,size,size);
 }
 function dispose(){
  if(disposed)return;disposed=true;scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.dispose?.()});if(--users===0&&renderer){renderer.dispose();renderer.forceContextLoss();renderer=null}
 }
 return {draw,dispose};
}
