import * as T from './park-vendor/three.module.js';
import {GLTFLoader} from './park-vendor/GLTFLoader.js';

const el=id=>document.getElementById(id);
const status=text=>{el('status').textContent=text;};
const regionTitles={front:'前额',crown:'头顶',back:'后脑'};
const viewAngles={front:[0,0], side:[Math.PI/2,0], back:[Math.PI,0],top:[0,Math.PI/2-.001],three:[.59,.10]};
const fields=[
  ['x','横向位置',-.08,.08,.001],['y','纵向位置',-.10,.10,.001],['z','前后位置',-.10,.10,.001],
  ['rx','绕 X 轴',-30,30,1],['ry','绕 Y 轴',-30,30,1],['rz','绕 Z 轴',-30,30,1],
  ['length','长度',-1,1,.01],['curvature','曲率',-1,1,.01],
];
const sheets=new Map(), states=new Map(), inputs=new Map();
let settingsKey='standalone', identityReady=parent===window, selected, region='all', view='three';
let renderer, observer, model, continuous, rotating=false, disposed=false, storageOK=true, loadGeneration=0;
let skin, scene, camera, angle=.59, elevation=.10, live3d=false;
let dbPromise;
const defaults=()=>({visible:true,x:0,y:0,z:0,rx:0,ry:0,rz:0,length:0,curvature:0,png:null});
const defaultSkin='#f9e1d7';
const media='./hair-qingyu/';
const db=()=>dbPromise??=new Promise((resolve,reject)=>{
  const request=indexedDB.open('be-hair-studio',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('looks');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
});
async function read(key){
  const store=(await db()).transaction('looks').objectStore('looks');
  return new Promise((resolve,reject)=>{
    const q=store.get(key);
    q.onsuccess=()=>resolve(q.result||{});
    q.onerror=()=>reject(q.error);
  });
}
async function write(id){
  if(!identityReady||!storageOK)return;
  const key=settingsKey, values=Object.fromEntries(states);
  try{
    const tx=(await db()).transaction('looks','readwrite');
    tx.objectStore('looks').put(values,key);
    await new Promise((resolve,reject)=>{
      tx.oncomplete=resolve;
      tx.onabort=()=>reject(tx.error);
      tx.onerror=()=>reject(tx.error);
    });
  }catch{
    storageOK=false;
    status('浏览器未能保存发片，当前预览仍可使用。');
  }
}
window.addEventListener('message',async event=>{
  if(event.origin!==location.origin||event.source!==parent||event.data?.type!=='be-look-init')return;
  const {kind,id,name,skin:color}=event.data;
  el('owner').textContent=(kind==='card'?'角色 · ':'面具 · ')+String(name??'');
  settingsKey=JSON.stringify([kind,id??name]);
  identityReady=true;
  skin=/^#[\da-f]{6}$/i.test(color??'')?color:defaultSkin;
  recolor();
  if(model)await loadLook();
});
if(parent!==window)parent.postMessage({type:'be-look-ready'},location.origin);

function mark(selector,attribute,value){
 for(const button of document.querySelectorAll(selector))
   button.setAttribute('aria-pressed',String(button.dataset[attribute]===value));
}
function staticView(key){
 el('still').src=media+key+'.webp';
 el('still').alt='青羽发片'+({front:'正面',side:'侧面',back:'背面',top:'俯视',three:'斜前'}[key]);
 mark('[data-view]','view',key);
}
for(const item of document.querySelectorAll('[data-view]')){
 item.onclick=()=>{
   view=item.dataset.view;
   staticView(view);
   [angle,elevation]=viewAngles[view];
   stopOrbit();
   draw();
 };
}
for(const item of document.querySelectorAll('[data-region]')){
 item.onclick=()=>{
   region=item.dataset.region;
   mark('[data-region]','region',region);
   renderPicker();
   applyVisibility();
   draw();
 };
}
function stopOrbit(){
 rotating=false;
 cancelAnimationFrame(continuous);
 el('orbit').setAttribute('aria-pressed','false');
 const video=el('turntable');
 if(!video.hidden){video.pause();video.hidden=true;el('still').hidden=live3d;}
}
el('orbit').onclick=async()=>{
 if(rotating){stopOrbit();return;}
 rotating=true;
 mark('[data-view]','view','');
 el('orbit').setAttribute('aria-pressed','true');
 if(!live3d){
   const video=el('turntable');
   if(!video.hasAttribute('src'))video.src=media+'turntable.mp4';
   video.hidden=false;el('still').hidden=true;
   try{await video.play();}catch{stopOrbit();status('旋转视频暂时无法播放，可切换固定视角。');}
   return;
 }
 let last;
 function turn(now){
   if(!rotating||disposed)return;
   angle+=last?Math.min(.04,(now-last)/1000)*.68:0;
   if(elevation>1.3)elevation=.13;
   draw();last=now;continuous=requestAnimationFrame(turn);
 }
 continuous=requestAnimationFrame(turn);
};

function recolor(){
 model?.traverse(o=>{if(o.isMesh&&!o.userData.card_id)o.material.color.set(skin??defaultSkin);});
 draw();
}
function loadToon(mat,isHair){
 mat.toneMapped=false;
 mat.transparent=false;
 mat.depthWrite=true;
 mat.side=isHair?T.DoubleSide:T.FrontSide;
 if(isHair)mat.alphaTest=.47;
 mat.customProgramCacheKey=()=>isHair?'qingyu-hair-1':'qingyu-skin-1';
 mat.onBeforeCompile=prog=>{
   const shallow=new T.Color('#edcdcc');
   const deep=new T.Color('#d8afba');
   const ref=new T.Color(defaultSkin);
   prog.uniforms.qLight={value:new T.Vector3(-.39,.68,.93).normalize()};
   prog.uniforms.qShallow={value:isHair?new T.Vector3(.84,.88,.91):new T.Vector3(shallow.r/ref.r,shallow.g/ref.g,shallow.b/ref.b)};
   prog.uniforms.qDeep={value:isHair?new T.Vector3(.69,.75,.79):new T.Vector3(deep.r/ref.r,deep.g/ref.g,deep.b/ref.b)};
   prog.fragmentShader='uniform vec3 qLight,qShallow,qDeep;\n'+prog.fragmentShader.replace('#include <opaque_fragment>',`
     float qDot=dot(normal,normalize(mat3(viewMatrix)*qLight));
     outgoingLight=diffuseColor.rgb*(qDot < -.40 ? qDeep : (qDot < .20 ? qShallow : vec3(1.0)));
     #include <opaque_fragment>`);
 };
 mat.needsUpdate=true;
}
function draw(){
 if(!renderer||!camera||!scene||disposed)return;
 const r=5.6, c=Math.cos(elevation);
 camera.position.set(r*c*Math.sin(angle),1.54+r*Math.sin(elevation),r*c*Math.cos(angle));
 camera.lookAt(0,1.54,0);
 renderer.render(scene,camera);
}
function morph(o,key,value){
 const i=o.morphTargetDictionary?.[key];
 if(i!==undefined)o.morphTargetInfluences[i]=value;
}
function apply(o){
 const state=states.get(o.userData.card_id);
 o.position.copy(o.userData.restPosition).add(new T.Vector3(state.x,state.y,state.z));
 o.rotation.set(...['rx','ry','rz'].map((key,i)=>o.userData.restRotation[i]+T.MathUtils.degToRad(state[key])));
 morph(o,'Length',state.length);morph(o,'Curvature',state.curvature);
}
function applyVisibility(){
 for(const [id,o] of sheets)
   o.visible=states.get(id).visible&&(region==='all'||o.userData.region===region);
}
function renderPicker(){
 const subset=[...sheets.values()].filter(o=>region==='all'||region==='none'||o.userData.region===region);
 const select=el('card');
 select.replaceChildren(...subset.map(o=>new Option(o.name,o.userData.card_id)));
 if(!subset.some(o=>o.userData.card_id===selected))selected=subset[0]?.userData.card_id;
 select.value=selected??'';
 syncControls();
}
function syncControls(){
 if(!states.has(selected))return;
 const state=states.get(selected);
 el('visible').checked=state.visible;
 for(const [key,{input,value}] of inputs){
   input.value=state[key];value.textContent=key.startsWith('r')?state[key]+'°':state[key].toFixed(2);
 }
}
for(const [key,title,min,max,step] of fields){
 const label=document.createElement('label'), input=document.createElement('input'), value=document.createElement('output');
 label.append(title,input,value);input.type='range';input.min=min;input.max=max;input.step=step;
 el('controls').append(label);
 inputs.set(key,{input,value});
 input.oninput=()=>{
   const obj=sheets.get(selected);if(!obj)return;
   states.get(selected)[key]=Number(input.value);
   syncControls();apply(obj);draw();
 };
 input.onchange=()=>write(selected);
}
el('card').onchange=()=>{selected=el('card').value;syncControls();};
el('visible').onchange=()=>{
 const state=states.get(selected);if(!state)return;
 state.visible=el('visible').checked;applyVisibility();draw();write(selected);
};
el('reset').onclick=()=>{
 const o=sheets.get(selected);if(!o)return;
 const {png,visible}=states.get(selected);
 states.set(selected,{...defaults(),png,visible});
 syncControls();apply(o);draw();write(selected);
};
async function textureFor(o,png){
 const revision=(o.userData.textureRevision??0)+1;
 o.userData.textureRevision=revision;
 let replacement=o.userData.originalMap;
 if(png){
  const uri=URL.createObjectURL(png);
  try{
   const image=new Image();
   image.src=uri;
   await image.decode();
   if(image.naturalWidth<1||image.naturalHeight<1||Math.max(image.naturalWidth,image.naturalHeight)>4096)
     throw Error('请选择边长不超过 4096 px 的透明 PNG。');
   replacement=new T.Texture(image);
   replacement.colorSpace=T.SRGBColorSpace;
   replacement.flipY=false;
   replacement.needsUpdate=true;
  } finally {URL.revokeObjectURL(uri);}
 }
 if(disposed||revision!==o.userData.textureRevision){
   if(replacement!==o.userData.originalMap)replacement.dispose();
   return false;
 }
 if(o.material.map&&o.material.map!==o.userData.originalMap)o.material.map.dispose();
 o.material.map=replacement;
 o.material.needsUpdate=true;
 draw();return true;
}
el('import').onclick=()=>el('png').click();
el('png').onchange=async event=>{
 const id=selected, o=sheets.get(id), input=event.currentTarget, file=input.files[0];
 input.value='';
 if(!o||!file)return;
 try{
   const sig=new Uint8Array(await file.slice(0,8).arrayBuffer());
   if(sig.join()!=='137,80,78,71,13,10,26,10')throw Error('请选择 PNG 文件。');
   if(await textureFor(o,file)){states.get(id).png=file;status('已替换这片的 PNG。');await write(id);}
 }catch(e){status(e.message||'读取 PNG 失败。');}
};
el('original').onclick=async()=>{
 const id=selected,o=sheets.get(id);if(!o)return;
 await textureFor(o,null);
 states.get(id).png=null;await write(id);
};
async function loadLook(){
 const tag=++loadGeneration,key=settingsKey;
 try{
   const prefs=await read(key);
   if(tag!==loadGeneration)return;
   const pending=[];
   for(const [id,o] of sheets){
     states.set(id,{...defaults(),...prefs[id]});
     apply(o);pending.push(textureFor(o,prefs[id]?.png??null).catch(()=>{}));
   }
   syncControls();applyVisibility();draw();
   await Promise.all(pending);
 }catch{storageOK=false;status('当前浏览器无法读取已保存发片。');}
}
async function init(){
 renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.toneMapping=T.NoToneMapping;
 scene=new T.Scene();
 scene.add(new T.AmbientLight(0xffffff,1));
 camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
 ({scene:model}=await new GLTFLoader().loadAsync(media+'qingyu.glb'));
 if(disposed)return;
 model.traverse(o=>{
   if(!o.isMesh)return;
   o.material=o.material.clone();
   const isHair=Boolean(o.userData.card_id);
   loadToon(o.material,isHair);
   if(isHair){
     o.userData.restRotation=o.rotation.toArray();
     o.userData.restPosition=o.position.clone();
     o.userData.originalMap=o.material.map;
     sheets.set(o.userData.card_id,o);
     states.set(o.userData.card_id,defaults());
   }
 });
 if(!sheets.size)throw Error('发片模型无法读取。');
 scene.add(model);
 recolor();
 const st=el('stage'), canvas=renderer.domElement;
 canvas.setAttribute('aria-label','拖动旋转模型');
 canvas.tabIndex=0;st.append(canvas);
 live3d=true;stopOrbit();el('still').hidden=true;
 let drag;
 canvas.onpointerdown=e=>{
   if(!e.isPrimary)return;
   stopOrbit();drag={x:e.clientX,y:e.clientY,id:e.pointerId};
   canvas.setPointerCapture(e.pointerId);
 };
 canvas.onpointermove=e=>{
   if(drag?.id!==e.pointerId)return;
   angle-=(e.clientX-drag.x)*.012;
   elevation=T.MathUtils.clamp(elevation+(e.clientY-drag.y)*.009,-1.10,1.55);
   drag.x=e.clientX;drag.y=e.clientY;mark('[data-view]','view','');draw();
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;};
 canvas.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
   e.preventDefault();stopOrbit();
   if(e.key==='ArrowLeft')angle-=.16;if(e.key==='ArrowRight')angle+=.16;
   if(e.key==='ArrowUp')elevation=Math.min(1.55,elevation+.12);if(e.key==='ArrowDown')elevation=Math.max(-1.10,elevation-.12);
   draw();
 };
 function resize(){
   const {width,height}=st.getBoundingClientRect();
   if(!width||!height)return;
   const y=Math.max(1.69,.99*height/width);
   camera.top=y;camera.bottom=-y;camera.left=-y*width/height;camera.right=-camera.left;
   camera.updateProjectionMatrix();
   renderer.setPixelRatio(Math.min(1.55,devicePixelRatio));
   renderer.setSize(width,height,false);draw();
 }
 observer=new ResizeObserver(resize);observer.observe(st);resize();
 canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault();live3d=false;stopOrbit();canvas.hidden=true;el('still').hidden=false;
   el('editor').hidden=true;el('orbit').disabled=false;
   status('3D 预览已暂停，可切换固定视角。');
 },{once:true});
 el('editor').hidden=false;el('orbit').disabled=false;
 renderPicker();status('拖动模型可旋转。编辑按当前人物分别保存。');
 if(identityReady)await loadLook();
}
window.addEventListener('pagehide',()=>{
 disposed=true;stopOrbit();observer?.disconnect();
 const textures=new Set(), geometries=new Set(), materials=new Set();
 scene?.traverse(o=>{
   if(!o.isMesh)return;
   geometries.add(o.geometry);materials.add(o.material);
   if(o.material.map)textures.add(o.material.map);
   if(o.userData.originalMap)textures.add(o.userData.originalMap);
 });
 textures.forEach(o=>o.dispose());geometries.forEach(o=>o.dispose());materials.forEach(o=>o.dispose());
 renderer?.dispose();
},{once:true});
staticView('three');
init().catch(error=>{
 console.warn(error);
 el('orbit').disabled=false;
 status('实时 3D 编辑当前不可用，可查看固定视角和 360° 旋转。');
});
