import * as THREE from '../park-vendor/three.module.js';
import {petAppearance,petBreeds,petStageScale} from './pet-breeds.mjs?v=1';
import {clamp,joinedField,lens,lerp,sculpt,skinAttributes,smooth,sweep} from './pet-surface.mjs?v=1';

const PI=Math.PI;
const vol=(cx,cy,cz,rx,ry,rz,blend,tilt)=>({cx,cy,cz,rx,ry,rz,blend,tilt});
const color=value=>new THREE.Color(value);
const furSurface=()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.91});
function furPaint(kind,profile,coat){
 const base=color(coat.base),cream=color(coat.cream),dark=color(coat.dark);
 const ambient=color('#a08d81'),paw=color('#d9b1a0');
 const [headY,headZ]=profile.head,[hw,hh,hd]=profile.skull;
 return (out,x,y,z,nx,ny,nz)=>{
  const face=smooth(headZ+.12,headZ+.31,z)*smooth(headY-.33,headY-.20,y);
  const dist=Math.abs(x),belly=smooth(.38,.14,y);
  const cheek=face*smooth(hw*.92,hw*.65,dist)*smooth(headY+.035,headY-.08,y);
  const frontChest=smooth(.15,.54,z)*smooth(profile.shoulder+.26,profile.shoulder-.01,y)*smooth(profile.width*.91,profile.width*.49,dist);
  let white=Math.max(cheek*.86,frontChest*.76,belly*.56);
  let markings=0;
  const foot=smooth(.25,.085,y);
  if(profile.pattern==='corgi'||profile.pattern==='urajiro'){
   const blaze=face*smooth(.102,.068,dist+.037*smooth(headY+.06,headY+.24,y))*smooth(headY+.25,headY+.038,y);
   white=Math.max(white,cheek,blaze,frontChest,foot*.96);
   markings=smooth(headY+.13,headY+.27,y)*face*.10;
  }else if(profile.pattern==='tabby'){
   white=Math.max(cheek,frontChest*.75,foot*.32);
   const forehead=face*smooth(headY+.055,headY+.17,y);
   const edges=smooth(hw*.37,hw*.84,dist)*face;
   const chevron=Math.sin(57*x+.33*Math.sin(y*16)+4*(y-headY));
   const side=Math.sin((y-headY)*59+z*21+(x*x)*108);
   const back=Math.sin(z*34+8*dist+3*y)*smooth(.26,.5,y)*smooth(headZ+.04,headZ-.30,z);
   markings=Math.max(forehead*smooth(.22,.82,chevron)*.78,edges*smooth(.40,.93,side)*.76,smooth(.48,.98,back)*.59)*(1-white*.85);
  }else if(profile.pattern==='point'){
   const mask=((x/(hw*.93))**2+((y-headY+.095)/(hh*.91))**2);
   markings=Math.max(face*smooth(1.33,.55,mask),foot*.57);
   white=frontChest*.57;
  }else if(profile.pattern==='tux'){
   white=Math.max(frontChest,cheek*.94,foot,face*smooth(.082,.047,dist)*smooth(headY+.13,headY+.015,y));markings=(1-white)*.36;
  }else if(profile.pattern==='patch'){
   const patch=Math.sin(10*x+9*y+4*z)+Math.sin(15*z-5*x)*.49;
   white=Math.max(frontChest,foot,smooth(.27,.36,patch));markings=smooth(-.31,-.49,patch)*.92;
  }else if(profile.pattern==='saddle'){
   white=Math.max(cheek*.65,foot*.76,belly*.28);
   markings=smooth(.25,.43,y)*smooth(headZ+.12,headZ-.34,z)*.93;
  }else if(profile.pattern==='white'){
   white=Math.max(cheek,frontChest,belly)*.82;
   markings=(1-smooth(-.5,.9,ny))*.11;
  }else{
   white=Math.max(cheek*.37,frontChest*.44,foot*.18);
   markings=smooth(.4,.99,ny)*.09;
  }
  const grit=Math.sin(x*91+y*43+z*59)*Math.sin(z*45-y*56)*.014;
  out.copy(base).lerp(cream,clamp(white)).lerp(dark,clamp(markings));
  out.lerp(ambient,Math.max(0,-ny)*.14).lerp(paw,belly*.035);
  out.multiplyScalar(1+grit+ny*.047);
 };
}
function bodyDefinition(kind,p){
 const cat=kind==='cat',[hy,hz]=p.head,[hx,hh,hd]=p.skull;
 const {width:w,length:l,shoulder,legs}=p;
 const spine=shoulder-.105,front=l*.58,back=-l*.69,lateral=w*.64;
 const neckHeight=lerp(spine,hy,.48);
 const parts=[
  vol(0,spine,-l*.08,w,shoulder*.34,l,.115),
  vol(0,spine-.012,back*.71,w*1.035,shoulder*.345,l*.48,.12,.064),
  vol(0,spine+.011,front*.74,w*.92,shoulder*.38,l*.46,.11,-.06),
  vol(0,neckHeight,lerp(front,hz,.58),w*.79,(hy-spine)*.67+hh*.22,hd*.76,.15,-.38),
  vol(0,hy,hz,hx,hh,hd,.122,-.055),
 ];
 if(cat){
  for(const side of [-1,1]){
   parts.push(vol(side*hx*.57,hy-.101,hz+.122,hx*.54,hh*.67,hd*.66,.102));
   parts.push(vol(side*hx*.238,hy-.112,hz+.237,hx*.27,hh*.274,hd*.31,.052));
  }
  parts.push(vol(0,hy-.177,hz+.144,hx*.58,hh*.31,hd*.66,.084));
 }else{
  const [mx,my,mz]=p.muzzle;
  parts.push(vol(0,hy-.098,hz+hd*.72,mx,my,mz,.117,-.115));
  parts.push(vol(0,hy-.178,hz+hd*.68,mx*.90,my*.66,mz*.96,.086,.03));
  for(const side of [-1,1])parts.push(vol(side*hx*.61,hy-.095,hz+.08,hx*.4,hh*.62,hd*.61,.102));
 }
 if(p.fur>.3){
  for(const side of [-1,1]){
   parts.push(vol(side*w*.49,neckHeight-.045,front+.08,w*.51,(hy-spine)*.52,hd*.59,.092,-.24));
   parts.push(vol(side*hx*.72,hy-.052,hz-.02,hx*.34,hh*.73,hd*.64,.089));
  }
 }
 if(p.fur>=.7){
  for(const side of [-1,1]){
   for(let k=0;k<4;k++){
    const phase=(k+.2)*.64;
    const x=side*hx*(.63+.26*Math.sin(phase));
    const y=hy+hh*(.63-.46*k);
    const z=hz-hd*.11+.035*Math.sin(k*1.8);
    parts.push(vol(x,y,z,hx*.28,hh*.29,hd*.37,.062));
   }
   parts.push(vol(side*w*.56,neckHeight-.105,front+.15,w*.39,shoulder*.29,hd*.54,.086,-.35));
  }
  if(p.fur>.9)for(let i=0;i<5;i++){
   const a=i*2.399;
   parts.push(vol(Math.sin(a)*hx*.55,hy+hh*.85,hz+Math.cos(a)*hd*.57,hx*.30,hh*.24,hd*.33,.061));
  }
 }
 const joints=[];
 for(const end of ['front','back'])for(const side of [-1,1]){
  const fore=end==='front',x=side*lateral,z=fore?front:back;
  const paw=cat?(fore?.078:.098):p.tail==='bob'?.112:.101;
  const legY=Math.min(spine+.065,legs+.126);
  joints.push({x,y:legY,z,fore});
  parts.push(vol(x,legY*.83,z,w*(fore?.32:.43),legY*.48,paw*(fore?1.16:1.6),.085,fore?-.11:.32));
  parts.push(vol(x+side*.016,legY*.40,z+(fore?.015:-.026),paw*.69,legY*.357,paw*.77,.065,fore?.13:-.25));
  parts.push(vol(x+side*.018,.066,z+.052,paw*.94,.064,paw*1.14,.061));
 }
 return {parts,joints,head:{x:0,y:hy-.16,z:hz-.085},tail:{x:0,y:spine+.091,z:-l*.75}};
}
function coatsFor(kind,p,c){
 const paint=furPaint(kind,p,c),def=bodyDefinition(kind,p);
 const field=joinedField(def.parts,p.fur);
 const bounds=[[-.55,-.043,-.805],[.55,1.24,1.27]];
 const far=sculpt(field,bounds,.09,paint);
 function weights(x,y,z){
  const {head,joints}=def;
  const headWeight=smooth(head.y-.15,head.y+.12,y)*smooth(head.z-.23,head.z+.16,z);
  const nearest=joints.reduce((best,j,i)=>Math.hypot(x-j.x,(z-j.z)*.89)<best.d?{id:i,d:Math.hypot(x-j.x,(z-j.z)*.89)}:best,{id:0,d:Infinity});
  const joint=joints[nearest.id];
  const legWeight=(1-headWeight)*smooth(joint.y+.032,joint.y*.37,y)*smooth(.31,.12,nearest.d)*smooth(.035,.12,Math.abs(x));
  return [[0,1-headWeight-legWeight],[1,headWeight],[2+nearest.id,legWeight]];
 }
 skinAttributes(far,weights);
 return {far,field,def,detail(){const geometry=sculpt(field,bounds,.048,paint);skinAttributes(geometry,weights);return geometry}};
}
function front(field,x,y,fallback){
 let previous=1.28;
 for(let z=1.27;z>-.04;z-=.012){
  if(field(x,y,z)<=0){
   for(let i=0;i<6;i++){
    const middle=(z+previous)/2;
    if(field(x,y,middle)<=0)z=middle;else previous=middle;
   }
   return (z+previous)/2;
  }
  previous=z;
 }
 return fallback;
}
function earShape(profile,c,cat){
 const h=profile.earHeight,w=profile.earWidth;
 const floppy=['drop','puff','long'].includes(profile.ear);
 const anchors=floppy?[[0,.025,0],[.059,-h*.21,.028],[.092,-h*.69,.076],[.081,-h,.115]]
  :[[0,-.095,0],[.016,h*.15,-.003],[.044,h*.56,-.017],[.071,h*.88,-.031],[.074,h,-.035]];
 const curve=new THREE.CatmullRomCurve3(anchors.map(p=>new THREE.Vector3(...p)));
 const base=color(c.base),pink=color(cat?'#c48f8b':'#c49983'),dark=color(c.dark),cream=color(c.cream);
 const rings=19,sides=20,positions=[],colors=[],triangles=[],shade=new THREE.Color();
 for(let i=0;i<=rings;i++){
  const t=i/rings,p=curve.getPoint(t);
  const tip=Math.max(.006,floppy?Math.sin(Math.PI*(.22+.78*t))**.63:(.74+.23*smooth(0,.20,t))*(1-t)**(cat?.86:.70));
  for(let k=0;k<sides;k++){
   const a=k*PI*2/sides,x=Math.cos(a),z=Math.sin(a);
   const rim=w*tip;
   const recess=Math.max(0,z)*smooth(.02,.26,t)*smooth(1,.74,t)*(floppy?.006:.018);
   positions.push(p.x+x*rim,p.y,p.z+z*rim*(floppy?.49:.37)-recess);
   shade.copy(base).lerp(dark,smooth(.18,.97,t)*(profile.pattern==='point'?.87:floppy?.31:.21));
   const inner=smooth(.30,.90,z)*smooth(.10,.33,t)*smooth(.97,.67,t);
   shade.lerp(pink,inner*(floppy?.35:.94)).lerp(cream,Math.max(0,z)*.07);
   colors.push(shade.r,shade.g,shade.b);
   if(i){
    const a=(i-1)*sides+k,b=(i-1)*sides+(k+1)%sides,c=i*sides+k,d=i*sides+(k+1)%sides;
    triangles.push(...(floppy?[a,c,b,b,c,d]:[a,b,c,b,d,c]));
   }
  }
 }
 const mesh=new THREE.BufferGeometry();mesh.setIndex(triangles);
 mesh.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 mesh.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));mesh.computeVertexNormals();
 return mesh;
}
function tailShape(profile,c){
 const {tail}=profile,paths={
  cat:[[0,0,0],[0,.025,-.21],[.018,.15,-.43],[.09,.34,-.58],[.237,.50,-.63],[.33,.58,-.60]],
  curved:[[0,0,0],[.015,.043,-.26],[.062,.20,-.49],[.19,.44,-.57],[.29,.62,-.56],[.38,.62,-.49]],
  plume:[[0,0,0],[.06,.10,-.23],[.15,.29,-.41],[.30,.48,-.54],[.46,.59,-.60],[.55,.65,-.56]],
  stub:[[0,0,0],[.065,.037,-.205],[.13,.15,-.364],[.20,.364,-.46],[.29,.48,-.463]],
  bob:[[0,0,0],[.024,.014,-.097],[.061,.071,-.202],[.109,.137,-.235]],
  curl:[[0,0,0],[.025,.16,-.202],[.12,.37,-.22],[.225,.50,-.10],[.35,.468,.027],[.43,.35,.056]],
  whip:[[0,0,0],[.019,.012,-.233],[.09,.075,-.44],[.18,.228,-.59]],
 };
 const base=color(c.base),cream=color(c.cream),dark=color(c.dark);
 const width=tail==='plume'?.145:tail==='curl'?.124:tail==='bob'?.119:tail==='stub'?.095:.078;
 return sweep(paths[tail],t=>{
  const shape=tail==='plume'?.7+.43*Math.sin(t*PI):tail==='bob'?1.04:.89+.12*Math.sin(t*PI);
  return [Math.max(.002,width*shape*(1-t)**.51),.86];
 },(out,t,angle,normal)=>{
  const bands=profile.pattern==='tabby'?smooth(-.43,.73,Math.sin(t*43+1))*.73:profile.pattern==='point'?.68:0;
  out.copy(base).lerp(dark,bands).lerp(cream,smooth(.77,.93,t)*(tail==='bob'?.6:.23)+Math.max(0,-normal.y)*.16);
 },32,16);
}
function drawLine(points,r){
 const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
 return new THREE.TubeGeometry(curve,15,r,5,false);
}
export function createPetAssets(){
 const resources=new Map(),materials=new Map();
 const fur=furSurface(),softFur=furSurface();softFur.side=THREE.DoubleSide;
 const shadeGeometry=new THREE.PlaneGeometry(1,1);
 const shadow=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{},
  vertexShader:'varying vec2 uvv; void main(){uvv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 uvv;void main(){float a=1.0-smoothstep(.06,.49,length(uvv-.5));gl_FragColor=vec4(.20,.15,.10,a*a*.29);}',
 });
 function flat(hex,gloss=false){
  const key=hex+':'+gloss;
  if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color:hex,roughness:gloss?.35:.87,metalness:0}));
  return materials.get(key);
 }
 function recipe(kind,appearance,legacy){
  const look=petAppearance(kind,appearance,legacy);
  const key=kind+'/'+look.breed+'/'+look.coat;
  if(resources.has(key))return resources.get(key);
  const profile=petBreeds[kind][look.breed],coat=profile.coats[look.coat],cat=kind==='cat';
  const {detail,far,field,def}=coatsFor(kind,profile,coat);
  const data={key,look,profile,def,close:null,detail,far,floor:new Map(),face:[],ear:earShape(profile,coat,cat),tail:tailShape(profile,coat)};
  const [hy,hz]=profile.head,[hx,,hd]=profile.skull;
  const add=(type,geo,shade,x,y,z,side=0)=>{
   data.face.push({type,geo,shade,x,y:y-def.head.y,z:z-def.head.z,side});
  };
  const skin=(x,y)=>front(field,x,y,hz+hd*.86);
  const eyeX=hx*(cat?.542:.591),eyeY=hy+(cat?.020:.044),eyeZ=skin(eyeX,eyeY)-.008;
  const eyeW=.070*profile.eyes,eyeH=(cat?.092:.076)*profile.eyes;
  for(const side of [-1,1]){
   const x=side*eyeX;
   add('rim',lens(eyeW*1.12,eyeH*1.12,.020),'#554140',x,eyeY,eyeZ,side);
   add('iris',lens(eyeW*.96,eyeH*.98,.017),coat.iris,x,eyeY,eyeZ+.007,side);
   add('pupil',lens(eyeW*(cat?.40:.72),eyeH*.80,.011),'#342b2b',x-.002,eyeY-.001,eyeZ+.016,side);
   add('glint',lens(eyeW*.29,eyeH*.24,.007),'#fff7e5',x-eyeW*.23,eyeY+eyeH*.41,eyeZ+.028,side);
   add('glint',lens(eyeW*.106,eyeH*.106,.005),'#e6cfad',x+eyeW*.26,eyeY-eyeH*.36,eyeZ+.026,side);
   if(!cat){
    const by=eyeY+eyeH*1.40,frontZ=skin(x,by)+.002;
    add('brow',drawLine([[-.038,-.008,0],[0,.002,.017],[.031,-.005,.001]],.009),coat.dark,x,by,frontZ,side);
   }
  }
  const noseY=hy-(cat?.095:.105),noseZ=skin(0,noseY);
  const noseWidth=cat?.062:Math.min(.104,profile.muzzle[0]*.44);
  const noseField=joinedField([vol(0,.013,0,noseWidth,.032,.044,.024),vol(0,-.010,.002,noseWidth*.64,.032,.034,.021)]);
  add('nose',sculpt(noseField,[[-.13,-.06,-.07],[.13,.07,.06]],.012,out=>out.set(coat.nose)),coat.nose,0,noseY,noseZ+.012);
  const mouthY=noseY-(cat?.081:.093);
  const smile=cat?[[0,.055],[.023,.001],[.044,-.005],[.080,.011]]:[[0,.027],[.041,.006],[.093,.002],[.146,.037]];
  for(const side of [-1,1]){
   const points=smile.map(([x,y])=>[side*x,y,skin(side*x,mouthY+y)-noseZ+.007]);
   add('mouth',drawLine(points,cat?.0065:.0078),'#684842',0,mouthY,noseZ);
   if(cat)for(let i=0;i<3;i++){
    const x=.127+i*.024,y=mouthY+.053-i*.034,z=skin(side*x,y);
    const whisker=[[0,0,0],[side*.061,.008,.011],[side*(.144+i*.014),.027-i*.022,-.037],[side*(.205+i*.021),.049-i*.041,-.070]];
    add('whisker',drawLine(whisker,.0031-i*.00034),'#e9d5b4',side*x,y,z+.012);
    add('freckle',lens(.009,.008,.003),'#9c755c',side*x,y,z+.010,side);
   }
  }
  if(!cat)add('tongue',lens(.058,.077,.043),'#ca8f85',0,mouthY-.021,skin(0,mouthY-.04)+.014);
  resources.set(key,data);
  return data;
 }
 function dispose(){
  for(const data of resources.values()){
   data.close?.dispose();data.far.dispose();data.ear.dispose();data.tail.dispose();
   for(const {geo} of data.face)geo.dispose();
  }
  for(const surface of materials.values())surface.dispose();
  fur.dispose();softFur.dispose();shadeGeometry.dispose();shadow.dispose();
  resources.clear();materials.clear();
 }
 return {recipe,fur,softFur,flat,shadeGeometry,shadow,dispose};
}

export function createPetModel(assets,{kind,appearance,color:oldColor=0,birth=0,id='preview'}){
 const recipe=assets.recipe(kind,appearance,oldColor),{profile,def}=recipe,cat=kind==='cat';
 const root=new THREE.Group(),upright=new THREE.Group(),parts=[];
 root.add(upright);
 const spine=new THREE.Bone(),head=new THREE.Bone();
 head.position.set(def.head.x,def.head.y,def.head.z);
 spine.add(head);
 const legs=def.joints.map(joint=>{
  const bone=new THREE.Bone();bone.position.set(joint.x,joint.y,joint.z);spine.add(bone);return bone;
 });
 const body=new THREE.SkinnedMesh(recipe.far,assets.fur);
 body.frustumCulled=false;
 body.add(spine);upright.add(body);
 root.updateMatrixWorld(true);body.bind(new THREE.Skeleton([spine,head,...legs]));
 const eyes=new Map(),ears=[],detail=[];
 let tongue;
 function valid(mesh,isDetail=false){
  mesh.userData.animal=id;mesh.receiveShadow=true;
  parts.push(mesh);if(isDetail)detail.push(mesh);
 }
 valid(body);
 for(const face of recipe.face){
  const mesh=new THREE.Mesh(face.geo,face.type==='nose'?assets.softFur:assets.flat(face.shade,['iris','pupil','glint'].includes(face.type)));
  // Lenses are separate from the skin so their shine stays soft and their pupils can blink.
  if(['rim','iris','pupil','glint'].includes(face.type)){
   let eye=eyes.get(face.side);
   if(!eye){
    eye=new THREE.Group();eye.position.set(face.x,face.y,face.z);eye.rotation.y=face.side*.37;
    eyes.set(face.side,eye);head.add(eye);
   }
   mesh.position.set(face.x-eye.position.x,face.y-eye.position.y,face.z-eye.position.z);eye.add(mesh);
  }else{
   mesh.position.set(face.x,face.y,face.z);
   if(face.side)mesh.rotation.y=face.side*.22;
   head.add(mesh);
  }
  if(face.type==='tongue'){tongue=mesh;tongue.visible=false}
  valid(mesh,['glint','whisker','freckle','mouth','tongue','brow'].includes(face.type));
 }
 for(const side of [-1,1]){
  const pivot=new THREE.Group(),ear=new THREE.Mesh(recipe.ear,assets.softFur);
  const floppy=['drop','puff','long'].includes(profile.ear);
  pivot.position.set(side*profile.skull[0]*(floppy?.79:.59),profile.skull[1]*(floppy?.51:.72)+.16,
   profile.head[1]-def.head.z-.052);
  ear.scale.x=side;pivot.add(ear);head.add(pivot);
  ears.push(pivot);valid(ear);
 }
 const tail=new THREE.Group(),tailMesh=new THREE.Mesh(recipe.tail,assets.softFur);
 tail.position.set(def.tail.x,def.tail.y,def.tail.z);tail.add(tailMesh);upright.add(tail);valid(tailMesh);
 const shade=new THREE.Mesh(assets.shadeGeometry,assets.shadow);
 shade.rotation.x=-PI/2;shade.position.y=.016;shade.scale.set(profile.width*3,profile.length*2.65,1);root.add(shade);
 let sit=0,lie=0,sleep=0,yPlay=0,stretch=0,groom=0,run=0,pitch=0,roll=0,lod=true,nearFace=true;
 function setDistance(distance){
  const low=distance>22,close=distance<13;
  if(low!==lod){lod=low;body.geometry=low?recipe.far:(recipe.close??=recipe.detail())}
  if(close!==nearFace){
   nearFace=close;for(const mesh of detail)mesh.visible=close;
  }
 }
 const toe=new THREE.Vector3();
 function stanceProbes(){
  const geometry=body.geometry;
  if(recipe.floor.has(geometry))return recipe.floor.get(geometry);
  const positions=geometry.attributes.position;
  const groups=Array.from({length:4},()=>[]);
  for(let i=0;i<positions.count;i++){
   const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
   if(y>Math.max(profile.shoulder*.83,profile.head[0]-.205))continue;
   groups[(z<0?2:0)+(x<0?0:1)].push({i,x,y,z});
  }
  const samples=[];
  const directions=[[-.62,-.88],[-.62,0],[-.62,.88],[0,-.92],[0,0],[0,.92],[.62,-.88],[.62,0],[.62,.88],[0,-1.58],[0,1.58]];
  for(const [paw,group] of groups.entries()){
   const unique=new Set();
   for(const [dx,dz] of directions){
    let best=Infinity,index=-1;
    for(const v of group){
     const score=v.y+v.x*dx+v.z*dz;
     if(score<best){best=score;index=v.i}
    }
    if(index>=0)unique.add(index);
   }
   const banks=new Map();
   for(const v of group){
    if(v.y>.14)continue;
    const key=Math.floor(v.x/.060)+':'+Math.floor(v.z/.065);
    if(v.y<(banks.get(key)?.y??Infinity))banks.set(key,v);
   }
   for(const v of banks.values())unique.add(v.i);
   for(const index of unique)samples.push({index,paw});
  }
  recipe.floor.set(geometry,samples);
  return samples;
 }
 function groundFeet(soles){
  upright.position.y=0;
  root.updateMatrixWorld(true);
  let lift=0;
  for(const {index,paw} of stanceProbes()){
   body.getVertexPosition(index,toe).applyMatrix4(upright.matrix);
   lift=Math.max(lift,soles[paw]-toe.y+.008);
  }
  upright.position.y=Math.min(.28,lift);
 }
 function animate({time=0,dt=.04,phase=0,speed=0,state='idle',sampleFoot=null,poseNow=Date.now(),greeting=0}={}){
  const blend=1-Math.exp(-Math.max(0,dt)*10),toward=(old,value)=>lerp(old,value,blend);
  const targetSit=state==='sit'?1:0,targetSleep=state==='sleep'?1:0;
  sit=toward(sit,targetSit);
  sleep=toward(sleep,targetSleep);
  lie=toward(lie,state==='lie'||state==='sleep'||state==='sun'?1:0);
  stretch=toward(stretch,cat&&state==='stretch'?1:0);
  groom=toward(groom,cat&&state==='groom'?1:0);
  run=toward(run,clamp(speed/.93));
  yPlay=toward(yPlay,cat?0:Math.max(0,Math.sin(clamp(greeting)*PI))*.12);
  const size=profile.size*petStageScale(birth,poseNow);
  root.scale.setScalar(size);
  const soles=sampleFoot?def.joints.map(p=>sampleFoot(p.x*size,p.z*size)/size):[0,0,0,0];
  const wantedPitch=clamp((soles[2]+soles[3]-soles[0]-soles[1])/(profile.length*4),-.27,.27);
  const wantedRoll=clamp((soles[1]+soles[3]-soles[0]-soles[2])/(profile.width*4),-.23,.23);
  pitch=toward(pitch,wantedPitch);roll=toward(roll,wantedRoll);
  upright.rotation.x=pitch;upright.rotation.z=roll+sleep*(cat?.13:.05);
  const breath=Math.sin(time*2.5+profile.width*5)*.010;
  const lowering=profile.shoulder*(lie*.29+sit*.19);
  spine.position.y=breath+run*Math.sin(phase*2)*.012-lowering+yPlay;
  spine.rotation.x=-(sit*.24)+(stretch*.15);
  spine.scale.y=1+breath*.53;
  head.rotation.x=.035*Math.sin(time*1.8)+run*.035+lie*.17+stretch*.09+groom*.65;
  head.rotation.y=.05*Math.sin(time*1.2)+groom*.31+sleep*.37;
  head.rotation.z=Math.sin(time*(cat?.88:1.41))*(cat?.055:.105)*(1-run)+sleep*.19;
  tail.rotation.y=Math.sin(time*(cat?1.9:3.6)+phase*.26)*(cat?.24:.43+run*.25)*(1-sleep*.72)+sleep*(cat?.88:.23);
  tail.rotation.x=(cat?.08:-.035)*Math.sin(time*2.1)+sleep*.44+lie*.12;
  tail.rotation.z=sleep*.40+Math.sin(time*1.8)*.04;
  tail.position.y=def.tail.y-lowering*.86+yPlay;
  ears.forEach((ear,i)=>{
   ear.rotation.y=Math.sin(time*1.15+i*2)*.09*(1+groom*.3);
   ear.rotation.x=run*Math.sin(phase+i)*.07;
   ear.rotation.z=(i?1:-1)*(lie*.16+run*Math.sin(phase)*.057);
  });
  legs.forEach((leg,i)=>{
   const joint=def.joints[i],offset=i===0||i===3?0:PI;
   const oscillation=Math.sin(phase+offset),lift=Math.max(0,Math.cos(phase+offset));
   const ground=soles[i]-(joint.x*roll-joint.z*pitch);
   const rotate=oscillation*(cat?.42:.48)*run;
   leg.rotation.x=rotate+(joint.fore?-.26:1.07)*sit+(joint.fore?-.90:.99)*lie;
   leg.rotation.z=(i%2?1:-1)*(lie*.29+sit*.085);
   leg.position.z=joint.z+(joint.fore?1:-1)*stretch*.106+lie*(joint.fore?.09:-.06);
   const stance=joint.y*(1-Math.cos(rotate));
   leg.position.y=joint.y+ground+lift*.11*run-stance*.40-breath*(1-run)-yPlay*.26
    +sit*(joint.fore?.11:-.041)+lie*.079+(i===1?groom*.13:0);
   if(i===1)leg.rotation.x-=groom*.71;
  });
  const blink=(time+profile.skull[0]*5)%4.13;
  const shutter=smooth(.063,0,Math.abs(blink-3.84));
  const open=clamp(1-.90*shutter-sleep*.94-groom*.20,.063,1);
  for(const eye of eyes.values())eye.scale.y=open;
  if(tongue)tongue.visible=nearFace&&sleep<.3&&(run>.55||greeting>.06);
  groundFeet(soles);
 }
 function dispose(){
  root.removeFromParent();body.skeleton.dispose();
 }
 animate();
 return {root,parts,animate,setDistance,dispose,profile};
}
