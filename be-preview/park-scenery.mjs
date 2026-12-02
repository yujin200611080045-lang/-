import * as T from './park-vendor/three.module.js';
import {parkBounds,walkways,flowerBeds,fountain} from './park-layout.mjs';

function instances(scene,geometry,material,items){
 const mesh=new T.InstancedMesh(geometry,material,items.length);
 const transform=new T.Object3D();
 for(let i=0;i<items.length;i++){
  const [x,y,z,w,h,d,angle=0,color]=items[i];
  transform.position.set(x,y,z);
  transform.rotation.y=angle;
  transform.scale.set(w,h,d);
  transform.updateMatrix();
  mesh.setMatrixAt(i,transform.matrix);
  if(color)mesh.setColorAt(i,new T.Color(color));
 }
 scene.add(mesh);
 return mesh;
}

export function furnishPark(scene){
 const standard=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.87,...extra});
 const tile=new T.BoxGeometry(1,1,1);
 const posts=new T.CylinderGeometry(1,1,1,8);
 const globe=new T.IcosahedronGeometry(1,0);
 const foliage=new T.IcosahedronGeometry(1,1);
 const pavers=[],rails=[],fences=[],beds=[],hedges=[],leaves=[],flowers=[],lanterns=[];
 const buildings=[],foundations=[],windows=[],towers=[];
 const masonry=['#82718c','#987e91','#8c768b','#a08094'];
 let seed=5107;
 const unit=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const color=(pal)=>pal[Math.floor(unit()*pal.length)];

 // Lay a single layer of paving through junctions and around the fountain.
 const cell=.78,paved=new Set();
 for(const [x1,z1,x2,z2,width] of walkways){
  const half=width/2;
  const left=Math.ceil((Math.min(x1,x2)-half)/cell),right=Math.floor((Math.max(x1,x2)+half)/cell);
  const back=Math.ceil((Math.min(z1,z2)-half)/cell),front=Math.floor((Math.max(z1,z2)+half)/cell);
  for(let iz=back;iz<=front;iz++)for(let ix=left;ix<=right;ix++){
   const key=ix+','+iz;
   if(paved.has(key))continue;
   paved.add(key);
   const x=ix*cell,z=iz*cell;
   if(Math.hypot(x-fountain.x,z-fountain.z)<2.2)continue;
   pavers.push([x,.027,z,cell-.027,.046,cell-.027,0,color(masonry)]);
  }
 }

 for(const [x,z] of flowerBeds){
  beds.push([x,.18,z,.94,.36,.58,0,'#684d67']);
  for(let i=0;i<9;i++){
   const px=x+(unit()-.5)*.75,pz=z+(unit()-.5)*.43;
   leaves.push([px,.39+unit()*.11,pz,.115,.15,.079,unit()*7,color(['#49726b','#548476','#617b78'])]);
   if(i%2===0)flowers.push([px,.57+unit()*.10,pz,.082,.095,.082,0,color(['#ffa2ba','#ffcbb3','#bfb0ff','#ffe4a8'])]);
  }
 }
 // Fence the outer edge so the visible border matches the walking limit.
 function fenceLine(x1,z1,x2,z2){
  const count=Math.ceil(Math.hypot(x2-x1,z2-z1)/1.83);
  const dx=(x2-x1)/count,dz=(z2-z1)/count,angle=Math.atan2(dx,dz);
  for(let i=0;i<count;i++){
   const x=x1+dx*i,z=z1+dz*i;
   fences.push([x,.48,z,.082,.92,.082,0,'#967f96']);
   for(const y of [.35,.67])rails.push([x+dx*.5,y,z+dz*.5,.083,.083,Math.hypot(dx,dz),angle,'#85728e']);
   if(i%3===0)lanterns.push([x,.99,z,.134,.182,.134,0,'#ffd498']);
   if(i%2===0){
    const h=.70+unit()*.32;
    hedges.push([x-dz*.29,h*.44,z+dx*.29,.83,h,.99,unit(),color(['#31545e','#385a67','#4a686f'])]);
   }
  }
 }
 const l=parkBounds.left-.35,r=parkBounds.right+.35,n=parkBounds.back-.37,s=parkBounds.front+.32;
 fenceLine(l,n,r,n);fenceLine(r,n,r,s);fenceLine(r,s,4.82,s);
 fenceLine(-4.82,s,l,s);fenceLine(l,s,l,n);

 // The distant streets sit on the same ground as the park.
 const cityBand=(inner,outer,y,color)=>{
  const ring=new T.Mesh(new T.RingGeometry(inner,outer,68),standard(color));
  ring.rotation.x=-Math.PI/2;
  ring.position.set(0,y,-6);
  scene.add(ring);
 };
 cityBand(59,95,.003,0x3e3d56);
 cityBand(61,63.5,.024,0x55516c);

 // A lit skyline fills the horizon when the wheel rises above the paths.
 for(let i=0;i<49;i++){
  const a=i*Math.PI*2/49+(unit()-.5)*.085;
  const r=68+unit()*16;
  const x=Math.cos(a)*r,z=Math.sin(a)*r-6;
  const h=3.0+unit()*10.8,w=2.2+unit()*3.0,d=2.4+unit()*3.6;
  const pal=['#332d4b','#3a3053','#43405e','#473753','#34365a'];
  buildings.push([x,h*.5-.5,z,w,h,d,0,color(pal)]);
  foundations.push([x,.037,z,w+.76,.10,d+.78,0,pal[i%pal.length]]);
  const toward=Math.sign(z+6);
  windows.push([x,.13,z-toward*(d*.5+.41),Math.min(w*.46,1.4),.06,.075,0,'#a08188']);
  if(i%5===0)towers.push([x,h-.20,z,w*.65,.55,d*.62,0,'#504166']);
  const columns=Math.max(2,Math.floor(w/.9));
  for(let y=1.4;y<h-.65;y+=1.12){
   for(let j=0;j<columns;j++){
    if(unit()<.43)continue;
    const xx=x+(j-(columns-1)/2)*.64;
    const inward=z>0?-1:1;
    windows.push([xx,y,z+inward*(d*.5+.013),.22,.34,.025,0,color(['#8b7c9c','#e8af85','#b29bd5'])]);
   }
   if(Math.abs(x)>49&&unit()>.5)windows.push([x-Math.sign(x)*(w*.5+.013),y,z,.025,.34,.26,0,'#cfa785']);
  }
 }

 instances(scene,tile,standard(0xffffff),pavers);
 instances(scene,tile,standard(0xffffff),fences.concat(rails,beds));
 instances(scene,foliage,standard(0xffffff,{flatShading:true}),hedges.concat(leaves,flowers));
 instances(scene,tile,new T.MeshBasicMaterial({color:0xffffff}),windows);
 instances(scene,globe,new T.MeshBasicMaterial({color:0xffffff}),lanterns);
 instances(scene,tile,standard(0xffffff),buildings.concat(towers,foundations));

 const rim=(y,outer,inner,height,m)=>{
  const outerMesh=new T.Mesh(new T.CylinderGeometry(outer,outer,height,42,1,true),m);
  const innerMesh=new T.Mesh(new T.CylinderGeometry(inner,inner,height,42,1,true),m);
  const cap=new T.Mesh(new T.RingGeometry(inner,outer,42),m);
  cap.rotation.x=-Math.PI/2;
  outerMesh.position.set(fountain.x,y,fountain.z);innerMesh.position.copy(outerMesh.position);
  cap.position.set(fountain.x,y+height/2,fountain.z);scene.add(outerMesh,innerMesh,cap);
 };
 const coping=standard(0xba9bb3,{side:T.DoubleSide});
 rim(.24,2.24,1.95,.47,coping);
 rim(.48,2.29,1.89,.09,standard(0xead0bc,{side:T.DoubleSide}));
 const surface=new T.Mesh(new T.CircleGeometry(1.99,42),standard(0x2a637d,{roughness:.23,metalness:.2,emissive:0x367aad,emissiveIntensity:.22}));
 surface.rotation.x=-Math.PI/2;
 surface.position.set(fountain.x,.412,fountain.z);scene.add(surface);
 const plinth=new T.Mesh(posts,standard(0xbca5c4));
 plinth.position.set(fountain.x,.54,fountain.z);plinth.scale.set(.31,.53,.31);scene.add(plinth);
 const waterColors=['#8baeff','#ade6ff','#f1c2ff'];
 const jets=[];
 for(let i=0;i<63;i++){
  const a=i%9*Math.PI*2/9;
  jets.push({t:Math.floor(i/9)/7,a});
 }
 const beads=new T.BufferGeometry();
 const coords=new Float32Array(jets.length*3),shades=new Float32Array(jets.length*3);
 for(let i=0;i<jets.length;i++){
  const c=new T.Color(waterColors[i%waterColors.length]);
  shades.set([c.r,c.g,c.b],i*3);
 }
 beads.setAttribute('position',new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage));
 beads.setAttribute('color',new T.BufferAttribute(shades,3));
 const spray=new T.Points(beads,new T.PointsMaterial({size:.074,vertexColors:true,transparent:true,opacity:.81}));
 spray.frustumCulled=false;scene.add(spray);
 const update=(time)=>{
  for(let i=0;i<jets.length;i++){
   const {t,a}=jets[i],u=(t+time*.60)%1,r=.10+u*1.50;
   coords[i*3]=fountain.x+Math.cos(a)*r;
   coords[i*3+1]=.43+(.37*(1-u))+1.0*4*u*(1-u);
   coords[i*3+2]=fountain.z+Math.sin(a)*r;
  }
  beads.attributes.position.needsUpdate=true;
 };
 update(0);
 return {update,blocks:[[fountain.x,fountain.z,fountain.radius],...flowerBeds.map(([x,z])=>[x,z,.52])]};
}
