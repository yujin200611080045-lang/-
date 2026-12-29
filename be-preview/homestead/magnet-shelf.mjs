import {magnets} from './island-rewards.mjs?v=1';
import {enamel,badgeArt} from './enamel.mjs?v=1';

function outline(T,path){
 const commands=path.match(/[MLCQZ]|-?[\d.]+/g);
 const s=new T.Shape();
 let op,i=0;
 const x=()=>(Number(commands[i++])-60)/55,y=()=>(60-Number(commands[i++]))/55;
 while(i<commands.length){
  if(/^[MLCQZ]$/.test(commands[i]))op=commands[i++];
  switch(op){
   case 'M':s.moveTo(x(),y());op='L';break;
   case 'L':s.lineTo(x(),y());break;
   case 'Q':s.quadraticCurveTo(x(),y(),x(),y());break;
   case 'C':s.bezierCurveTo(x(),y(),x(),y(),x(),y());break;
   case 'Z':s.closePath();op=null;break;
   default:throw Error('轮廓无效');
  }
 }
 return s;
}
function faceMaterial(T,layers){
 if(typeof document==='undefined')return new T.MeshStandardMaterial({color:layers[0].color});
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d');
 ctx.scale(512/120,512/120);ctx.lineJoin=ctx.lineCap='round';
 ctx.fillStyle=layers[0].color;ctx.fillRect(0,0,120,120);
 for(const l of layers){
  const p=new Path2D(l.path);
  if(l.color){ctx.fillStyle=l.color;ctx.fill(p)}
  if(l.width){ctx.strokeStyle=l.stroke;ctx.lineWidth=l.width;ctx.stroke(p)}
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 return new T.MeshStandardMaterial({map,roughness:.39,metalness:.035,bumpMap:map,bumpScale:.009});
}
export function buildMagnet(T,kind){
 const layers=enamel(kind),shape=outline(T,layers[0].path),group=new T.Group();
 const metal=(color,metalness=.35)=>new T.MeshStandardMaterial({color,metalness,roughness:.43});
 function add(geo,material,z){
  const m=new T.Mesh(geo,material);m.position.z=z;group.add(m);return m;
 }
 function slab(z,depth,size,color){
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelSegments:4,curveSegments:16,bevelThickness:.014,bevelSize:size});
  return add(geo,metal(color),z);
 }
 slab(-.085,.095,.048,0xb9a68d);
 slab(.012,.036,.045,0xfff9ec);
 slab(.051,.023,.009,0x423f38);
 const geo=new T.ShapeGeometry(shape,24),pos=geo.attributes.position,uv=geo.attributes.uv;
 for(let i=0;i<pos.count;i++)uv.setXY(i,(60+pos.getX(i)*55)/120,(60+pos.getY(i)*55)/120);
 add(geo,faceMaterial(T,layers),.089);
 for(const [radius,z,color] of [[.365,-.115,0x837e75],[.318,-.155,0x353535]]){
  const m=add(new T.CylinderGeometry(radius,radius,.05,48),metal(color),z);m.rotation.x=Math.PI/2;
 }
 return group;
}
export async function showShelf(parent,gold){
 if(document.getElementById('bePinAlbum'))return;
 const d=document.createElement('dialog');d.id='bePinAlbum';d.setAttribute('aria-label','冰箱贴收藏');
 const entries=Object.entries(magnets),has=k=>!!gold?.magnets?.[k];
 d.innerHTML=`<style>
 #bePinAlbum{inset:0;margin:auto;padding:max(env(safe-area-inset-top),12px) 20px max(env(safe-area-inset-bottom),18px);box-sizing:border-box;width:min(100%,520px);height:100dvh;max-width:100%;max-height:100%;border:none;background:#fff;color:#242424;font:14px/1.5 system-ui;overflow:auto;overscroll-behavior:contain}
 #bePinAlbum *{box-sizing:border-box}
 #bePinAlbum button{font:inherit;background:none;color:inherit;border:none;padding:0;appearance:none}
 #bePinAlbum .pinHead{display:flex;align-items:center;justify-content:space-between;height:54px}
 #bePinAlbum .pinHead button{width:44px;height:44px;text-align:left;display:grid;align-items:center}
 #bePinAlbum .pinHead b{font-size:16px;font-weight:600}
 #bePinAlbum .pinHead span{min-width:44px;text-align:right;font-size:12px;color:#646464;font-variant-numeric:tabular-nums}
 #bePinAlbum .pinLead{color:#777;font-size:12px;margin:8px 0 18px}
 #bePinAlbum .pinGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:19px 12px}
 #bePinAlbum .pinGrid button{display:grid;gap:4px;text-align:left}
 #bePinAlbum .pinPic{aspect-ratio:1.18;display:grid;place-items:center;position:relative;border-radius:18px;background:#f5f5f3;margin-bottom:4px}
 #bePinAlbum .pinPic svg{width:68%;height:auto;filter:drop-shadow(0 4px 3px #34281a20);transform:rotate(-6deg)}
 #bePinAlbum .pinGrid button:nth-child(even) svg{transform:rotate(6deg)}
 #bePinAlbum .pinGrid button[data-locked] svg{opacity:.78;filter:saturate(.62) drop-shadow(0 3px 2px #34281a18)}
 #bePinAlbum .pinPic i{position:absolute;top:10px;left:12px;color:#777;font:italic 12px Georgia}
 #bePinAlbum .pinPic em{position:absolute;bottom:7px;right:10px;font:10px system-ui;color:#626262}
 #bePinAlbum small{font-size:11px;color:#777}
 #bePinAlbum .pinDetail{text-align:center;padding:12px 0}
 #bePinAlbum .pinStage{width:100%;aspect-ratio:1;display:grid;place-items:center;background:#f6f6f4;border-radius:24px}
 #bePinAlbum .pinStage canvas,#bePinAlbum .pinStage svg{width:90%;height:auto;aspect-ratio:1;touch-action:none;filter:drop-shadow(0 12px 9px #392d1924)}
 #bePinAlbum .pinDetail strong{display:block;font-size:20px;margin:24px 0 6px}
 #bePinAlbum .pinDetail p{margin:8px 0 16px}
 #bePinAlbum .pinRail{display:flex;justify-content:center;margin-top:26px;gap:4px}
 #bePinAlbum .pinRail button{width:12%;padding:2px 0;border-bottom:2px solid transparent}
 #bePinAlbum .pinRail button[aria-current=true]{border-color:#222}
 #bePinAlbum .pinRail svg{width:100%;display:block}
 </style><div class="pinHead"><button aria-label="返回"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 4l-8 8 8 8"/></svg></button><b>冰箱贴收藏</b><span></span></div><div class="pinContent"></div>`;
 const content=d.querySelector('.pinContent'),counter=d.querySelector('.pinHead span');
 let detail=false,token=0,T,renderer,scene,camera,model,scroll=0;
 function release(){
  if(!model)return;
  scene.remove(model);
  model.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});
  model=null;
 }
 function destroy(){
  token++;release();
  if(renderer){renderer.dispose();renderer.forceContextLoss();renderer=null}
 }
 function grid(){
  detail=false;destroy();
  counter.textContent=entries.filter(([k])=>has(k)).length+' / '+entries.length;
  content.innerHTML='<div class="pinLead">完成成就得 10 金币，首次收藏再得 5 金币。</div><div class="pinGrid"></div>';
  for(const [i,[k,[name,task,kind]]] of entries.entries()){
   const btn=document.createElement('button');
   btn.toggleAttribute('data-locked',!has(k));
   btn.innerHTML='<div class="pinPic"><i>0'+(i+1)+'</i>'+badgeArt(kind)+'<em>'+(has(k)?'已收藏':'未解锁')+'</em></div><b>'+name+'</b><small>'+task+'</small>';
   btn.onclick=()=>{scroll=d.scrollTop;show(i)};content.lastChild.append(btn);
  }
  d.scrollTop=scroll;
 }
 async function show(i){
  const current=++token;detail=true;release();
  const [k,[name,task,kind]]=entries[i];
  counter.textContent='0'+(i+1)+' / 08';
  content.innerHTML='<div class="pinDetail"><div class="pinStage">'+badgeArt(kind)+'</div><strong>'+name+'</strong><small></small><p>'+task+'</p><small class="pinRotate">拖动查看正反面</small><div class="pinRail"></div></div>';
  content.querySelector('small').textContent=has(k)?new Date(gold.magnets[k]).toLocaleDateString('zh-CN')+' 收藏':'未解锁 · 预览';
  entries.forEach(([,row],j)=>{
   const btn=document.createElement('button');btn.setAttribute('aria-label',row[0]);btn.setAttribute('aria-current',String(j===i));
   btn.innerHTML=badgeArt(row[2]);btn.onclick=()=>show(j);content.querySelector('.pinRail').append(btn);
  });
  d.scrollTop=0;
  try{
   T??=await import('../park-vendor/three.module.js');
   if(!d.open||token!==current)return;
   if(!renderer){
    renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.setSize(720,720,false);
    scene=new T.Scene();camera=new T.OrthographicCamera(-1.19,1.19,1.19,-1.19,.1,10);camera.position.z=4;
    const sun=new T.DirectionalLight(0xfffafa,1.85);sun.position.set(-3,4,6);
    scene.add(sun,new T.HemisphereLight(0xffffff,0xe4d7c6,1.85));
   }
   model=buildMagnet(T,kind);scene.add(model);model.rotation.set(-.12,-.2,.06);
   const canvas=renderer.domElement,draw=()=>renderer.render(scene,camera);let x,y;
   canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);x=e.clientX;y=e.clientY};
   canvas.onpointermove=e=>{
    if(!model||!canvas.hasPointerCapture(e.pointerId))return;
    model.rotation.y+=(e.clientX-x)*.018;model.rotation.x+=(e.clientY-y)*.018;x=e.clientX;y=e.clientY;draw();
   };
   draw();content.querySelector('.pinStage').replaceChildren(canvas);
  }catch{if(token===current){content.querySelector('.pinRotate').textContent='当前设备仅展示正面图案';destroy()}}
 }
 d.querySelector('button').onclick=()=>detail?grid():d.close();
 d.oncancel=e=>{if(detail){e.preventDefault();grid()}};
 const close=()=>d.close();parent.addEventListener('close',close,{once:true});
 d.onclose=()=>{parent.removeEventListener('close',close);destroy();d.remove()};
 document.body.append(d);d.showModal();grid();
}
