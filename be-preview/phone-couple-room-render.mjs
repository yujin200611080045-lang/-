import * as T from './park-vendor/three.module.js';
import {roundedSolid,paddedSolid,contactTexture,makeRoomMaterial} from './phone-couple-room-surface.mjs?v=1';
import {roomSlots,roomThemes,avatarStage,centerHeart} from './phone-couple-room-state.mjs?v=7';
import {restoreMochi} from './homestead/mochi-device.mjs?v=8';
import {loadLocalMochi} from './homestead/local-vrm.mjs?v=51';
import {createSharedAvatar} from './homestead/shared-avatar.mjs?v=12';

// A small orthographic stage, not a second island. One static shadow map;
// no terrain, postprocess, vegetation, physics or generated images.
export function mountCoupleRoom(host,{onAvatar=()=>{},onError=()=>{},onPosition=()=>{},canExplore=()=>false,onMemoryMode=()=>{},onMemoryNavigate=()=>{},onMemoryError=()=>{}}={}){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.1,40);
 const target=new T.Vector3(0,.78,0),initial=new T.Spherical().setFromVector3(new T.Vector3(5.2,4.45,5.2).sub(target));
 let yaw=initial.theta,pitch=initial.phi,zoom=1,interacting=false,phase=0,offset=0;
 const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches??false;
 function cameraPose(){
  camera.position.setFromSpherical(new T.Spherical(initial.radius,pitch,yaw)).add(target);
  camera.lookAt(target);camera.updateMatrixWorld(true);
  camera.zoom=zoom;camera.updateProjectionMatrix();
 }
 cameraPose();
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));renderer.setClearColor(0,0);
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.domElement.setAttribute('aria-hidden','true');host.prepend(renderer.domElement);
 // Neutral key + cool fill, without a yellow cast. Real geometry occlusion is
 // baked into a small reusable static shadow map, never a full-screen AO pass.
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
 scene.add(new T.HemisphereLight(0xffffff,0xe7e2ef,1.26));
 // Place the key over the open side so the cutaway walls do not block daylight.
 const sun=new T.DirectionalLight(0xffffff,1.13);sun.position.set(-2.4,8.0,4.2);sun.castShadow=true;
 sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-3.4,right:3.4,top:3.4,bottom:-3.4,near:.2,far:15});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00025;sun.shadow.normalBias=.018;sun.shadow.radius=3.4;
 scene.add(sun);scene.add(sun.target);
 const fill=new T.DirectionalLight(0xf2efff,.36);fill.position.set(-3,3,4);scene.add(fill);
 const floating=new T.Group(),room=new T.Group(),decor=new T.Group();floating.add(room,decor);scene.add(floating);
 const ramp=new T.DataTexture(new Uint8Array([85,112,148,182,211,231,247,255]),8,1,T.RedFormat);
 ramp.minFilter=ramp.magFilter=T.LinearFilter;ramp.needsUpdate=true;
 let theme=roomThemes.neutral,themeKey='neutral',closed=false,frame=0,last=0,dirty=true,visible=true;
 const slots=avatarStage.map(p=>({id:null,local:null,shared:null,token:0,position:new T.Vector3(...p)}));
 let base=null,baseTask=null,queue=Promise.resolve(),memory=null,memoryTask=null,dark=false;
 function clear(group){
  const gs=new Set(),ms=new Set();group.traverse(n=>{if(n.geometry)gs.add(n.geometry);if(n.material)for(const m of [].concat(n.material))ms.add(m)});
  group.clear();gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());
 }
 const softContact=contactTexture();
 function material(color){return makeRoomMaterial(color,ramp)}
 function shape(group,geometry,color,x,y,z,edge=true){
  const mesh=new T.Mesh(geometry,material(color));mesh.position.set(x,y,z);group.add(mesh);mesh.receiveShadow=true;
  // Exclude tiny trim, floor seams and thin cloth from the shadow caster list.
  geometry.computeBoundingBox();const extent=geometry.boundingBox.getSize(new T.Vector3());const isShell=extent.y>1.8&&Math.max(extent.x,extent.z)>2.8;
  mesh.castShadow=!isShell&&extent.x>.065&&extent.y>.085&&extent.z>.065;
  if(edge){const ink=new T.LineSegments(new T.EdgesGeometry(geometry,26),new T.LineBasicMaterial({color:theme.ink,transparent:true,opacity:.64}));mesh.add(ink)}
  return mesh;
 }
 // Thin, material-matched silhouette on larger rounded objects only.
 function softInk(mesh,color,width=.008){
  const inkColor=new T.Color(color).lerp(new T.Color(theme.ink),.60).multiplyScalar(.87);
  const m=new T.MeshBasicMaterial({color:inkColor,side:T.BackSide,transparent:true,opacity:.86,depthWrite:false,toneMapped:false});
  m.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed += normal * '+width.toFixed(4)+';')};
  m.customProgramCacheKey=()=> 'room-soft-ink-'+width;
  const outline=new T.Mesh(mesh.geometry,m);outline.castShadow=false;outline.receiveShadow=false;mesh.add(outline);return mesh;
 }
 function box(group,w,h,d,color,x,y,z,edge=true){return shape(group,new T.BoxGeometry(w,h,d),color,x,y,z,edge)}
 function roundedBox(group,w,h,d,color,x,y,z,r=.045){
  const mesh=shape(group,roundedSolid(w,h,d,r),color,x,y,z,false);
  return h>.075&&w>.12&&d>.075?softInk(mesh,color,.005):mesh;
 }
 function cushion(group,w,h,d,color,x,y,z,power=3.3){
  return softInk(shape(group,paddedSolid(w,h,d,power),color,x,y,z,false),color,.005);
 }
 function contact(group,x,y,z,rx,rz,opacity=.17){
  const m=new T.MeshBasicMaterial({color:theme.contact??'#988BA8',map:softContact,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,toneMapped:false});
  const o=new T.Mesh(new T.PlaneGeometry(rx*2,rz*2),m);
  o.rotation.x=-Math.PI/2;o.position.set(x,y,z);o.renderOrder=2;group.add(o);
 }
 function cylinder(group,r,h,color,x,y,z){return shape(group,new T.CylinderGeometry(r,r,h,24),color,x,y,z,false)}
 function sphere(group,r,color,x,y,z){const mesh=shape(group,new T.SphereGeometry(r,20,14),color,x,y,z,false);return r>=.08?softInk(mesh,color,.006):mesh}
 function heart(group,x,y,z,color,size=.25){
  const s=new T.Shape();s.moveTo(0,-.78);s.bezierCurveTo(-.3,-.45,-1,.02,-1,.48);s.bezierCurveTo(-1,1,-.36,1.18,0,.64);s.bezierCurveTo(.36,1.18,1,1,1,.48);s.bezierCurveTo(1,.02,.3,-.45,0,-.78);
  // Rounded double-sided heart, with smoothly varying normals across both faces.
  const points=s.getSpacedPoints(80);points.pop();
  if(T.ShapeUtils.isClockWise(points))points.reverse();
  const verts=[],ids=[],rings=12,n=points.length,cy=.17;
  for(const side of [1,-1]){
   const offset=verts.length/3;
   for(let j=0;j<=rings;j++){
    const r=Math.max(.0001,j/rings),z=side*.43*Math.sqrt(Math.max(0,1-r*r));
    for(const p of points)verts.push(p.x*r,cy+(p.y-cy)*r,z);
   }
   for(let j=0;j<rings;j++)for(let i=0;i<n;i++){
    const a=offset+j*n+i,b=offset+j*n+(i+1)%n,c=a+n,d=b+n;
    if(side===1)ids.push(a,c,d,a,d,b);else ids.push(a,d,c,a,b,d);
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(ids);geo.computeVertexNormals();
  const mesh=shape(group,geo,color,x,y,z,false);
  mesh.scale.setScalar(size);mesh.rotation.y=Math.PI/4;return softInk(mesh,color,.018);
 }
 function buildRoom(){
  clear(room);clear(decor);
  roundedBox(room,3.18,.19,3.18,theme.trim,0,-.095,0,.045);
  roundedBox(room,3.08,.055,3.08,theme.floor,0,.012,0,.012);
  for(let i=-1.4;i<1.5;i+=.28)box(room,.006,.003,3.04,theme.trim,i,.041,0,false);
  for(let i=0;i<10;i++)for(let j=0;j<3;j++)box(room,.27,.003,.005,theme.trim,-1.26+i*.28,.043,-1.17+j*.99+(i%2)*.42,false);
  box(room,.10,1.94,3.18,theme.wall,-1.54,.97,0);
  box(room,3.18,1.94,.10,theme.wallOther,0,.97,-1.54);
  box(room,.17,.065,3.22,theme.trim,-1.54,1.94,0);
  box(room,3.22,.065,.17,theme.trim,0,1.94,-1.54);
  box(room,.035,.09,3,theme.trim,-1.46,.09,0,false);
  box(room,3,.09,.035,theme.trim,0,.09,-1.46,false);
  // Permanent room shell: a proper recessed window, soft folded curtain,
  // architectural panelling, low furniture and a clear central stage.
  for(let i=0;i<6;i++){
   const z=-1.18+i*.46;
   box(room,.018,.48,.39,theme.petal??theme.wall,-1.478,.37,z,false);
   box(room,.022,.012,.39,theme.trim,-1.461,.61,z,false);
  }
  for(let i=0;i<6;i++){
   const x=-1.18+i*.46;
   box(room,.39,.48,.018,theme.mint,x,.37,-1.478,false);
   box(room,.39,.012,.022,theme.trim,x,.61,-1.461,false);
  }
  box(room,.045,.055,3.02,theme.trim,-1.46,.66,0,false);
  box(room,3.02,.055,.045,theme.trim,0,.66,-1.46,false);
  // Window artwork stays entirely behind the curtain folds.
  box(room,.028,1.09,1.32,theme.trim,-1.475,1.25,.13);
  box(room,.032,.96,1.19,(theme.window??'#D0E1F1'),-1.451,1.25,.13,false);
  box(room,.037,.91,.55,(theme.windowLight??'#F5F6F6'),-1.428,1.25,.43,false);
  box(room,.037,.91,.55,(theme.windowLight??'#E1EBF6'),-1.428,1.25,-.16,false);
  box(room,.043,.96,.027,theme.trim,-1.397,1.25,.13,false);
  box(room,.043,.029,1.19,theme.trim,-1.397,1.25,.13,false);
  roundedBox(room,.18,.055,1.42,theme.floor,-1.39,.69,.13,.012);
  const rail=cylinder(room,.018,1.49,theme.trim,-1.28,1.86,.13);rail.rotation.x=Math.PI/2;
  for(const z of [-.615,.875])sphere(room,.028,theme.accent,-1.28,1.86,z);
  // Single continuous pleated curtain per side; no floating slab or z-fighting.
  for(const center of [-.36,.62]){
   const vertices=[],indices=[],cols=28,rows=12,width=.43;
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows,fold=Math.cos(u*Math.PI*6);
    vertices.push(-1.29+.048*fold+.018*Math.sin(v*Math.PI),1.81-v*(1.12+.025*fold),center+(u-.5)*width*(.90+.10*v));
   }
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=j*(cols+1)+i,b=a+cols+1;indices.push(a,b,a+1,b,b+1,a+1);
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();
   const cloth=shape(room,g,theme.curtain,0,0,0,false);cloth.material.side=T.DoubleSide;
   for(let i=0;i<5;i++)sphere(room,.012,theme.trim,-1.28,1.84,center-.19+i*.095);
  }
  // Rounded cabinet with recessed doors, subtle handles and four small feet.
  roundedBox(room,1.32,.48,.44,theme.cabinet,.61,.35,-1.20,.055);
  roundedBox(room,1.38,.065,.49,theme.floor,.61,.61,-1.20,.021);
  for(const x of [.08,1.14])for(const z of [-1.36,-1.04])cylinder(room,.035,.10,theme.accent,x,.10,z);
  for(let i=0;i<3;i++){
   const x=.18+i*.43;
   roundedBox(room,.409,.385,.062,theme.curtain,x,.35,-.947,.023);
   sphere(room,.028,theme.yellow,x,.43,-.908);
  }
  roundedBox(room,1.05,.06,.28,theme.trim,.81,1.29,-1.32,.014);
  // Frame sits flush against the wall, with a tiny abstract print.
  box(room,.47,.57,.035,theme.trim,-.30,1.43,-1.472);
  box(room,.39,.49,.012,theme.floor,-.30,1.43,-1.449,false);
  const print=sphere(room,.088,theme.accent,-.30,1.47,-1.438);print.scale.set(1,1,.045);
  box(room,.16,.012,.009,theme.trim,-.30,1.30,-1.436,false);
  // Mushroom lamp: base, stem, curved shade and inset underside.
  cylinder(room,.105,.035,theme.trim,.28,.665,-1.16);
  cylinder(room,.022,.19,theme.accent,.28,.775,-1.16);
  const shade=shape(room,new T.SphereGeometry(.17,32,20,0,Math.PI*2,0,Math.PI/2),theme.curtain,.28,.88,-1.16,false);shade.scale.y=.82;softInk(shade,theme.curtain,.005);
  cylinder(room,.158,.018,theme.trim,.28,.875,-1.16);
  // Small sculpted cloud and flower accents, not flat image decals.
  function flower(group,x,y,z,r=.065){
   for(let i=0;i<6;i++){const a=i*Math.PI/3;const p=sphere(group,r,theme.rug,x+Math.cos(a)*r*1.24,y+Math.sin(a)*r*1.24,z);p.scale.z=.42}
   const center=sphere(group,r*.78,theme.yellow,x,y,z+.022);center.scale.z=.52;
  }
  function cloud(group,x,y,z){
   for(const [dx,dy,r] of [[-.13,0,.085],[-.03,.045,.11],[.09,.025,.095],[.16,-.015,.065]]){
    const p=sphere(group,r,theme.rug,x+dx,y+dy,z);p.scale.z=.40;
   }
  }
  cloud(room,-.98,1.55,-1.43);
  // Two tiny suspended stars, softly rounded and neutral enough for daily use.
  for(const [x,y] of [[.48,1.70],[1.13,1.59]]){
   const s=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.048:.092;const px=Math.cos(a)*r,py=Math.sin(a)*r;i?s.lineTo(px,py):s.moveTo(px,py)}s.closePath();
   const star=shape(room,new T.ExtrudeGeometry(s,{depth:.019,bevelEnabled:true,bevelSize:.010,bevelThickness:.008,bevelSegments:3}),theme.blue,x,y,-1.435,false);
   const string=cylinder(room,.004,1.89-y,theme.trim,x,(1.89+y)/2,-1.44);
  }
  flower(room,-.89,1.10,-1.435,.053);
  flower(room,.96,.35,-.912,.035);
  // Tiny rabbit ornament on cabinet, using a rounded sculpted silhouette.
  const rabbit=new T.Group();rabbit.position.set(.91,.65,-1.14);room.add(rabbit);
  const body=sphere(rabbit,.095,theme.rug,0,.10,0);body.scale.set(.9,1.05,.78);
  sphere(rabbit,.092,theme.rug,0,.24,.005);
  for(const x of [-.046,.046]){
   const ear=sphere(rabbit,.045,theme.rug,x,.365,-.003);ear.scale.set(.66,1.9,.58);
   const inner=sphere(rabbit,.028,theme.curtain,x,.365,.019);inner.scale.set(.62,1.8,.25);
   const eye=sphere(rabbit,.010,theme.ink,x*.75,.25,.084);eye.scale.z=.45;
   const foot=sphere(rabbit,.047,theme.rug,x,.045,.061);foot.scale.y=.65;
  }
  sphere(rabbit,.009,theme.accent,0,.225,.092);
  // Mini upholstered reading chair against the left wall, outside both avatar zones.
  const chair=new T.Group();chair.position.set(-1.06,.042,-.42);chair.rotation.y=Math.PI/2;room.add(chair);
  roundedBox(chair,.52,.12,.51,theme.trim,0,.15,0,.045);
  cushion(chair,.49,.16,.45,theme.blue,0,.27,.025,3.6);
  const back=cushion(chair,.54,.49,.21,theme.blue,0,.44,-.215,3.2);back.rotation.x=-.10;
  for(const x of [-.255,.255]){
   cushion(chair,.15,.23,.49,theme.blue,x,.35,.015,3.0);
   for(const z of [-.15,.15])cylinder(chair,.025,.10,theme.trim,x*.78,.055,z);
  }
  const pillow=cushion(chair,.27,.27,.13,theme.rug,.05,.43,-.095,3.1);pillow.rotation.z=-.16;
  const pHeart=heart(chair,.05,.44,-.042,theme.heart,.053);pHeart.rotation.y=0;
  // A little oval pouf and the plant leave the central floor clear.
  const pouf=cushion(room,.38,.21,.34,theme.curtain,-.54,.145,-1.0,2.8);
  contact(room,-1.06,.048,-.42,.37,.36);

  // Small neutral plant and a few books, all clear of the standing area.
  const pot=shape(room,new T.CylinderGeometry(.125,.095,.20,24),theme.floor,-1.14,.15,-1.12,false);
  cylinder(room,.107,.015,theme.accent,-1.14,.257,-1.12);
  for(let i=0;i<5;i++){
   const a=i*2.4,x=-1.14+Math.cos(a)*.11,z=-1.12+Math.sin(a)*.11;
   const leaf=sphere(room,.10,i%2?theme.mint:(theme.plant??'#B4D2C6'),x,.34+(i%3)*.075,z);leaf.scale.set(.48,1.12,.23);leaf.rotation.set(.45, a,.45);
  }
  // Fabric rug with genuinely rounded corners in plan, not a rectangular slab.
  const rugPath=new T.Shape(),rw=2.42,rh=1.72,rr=.22;
  rugPath.moveTo(-rw/2+rr,-rh/2);rugPath.lineTo(rw/2-rr,-rh/2);rugPath.quadraticCurveTo(rw/2,-rh/2,rw/2,-rh/2+rr);
  rugPath.lineTo(rw/2,rh/2-rr);rugPath.quadraticCurveTo(rw/2,rh/2,rw/2-rr,rh/2);
  rugPath.lineTo(-rw/2+rr,rh/2);rugPath.quadraticCurveTo(-rw/2,rh/2,-rw/2,rh/2-rr);
  rugPath.lineTo(-rw/2,-rh/2+rr);rugPath.quadraticCurveTo(-rw/2,-rh/2,-rw/2+rr,-rh/2);
  const rug=shape(room,new T.ExtrudeGeometry(rugPath,{depth:.018,bevelEnabled:true,bevelSize:.012,bevelThickness:.008,bevelSegments:3,curveSegments:8}),theme.rug,.22,.050,.22,false);rug.rotation.x=-Math.PI/2;
  // Fine inset rug stitching avoids texture uploads.
  for(const z of [-.75,.75])for(let i=0;i<17;i++)box(room,.065,.002,.007,theme.cabinet,-.74+i*.12,.081,z+.22,false);
  for(const x of [-1.10,1.10])for(let i=0;i<11;i++)box(room,.007,.002,.065,theme.cabinet,x+.22,.081,-.38+i*.12,false);
  contact(room,.61,.048,-1.10,.70,.29);
  contact(room,-1.14,.048,-1.12,.20,.19);
  contact(room,0,-.20,0,1.55,1.55);
  // Heart is exactly between both actors in world space; orthographic projection preserves that midpoint.
  const love=heart(room,...centerHeart,theme.heart,.24);
  love.name='couple-heart-center';
  // Tiny soft highlight on the inflated heart, not a specular plastic glare.
  // Highlight comes from the curved material itself, avoiding a floating patch.
  // The floating heart uses only its compact, soft contact shadow, not a long sun silhouette.
  love.traverse(n=>{if(n.isMesh)n.castShadow=false});
  contact(room,centerHeart[0],.081,centerHeart[2],.27,.20,.18);
  // Decoration layer owns its resources; seasonal swaps never touch avatars.
  if(theme===roomThemes.spring){
   for(const x of [-.72,.72]){const lantern=sphere(decor,.13,theme.accent,x,1.77,-1.32);lantern.scale.y=1.2;cylinder(decor,.018,.14,theme.accent,x,1.58,-1.32)}
   for(const x of [-.53,.01])box(decor,.10,.46,.03,theme.accent,x,1.39,-1.39,false);
  }else if(theme===roomThemes.birthday){
   for(let i=0;i<5;i++){const b=sphere(decor,.105,i%2?theme.accent:theme.trim,-.65+i*.30,1.72,-1.29);b.scale.y=1.25}
   cylinder(decor,.14,.13,theme.floor,roomSlots.shelf[0]-.12,.74,roomSlots.shelf[2]+.05);
   cylinder(decor,.013,.12,theme.accent,.83,.86,-1.19);
  }else{
   for(let i=0;i<3;i++)box(decor,.07,.22+i*.035,.13, i===1?theme.accent:theme.floor,.55+i*.09,1.45+i*.017,-1.31);
  }
  renderer.shadowMap.needsUpdate=true;dirty=true;
 }
 function setTheme(key){const safe=Object.hasOwn(roomThemes,key)?key:'neutral',next=roomThemes[safe];if(theme!==next){themeKey=safe;theme=next;buildRoom();memory?.setTheme(safe)}}
 function resize(){if(closed)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);const a=w/h,half=Math.max(2.02,2.38/a);camera.left=-half*a;camera.right=half*a;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();dirty=true;positions()}
 function positions(){for(const [i,s] of slots.entries()){
  const p=s.position.clone();p.y+=1.16;floating.localToWorld(p);p.project(camera);onPosition(i,(p.x+1)*50,(1-p.y)*50);
 }}
 function releaseSlot(s){s.shared?.dispose();s.local?.dispose();s.shared=s.local=null;s.id=null}
 async function setAvatar(i,entry){
  const s=slots[i];if(closed||!s)return;
  const key=entry?.id??null,lookKey=entry?JSON.stringify(entry.look):'';
  if(s.id===key&&s.lookKey===lookKey)return;
  const token=++s.token;s.id=key;s.lookKey=lookKey;if(s.local)s.local.group.visible=false;dirty=true;onAvatar(i,false,key?'正在加载形象':'');
  queue=queue.catch(()=>{}).then(async()=>{
   if(closed||token!==s.token)return;
   if(!entry){releaseSlot(s);dirty=true;return}
   if(!baseTask)baseTask=restoreMochi().catch(()=>null);
   base=await baseTask;if(closed||token!==s.token)return;
   if(!base){baseTask=null;onAvatar(i,false,'本机尚未导入新版家园素体');return}
   try{
    if(!s.local){
     const local=await loadLocalMochi(base,{textureBudget:true,cancelled:()=>closed||token!==s.token});
     if(closed||token!==s.token){local.dispose();return}
     s.local=local;local.group.position.copy(s.position);local.group.position.y=.077;local.group.rotation.y=i===0?.95:-.15;local.group.scale.setScalar(1.18);floating.add(local.group);
     s.shared=createSharedAvatar(local,base,()=>{dirty=true});
    }
    s.local.group.visible=false;
    const ok=await s.shared.apply(entry.look);
    if(closed||token!==s.token)return;
    s.local.group.visible=!!ok;onAvatar(i,!!ok,ok?'':'形象资源未准备完成');dirty=true;
   }catch(e){if(!closed&&token===s.token){if(s.local)s.local.group.visible=false;onAvatar(i,false,String(e.message??e));dirty=true}}
  });
 }
 function loop(t){if(closed)return;frame=requestAnimationFrame(loop);if(document.hidden||!visible||t-last<50)return;
  const dt=Math.min(.1,(t-last)/1000||.05);last=t;
  if(memory){memory.render(t);return}
  if(!reducedMotion){phase=(phase+dt*1.12)%(Math.PI*2);const goal=interacting?offset:Math.sin(phase)*.055;offset+=(goal-offset)*Math.min(1,dt*3);floating.position.y=offset;floating.updateMatrixWorld(true);positions();}
  let animated=!reducedMotion;for(const s of slots)if(s.local?.group.visible){s.local.tick(dt,false);animated=true}
  if(dirty||animated){renderer.render(scene,camera);host.dataset.roomYaw=yaw.toFixed(4);host.dataset.roomZoom=zoom.toFixed(4);host.dataset.roomFloat=offset.toFixed(4);host.dataset.renderedPalette=themeKey;host.dataset.roomTriangles=String(renderer.info.render.triangles);host.dataset.roomCalls=String(renderer.info.render.calls);dirty=false}
 }
 function dispose(){if(closed)return;closed=true;memory?.dispose();memory=null;cancelAnimationFrame(frame);resizeObserver.disconnect();observer.disconnect();intersection.disconnect();for(const s of slots){s.token++;releaseSlot(s)}clear(room);clear(decor);ramp.dispose();softContact.dispose();sun.shadow.map?.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();base=baseTask=null}
 const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);
 const observer=new MutationObserver(()=>{if(!host.isConnected)dispose()});observer.observe(document.body,{childList:true,subtree:true});
 const intersection=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting!==false;if(visible)dirty=true});intersection.observe(host);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();onError('3D 暂不可用，可继续选择角色');dispose()});
 buildRoom();resize();frame=requestAnimationFrame(loop);
 function orbitBy(dx,dy){
  if(memory){memory.dragBy(dx,dy);return}
  // Keep the cutaway's open faces toward the viewer. Looking through its
  // opaque rear walls would hide the couple.
  yaw=T.MathUtils.clamp(yaw-dx*.008,.10,Math.PI/2-.10);
  // Invert vertical orbit relative to the previous gesture convention.
  pitch=T.MathUtils.clamp(pitch-dy*.006,.57,1.30);
  cameraPose();positions();dirty=true;
 }
 function zoomBy(factor){if(!Number.isFinite(factor)||factor<=0)return;if(memory){memory.zoomBy(factor);return}if(canExplore()&&zoom*factor<.77){void openMemory();return}zoom=T.MathUtils.clamp(zoom*factor,.75,2.4);cameraPose();positions();dirty=true}
 function resetView(){yaw=initial.theta;pitch=initial.phi;zoom=1;cameraPose();positions();dirty=true}
 function setInteracting(value){interacting=!!value}
 function closeMemory(){
  memory?.dispose();memory=null;onMemoryMode(null);zoom=1;cameraPose();resize();dirty=true;
 }
 function openMemory(preview=false){
  if(closed||(!preview&&!canExplore()))return;
  if(memory){if(!preview)memory.overview();return}
  if(memoryTask)return memoryTask;
  memoryTask=import('./phone-couple-memory-world.mjs?v=12').then(({createMemoryWorld})=>{
   if(closed||!host.isConnected)return;
   memory=createMemoryWorld(renderer,host,{palette:themeKey,dark,preview:preview&&!canExplore(),onMode:onMemoryMode,onNavigate:onMemoryNavigate,onReturn:closeMemory});
   resize();dirty=true;
  }).catch(e=>{console.warn('记忆空间暂不可用',e);memory?.dispose();memory=null;onMemoryError('记忆空间暂不可用，可从原入口继续使用');resize()}).finally(()=>{memoryTask=null});
  return memoryTask;
 }
 function toggleMemory(){if(memory){if(memory.mode==='overview')memory.focus(0);else memory.overview()}else void openMemory()}
 function memoryBack(){if(!memory||memory.mode!=='focus')return false;memory.overview();return true}
 function tapAt(x,y){memory?.tap(x,y)}
 function setTone(value){dark=!!value;memory?.setTone(dark)}
 return {setAvatar,setTheme,orbitBy,zoomBy,resetView,setInteracting,dispose,toggleMemory,memoryBack,tapAt,setTone,openPreview:()=>openMemory(true),openOverview:()=>openMemory(false)};
}
