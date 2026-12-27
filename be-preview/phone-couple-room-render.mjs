import * as T from './park-vendor/three.module.js';
import {roomSlots,roomThemes} from './phone-couple-room-state.mjs';
import {restoreMochi} from './homestead/mochi-device.mjs?v=8';
import {loadLocalMochi} from './homestead/local-vrm.mjs?v=51';
import {createSharedAvatar} from './homestead/shared-avatar.mjs?v=12';

// A small orthographic stage, not a second island. No terrain, shadow map,
// postprocess, vegetation, physics or generated images.
export function mountCoupleRoom(host,{onAvatar=()=>{},onError=()=>{},onPosition=()=>{}}={}){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.1,40);
 camera.position.set(5.2,3.8,5.2);camera.lookAt(0,.80,0);camera.updateMatrixWorld(true);
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));renderer.setClearColor(0,0);
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.domElement.setAttribute('aria-hidden','true');host.prepend(renderer.domElement);
 scene.add(new T.HemisphereLight(0xffffff,0xd4cfcc,1.50));
 const sun=new T.DirectionalLight(0xfffaf6,1.05);sun.position.set(2,5,3);scene.add(sun);
 const room=new T.Group(),decor=new T.Group();scene.add(room,decor);
 const ramp=new T.DataTexture(new Uint8Array([155,198,231,255]),4,1,T.RedFormat);
 ramp.minFilter=ramp.magFilter=T.NearestFilter;ramp.needsUpdate=true;
 let theme=roomThemes.neutral,closed=false,frame=0,last=0,dirty=true,visible=true;
 const slots=[{id:null,local:null,shared:null,token:0,position:new T.Vector3(-.62,.055,.55)},{id:null,local:null,shared:null,token:0,position:new T.Vector3(.60,.055,-.05)}];
 let base=null,baseTask=null,queue=Promise.resolve();
 function clear(group){
  const gs=new Set(),ms=new Set();group.traverse(n=>{if(n.geometry)gs.add(n.geometry);if(n.material)for(const m of [].concat(n.material))ms.add(m)});
  group.clear();gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());
 }
 function material(color){return new T.MeshToonMaterial({color,gradientMap:ramp})}
 function shape(group,geometry,color,x,y,z,edge=true){
  const mesh=new T.Mesh(geometry,material(color));mesh.position.set(x,y,z);group.add(mesh);
  if(edge){const ink=new T.LineSegments(new T.EdgesGeometry(geometry,26),new T.LineBasicMaterial({color:theme.ink,transparent:true,opacity:.36}));mesh.add(ink)}
  return mesh;
 }
 function box(group,w,h,d,color,x,y,z,edge=true){return shape(group,new T.BoxGeometry(w,h,d),color,x,y,z,edge)}
 function roundedBox(group,w,h,d,color,x,y,z,r=.045){
  const b=Math.min(r,w/4,h/4,d/4),a=w/2-b,k=h/2-b;
  const path=new T.Shape();path.moveTo(-a,-k);path.lineTo(a,-k);path.lineTo(a,k);path.lineTo(-a,k);path.closePath();
  const g=new T.ExtrudeGeometry(path,{depth:d-2*b,steps:1,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:3,curveSegments:3});
  g.translate(0,0,-(d-2*b)/2);
  return shape(group,g,color,x,y,z,false);
 }
 function contact(group,x,y,z,rx,rz){
  for(let i=0;i<5;i++){
   const g=new T.CircleGeometry(1,32),m=new T.MeshBasicMaterial({color:0x77716e,transparent:true,opacity:.035,depthWrite:false});
   const o=new T.Mesh(g,m);o.rotation.x=-Math.PI/2;o.scale.set(rx*(1-i*.12),rz*(1-i*.12),1);o.position.set(x,y+i*.0004,z);group.add(o);
  }
 }
 function cylinder(group,r,h,color,x,y,z){return shape(group,new T.CylinderGeometry(r,r,h,24),color,x,y,z,false)}
 function sphere(group,r,color,x,y,z){return shape(group,new T.SphereGeometry(r,18,12),color,x,y,z,false)}
 function heart(group,x,y,z,color,size=.25){
  const s=new T.Shape();s.moveTo(0,-.78);s.bezierCurveTo(-.3,-.45,-1,.02,-1,.48);s.bezierCurveTo(-1,1,-.36,1.18,0,.64);s.bezierCurveTo(.36,1.18,1,1,1,.48);s.bezierCurveTo(1,.02,.3,-.45,0,-.78);
  const mesh=shape(group,new T.ExtrudeGeometry(s,{depth:.23,bevelEnabled:true,bevelThickness:.10,bevelSize:.10,bevelSegments:2,steps:1,curveSegments:12}),color,x,y,z,false);
  mesh.scale.setScalar(size);mesh.rotation.y=Math.PI/4;return mesh;
 }
 function buildRoom(){
  clear(room);clear(decor);
  box(room,3.18,.15,3.18,theme.trim,0,-.075,0);
  box(room,3.08,.055,3.08,theme.floor,0,.012,0,false);
  for(let i=-1.4;i<1.5;i+=.28)box(room,.009,.003,3.04,theme.trim,i,.041,0,false);
  for(let i=0;i<10;i++)for(let j=0;j<3;j++)box(room,.27,.003,.008,theme.trim,-1.26+i*.28,.043,-1.17+j*.99+(i%2)*.42,false);
  box(room,.10,1.94,3.18,theme.wall,-1.54,.97,0);
  box(room,3.18,1.94,.10,theme.wall,0,.97,-1.54);
  box(room,.17,.065,3.22,theme.trim,-1.54,1.94,0);
  box(room,3.22,.065,.17,theme.trim,0,1.94,-1.54);
  box(room,.035,.09,3,theme.trim,-1.46,.09,0,false);
  box(room,3,.09,.035,theme.trim,0,.09,-1.46,false);
  // Recessed-looking window with a simple rail and alternating curtain folds.
  box(room,.04,1.04,1.24,theme.trim,-1.463,1.23,.03);
  box(room,.045,.93,1.12,'#f7f7f6',-1.246,1.23,.03,false);
  box(room,.05,.92,.025,theme.trim,-1.407,1.23,.03,false);
  box(room,.05,.025,1.12,theme.trim,-1.407,1.23,.03,false);
  for(let i=0;i<5;i++)box(room,.07,.99,.12,i%2?'#e0dfde':'#f3f2f1',-1.375,1.24,-.50+i*.105,false);
  box(room,.09,.035,1.3,theme.accent,-1.36,1.77,.03,false);
  // Neutral low cabinet, shelf, frame and replaceable rug.
  roundedBox(room,1.40,.57,.44,theme.trim,.37,.32,-1.20);
  roundedBox(room,1.45,.07,.49,theme.floor,.37,.64,-1.20,.018);
  for(let i=0;i<3;i++)roundedBox(room,.43,.43,.035,theme.wall,-.09+i*.46,.32,-.958,.009);
  box(room,1.04,.055,.25,theme.trim,.78,1.31,-1.32);
  box(room,.45,.59,.045,theme.trim,-.27,1.39,-1.455);
  box(room,.37,.51,.048,theme.floor,-.27,1.39,-1.233,false);
  box(room,.18,.026,.18,theme.trim,.1,.69,-1.16,false);
  cylinder(room,.024,.17,theme.accent,.1,.79,-1.16);
  const shade=sphere(room,.17,theme.floor,.1,.92,-1.16);shade.scale.y=.65;
  roundedBox(room,2.25,.026,1.46,theme.wall,.10,.058,.42,.006);
  for(const s of slots)contact(room,s.position.x,.073,s.position.z,.29,.20);
  contact(room,0,-.20,0,1.55,1.55);
  heart(room,roomSlots.floor[0]+.10,.36,roomSlots.floor[2]+.15,theme.floor,.19);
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
  dirty=true;
 }
 function setTheme(key){const next=roomThemes[key]??roomThemes.neutral;if(theme!==next){theme=next;buildRoom()}}
 function resize(){if(closed)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);const a=w/h,half=Math.max(2.02,2.38/a);camera.left=-half*a;camera.right=half*a;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();dirty=true;positions()}
 function positions(){for(const [i,s] of slots.entries()){
  const p=s.position.clone();p.y+=1.16;p.project(camera);onPosition(i,(p.x+1)*50,(1-p.y)*50);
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
     s.local=local;local.group.position.copy(s.position);local.group.position.y=.077;local.group.rotation.y=i===0?.95:-.15;local.group.scale.setScalar(1.18);scene.add(local.group);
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
  let animated=false;for(const s of slots)if(s.local?.group.visible){s.local.tick(dt,false);animated=true}
  if(dirty||animated){renderer.render(scene,camera);dirty=false}
 }
 function dispose(){if(closed)return;closed=true;cancelAnimationFrame(frame);resizeObserver.disconnect();observer.disconnect();intersection.disconnect();for(const s of slots){s.token++;releaseSlot(s)}clear(room);clear(decor);ramp.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();base=baseTask=null}
 const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);
 const observer=new MutationObserver(()=>{if(!host.isConnected)dispose()});observer.observe(document.body,{childList:true,subtree:true});
 const intersection=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting!==false;if(visible)dirty=true});intersection.observe(host);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();onError('3D 暂不可用，可继续选择角色');dispose()});
 buildRoom();resize();frame=requestAnimationFrame(loop);
 return {setAvatar,setTheme,dispose};
}
