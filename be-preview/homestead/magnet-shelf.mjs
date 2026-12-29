import {magnets} from './island-rewards.mjs?v=1';

// Enamel pieces are built in local coordinates on a magnetic backing.
export function buildMagnet(T,kind){
 const root=new T.Group(),ink=0x373232,cream=0xfff5dc,red=0xe56655,mint=0x67a992,blue=0x5882ac,amber=0xf2b567;
 function piece(geo,c,x,y,z,rot=0){
  const obj=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,roughness:.34,metalness:.06}));
  obj.position.set(x,y,z);obj.rotation.z=rot;root.add(obj);return obj;
 }
 function ball(x,y,w,h,c,z=.15,depth=.16){
  const m=piece(new T.SphereGeometry(1,24,16),c,x,y,z);m.scale.set(w,h,depth);return m;
 }
 function block(x,y,w,h,c,z=.12,r=0){return piece(new T.BoxGeometry(w,h,.15),c,x,y,z,r)}
 function face(y,z=.38){
  for(const i of [-1,1]){
   ball(.16*i,y,.043,.058,ink,z,.038);
   ball(.16*i-.012,y+.02,.013,.014,0xffffff,z+.035,.01);
   ball(.31*i,y-.1,.06,.032,0xf2a08d,z-.04,.02);
  }
 }
 const disc=piece(new T.CylinderGeometry(.39,.39,.13,32),0x474546,0,0,-.12);
 disc.rotation.x=Math.PI/2;
 if(kind==='book'){
  for(const i of [-1,1]){
   block(i*.41,0,.83,1.13,mint,.02,i*.12);
   block(i*.39,.05,.73,.98,cream,.16,i*.12);
   for(let j=0;j<4;j++)block(i*.39,.32-j*.14,.45,.018,0x947c61,.247,i*.12);
  }
  block(.22,-.28,.1,.62,red,.27);
 }else if(kind==='board'){
  block(0,0,1.42,1.42,0xd7af81);
  for(let i=-2;i<=2;i++){
   block(i*.28,0,.015,1.14,ink,.13);block(0,i*.28,1.14,.015,ink,.13);
   ball(i*.28,i*.28,.124,.124,ink,.23,.08);
   if(i<2)ball(i*.28,(i+1)*.28,.124,.124,cream,.23,.08);
  }
 }else if(kind==='fish'){
  for(const i of [-1,1])ball(-.68,i*.16,.18,.31,blue).rotation.z=i*.55;
  ball(.09,0,.63,.46,0x81c7ce,.08,.28);
  ball(.42,.07,.095,.11,ink,.3,.05);ball(.4,.1,.025,.03,cream,.35,.01);
  ball(-.15,-.09,.22,.13,blue,.35,.08);ball(.76,.37,.08,.08,0xa6d9ec);
 }else if(kind==='house'){
  block(0,-.1,1.14,1.03,cream);block(.4,.52,.19,.46,ink,.04);
  for(const i of [-1,1])block(i*.35,.5,.96,.19,red,.26,-i*.55);
  block(-.19,-.31,.35,.61,mint,.25);block(.28,-.02,.3,.32,blue,.26);
  ball(-.09,-.31,.03,.03,amber,.34);
 }else if(kind==='tree'){
  block(0,-.45,.2,.75,0x85553f);
  for(let i=0;i<3;i++)piece(new T.ConeGeometry(.68-i*.13,.86,10),[0x367260,0x559878,mint][i],0,-.04+i*.32,.16+i*.03).scale.z=.45;
  for(const [x,y] of [[-.31,-.2],[.19,.17],[-.09,.5]])ball(x,y,.08,.08,red,.47,.065);
 }else if(kind==='berry'){
  ball(0,0,.62,.7,red,.06,.31);
  for(let i=-2;i<=2;i++)ball(i*.16,.62,.1,.24,mint,.31,.08).rotation.z=-i*.6;
  for(const y of [-.42,-.2,.02,.24])for(let i=-1;i<=1;i++)ball(i*.27+(y===-.2?.06:0),y,.028,.055,cream,.38,.02);
 }else if(kind==='owl'){
  ball(0,0,.66,.75,0xa57d62,.08,.29);
  for(const i of [-1,1]){
   ball(i*.42,.55,.18,.32,0xa57d62).rotation.z=-i*.48;
   ball(i*.25,.16,.28,.28,cream,.36,.09);
   ball(i*.25,.16,.105,.13,ink,.45,.05);
   ball(i*.25,-.68,.14,.08,amber);
  }
  piece(new T.ConeGeometry(.11,.21,5),amber,0,-.08,.5,Math.PI);
 }else{
  for(let i=0;i<10;i++)ball(.55*Math.cos(i*.628),.52*Math.sin(i*.628),.25,.25,cream,.09,.23);
  for(const i of [-1,1])ball(i*.53,.1,.2,.13,0x91695a,.26);
  ball(0,0,.48,.49,0xd8b090,.2,.19);face(.02,.4);
  for(let i=-1;i<=1;i++)ball(i*.24,.39,.22,.2,cream,.36);
 }
 return root;
}
export async function showShelf(parent,gold){
 const d=document.createElement('dialog');
 d.style.cssText='width:min(360px,90vw);max-height:84dvh;margin:auto;border:0;border-radius:22px;padding:20px;background:#faf9f6;color:#272727;box-sizing:border-box;text-align:center;font:14px/1.6 system-ui';
 d.innerHTML='<button style="float:right;border:0;background:none;color:inherit;font-size:20px" aria-label="关闭">×</button><b>冰箱贴收藏</b><div style="height:200px;display:grid;place-items:center"></div><strong></strong><p></p><section style="display:grid;grid-template-columns:1fr 1fr;gap:6px"></section><small>每项成就 +10 金币，首次获得冰箱贴再 +5</small>';
 const box=d.querySelector('div'),list=d.querySelector('section');
 let T,renderer,camera,scene,model,id=Object.keys(magnets).find(k=>gold?.magnets?.[k])||'study';
 const dispose=()=>{if(model){scene.remove(model);model.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});model=null}};
 const draw=()=>renderer.render(scene,camera);
 function select(k){
  id=k;dispose();
  const [name,task,kind]=magnets[k],unlocked=!!gold?.magnets?.[k];
  d.querySelector('strong').textContent=name+(unlocked?' · 已收藏':' · 预览');
  d.querySelector('p').textContent=task;
  for(const btn of list.children)btn.style.borderColor=btn.value===k?'#555':'transparent';
  if(!renderer)return;
  model=buildMagnet(T,kind);scene.add(model);
  model.rotation.set(-.16,-.26,.06);draw();
 }
 for(const [k,[name]] of Object.entries(magnets)){
  const btn=document.createElement('button');btn.value=k;btn.textContent=(gold?.magnets?.[k]?'✓ ':'')+name;
  btn.style.cssText='font:inherit;border:1px solid transparent;border-radius:10px;padding:8px;background:white;color:inherit';
  btn.onclick=()=>select(k);list.append(btn);
 }
 const close=()=>d.close();
 d.querySelector('button').onclick=close;parent.addEventListener('close',close,{once:true});
 d.onclose=()=>{parent.removeEventListener('close',close);dispose();renderer?.dispose();renderer?.forceContextLoss();d.remove()};
 document.body.append(d);d.showModal();select(id);
 try{
  T=await import('../park-vendor/three.module.js');
  if(!d.open)return;
  renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.setSize(400,400,false);
  const canvas=renderer.domElement;canvas.style.cssText='width:200px;height:200px;touch-action:none';box.append(canvas);
  scene=new T.Scene();camera=new T.OrthographicCamera(-1.25,1.25,1.25,-1.25,.1,12);camera.position.z=5;
  const sun=new T.DirectionalLight(0xfffaf0,2.3);sun.position.set(-3,5,5);
  scene.add(sun,new T.HemisphereLight(0xffffff,0xccd8ed,1.8));
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{if(model&&canvas.hasPointerCapture(e.pointerId)){model.rotation.y+=e.movementX*.018;model.rotation.x+=e.movementY*.018;draw()}};
  select(id);
 }catch{renderer?.dispose();renderer=null;box.textContent='此设备暂时无法显示立体模型，收藏仍保留'}
}
