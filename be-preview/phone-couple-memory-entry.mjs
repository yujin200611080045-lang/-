import * as T from './park-vendor/three.module.js';
import {createMemoryWorld} from './phone-couple-memory-world.mjs?v=16';
import {roomPaletteOptions,isDailyPalette} from './phone-couple-room-state.mjs?v=7';

// Production memory entry: no legacy room scene, avatar meshes, or dashboard cards.
export function mountMemoryEntry(root,{settingsHost,navigate,flowerCount,mountFurniture,initialRoute,initialRoom,onError=()=>{},initialPalette,appearance={},toneOf=()=>''}={}){
 if(!root.isConnected)return;
 const page=root.closest('.beCouplePage');
 root.dataset.roomEmbedded='true';root.dataset.memoryOpen='true';root.dataset.memoryDirect='true';
 if(page)page.dataset.memoryOpen='true';
 root.innerHTML='<div class="roomStage" aria-label="三维记忆空间总览"></div><div class="beFurnitureTools" hidden></div><div class="beMemoryLoading" role="status">正在打开空间…</div><div class="beMemoryControls" hidden><div class="beMemoryTools"><button type="button" data-memory-toggle>客厅</button></div></div>';
 root.querySelector('[data-memory-toggle]').hidden=true;
 const stage=root.querySelector('.roomStage'),loading=root.querySelector('.beMemoryLoading'),controls=root.querySelector('.beMemoryControls'),toggle=root.querySelector('[data-memory-toggle]'),furnitureTools=root.querySelector('.beFurnitureTools');let plane=null,disposeFurniture=null;
 stage.style.visibility='hidden';
 let theme='neutral',tone='light';
 try{const saved=localStorage.getItem('be.couple.room.palette');if(isDailyPalette(saved))theme=saved;const t=localStorage.getItem('be.couple.room.tone');if(['light','dark','auto'].includes(t))tone=t}catch{}
 if(isDailyPalette(initialPalette))theme=initialPalette;
 let renderer=null,world=null,observer=null,frame=0,closed=false,first=true,last=0,width=0,height=0,options=null;
 const isDark=()=>tone==='dark'||tone==='auto'&&toneOf(appearance.image)==='black';
 function applyTone(){const dark=isDark();root.dataset.roomTone=dark?'dark':'light';if(page)page.dataset.coupleDashboardTone=dark?'dark':'light';world?.setTone(dark);const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=dark?'#171717':'#ffffff'}
 function clearFurniture(){disposeFurniture?.();disposeFurniture=null;plane?.remove();plane=null;furnitureTools.replaceChildren();furnitureTools.hidden=true;delete root.dataset.furnitureRoute}
 function dispose(){if(closed)return;closed=true;clearFurniture();cancelAnimationFrame(frame);observer?.disconnect();options?.remove();delete root.__memoryBack;delete root.__memoryOpen;world?.dispose();world=null;if(renderer){renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();renderer=null}}
 function fail(error){if(closed)return;console.warn('记忆空间加载失败',error);dispose();if(root.isConnected){if(page)delete page.dataset.memoryReady;onError(error)}}
 function onMode(value){clearFurniture();toggle.hidden=value.mode==='overview';toggle.textContent=value.mode==='furniture'?'返回'+value.name:value.mode==='focus'?'空间总览 ↗':'回到客厅';if(value.mode!=='furniture')return;root.dataset.furnitureRoute=value.route;plane=document.createElement('div');plane.className='beFurniturePlane';plane.dataset.furniture=value.route;plane.style.visibility='hidden';stage.append(plane);furnitureTools.hidden=false;disposeFurniture=mountFurniture?.(value.route,plane,furnitureTools)||null;}
 function draw(t){
  if(closed)return;if(!root.isConnected){dispose();return}
  frame=requestAnimationFrame(draw);
  if(document.hidden||t-last<(world?.furnitureRoute?15:50)||document.querySelector('.beSharedPanel[open]'))return;last=t;
  const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
  try{
   if(w!==width||h!==height){renderer.setSize(w,h,false);width=w;height=h}
   world.render(t);
   if(first){first=false;stage.style.visibility='';loading.hidden=true;controls.hidden=false;if(page)page.dataset.memoryReady='true';root.dataset.memoryFirstFrame=Number.isInteger(initialRoom)?'focus':'overview'}
  }catch(e){fail(e)}
 }
 try{
  renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-hidden','true');stage.prepend(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(Error('3D 渲染上下文已丢失'))});
  world=createMemoryWorld(renderer,stage,{flowerCount,palette:theme,dark:isDark(),instantOverview:true,interactiveFurniture:true,onMode,onNavigate:navigate});
  applyTone();
  root.__memoryBack=()=>world?.back()||false;root.__memoryOpen=route=>world?.approach(route);
  toggle.onclick=()=>{if(world?.mode==='overview')world.focus(0);else world?.back()};if(initialRoute==='daily')world.approach(initialRoute);else if(Number.isInteger(initialRoom))world.focus(initialRoom);
  
  if(settingsHost){
   options=document.createElement('div');options.className='roomOptions';
   options.innerHTML='<label>小屋配色 <select data-room-palette>'+roomPaletteOptions.map(p=>'<option value="'+p.id+'">'+p.name+'</option>').join('')+'</select></label><label>界面色调 <select data-room-tone><option value="auto">随壁纸</option><option value="light">浅色</option><option value="dark">深色</option></select></label>';
   settingsHost.append(options);
   const paletteSelect=options.querySelector('[data-room-palette]'),toneSelect=options.querySelector('[data-room-tone]');
   paletteSelect.value=theme;toneSelect.value=tone;
   paletteSelect.onchange=()=>{if(!isDailyPalette(paletteSelect.value))return;theme=paletteSelect.value;try{localStorage.setItem('be.couple.room.palette',theme);world?.setTheme(theme)}catch(e){fail(e)}};
   toneSelect.onchange=()=>{tone=toneSelect.value;try{localStorage.setItem('be.couple.room.tone',tone)}catch{}applyTone()};
  }
  const pointers=new Map();let gesture=null;
  const distance=()=>{const [a,b]=pointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
  stage.addEventListener('pointerdown',e=>{
   if((e.pointerType==='mouse'&&e.button!==0)||e.target.closest('.beMemoryLabel,.beMemoryHotspot,button,input,select,textarea,summary,a'))return;
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});stage.setPointerCapture(e.pointerId);
   const rect=stage.getBoundingClientRect(),edge=world?.furnitureRoute==='daily'?world.albumEdgeAt(e.clientX-rect.left,e.clientY-rect.top):null;gesture=pointers.size===1?{kind:'pending',x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,edge}:{kind:'pinch',distance:distance()};
  });
  stage.addEventListener('pointermove',e=>{
   if(!pointers.has(e.pointerId)||!gesture)return;
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pointers.size>1){const d=distance();if(gesture.distance>0&&d>0)world?.zoomBy(d/gesture.distance);gesture={kind:'pinch',distance:d};return}
   if(gesture.kind==='pending'&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>8)gesture.kind='drag';
   if(gesture.kind==='drag'&&!gesture.edge&&world?.furnitureRoute!=='meals')world?.dragBy(e.clientX-gesture.lastX,e.clientY-gesture.lastY);
   gesture.lastX=e.clientX;gesture.lastY=e.clientY;
  });
  function finish(e,cancel=false){if(!pointers.has(e.pointerId))return;if(!cancel&&pointers.size===1&&gesture?.kind==='drag'&&world?.furnitureRoute==='daily'&&gesture.edge){const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y,edge=gesture.edge,len=Math.hypot(edge.dx,edge.dy);if(len&&(dx*edge.dx+dy*edge.dy)/len>30)plane?.dispatchEvent(new CustomEvent('be-album-swipe',{detail:{direction:edge.direction}}))}if(!cancel&&pointers.size===1&&gesture?.kind==='drag'&&world?.furnitureRoute==='meals'){const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(Math.max(Math.abs(dx),Math.abs(dy))>=38)plane?.dispatchEvent(new CustomEvent('be-table-swipe',{detail:{dx,dy}}))}if(!cancel&&pointers.size===1&&gesture?.kind==='pending'&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<8){const r=stage.getBoundingClientRect();world?.tap(e.clientX-r.left,e.clientY-r.top)}pointers.delete(e.pointerId);gesture=pointers.size?{kind:'pinch',distance:distance()}:null}
  stage.addEventListener('pointerup',e=>finish(e));stage.addEventListener('pointercancel',e=>finish(e,true));stage.addEventListener('lostpointercapture',e=>finish(e,true));
  stage.addEventListener('wheel',e=>{e.preventDefault();world?.zoomBy(Math.exp(-e.deltaY*.0015))},{passive:false});
  observer=new MutationObserver(()=>{if(!root.isConnected)dispose()});observer.observe(document.body,{childList:true,subtree:true});
  frame=requestAnimationFrame(draw);
 }catch(e){fail(e)}
}
