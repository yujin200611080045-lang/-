import * as T from './park-vendor/three.module.js';
import {roomSlots,roomThemes} from './phone-couple-room-state.mjs';
import {restoreMochi} from './homestead/mochi-device.mjs?v=8';
import {loadLocalMochi} from './homestead/local-vrm.mjs?v=51';
import {createSharedAvatar} from './homestead/shared-avatar.mjs?v=12';

// A small orthographic stage, not a second island. No terrain, shadow map,
// postprocess, vegetation, physics or generated images.
export function mountCoupleRoom(host,{onAvatar=()=>{},onError=()=>{},onPosition=()=>{},loadPreviewAvatar}={}){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-2,2,2,-2,.1,40);
 camera.position.set(4.8,3.5,4.8);camera.lookAt(0,.9,0);
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));renderer.setClearColor(0,0);
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.domElement.setAttribute('aria-hidden','true');host.prepend(renderer.domElement);
 scene.add(new T.HemisphereLight(0xffffff,0xc2bdbd,2.15));
 const sun=new T.DirectionalLight(0xffffff,1.5);sun.position.set(2,5,3);scene.add(sun);
 const room=new T.Group(),decor=new T.Group();scene.add(room,decor);
 const ramp=new T.DataTexture(new Uint8Array([150,205,243,255]),4,1,T.RedFormat);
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
  if(edge){const ink=new T.LineSegments(new T.EdgesGeometry(geometry,26),new T.LineBasicMaterial({color:theme.ink,transparent:true,opacity:.43}));mesh.add(ink)}
  return mesh;
 }
 function box(group,w,h,d,color,x,y,z,edge=true){return shape(group,new T.BoxGeometry(w,h,d),color,x,y,z,edge)}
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
  box(room,.12,2.26,3.18,theme.wall,-1.54,1.13,0);
  box(room,3.18,2.26,.12,theme.wall,0,1.13,-1.54);
  box(room,.17,.065,3.22,theme.trim,-1.54,2.26,0);
  box(room,3.22,.065,.17,theme.trim,0,2.26,-1.54);
  box(room,.035,.09,3,theme.trim,-1.46,.09,0,false);
  box(room,3,.09,.035,theme.trim,0,.09,-1.46,false);
  // Recessed-looking window with a simple rail and alternating curtain folds.
  box(room,.04,1.04,1.24,theme.trim,-1.463,1.42,.03);
  box(room,.045,.93,1.12,'#f7f7f6',-1.436,1.42,.03,false);
  box(room,.05,.92,.025,theme.trim,-1.407,1.42,.03,false);
  box(room,.05,.025,1.12,theme.trim,-1.407,1.42,.03,false);
  for(let i=0;i<5;i++)box(room,.07,.99,.12,i%2?'#e0dfde':'#f3f2f1',-1.375,1.43,-.50+i*.105,false);
  box(room,.09,.035,1.3,theme.accent,-1.36,1.99,.03,false);
  // Neutral low cabinet, shelf, frame and replaceable rug.
  box(room,1.40,.57,.44,theme.trim,.37,.32,-1.20);
  box(room,1.45,.07,.49,theme.floor,.37,.64,-1.20);
  for(let i=0;i<3;i++)box(room,.43,.43,.035,theme.wall,-.09+i*.46,.32,-.958);
  box(room,1.04,.055,.25,theme.trim,.78,1.31,-1.32);
  box(room,.45,.59,.045,theme.trim,-.27,1.61,-1.455);
  box(room,.37,.51,.048,theme.floor,-.27,1.61,-1.423,false);
  box(room,.18,.026,.18,theme.trim,.1,.69,-1.16,false);
  cylinder(room,.024,.17,theme.accent,.1,.79,-1.16);
  const shade=sphere(room,.17,theme.floor,.1,.92,-1.16);shade.scale.y=.65;
  box(room,2.08,.018,1.33,theme.wall,.10,.057,.42,false);
  heart(room,roomSlots.floor[0]+.10,.36,roomSlots.floor[2]+.15,theme.floor,.19);
  // Decoration layer owns its resources; seasonal swaps never touch avatars.
  if(theme===roomThemes.spring){
   for(const x of [-.72,.72]){const lantern=sphere(decor,.13,theme.accent,x,1.99,-1.32);lantern.scale.y=1.2;cylinder(decor,.018,.14,theme.accent,x,1.80,-1.32)}
   for(const x of [-.53,.01])box(decor,.10,.46,.03,theme.accent,x,1.61,-1.39,false);
  }else if(theme===roomThemes.birthday){
   for(let i=0;i<5;i++){const b=sphere(decor,.105,i%2?theme.accent:theme.trim,-.65+i*.30,1.92,-1.29);b.scale.y=1.25}
   cylinder(decor,.14,.13,theme.floor,roomSlots.shelf[0]-.12,.74,roomSlots.shelf[2]+.05);
   cylinder(decor,.013,.12,theme.accent,.83,.86,-1.19);
  }else{
   for(let i=0;i<3;i++)box(decor,.07,.22+i*.035,.13, i===1?theme.accent:theme.floor,.55+i*.09,1.45+i*.017,-1.31);
  }
  dirty=true;
 }
 function setTheme(key){const next=roomThemes[key]??roomThemes.neutral;if(theme!==next){theme=next;buildRoom()}}
 function resize(){if(closed)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
  renderer.setSize(w,h,false);const a=w/h,half=Math.max(2.42,2.63/a);camera.left=-half*a;camera.right=half*a;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();dirty=true;positions()}
 function positions(){for(const [i,s] of slots.entries()){
  const p=s.position.clone();p.y+=1.02;p.project(camera);onPosition(i,(p.x+1)*50,(1-p.y)*50);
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
   // Standalone review only: inject a public demo avatar, never the user's private local assets.
   if(loadPreviewAvatar){
    releaseSlot(s);s.id=key;s.lookKey=lookKey;
    try{const local=await loadPreviewAvatar(entry,i);if(closed||token!==s.token){local.dispose();return} s.local=local;local.group.position.copy(s.position);local.group.rotation.y=i===0?.55:.12;scene.add(local.group);onAvatar(i,true,'');dirty=true;}catch(e){if(!closed&&token===s.token)onAvatar(i,false,String(e.message??e))}return;
   }
   if(!baseTask)baseTask=restoreMochi().catch(()=>null);
   base=await baseTask;if(closed||token!==s.token)return;
   if(!base){onAvatar(i,false,'本机尚未导入家园素体');return}
   try{
    if(!s.local){
     const local=await loadLocalMochi(base,{textureBudget:true,cancelled:()=>closed||token!==s.token});
     if(closed||token!==s.token){local.dispose();return}
     s.local=local;local.group.position.copy(s.position);local.group.rotation.y=i===0?.55:.12;scene.add(local.group);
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
