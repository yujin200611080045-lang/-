import * as T from './park-vendor/three.module.js';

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
 const pavers=[],trim=[],rails=[],fences=[],beds=[],hedges=[],leaves=[],flowers=[],lanterns=[],ledges=[],glows=[];
 const buildings=[],foundations=[],windows=[],towers=[];
 const masonry=['#82718c','#987e91','#8c768b','#a08094'];
 let seed=5107;
 const unit=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const color=(pal)=>pal[Math.floor(unit()*pal.length)];

 // A continuous promenade, with smaller paths branching out to the rides.
 for(let row=0;row<53;row++){
  for(let col=0;col<7;col++){
   const x=(col-3)*1.04+(row%2?.20:-.20),z=19.4-row*.78;
   if(Math.abs(z+5)<1.55||Math.abs(z+7.1)<2.6&&Math.abs(x)<2.4)continue;
   pavers.push([x,.051,z,1.00,.016,.744,0,color(masonry)]);
  }
 }
 for(let x=-17.5;x<=17.5;x+=.94){
  for(const z of [-5.02,-4.36,-3.70,10.20,10.86,11.52]){
   if(Math.abs(x)<4||Math.hypot(x,z+7.1)<2.5)continue;
   pavers.push([x,.042,z,.899,.02,.62,0,color(masonry)]);
  }
 }
 for(const side of [-1,1]){
  for(let i=0;i<20;i++){
   const z=19-i*1.78;
   trim.push([side*3.93,.071,z,.105,.10,1.62,0,'#d4ab9d']);
   if(i%2===0)glows.push([side*3.96,.135,z,.090,.05,.27,0,color(['#ffd099','#ffa7bc','#b9caff'])]);
  }
 }
 for(let i=0;i<32;i++){
  const a=i*Math.PI/16;
  pavers.push([2.76*Math.cos(a),.058,-7.1+2.76*Math.sin(a),.48,.017,.43,-a,masonry[i%4]]);
 }

 // Flower beds, lanterns and railings frame the walks without crowding the ride gates.
 const planting=[[-4.8,17],[4.8,17],[-4.9,3.4],[4.9,3.4],[-6.5,-8.2],[6.8,-3.2],[-10.3,1.6],[10.3,1.6]];
 for(const [x,z] of planting){
  beds.push([x,.18,z,.94,.36,.58,0,'#684d67']);
  for(let i=0;i<9;i++){
   const px=x+(unit()-.5)*.75,pz=z+(unit()-.5)*.43;
   leaves.push([px,.39+unit()*.11,pz,.115,.15,.079,unit()*7,color(['#49726b','#548476','#617b78'])]);
   if(i%2===0)flowers.push([px,.57+unit()*.10,pz,.082,.095,.082,0,color(['#ffa2ba','#ffcbb3','#bfb0ff','#ffe4a8'])]);
  }
 }
 for(const x of [-22.8,22.8]){
  for(let i=0;i<25;i++){
   const z=22.5-i*1.81;
   fences.push([x,.48,z,.08,.92,.08,0,'#967f96']);
   if(i<24){
    rails.push([x,.67,z-.9,.083,.095,1.80,0,'#85728e']);
    rails.push([x,.35,z-.9,.069,.069,1.80,0,'#645271']);
   }
   if(i%2===0){
    const h=.64+unit()*.34;
    hedges.push([x+(x<0?-.5:.5),h*.64,z,.83,h,.99,unit(),color(['#31545e','#385a67','#4a686f'])]);
   }
   if(i%4===0)lanterns.push([x,.99,z,.134,.182,.134,0,'#ffd498']);
  }
 }

 // Small, distinct stalls give the route more depth when viewed from the cabins.
 const stalls=[[-14.4,-1.1,.76,'#d77999'],[15.8,1.2,-.72,'#8794dc'],[-15.7,-10.8,1.10,'#d4a077'],[16.2,-15.6,-.27,'#78aaa4']];
 for(const [x,z,a,tint] of stalls){
  const transform=(localX,y,localZ,w,h,d,c)=>[x+localX*Math.cos(a)+localZ*Math.sin(a),y,z-localX*Math.sin(a)+localZ*Math.cos(a),w,h,d,a,c];
  ledges.push(transform(0,1.0,0,2.16,2.0,1.40,'#826979'));
  ledges.push(transform(0,1.34,.72,1.70,.80,.065,'#413047'));
  ledges.push(transform(0,.96,.84,2.21,.11,.58,'#dfbfa4'));
  ledges.push(transform(0,2.20,.23,2.33,.21,1.93,tint));
  for(let i=0;i<8;i++){
   const sx=(i-3.5)*.287;
   ledges.push(transform(sx,2.31,.27,.283,.06,1.89,i%2?'#f0d6ba':tint));
   if(i%2===0)lanterns.push(transform(sx,2.12,1.23,.078,.083,.078,'#ffcb98'));
  }
  for(let i=0;i<3;i++){
   const c=color(['#ffc1a3','#d3acfa','#b5f0db']);
   glows.push(transform((i-1)*.38,1.42,.77,.28,.45,.029,c));
  }
 }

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
 instances(scene,tile,standard(0xffffff),trim.concat(fences,rails,beds,ledges));
 instances(scene,foliage,standard(0xffffff,{flatShading:true}),hedges.concat(leaves,flowers));
 instances(scene,tile,new T.MeshBasicMaterial({color:0xffffff}),glows.concat(windows));
 instances(scene,globe,new T.MeshBasicMaterial({color:0xffffff}),lanterns);
 instances(scene,tile,standard(0xffffff),buildings.concat(towers,foundations));

 const rim=(y,outer,inner,height,m)=>{
  const outerMesh=new T.Mesh(new T.CylinderGeometry(outer,outer,height,42,1,true),m);
  const innerMesh=new T.Mesh(new T.CylinderGeometry(inner,inner,height,42,1,true),m);
  const cap=new T.Mesh(new T.RingGeometry(inner,outer,42),m);
  cap.rotation.x=-Math.PI/2;
  outerMesh.position.set(0,y,-7.1);innerMesh.position.copy(outerMesh.position);
  cap.position.set(0,y+height/2,-7.1);scene.add(outerMesh,innerMesh,cap);
 };
 const coping=standard(0xba9bb3,{side:T.DoubleSide});
 rim(.24,2.24,1.95,.47,coping);
 rim(.48,2.29,1.89,.09,standard(0xead0bc,{side:T.DoubleSide}));
 const surface=new T.Mesh(new T.CircleGeometry(1.99,42),standard(0x2a637d,{roughness:.23,metalness:.2,emissive:0x367aad,emissiveIntensity:.22}));
 surface.rotation.x=-Math.PI/2;
 surface.position.set(0,.412,-7.1);scene.add(surface);
 const plinth=new T.Mesh(posts,standard(0xbca5c4));
 plinth.position.set(0,.54,-7.1);plinth.scale.set(.31,.53,.31);scene.add(plinth);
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
   coords[i*3]=Math.cos(a)*r;
   coords[i*3+1]=.43+(.37*(1-u))+1.0*4*u*(1-u);
   coords[i*3+2]=-7.1+Math.sin(a)*r;
  }
  beads.attributes.position.needsUpdate=true;
 };
 update(0);
 return {update,blocks:[[0,-7.1,2.30],...stalls.map(([x,z])=>[x,z,1.35])]};
}
