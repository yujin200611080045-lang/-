import {gallery} from './tingyu-moon-gallery.mjs?v=1';
import {villaDetail} from './villa-detail.mjs?v=1';
import {contactMap,finishSurface,finishGlass,finishLeaves} from './villa-finish.mjs?v=3';
import * as THREE from '../park-vendor/three.module.js';
import {teaBenches,court,stairPoint,planAudit,doorSchedule,doorMotion,circulation,gateDoor,doorBase,doorHeight,estateX as X,estateZ as Z} from './tingyu-watercourt-plan.mjs?v=10';

// The prototype owns its entire scene graph, with no game state or save writes.
// All straight building elements are instanced by material and cutaway layer.
export function createTingyu({inspectionLanding=false,liveTerrain=false}={}){
 const root=new THREE.Group(),layers={ground:new THREE.Group(),lower:new THREE.Group(),upper:new THREE.Group(),roof:new THREE.Group(),garden:new THREE.Group()};
 for(const group of Object.values(layers))root.add(group);
 const colors={wall:0xe4dfd3,stone:0xded9cc,wood:0xd8bd98,darkWood:0x80654d,metal:0x464640,roof:0x414b50,roofEdge:0x303a3d,deck:0x9e9b8e,base:0x8b8e83,grass:0x9aa88b,water:0x507e80,rock:0x868980,pine:0x58745d,leaf:0x829269,maple:0xb66f54,trunk:0x71604d};
 const mats={};for(const [k,v] of Object.entries(colors))mats[k]=new THREE.MeshStandardMaterial({color:v,roughness:k==='water'?.35:.85,metalness:k==='metal'?.18:0,side:THREE.DoubleSide});
 mats.glass=new THREE.MeshStandardMaterial({color:0xa4c3c2,transparent:true,opacity:.16,depthWrite:false,roughness:.23,side:THREE.DoubleSide});
 mats.reed=new THREE.MeshStandardMaterial({color:0xc1c7b9,transparent:true,opacity:.64,depthWrite:false,roughness:.68,side:THREE.DoubleSide});
 const finish=contactMap(court.floorY,court.site);
 for(const id of ['wall','stone','wood','darkWood','deck','metal','water'])finishSurface(mats[id],id,finish,court.pool);
 finishGlass(mats.glass);
 for(const id of ['pine','leaf','maple'])finishLeaves(mats[id],finish,id==='maple');
 finish.expose(court.bridge,.32);
 finish.expose(circulation.apron,.32);
 finish.expose(circulation.frontPath,.035);
 finish.expose(circulation.entryPath,.035);
 const [tx,tz,ex,ez]=court.tea;
 for(let floor=0;floor<2;floor++){
  const spans=court.facades[floor].map(([x,z,u,v,type])=>[x,z,u,v,type==='glass'?1:type==='band'?.55:0]);
  for(const [x,z,u,v,type] of court.partitions[floor])if(type==='solid')spans.push([x,z,u,v,0]);
  if(!floor)spans.push([tx,tz,ex,tz,1],[tx,ez,ex,ez,1],[tx,tz,tx,ez,1],[ex,tz,ex,ez,1]);
  finish.bake(floor,spans);
 }
 const batches=new Map(),dummy=new THREE.Object3D();
 function item(layer,mat,shape,x,y,z,w,h,d,angle=0,tilt=0){
  // Bury lower wall caps inside the slab, keeping the wall foot and walk surface fixed.
  if(layer==='lower'&&shape==='box'&&!tilt&&Math.abs(y+h/2-court.floorY[1])<.0001){
   h-=.065;y-=.0325;
  }
  if(w<=0||h<=0||d<=0)return;
  if(shape==='box'&&!tilt&&mat!=='glass'&&mat!=='reed'){
   const a=Math.abs(Math.cos(angle)),b=Math.abs(Math.sin(angle));
   finish.stamp(x,y,z,w*a+d*b,h,d*a+w*b);
  }
  const key=layer+'|'+mat+'|'+shape;
  if(!batches.has(key))batches.set(key,[]);batches.get(key).push([x,y,z,w,h,d,angle,tilt]);
 }
 const box=(layer,mat,x,y,z,w,h,d,angle=0)=>item(layer,mat,'box',x,y,z,w,h,d,angle);
 const ball=(layer,mat,x,y,z,w,h,d,angle=0)=>item(layer,mat,Math.max(w,h,d)<1.25?'shrub':'sphere',x,y,z,w,h,d,angle);
 const slab=(layer,mat,r,y,t=.18)=>box(layer,mat,(r[0]+r[2])/2,y-t/2,(r[1]+r[3])/2,r[2]-r[0],t,r[3]-r[1]);
 function bar(layer,mat,x1,z1,x2,z2,y,h,depth=.12){
  const dx=x2-x1,dz=z2-z1;
  box(layer,mat,(x1+x2)/2,y,(z1+z2)/2,Math.hypot(dx,dz),h,depth,-Math.atan2(dz,dx));
 }
 // Fixed glazing keeps the original unbroken facade collision segment.
 function gardenWindow(base,h,z){
  const top=base+h-.56;
  box('lower','wall',0,top+.28,z,13,.56,.16);
  for(const y of [base+.05,top-.05])box('lower','darkWood',0,y,z,13,.10,.19);
  box('lower','glass',0,(base+top)/2,z,13,top-base-.20,.035);
  for(const x of [-6.44,-2,2.49,6.44])box('lower','darkWood',x,(base+top)/2,z,.064,top-base-.2,.12);
  for(const side of [-1,1])for(let i=0;i<(side<0?11:6);i++)
   box('lower','darkWood',side*(6.32-i*.135),(base+top)/2,z+.15,.062,top-base,.134);

  // One metre between the facade and the plot edge. Keep the crowns shallow.
  box('garden','wall',0,1.84,z-.94,13,3.68,.10);
  box('garden','roofEdge',0,3.71,z-.92,13,.06,.16);
  box('garden','wall',0,.125,z-.49,13,.25,.81);
  function pine(cx,size,sign){
   const point=(x,y)=>[cx+sign*x*size,.25+y*size];
   function limb([x,y],[a,b],width){
    item('garden','trunk','cylinder',(x+a)/2,(y+b)/2,z-.49,width,Math.hypot(a-x,b-y)+.04,width,0,-Math.atan2(a-x,b-y));
   }
   const stem=[[0,0],[.05,.34],[.126,.52],[.08,.67],[.204,.94]].map(([x,y])=>point(x,y));
   for(let i=1;i<stem.length;i++)limb(stem[i-1],stem[i],size*(.055-i*.008));
   for(const [level,x,y,w] of [[1,-.49,.45,.31],[2,.54,.58,.27],[3,-.22,.715,.27],[3,.417,.806,.205],[4,.204,.94,.255]]){
    const tip=point(x,y);
    if(level!==4)limb(stem[level],tip,.023*size);
    item('garden','pine','shrub',tip[0],tip[1],z-.49,w*size*2,.155*size,.59);
   }
  }
  pine(.14,3.16,-1);pine(4.93,2.28,1);pine(-4.96,2.62,-1);
  for(const [x,w,h] of [[-3.55,1.1,.71],[-2.91,.71,.37],[-.81,.85,.46],[.13,1.2,.41],[1.02,1.04,.70],[1.5,.73,.37],[4.28,.71,.27],[5.08,1.1,.47]]){
   ball('garden','rock',x,.24+h*.44,z-.53,w,h*1.24,.54);
   ball('garden','leaf',x-.22,.27,z-.26,w*.74,.23,.29);
  }
 }
 function wall(layer,w,base,h){
  const [x1,z1,x2,z2,type,open=[]]=w,L=Math.hypot(x2-x1,z2-z1),ux=(x2-x1)/L,uz=(z2-z1)/L;
  if(layer==='lower'&&type==='band'&&z1===-2&&x1< -6.5&&x2>6.5){
   wall(layer,[x1,z1,-6.5,z2,type],base,h);
   gardenWindow(base,h,z1);
   wall(layer,[6.5,z1,x2,z2,type],base,h);
   return;
  }
  const run=(mat,a,b,lo,hi,depth)=>{if(b-a>.0001&&hi-lo>.0001)bar(layer,mat,x1+ux*a,z1+uz*a,x1+ux*b,z1+uz*b,base+(lo+hi)/2,hi-lo,depth)};
  const solid=type==='solid', band=type==='band';
  const head=solid?Math.min(2.70,h-.2):h-.10;
  const sill=band?1.15:.08,top=band?h-.55:h-.14;
  let last=0;
  const panels=[];
  for(const [a,b] of [...open].sort((a,b)=>a[0]-b[0])){
   if(a>last)panels.push([last,a]);
   run(solid?'wall':'darkWood',a,b,head,h,solid?.16:.15);
   // Opening trim is owned by dressDoor, not duplicated on the wall face.
   last=b;
  }
  if(last<L)panels.push([last,L]);
  for(const [a,b] of panels){
   if(solid){run('wall',a,b,0,h,.16);continue;}
   run(band?'wall':'darkWood',a,b,0,sill,.16);
   run(band?'wall':'darkWood',a,b,top,h,.16);
   run('glass',a,b,sill,top,.035);
   // Frame only the entrance jambs there. Keep wide bays on the main facade.
   const n=Math.ceil((b-a)/(band?3.8:5.6));
   for(let i=0;i<=n;i++){
    const p=a+(b-a)*i/n;
    const half=i===0||i===n?.033:.028;
    run('darkWood',Math.max(a,p-half),Math.min(b,p+half),sill,top,.075);
   }
  }
 }
 // All roof surfaces share visibility and static transforms. Batch by finish.
 const roofBatches=new Map();
 function mesh(layer,mat,vertices,indices){
  if(layer!=='roof')return emitMesh(layer,mat,vertices,indices);
  if(!roofBatches.has(mat))roofBatches.set(mat,{positions:[],faces:[]});
  const {positions,faces}=roofBatches.get(mat),offset=positions.length/3;
  positions.push(...vertices);
  for(const i of indices)faces.push(i+offset);
 }
 function emitMesh(layer,mat,vertices,indices){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();
  const m=new THREE.Mesh(g,mats[mat]);m.castShadow=mat!=='glass';m.receiveShadow=mat!=='glass';layers[layer].add(m);return m;
 }
 // Continuous hip/gable hybrid. Nested perimeter rings give a concave
 // slope, raised corners, a continuous ridge, and a thin structural fascia.
 function hipRoof(x,z,w,d,y,rise,ridgeRatio=.48,steps=14){
  const vertices=[],indices=[],sideSteps=12,N=sideSteps*4;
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
 if(!liveTerrain)for(const r of [[s[0],s[1],s[2],p[1]],[s[0],p[1],p[0],p[3]],[p[2],p[1],s[2],p[3]],[s[0],p[3],s[2],s[3]]])slab('ground','grass',r,0,.26);
 slab('ground','base',p,-.42,.2);slab('ground','water',p,-.12,.025);
 for(const [x1,z1,x2,z2] of [[p[0],p[1],p[2],p[1]],[p[0],p[3],p[2],p[3]],[p[0],p[1],p[0],p[3]],[p[2],p[1],p[2],p[3]]])bar('ground','deck',x1,z1,x2,z2,-.07,.24,.24);
 // Partition the slab union into non-overlapping rectangles; bathroom
 // finish replaces the upper slab material instead of floating over it.
 function floorUnion(rects,baths,layer,y,thickness,defaultMat){
  const all=[...rects,...baths],xs=[...new Set(all.flatMap(r=>[r[0],r[2]]))].sort((a,b)=>a-b),zs=[...new Set(all.flatMap(r=>[r[1],r[3]]))].sort((a,b)=>a-b);
  const inRect=(r,x,z)=>x>r[0]&&x<r[2]&&z>r[1]&&z<r[3];
  for(let j=0;j<zs.length-1;j++){
   const z=(zs[j]+zs[j+1])/2;let run=null;
   for(let i=0;i<xs.length-1;i++){
    const x=(xs[i]+xs[i+1])/2,mat=rects.some(r=>inRect(r,x,z))?(baths.some(r=>inRect(r,x,z))?'stone':defaultMat):null;
    if(run&&run.mat!==mat){slab(layer,run.mat,[run.x,zs[j],xs[i],zs[j+1]],y,thickness);run=null;}
    if(mat&&!run)run={mat,x:xs[i]};
   }
   if(run)slab(layer,run.mat,[run.x,zs[j],xs.at(-1),zs[j+1]],y,thickness);
  }
 }
 for(let i=0;i<2;i++){
  const layer=i?'upper':'lower',y=court.floorY[i],h=court.heights[i];
  floorUnion(court.floors[i],court.rooms[i].filter(r=>r[0].includes('卫')).map(r=>r.slice(1)),layer,y,i?.21:.32,i?'wood':'stone');
  for(const w of [...court.partitions[i],...court.facades[i]])wall(layer,w,y,h);
 }

 const y=court.floorY[1];
 function rail(x1,z1,x2,z2){
  bar('upper','glass',x1,z1,x2,z2,y+.53,1.06,.035);
  bar('upper','darkWood',x1,z1,x2,z2,y+1.08,.075,.065);
  const length=Math.hypot(x2-x1,z2-z1),n=Math.ceil(length/1.6);
  for(let i=0;i<=n;i++)box('upper','metal',x1+(x2-x1)*i/n,y+.54,z1+(z2-z1)*i/n,.045,1.08,.045);
 }
 for(const r of circulation.rails)if(Math.hypot(r[2]-r[0],r[3]-r[1])>.04)rail(...r);
 // Door leaves are separately instanced, so cutaways retain frame detail
 // while the preview can open the leaves without changing any room footprint.
 const doorParts=[];
 function dressDoor(d){
  const {floor,style,x1,z1,x2,z2,width}=d,base=doorBase(d),h=doorHeight(d);
  const parent=layers[d.group==='gate'?'garden':floor?'upper':'lower'],g=new THREE.Group();parent.add(g);g.userData.doorId=d.id;
  g.position.set(x1,base,z1);g.rotation.y=-Math.atan2(z2-z1,x2-x1);
  const part=(mat,x,y,z,w,H,depth)=>{if(w>0&&H>0){doorParts.push({g,mat,x,y,z,w,H,depth});}};
  const motion=doorMotion(d),{n,span}=motion;
  // A continuous overhead track belongs to the opening, not to its leaf.
  if(style!=='gate'){
   const side=style==='closet'?motion.leaves[0].z:0;
   part('darkWood',width/2,h+.035,side,style==='closet'?width+2*span+.07:width,.06,.11);
   for(const u of [.018,width-.018])part('darkWood',u,h/2,0,.036,h,.19);
  }
  for(let i=0;i<n;i++){
   const leaf=new THREE.Group();g.add(leaf);
   const pose=motion.leaves[i],x=pose.closedX,inner=span-.025;
   leaf.position.set(x,0,pose.closedZ);leaf.rotation.y=pose.closedRotation;
   const add=(mat,x,y,z,w,H,depth)=>doorParts.push({g:leaf,mat,x,y,z,w,H,depth});
   const opaque=style==='private'||style==='gate',frame=opaque?.075:.043;
   add('darkWood',inner/2,.045,0,inner,.09,.055);
   add('darkWood',inner/2,h-.045,0,inner,.09,.055);
   for(const u of [frame/2,inner-frame/2])add('darkWood',u,h/2,0,frame,h-.18,.055);
   if(opaque){
    add(style==='gate'?'darkWood':'wood',inner/2,h/2,0,inner-frame*2,h-.18,.045);
    // Recessed elongated panels and a small bronze pull.
    add(style==='gate'?'wood':'darkWood',inner*.24,h/2,.034,.018,h-.42,.012);
    if(style==='gate')for(let j=1;j<7;j++)add('wood',inner*j/7,h/2,.034,.025,h-.23,.016);
   }else{
    add(style==='closet'?'reed':'glass',inner/2,h/2,0,inner-frame*2,h-.18,.018);
    // Restrained oriental lattice at the lower edge, otherwise clear glass.
    const count=style==='closet'?3:1;
    for(let j=1;j<=count;j++)add('darkWood',inner*j/(count+1),style==='closet'?h/2:.27,.014,.018,style==='closet'?h-.18:.42,.025);
    if(style==='public')add('darkWood',inner/2,.48,0,inner,.026,.04);
   }
   add('metal',inner-.13,h*.42,.065,.028,.31,.045);
   // Leaves stack to the jamb, leaving the centre visibly open in preview.
   leaf.userData.doorId=d.id;
   leaf.userData.closedX=x;leaf.userData.closedZ=pose.closedZ;leaf.userData.closedRotation=pose.closedRotation;
   leaf.userData.openX=motion.leaves[i].x;
   leaf.userData.style=style;leaf.userData.openZ=motion.leaves[i].z;leaf.userData.openRotation=motion.leaves[i].rotation;
   doorLeaves.push(leaf);
  }
 }
 const doorLeaves=[];
 for(const d of doorSchedule())dressDoor(d);
 dressDoor(gateDoor);
 // The open curved stair is a true set of wedge-shaped meshes.
 const st=court.stair,sv=[],si=[],segments=3;
 for(let i=0;i<st.steps;i++){
  const top=stairPoint((i+1)/st.steps).y,base=top-.115;
  for(let j=0;j<segments;j++){
   const a=(i+j/segments)/st.steps,b=(i+(j+1)/segments)/st.steps;
   const q=[stairPoint(a,st.inner+.056),stairPoint(a,st.outer-.056),stairPoint(b,st.outer-.056),stairPoint(b,st.inner+.056)];
   const n=sv.length/3;for(const yy of [base,top])for(const p of q)sv.push(p.x,yy,p.z);
   const faces=[[4,5,6],[4,6,7],[0,2,1],[0,3,2],[1,2,6],[1,6,5],[3,0,4],[3,4,7]];
   if(j===0)faces.push([0,1,5],[0,5,4]);if(j===segments-1)faces.push([2,3,7],[2,7,6]);
   for(const tri of faces)si.push(...tri.map(v=>v+n));
  }
 }
 mesh('lower','wood',sv,si);
 // A continuous white stringer, round walnut cap and bronze moon inserts.
 // Sample the same helix as the treads, batching all pieces by finish.
 const bands=new Map();
 function batch(mat){
  if(!bands.has(mat))bands.set(mat,{v:[],ix:[]});
  return bands.get(mat);
 }
 function sweep(mat,r,profile,n=32){
  const {v,ix}=batch(mat),base=v.length/3,k=profile.length;
  for(let i=0;i<=n;i++){
   for(const [offset,dy] of profile){
    const p=stairPoint(i/n,r+offset);v.push(p.x,p.y+dy,p.z);
   }
   if(i===n)continue;
   for(let j=0;j<k;j++){
    const a=base+i*k+j,b=base+i*k+(j+1)%k;
    ix.push(a,b,a+k,b,b+k,a+k);
   }
  }
  for(let j=1;j<k-1;j++){
   const end=base+n*k;ix.push(base,base+j+1,base+j,end,end+j,end+j+1);
  }
 }
 const turn=(st.end-st.start)*Math.PI/180;
 for(const r of [st.inner+.044,st.outer-.044]){
  sweep('wall',r,[[-.043,-.21],[.043,-.21],[.043,.49],[-.043,.49]]);
  sweep('darkWood',r,Array.from({length:8},(_,i)=>[.055*Math.cos(i*Math.PI/4),1.096+.048*Math.sin(i*Math.PI/4)]));
  sweep('darkWood',r,[[-.05,.477],[.05,.477],[.05,.527],[-.05,.527]]);
  const count=r<2?8:12;
  for(let i=0;i<=count;i++){
   const p=stairPoint(i/count,r);
   box('lower','darkWood',p.x,p.y+.786,p.z,.036,.556,.036);
   box('lower','deck',p.x,p.y+1.036,p.z,.056,.042,.056);
   if(i===count)continue;
   const {v,ix}=batch('bronze'),base=v.length/3;
   const grade=(court.floorY[1]-court.floorY[0])/(turn*r),radius=.275/Math.hypot(1,grade);
   for(let j=0;j<16;j++){
    const angle=j*Math.PI/8;
    for(const size of [radius-.021,radius]){
     const dx=Math.cos(angle)*size,t=(i+.5)/count+dx/(r*turn);
     const p=stairPoint(t,r);
     v.push(p.x,p.y+.786+Math.sin(angle)*size-dx*grade,p.z);
    }
    const a=base+j*2,b=base+((j+1)%16)*2;ix.push(a,a+1,b,b,a+1,b+1);
   }
  }
 }
 mats.bronze=new THREE.MeshStandardMaterial({color:0xb58a55,metalness:.25,roughness:.46,side:THREE.DoubleSide});
 for(const [mat,{v,ix}] of bands)mesh('lower',mat,v,ix);
 // Roof silhouette: dominant high central ridge, lower matching side roofs.
 // Central roof is vertically separated from the wing eaves; narrow
 // overlaps are weather laps, not colliding ridge volumes.
 const mainHalf=X(5),wingOuter=X(14),groundOuter=X(15),back=Z(-1),mainFront=Z(10),upperFront=Z(13.5),wingFront=Z(14);
 hipRoof(0,(back+mainFront)/2,2*mainHalf+1.15,mainFront-back+1.4,8.56,1.75,.62);
 for(const z of [back,mainFront])bar('upper','darkWood',-mainHalf,z,mainHalf,z,8.29,.34,.22);
 for(const x of [-mainHalf,mainHalf])bar('upper','darkWood',x,back,x,mainFront,8.29,.34,.22);
 for(const sign of [-1,1]){
  hipRoof(sign*(mainHalf+wingOuter)/2,(back+upperFront)/2,wingOuter-mainHalf+1.05,upperFront-back+1.2,8.16,1.1,.36);
  shed(sign<0?-groundOuter-.55:mainHalf,upperFront,sign<0?-mainHalf:groundOuter+.55,wingFront+.85,4.94,4.45);
  shed(sign<0?-groundOuter-.55:wingOuter,back,sign<0?-wingOuter:groundOuter+.55,upperFront,4.94,4.45,'x',sign<0);
 }
 shed(-mainHalf-.15,mainFront,mainHalf+.15,Z(12),4.85,4.43);
 // Main hall retains its axial timber frame and tall glazing.
 for(const sign of [-1,1]){
  const x=sign*(mainHalf-.06);
  box('lower','darkWood',x,2.41,mainFront,.15,4.18,.15);
  box('upper','darkWood',x,6.32,mainFront,.15,3.6,.15);
  box('lower','darkWood',sign*(groundOuter-.05),2.42,wingFront,.135,4.2,.135);
  box('upper','darkWood',sign*(wingOuter-.05),6.32,upperFront,.135,3.6,.135);
  bar('upper','darkWood',sign*mainHalf,upperFront,sign*wingOuter,upperFront,4.66,.22,.18);
 }
 slab('ground','deck',court.porch,.32,.32);

 // A single instanced profile includes both plaster and the dark inset reveal.
 function moonWalls(){
  const {x,start,span,floor,top,half,cy,rx,ry,rim}=gallery;
  const a=Math.asin((floor-cy)/ry),outline=new THREE.Shape(),positions=[],shades=[];
  const arc=Array.from({length:41},(_,i)=>{
   const angle=a+(Math.PI-2*a)*i/40;
   return [rx*Math.cos(angle),cy+ry*Math.sin(angle)];
  });
  outline.moveTo(-span/2,floor);outline.lineTo(-span/2,top);
  outline.lineTo(span/2,top);outline.lineTo(span/2,floor);
  for(const [u,v] of arc)outline.lineTo(u,v);
  outline.closePath();
  const plaster=new THREE.ExtrudeGeometry(outline,{depth:2*half,bevelEnabled:false});
  plaster.rotateY(-Math.PI/2).translate(half,0,0);
  const points=plaster.attributes.position,white=mats.wall.color.toArray(),ink=mats.roofEdge.color.toArray();
  for(let i=0;i<points.count;i++){
   positions.push(points.getX(i),points.getY(i),points.getZ(i));shades.push(...white);
  }
  plaster.dispose();
  for(const side of [-1,1]){
   const edge=arc.map(([u,v])=>[[side*(half+.002),v,u],[side*(half+.002),Math.max(floor,v+(v-cy)*rim/ry),u*(1+rim/rx)]]);
   for(let i=1;i<edge.length;i++){
    const [a,b]=edge[i-1],[c,d]=edge[i];
    for(const p of [a,b,c,c,b,d]){positions.push(...p);shades.push(...ink)}
   }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(shades,3));g.computeVertexNormals();
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide});
  finishSurface(mat,'wall',finish,court.pool);
  const walls=new THREE.InstancedMesh(g,mat,4);walls.name='pond-moon-walls';
  let i=0;
  for(const side of [-1,1])for(const offset of [.5,1.5]){
   walls.setMatrixAt(i++,new THREE.Matrix4().makeTranslation(side*x,0,start+offset*span));
  }
  walls.castShadow=walls.receiveShadow=true;layers.garden.add(walls);
 }
 moonWalls();
 // Symmetric wider paths and two light roofed galleries along the pond.
 const pathOuter=mainHalf+2.55,pathEnd=p[3]+1.8,gateZ=s[3];
 floorUnion([...circulation.sidePaths,circulation.frontPath,circulation.entryPath],[],'ground',.035,.15,'deck');
 if(inspectionLanding)slab('ground','deck',[-2.15,gateZ,2.15,gateZ+3],.035,.15);
 // A raised, dry transverse apron meets both wings and the main porch.
 // Avoid a duplicate coplanar slab in the middle of the porch.
 const ar=circulation.apron;
 slab('ground','stone',[ar[0],ar[1],-mainHalf,ar[3]],.32,.32);
 slab('ground','stone',[mainHalf,ar[1],ar[2],ar[3]],.32,.32);
 for(const sign of [-1,1]){
  const xa=sign<0?-pathOuter:p[2],xb=sign<0?p[0]:pathOuter;
  for(let i=0;i<2;i++)slab('ground','stone',[xa,p[1]+i*.45,xb,p[1]+.45+i*.45],.22-i*.1,.2);
  // Keep all support on the garden side.
  canopy(xa-.12,p[1]+.85,xb+.12,pathEnd,3.05);
  const {start,end}=gallery;
  for(const z of [start,(start+end)/2,end]){
   bar('roof','darkWood',xa,z,xb,z,2.835,.12,.135);
  }
 }
 slab('ground','stone',court.bridge,.32,.20);
 slab('ground','stone',court.tea,.32,.27);
 const [a,b,c,d]=court.tea,ty=.32,th=2.8;
 // Open pavilion: the seat boards project over the pond, leaving the tea set clear.
 for(const x of [a,c])for(const z of [b,d])box('garden','darkWood',x,ty+th/2,z,.115,th,.115);
 for(const z of [b,d])box('garden','darkWood',0,3.04,z,c-a+.36,.16,.16);
 for(const x of [a,c])box('garden','darkWood',x,2.94,(b+d)/2,.14,.14,d-b+.35);
 for(const {x,z,yaw,length} of teaBenches){
  const part=(u,v,y,w,h,depth,mat='darkWood')=>box('garden',mat,x+u*Math.cos(yaw)+v*Math.sin(yaw),ty+y,z-u*Math.sin(yaw)+v*Math.cos(yaw),w,h,depth,yaw);
  part(0,0,.412,length,.076,.42,'wood');
  part(0,-.235,.812,length+.08,.067,.092);
  part(0,-.20,.584,length,.048,.046);
  for(const f of [-.46,0,.46]){
   part(length*f,-.028,.201,.102,.398,.355);
   part(length*f,-.211,.61,.057,.367,.065);
  }
 }
 // Two short rails flank the bridge. A partial screen frames the eastern corner.
 for(const sign of [-1,1]){
  const x=sign*(court.bridge[2]+.07);
  box('garden','darkWood',x,ty+.4,b,.094,.8,.094);
  bar('garden','darkWood',x,b,sign*c,b,ty+.785,.075,.086);
 }
 for(let j=0;j<7;j++)box('garden','darkWood',c-.16-j*.134,1.64,d,.045,2.64,.066);
 // Pleated silk gathers at the entry posts. One double-sided mesh, no animation.
 const folds=[],faces=[];
 for(const side of [-1,1])for(let i=0;i<=8;i++){
  const t=i/8,k=folds.length/3;
  for(const [y,width] of [[.48,.32],[1.34,.095],[2.93,.51]])
   folds.push(side*(c-.065-width*t),y,b-.086+(i%2?.022:-.022));
  if(i)for(const j of [k,k+1])faces.push(j-3,j-2,j,j,j-2,j+1);
 }
 const silk=mesh('garden','reed',folds,faces);
 silk.material=mats.silk=mats.reed.clone();mats.silk.color.setHex(0xf7f3e8);mats.silk.opacity=.56;silk.castShadow=false;
 hipRoof(0,(b+d)/2,c-a+.9,d-b+.9,3.25,.72,.46,10);
 // Outer courtyard wall and a centred entry pavilion. No rear tea access.
 const edgeX=s[2],gateHalf=2.15;
 for(const r of [[-edgeX,s[1]+.2,-edgeX+.2,gateZ],[edgeX-.2,s[1]+.2,edgeX,gateZ],[-edgeX,gateZ-.2,-gateHalf,gateZ],[gateHalf,gateZ-.2,edgeX,gateZ]])box('garden','wall',(r[0]+r[2])/2,.8,(r[1]+r[3])/2,r[2]-r[0],1.6,r[3]-r[1]);
 for(const x of [-gateHalf,gateHalf])box('garden','darkWood',x,1.3,gateZ-.2,.24,2.6,.25);
 hipRoof(0,gateZ-.2,5.1,1.7,2.61,.4,.67);
 for(const [x1,z1,x2,z2] of [[-edgeX,s[1]+.2,-edgeX,gateZ],[edgeX,s[1]+.2,edgeX,gateZ],[-edgeX,gateZ-.1,-gateHalf,gateZ-.1],[gateHalf,gateZ-.1,edgeX,gateZ-.1]])bar('garden','roofEdge',x1,z1,x2,z2,1.62,.085,.25);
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
 tree(-13.2,22.5,4.7,true);tree(13.1,22.5,4.4);
 tree(-15,28,3.5);tree(15,28,3.9);tree(-16.8,31.3,2.9);tree(17,31.3,3.1);
 for(const sign of [-1,1])for(let i=0;i<16;i++){
  const x=sign*(pathOuter+.7+(i*17%45)/10),z=p[1]+1.5+(i*13%100)/10;
  ball('garden',i%3?'leaf':'pine',x,.27,z,.8+(i%4)*.18,.48,.7+(i%3)*.18,i);
  if(i%3===0)ball('garden','rock',x+.35,.26,z+.4,1.05,.74,.83,i*.8);
 }
 // Natural clusters along the pool corners, kept outside the dry paths
 // and clear of the entrance bridge and pavilion.
 for(const sign of [-1,1])for(let i=0;i<6;i++){
  const x=sign*(p[2]-.68+(i%2)*.16),z=(i<3?p[1]+.25:p[3]-1)+(i%3)*.27;
  ball('garden','rock',x,-.03+(i%3)*.045,z,.68+(i%3)*.17,.35+(i%2)*.18,.62,i*.91);
  if(i%2===0)ball('garden','pine',x,.15,z,.45,.28,.48);
 }
 // Fine warm-wood perimeter details on the platform; no permanent furniture.
 for(const [x1,z1,x2,z2] of [[a,b,a,d],[c,b,c,d],[a,d,c,d]])bar('garden','darkWood',x1,z1,x2,z2,.34,.07,.10);
 for(const [mat,{positions,faces}] of roofBatches)emitMesh('roof',mat,positions,faces);
 roofBatches.clear();
 const geometries={box:new THREE.BoxGeometry(1,1,1),sphere:new THREE.IcosahedronGeometry(.5,1),shrub:new THREE.IcosahedronGeometry(.5,0),cylinder:new THREE.CylinderGeometry(.5,.65,1,5,1,true)};
 // Use a shared instance allocation for static trim and moving door trim.
 // The moving matrices occupy a reserved tail; static geometry stays untouched.
 const doorPane=new THREE.PlaneGeometry(1,1),doorBatches=new Map();
 for(const p of doorParts){
  let parent=p.g;while(parent.parent&&parent.parent!==layers.lower&&parent.parent!==layers.upper&&parent.parent!==layers.garden)parent=parent.parent;
  const layer=parent.parent===layers.garden?'garden':parent.parent===layers.upper?'upper':'lower',key=layer+'|'+p.mat;
  if(!doorBatches.has(key))doorBatches.set(key,{layer,mat:p.mat,parts:[],offset:0});
  doorBatches.get(key).parts.push(p);
 }
 for(const [key,values] of batches){
  const [layer,mat,shape]=key.split('|'),extra=shape==='box'&&!['glass','reed'].includes(mat)?doorBatches.get(layer+'|'+mat):null;
  const m=new THREE.InstancedMesh(geometries[shape],mats[mat],values.length+(extra?.parts.length??0));
  for(let i=0;i<values.length;i++){
   const [x,y,z,w,h,d,angle,tilt]=values[i];dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,angle,tilt);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
  }
  if(extra){extra.mesh=m;extra.offset=values.length;m.name='door-detail-'+mat;}
  m.instanceMatrix.needsUpdate=true;if(!['glass','reed'].includes(mat)){m.castShadow=layer!=='ground';m.receiveShadow=true;}layers[layer].add(m);
 }
 for(const batch of doorBatches.values()){
  if(batch.mesh)continue;
  const m=new THREE.InstancedMesh(['glass','reed'].includes(batch.mat)?doorPane:geometries.box,mats[batch.mat],batch.parts.length);
  m.name='door-detail-'+batch.mat;m.castShadow=!['glass','reed'].includes(batch.mat);m.receiveShadow=m.castShadow;
  layers[batch.layer].add(m);batch.mesh=m;
 }
 for(const batch of doorBatches.values()){
  const ids={};for(const [i,p] of batch.parts.entries())ids[batch.offset+i]=p.g.userData.doorId??p.g.parent?.userData.doorId;
  batch.mesh.userData.estateDoorIds=ids;
 }
 // Door batches refresh their bounds in updateDoorMatrices, including
 // the static trim and the moving tail, so normal frustum checks are safe.
 const roofLines=layers.roof.children.filter(o=>o.isLineSegments);
 const crowns=layers.garden.children.filter(o=>o.geometry===geometries.sphere&&
  (o.material===mats.pine||o.material===mats.leaf||o.material===mats.maple));
 const updateDetail=villaDetail(root,(s[0]+s[2])/2,4,(s[1]+s[3])/2,far=>{
  for(const line of roofLines)line.visible=!far;
  for(const crown of crowns)crown.geometry=far?geometries.shrub:geometries.sphere;
 });
 const local=new THREE.Matrix4(),inv=new THREE.Matrix4();
 const openedDoors=new Set();
 const transitions=new Map();
 function updateDoorMatrices(){
  root.updateMatrixWorld(true);
  for(const batch of doorBatches.values()){
   inv.copy(layers[batch.layer].matrixWorld).invert();
   for(let i=0;i<batch.parts.length;i++){
    const p=batch.parts[i];dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.w,p.H,p.depth);dummy.rotation.set(0,0,0);dummy.updateMatrix();
    local.multiplyMatrices(inv,p.g.matrixWorld).multiply(dummy.matrix);batch.mesh.setMatrixAt(batch.offset+i,local);
   }
   batch.mesh.instanceMatrix.needsUpdate=true;batch.mesh.computeBoundingSphere();
  }
 }
 function setDoorStates(states,{animate=false}={}){
  openedDoors.clear();for(const leaf of doorLeaves)if(states?.[leaf.userData.doorId]===true)openedDoors.add(leaf.userData.doorId);
  for(const leaf of doorLeaves){
   const d=leaf.userData,open=openedDoors.has(d.doorId),x=open?d.openX:d.closedX,z=open?d.openZ:d.closedZ,r=open?d.openRotation:d.closedRotation;
   if(animate&&(Math.abs(x-leaf.position.x)+Math.abs(z-leaf.position.z)+Math.abs(r-leaf.rotation.y)>.001)){
    transitions.set(leaf,{x0:leaf.position.x,z0:leaf.position.z,r0:leaf.rotation.y,x,z,r,elapsed:0});
   }else{transitions.delete(leaf);leaf.position.x=x;leaf.position.z=z;leaf.rotation.y=r;}
  }
  updateDoorMatrices();
 }
 function advance(dt){
  if(!transitions.size)return false;
  for(const [leaf,m] of transitions){
   m.elapsed+=dt;const t=Math.min(1,m.elapsed/.32),s=t*t*(3-2*t);
   leaf.position.x=m.x0+(m.x-m.x0)*s;leaf.position.z=m.z0+(m.z-m.z0)*s;leaf.rotation.y=m.r0+(m.r-m.r0)*s;
   if(t===1)transitions.delete(leaf);
  }
  updateDoorMatrices();return true;
 }
 function doorMoving(id){return [...transitions.keys()].some(l=>l.userData.doorId===id);}
 function setDoorsOpen(open){setDoorStates(Object.fromEntries(doorLeaves.map(l=>[l.userData.doorId,Boolean(open)])))}
 function setDoorOpen(id,open){if(!doorLeaves.some(l=>l.userData.doorId===id))return false;const states=Object.fromEntries([...openedDoors].map(id=>[id,true]));states[id]=Boolean(open);setDoorStates(states);return true;}
 setDoorsOpen(false);
 function setView(mode){layers.roof.visible=mode==='all';layers.upper.visible=mode!=='first';}
 function dispose(){finish.dispose();root.removeFromParent();const gs=new Set(Object.values(geometries)),ms=new Set();root.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material)});for(const g of gs)g.dispose();for(const m of ms)m.dispose();}
 return {root,layers,updateDetail,setWeather:finish.setWeather,setDaylight:finish.setDaylight,exposure:finish.exposure,setView,setDoorsOpen,setDoorOpen,setDoorStates,advance,doorMoving,doorIsOpen:id=>openedDoors.has(id),dispose,audit:planAudit()};
}
