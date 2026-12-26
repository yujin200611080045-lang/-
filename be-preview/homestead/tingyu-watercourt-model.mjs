import * as THREE from '../park-vendor/three.module.js';
import {court,stairPoint,planAudit} from './tingyu-watercourt-plan.mjs?v=3';

// The prototype owns its entire scene graph, with no game state or save writes.
// All straight building elements are instanced by material and cutaway layer.
export function createTingyu(){
 const root=new THREE.Group(),layers={ground:new THREE.Group(),lower:new THREE.Group(),upper:new THREE.Group(),roof:new THREE.Group(),garden:new THREE.Group()};
 for(const group of Object.values(layers))root.add(group);
 const colors={wall:0xe4dfd3,stone:0xded9cc,wood:0xd8bd98,darkWood:0x80654d,metal:0x464640,roof:0x414b50,roofEdge:0x303a3d,deck:0x9e9b8e,base:0x8b8e83,grass:0x9aa88b,water:0x507e80,rock:0x868980,pine:0x58745d,leaf:0x829269,maple:0xb66f54,trunk:0x71604d};
 const mats={};for(const [k,v] of Object.entries(colors))mats[k]=new THREE.MeshStandardMaterial({color:v,roughness:k==='water'?.35:.85,metalness:k==='metal'?.18:0,side:THREE.DoubleSide});
 mats.glass=new THREE.MeshStandardMaterial({color:0xa4c3c2,transparent:true,opacity:.16,depthWrite:false,roughness:.23,side:THREE.DoubleSide});
 const batches=new Map(),dummy=new THREE.Object3D();
 function item(layer,mat,shape,x,y,z,w,h,d,angle=0,tilt=0){
  if(w<=0||h<=0||d<=0)return;
  const key=layer+'|'+mat+'|'+shape;
  if(!batches.has(key))batches.set(key,[]);batches.get(key).push([x,y,z,w,h,d,angle,tilt]);
 }
 const box=(layer,mat,x,y,z,w,h,d,angle=0)=>item(layer,mat,'box',x,y,z,w,h,d,angle);
 const ball=(layer,mat,x,y,z,w,h,d,angle=0)=>item(layer,mat,'sphere',x,y,z,w,h,d,angle);
 const slab=(layer,mat,r,y,t=.18)=>box(layer,mat,(r[0]+r[2])/2,y-t/2,(r[1]+r[3])/2,r[2]-r[0],t,r[3]-r[1]);
 function bar(layer,mat,x1,z1,x2,z2,y,h,depth=.12){
  const dx=x2-x1,dz=z2-z1;
  box(layer,mat,(x1+x2)/2,y,(z1+z2)/2,Math.hypot(dx,dz),h,depth,-Math.atan2(dz,dx));
 }
 function wall(layer,w,base,h){
  const [x1,z1,x2,z2,type,open=[]]=w,L=Math.hypot(x2-x1,z2-z1),ux=(x2-x1)/L,uz=(z2-z1)/L;
  const run=(mat,a,b,lo,hi,depth)=>{if(b-a>.0001&&hi-lo>.0001)bar(layer,mat,x1+ux*a,z1+uz*a,x1+ux*b,z1+uz*b,base+(lo+hi)/2,hi-lo,depth)};
  const solid=type==='solid', band=type==='band';
  const head=solid?Math.min(2.65,h-.2):h-.16;
  const sill=band?1.15:.08,top=band?h-.55:h-.14;
  let last=0;
  const panels=[];
  for(const [a,b] of [...open].sort((a,b)=>a[0]-b[0])){
   if(a>last)panels.push([last,a]);
   run(solid?'wall':'darkWood',a,b,head,h,solid?.16:.15);
   run('darkWood',Math.max(0,a-.045),a,0,head,.15);
   run('darkWood',b,Math.min(L,b+.045),0,head,.15);
   last=b;
  }
  if(last<L)panels.push([last,L]);
  for(const [a,b] of panels){
   if(solid){run('wall',a,b,0,h,.16);continue;}
   run(band?'wall':'darkWood',a,b,0,sill,.16);
   run(band?'wall':'darkWood',a,b,top,h,.16);
   run('glass',a,b,sill,top,.035);
   const n=Math.max(1,Math.ceil((b-a)/2.8));
   for(let i=0;i<=n;i++){const p=a+(b-a)*i/n;run('darkWood',Math.max(a,p-.055),Math.min(b,p+.055),sill,top,.12);}
  }
 }
 function mesh(layer,mat,vertices,indices){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();
  const m=new THREE.Mesh(g,mats[mat]);m.castShadow=mat!=='glass';m.receiveShadow=mat!=='glass';layers[layer].add(m);return m;
 }
 // Continuous hip/gable hybrid. Nested perimeter rings give a concave
 // slope, raised corners, a continuous ridge, and a thin structural fascia.
 function hipRoof(x,z,w,d,y,rise,ridgeRatio=.48){
  const vertices=[],indices=[],steps=14,sideSteps=12,N=sideSteps*4;
  const ring=(t,i,offset=0)=>{
   const a=i/sideSteps,side=Math.floor(a)%4,u=(a%1)*2-1;
   const rx=w/2*(1-t)+w/2*ridgeRatio*t,rz=Math.max(.025,d/2*(1-t));
   const xx=side===0?u*rx:side===1?rx:side===2?-u*rx:-rx;
   const zz=side===0?-rz:side===1?u*rz:side===2?rz:-u*rz;
   const corner=Math.pow(Math.abs(u),7)*.24*Math.pow(1-t,3);
   return [x+xx,y+rise*(.46*t+.54*t*t)+corner+offset,z+zz];
  };
  for(let j=0;j<=steps;j++)for(let i=0;i<N;i++)vertices.push(...ring(j/steps,i));
  for(let j=0;j<steps;j++)for(let i=0;i<N;i++){const a=j*N+i,b=j*N+(i+1)%N,c=a+N,d=b+N;indices.push(a,b,c,b,d,c);}
  // cap the narrow ridge with a final strip.
  for(let i=1;i<N-1;i++)indices.push(steps*N,steps*N+i,steps*N+i+1);
  mesh('roof','roof',vertices,indices);
  const v=[],ix=[];
  for(let i=0;i<N;i++){v.push(...ring(0,i),...ring(0,i,-.13));const a=2*i,b=2*((i+1)%N);ix.push(a,b,a+1,b,b+1,a+1);}
  mesh('roof','roofEdge',v,ix);
  // Roof underside closes the visual roof volume.
  const under=[];for(let i=0;i<N;i++)under.push(...ring(0,i,-.13));
  under.push(x,y-.13,z);const ui=[];for(let i=0;i<N;i++)ui.push(N,i,(i+1)%N);
  mesh('roof','darkWood',under,ui);
  const lines=[];
  for(let j=1;j<steps;j++)for(let i=0;i<N;i++)lines.push(...ring(j/steps,i,.012),...ring(j/steps,(i+1)%N,.012));
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));
  layers.roof.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x687174,transparent:true,opacity:.24})));
  box('roof','roofEdge',x,y+rise+.04,z,w*ridgeRatio+.08,.13,.14);
 }
 function canopy(x1,z1,x2,z2,y){
  // Low horizontal eaves with wooden soffit, distinct from main roof.
  const w=x2-x1,d=z2-z1,x=(x1+x2)/2,z=(z1+z2)/2;
  box('roof','darkWood',x,y-.08,z,w,.16,d);
  box('roof','roof',x,y+.06,z,w+.18,.12,d+.18);
  for(const zz of [z1,z2])bar('roof','roofEdge',x1,zz,x2,zz,y+.04,.18,.12);
  for(const xx of [x1,x2])bar('roof','roofEdge',xx,z1,xx,z2,y+.04,.18,.12);
 }
 // Shallow sloped lower eaves. Each strip is a continuous curved profile,
 // rather than a second flat plate; the outer edge has a thin raised lip.
 function shed(x1,z1,x2,z2,backY,frontY,axis='z',flip=false){
  const v=[],ix=[],N=12;
  const point=(t,u,offset=0)=>{
   const f=flip?1-t:t;
   const x=axis==='z'?x1+(x2-x1)*u:x1+(x2-x1)*f;
   const z=axis==='z'?z1+(z2-z1)*f:z1+(z2-z1)*u;
   const y=backY+(frontY-backY)*(2*t-t*t)+.065*Math.pow(t,7)+offset;
   return [x,y,z];
  };
  for(let i=0;i<=N;i++)for(const u of [0,1])v.push(...point(i/N,u));
  for(let i=0;i<N;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}
  mesh('roof','roof',v,ix);
  mesh('roof','darkWood',v.map((n,i)=>i%3===1?n-.095:n),ix);
  const a=point(1,0),b=point(1,1);
  bar('roof','roofEdge',a[0],a[2],b[0],b[2],a[1]-.025,.145,.12);
  const lines=[];for(let i=1;i<N;i++)lines.push(...point(i/N,0,.012),...point(i/N,1,.012));
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));
  layers.roof.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x717a7a,transparent:true,opacity:.28})));
 }
 // Site and water, with a recessed pool inside the dry ground union.
 const p=court.pool,s=court.site;
 for(const r of [[s[0],s[1],s[2],p[1]],[s[0],p[1],p[0],p[3]],[p[2],p[1],s[2],p[3]],[s[0],p[3],s[2],s[3]]])slab('ground','grass',r,0,.26);
 slab('ground','base',p,-.42,.2);slab('ground','water',p,-.12,.025);
 for(const [x1,z1,x2,z2] of [[p[0],p[1],p[2],p[1]],[p[0],p[3],p[2],p[3]],[p[0],p[1],p[0],p[3]],[p[2],p[1],p[2],p[3]]])bar('ground','deck',x1,z1,x2,z2,-.07,.24,.24);
 // No reflection render target, no particle mist, no animated light.
 const ripple=[];for(let i=0;i<55;i++){let x=-4.7+((i*79)%89)/89*9.4,z=14.3+((i*47)%83)/83*7.4;if(x>-2.7&&x<2.7&&z>16&&z<20)continue;ripple.push(x,-.105,z,x+.14+(i%5)*.08,-.105,z+.025);}
 const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(ripple,3));layers.ground.add(new THREE.LineSegments(rg,new THREE.LineBasicMaterial({color:0x99b6ad,transparent:true,opacity:.35})));
 for(let i=0;i<2;i++){
  const layer=i?'upper':'lower',y=court.floorY[i],h=court.heights[i];
  for(const r of court.floors[i])slab(layer,i?'wood':'stone',r,y,i?.21:.32);
  for(const w of [...court.partitions[i],...court.facades[i]])wall(layer,w,y,h);
 }
 // Room floors over the light slab; bathrooms are pale stone, not dark wood.
 for(let i=0;i<2;i++)for(const r of court.rooms[i])if(r[0].includes('卫'))slab(i?'upper':'lower','stone',r.slice(1),court.floorY[i]+.003,.015);
 const y=court.floorY[1];
 function rail(x1,z1,x2,z2){
  bar('upper','glass',x1,z1,x2,z2,y+.53,1.06,.035);
  bar('upper','darkWood',x1,z1,x2,z2,y+1.08,.075,.065);
  const length=Math.hypot(x2-x1,z2-z1),n=Math.ceil(length/1.6);
  for(let i=0;i<=n;i++)box('upper','metal',x1+(x2-x1)*i/n,y+.54,z1+(z2-z1)*i/n,.045,1.08,.045);
 }
 rail(-5,7,5,7);rail(5,7,8.2,7);rail(10.3,7,14,7);
 rail(10.3,7,10.3,9);rail(8.2,9,10.3,9);rail(8.2,7,8.2,7.55);
 // The open curved stair is a true set of wedge-shaped meshes.
 const st=court.stair,sv=[],si=[],segments=5;
 for(let i=0;i<st.steps;i++){
  const top=stairPoint((i+1)/st.steps).y,base=top-.115;
  for(let j=0;j<segments;j++){
   const a=(i+j/segments)/st.steps,b=(i+(j+1)/segments)/st.steps;
   const q=[stairPoint(a,st.inner),stairPoint(a,st.outer),stairPoint(b,st.outer),stairPoint(b,st.inner)];
   const n=sv.length/3;for(const yy of [base,top])for(const p of q)sv.push(p.x,yy,p.z);
   for(const tri of [[4,5,6],[4,6,7],[0,2,1],[0,3,2],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]])si.push(...tri.map(v=>v+n));
  }
 }
 mesh('lower','wood',sv,si);
 // Two curved stringers and continuous handrails follow the stair path.
 function ribbon(radius,height,depth,mat){
  const v=[],ix=[],n=72;
  for(let i=0;i<=n;i++){const p=stairPoint(i/n,radius);v.push(p.x,p.y+height,p.z,p.x,p.y+height-depth,p.z);}
  for(let i=0;i<n;i++){const a=i*2;ix.push(a,a+2,a+1,a+1,a+2,a+3);}
  mesh('lower',mat,v,ix);
 }
 for(const r of [st.inner+.02,st.outer-.02]){
  ribbon(r,-.03,.24,'darkWood');ribbon(r,1.12,1.03,'glass');ribbon(r,1.15,.085,'darkWood');
  for(let i=0;i<=12;i++){const p=stairPoint(i/12,r);box('lower','metal',p.x,p.y+.54,p.z,.045,1.08,.045);}
 }
 // Roof silhouette: dominant high central ridge, lower matching side roofs.
 // Central roof is vertically separated from the wing eaves; narrow
 // overlaps are weather laps, not colliding ridge volumes.
 hipRoof(0,4.5,11.15,12.4,8.56,1.65,.62);
 for(const z of [-1,10])bar('upper','darkWood',-5,z,5,z,8.29,.34,.22);
 for(const x of [-5,5])bar('upper','darkWood',x,-1,x,10,8.29,.34,.22);
 for(const sign of [-1,1]){
  hipRoof(sign*9.75,6.25,9.35,15.7,8.16,1.0,.36);
  shed(sign<0?-15.55:5,13.5,sign<0?-5:15.55,14.85,4.94,4.45);
  shed(sign<0?-15.55:14,-1,sign<0?-14:15.55,13.5,4.94,4.45,'x',sign<0);
 }
 shed(-5.15,10,5.15,12,4.85,4.43);
 // Strong but slender timber corner posts and recessed screen panels.
 for(const x of [-4.94,4.94]){
  box('lower','darkWood',x,2.41,10,.22,4.18,.22);
  box('upper','darkWood',x,6.32,10,.22,3.6,.22);
  for(let i=0;i<6;i++){const xx=x-Math.sign(x)*(.12+i*.105);box('lower','darkWood',xx,2.41,10.09,.041,4.18,.075);box('upper','darkWood',xx,6.32,10.09,.041,3.6,.075)}
 }
 for(const sign of [-1,1]){
  for(const x of [sign*5.05,sign*14.95])box('lower','darkWood',x,2.42,14,.19,4.2,.19);
  for(const x of [sign*5.05,sign*13.95])box('upper','darkWood',x,6.32,13.5,.18,3.6,.18);
  bar('upper','darkWood',sign*5,13.5,sign*14,13.5,4.66,.22,.18);
 }
 slab('ground','deck',court.porch,.32,.32);
 for(const x of [-4.9,4.9])box('lower','darkWood',x,2.35,11.65,.15,4.06,.15);
 // Symmetric walkways with continuous route around the pond and a centre gate.
 for(const r of [[-6.8,14,-5,23.5],[5,14,6.8,23.5],[-6.8,22,6.8,23.5],[-1.5,23.5,1.5,25]])slab('ground','deck',r,.035,.15);
 // Connect raised interior floor to exterior via low broad steps.
 for(const sign of [-1,1])for(let i=0;i<2;i++)slab('ground','stone',sign<0?[-6.8,14+i*.45,-5,14.45+i*.45]:[5,14+i*.45,6.8,14.45+i*.45],.22-i*.10,.2);
 slab('ground','stone',court.bridge,.32,.20);
 slab('ground','stone',court.tea,.32,.27);
 const [a,b,c,d]=court.tea,ty=.32,th=2.8;
 for(const w of [[a,b,c,b,'glass',[[1.6,3.4]]],[a,b,a,d,'glass'],[c,b,c,d,'glass'],[a,d,c,d,'glass']])wall('garden',w,ty,th);
 for(const x of [a,c])for(const z of [b,d])box('garden','darkWood',x,ty+th/2,z,.15,th,.15);
 hipRoof(0,(b+d)/2,5.9,4.4,3.25,.66,.46);
 // Outer courtyard wall: centred opening, no connection to tea rear facade.
 for(const r of [[-16,-1.8,-15.8,25],[15.8,-1.8,16,25],[-16,24.8,-1.7,25],[1.7,24.8,16,25]])box('garden','wall',(r[0]+r[2])/2,.8,(r[1]+r[3])/2,r[2]-r[0],1.6,r[3]-r[1]);
 for(const x of [-1.8,1.8])box('garden','darkWood',x,1.3,24.8,.24,2.6,.25);
 hipRoof(0,24.8,4.4,1.5,2.61,.37,.67);
 for(const [x1,z1,x2,z2] of [[-16,-1.8,-16,25],[16,-1.8,16,25],[-16,24.9,-1.8,24.9],[1.8,24.9,16,24.9]])bar('garden','roofEdge',x1,z1,x2,z2,1.62,.085,.25);
 function tree(x,z,h,maple=false){
  item('garden','trunk','cylinder',x,h*.32,z,h*.045,h*.64,h*.045);
  for(let i=0;i<5;i++){
   const a=i*2.399,x1=x+Math.cos(a)*h*.23,z1=z+Math.sin(a)*h*.23,yy=h*(.46+i*.08);
   const dx=x1-x,dz=z1-z,dy=yy-h*.38;
   item('garden','trunk','cylinder',x+dx/2,h*.38+dy/2,z+dz/2,h*.026,Math.hypot(dx,dy,dz),h*.026,-Math.atan2(dz,dx),-Math.atan2(Math.hypot(dx,dz),dy));
   ball('garden',maple?'maple':'pine',x1,yy,z1,h*.48,h*(maple?.28:.19),h*.42,a);
   ball('garden',maple?'maple':'leaf',x1-.15,yy+.19,z1+.12,h*.33,h*.19,h*.32,a);
  }
  ball('garden',maple?'maple':'pine',x,h*.87,z,h*.42,h*.23,h*.40);
 }
 tree(-10.5,16.5,4.7,true);tree(10.4,16.5,4.4);
 tree(-12,21,3.5);tree(12,21,3.9);tree(-13.9,23.1,2.9);tree(14.1,23.2,3.1);
 for(const sign of [-1,1])for(let i=0;i<16;i++){
  const x=sign*(7.1+(i*17%21)/10),z=15.5+(i*13%77)/10;
  ball('garden',i%3?'leaf':'pine',x,.27,z,.8+(i%4)*.18,.48,.7+(i%3)*.18,i);
  if(i%3===0)ball('garden','rock',x+.35,.26,z+.4,1.05,.74,.83,i*.8);
 }
 // Natural clusters along the pool corners, kept outside the dry paths
 // and clear of the entrance bridge and pavilion.
 for(const sign of [-1,1])for(let i=0;i<6;i++){
  const x=sign*(4.32+(i%2)*.16),z=(i<3?14.25:21.0)+(i%3)*.27;
  ball('garden','rock',x,-.03+(i%3)*.045,z,.68+(i%3)*.17,.35+(i%2)*.18,.62,i*.91);
  if(i%2===0)ball('garden','pine',x,.15,z,.45,.28,.48);
 }
 // Fine warm-wood perimeter details on the platform; no permanent furniture.
 for(const [x1,z1,x2,z2] of [[a,b,a,d],[c,b,c,d],[a,d,c,d]])bar('garden','darkWood',x1,z1,x2,z2,.34,.07,.10);
 const geometries={box:new THREE.BoxGeometry(1,1,1),sphere:new THREE.IcosahedronGeometry(.5,1),cylinder:new THREE.CylinderGeometry(.5,.65,1,7)};
 for(const [key,values] of batches){
  const [layer,mat,shape]=key.split('|'),m=new THREE.InstancedMesh(geometries[shape],mats[mat],values.length);
  for(let i=0;i<values.length;i++){
   const [x,y,z,w,h,d,angle,tilt]=values[i];dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,angle,tilt);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
  }
  m.instanceMatrix.needsUpdate=true;if(mat!=='glass'){m.castShadow=layer!=='ground';m.receiveShadow=true;}layers[layer].add(m);
 }
 function setView(mode){layers.roof.visible=mode==='all';layers.upper.visible=mode!=='first';}
 function dispose(){const gs=new Set(),ms=new Set();root.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material)});for(const g of gs)g.dispose();for(const m of ms)m.dispose();}
 return {root,layers,setView,dispose,audit:planAudit()};
}
