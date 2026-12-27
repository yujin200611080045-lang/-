import {chooseEntry,cycle,roomPaletteOptions,isDailyPalette} from './phone-couple-room-state.mjs?v=7';
const svg=(path)=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
function style(){
 if(document.getElementById('beCoupleRoomCSS'))return;
 const link=document.createElement('link');link.id='beCoupleRoomCSS';link.rel='stylesheet';
 link.href=new URL('./phone-couple-room.css?v=8',import.meta.url);document.head.append(link);
}
export function mountRoomEntry(root,{cards,masks,currentMask,read,look,avatar,appearance,days,enter,manage,close,toneOf,initialPalette,fixedRole=null,settingsHost=null,navigate=null}){
 style();
 root.innerHTML='<div class="roomWallpaper"></div><div class="roomWash"></div><header class="roomHeader"><button type="button" class="roomIcon" data-room-close aria-label="返回桌面">'+svg('M15 5l-7 7 7 7')+'</button><div class="roomTitle"><small>OUR LITTLE WORLD</small><h1>情侣空间</h1></div><button type="button" class="roomIcon" data-room-options aria-label="房间美化" aria-expanded="false">'+svg('M12 3v18 M3 12h18 M5.6 5.6l12.8 12.8 M18.4 5.6L5.6 18.4')+'</button></header><div class="roomOptions" hidden><label>小屋配色 <select data-room-palette>'+roomPaletteOptions.map(p=>'<option value="'+p.id+'">'+p.name+'</option>').join('')+'</select></label><label>界面色调 <select data-room-tone><option value="auto">随壁纸</option><option value="light">浅色</option><option value="dark">深色</option></select></label></div><div class="roomStage" aria-label="玻璃记忆球，左右滑动切换角色"><div class="roomGlassBack" aria-hidden="true"></div><div class="roomGlassFront" aria-hidden="true"></div>'+[0,1].map(i=>'<div class="roomPortrait" data-portrait="'+i+'" hidden></div><span class="roomName" data-name="'+i+'"></span><button type="button" class="roomTarget" data-side="'+i+'" aria-label="'+(i?'上下滑动切换面具':'上下滑动切换已绑定角色')+'"></button>').join('')+'</div><div class="roomFoot"><div class="roomPair"><span data-room-face="0"></span><button type="button" data-room-mask aria-label="切换面具"><span data-room-face="1"></span></button></div><div class="roomPicker"><button type="button" data-room-prev aria-label="上一位角色">‹</button><strong data-room-role-name></strong><button type="button" data-room-next aria-label="下一位角色">›</button></div><p class="roomDays" aria-live="polite"></p><button type="button" class="roomEnter" data-room-enter>进入空间　↗</button><button type="button" class="roomManage" data-room-manage>管理绑定角色　›</button><div class="roomDots" aria-label="角色选择"></div><p class="roomStatus" role="status"></p></div>';
 const q=s=>root.querySelector(s)||settingsHost?.querySelector(s),stage=q('.roomStage'),status=q('.roomStatus');
 function embedChrome(){
  root.dataset.roomEmbedded='true';delete root.dataset.roomGlass;const options=q('.roomOptions');
  if(settingsHost&&options){settingsHost.append(options);options.hidden=false}
  for(const selector of ['.roomHeader','.roomPair','.roomPicker','.roomDots','.roomDays','[data-room-enter]','[data-room-manage]'])q(selector)?.remove();
  for(const target of root.querySelectorAll('[data-side]')){target.tabIndex=-1;target.setAttribute('aria-hidden','true')}
  if(!root.querySelector('.beMemoryControls')){
   const el=document.createElement('div');el.className='beMemoryControls';
   el.innerHTML='<div class="beMemoryActions"></div><div class="beMemoryTools"><button type="button" data-memory-toggle>探索空间　↗</button><button type="button" data-memory-mall>积分商城 ↗</button></div>';
   root.append(el);
   el.querySelector('[data-memory-toggle]').onclick=()=>scene?.toggleMemory();
   el.querySelector('[data-memory-mall]').onclick=()=>memoryNavigate('rewards');
  }
 }
 if(fixedRole)embedChrome();else root.dataset.roomGlass='true';
 let mid=currentMask,cid=fixedRole?.id??null,scene=null,busy=false,theme='neutral',tone='light',entries=[],messages=['',''],ready=[false,false];
 let memoryMode=null;
 const memoryNavigate=route=>{if(route&&typeof navigate==='function')navigate(route)};
 function memoryUI(value){
  memoryMode=value;const page=root.closest('.beCouplePage'),el=root.querySelector('.beMemoryControls');if(!page||!el)return;
  if(value){root.dataset.memoryOpen='true';page.dataset.memoryOpen='true';page.querySelector('.beCoupleScroll').scrollTop=0}else{delete root.dataset.memoryOpen;delete page.dataset.memoryOpen}
  const actions=el.querySelector('.beMemoryActions');actions.replaceChildren();if(value?.mode==='focus')for(const [label,route] of value.actions){const btn=document.createElement('button');btn.type='button';btn.textContent=label+(route?'　›':' · 待开放');btn.disabled=!route;btn.onclick=()=>memoryNavigate(route);actions.append(btn)}
  el.querySelector('[data-memory-toggle]').textContent=value?.mode==='overview'?'回到客厅':value?'空间总览　↗':'探索空间　↗';
 }
 function configureMemory(){if(!fixedRole||!scene)return;const page=root.closest('.beCouplePage');if(page)page.dataset.memoryReady='true';root.__memoryBack=()=>scene.memoryBack();scene.openOverview()}
 const state=()=>chooseEntry(fixedRole?[fixedRole]:cards(),fixedRole?masks().filter(m=>m.id===mid):masks(),mid,cid,read);
 try{const saved=localStorage.getItem('be.couple.room.palette');if(isDailyPalette(saved))theme=saved}catch{}
 if(isDailyPalette(initialPalette))theme=initialPalette;
 q('[data-room-palette]').value=theme;
 try{const t=localStorage.getItem('be.couple.room.tone');if(['light','dark','auto'].includes(t))tone=t}catch{}
 q('[data-room-tone]').value=tone;
 q('[data-room-palette]').onchange=e=>{const next=e.target.value;if(!isDailyPalette(next))return;theme=next;scene?.setTheme(theme);try{if(initialPalette===undefined)localStorage.setItem('be.couple.room.palette',theme)}catch{}};
 function palette(c,m){
  const value=c&&m?appearance(c,m)||{}:{},image=value.image||'',solid=toneOf(image),dark=tone==='dark'||tone==='auto'&&solid==='black';
  root.dataset.roomTone=dark?'dark':'light';scene?.setTone(dark);if(fixedRole){const page=root.closest('.beCouplePage');if(page)page.dataset.coupleDashboardTone=dark?'dark':'light';}const wallpaper=q('.roomWallpaper');
  wallpaper.style.backgroundImage=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(image)&&!solid?'url("'+image+'")':'none';
  wallpaper.style.opacity=String(Math.max(0,Math.min(100,Number(value.alpha??100)))/100);
  wallpaper.style.filter='blur('+Math.max(0,Math.min(30,Number(value.blur)||0))+'px)';
  q('.roomWash').style.opacity=wallpaper.style.backgroundImage==='none'?'0':'.42';
  const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=dark?'#171717':'#ffffff';
 }
 function position(i,x,y){
  const p=q('[data-portrait="'+i+'"]'),n=q('[data-name="'+i+'"]');
  p.style.left=x+'%';p.style.top=y+'%';n.style.left=Math.max(5,Math.min(95,x+(i?10:-10)))+'%';n.style.top=(y+1)+'%';
  const target=q('[data-side="'+i+'"]');target.style.left=x+'%';target.style.top=y+'%';
 }
 function avatarState(i,ok,message){ready[i]=ok;messages[i]=message||'';q('[data-portrait="'+i+'"]').hidden=ok||!entries[i];status.textContent=messages.filter(Boolean).join(' · ')}
 function update(){
  const {mask,roles,role}=state();mid=mask?.id??null;cid=role?.id??null;const next=[role,mask];for(let i=0;i<2;i++)if(entries[i]?.id!==next[i]?.id){ready[i]=false;messages[i]=''}entries=next;
  palette(role,mask);
  for(const [i,item] of entries.entries()){
   const n=q('[data-name="'+i+'"]'),p=q('[data-portrait="'+i+'"]');n.textContent=item?.name??(i?'未选择面具':'尚未绑定');n.title=item?.name??'';p.innerHTML=item?avatar(item):'';p.hidden=!item||ready[i];
   q('[data-side="'+i+'"]').setAttribute('aria-disabled',String(i?masks().length<2:roles.length<2));
   if(!fixedRole){const face=q('[data-room-face="'+i+'"]');face.innerHTML=item?avatar(item):'';face.title=item?.name??'';}
  }
  if(!fixedRole){
   q('[data-room-role-name]').textContent=role?.name??'尚未绑定';
   q('.roomDays').textContent=role?'在一起的第 '+days(read(role,mask).startDate)+' 天':'还没有绑定的情侣空间';
   q('[data-room-mask]').disabled=masks().length<2||busy;
   for(const sel of ['[data-room-prev]','[data-room-next]'])q(sel).disabled=roles.length<2||busy;
   const dots=q('.roomDots');dots.replaceChildren();for(const item of roles){const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',item.name);b.setAttribute('aria-current',String(item.id===cid));b.onclick=()=>{if(!busy){cid=item.id;update()}};dots.append(b)}
  }
  status.textContent=messages.filter(Boolean).join(' · ');if(!fixedRole){q('[data-room-enter]').disabled=!role||busy;q('[data-room-manage]').disabled=!mask||busy;}
 }
 function change(i,d){if(busy||fixedRole)return;const {mask,role,roles}=state();if(i){const next=cycle(masks(),mask?.id,d);mid=next?.id; }else{const next=cycle(roles,role?.id,d);cid=next?.id}update()}
 // One gesture router: vertical avatar swipes switch identities; horizontal
 // drags (including over an avatar) orbit; two pointers always pinch.
 const pointers=new Map();let gesture=null;
 const distance=()=>{const [a,b]=pointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
 stage.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0||e.target.closest('.beMemoryLabel,.beMemoryHotspot'))return;
  const target=e.target.closest('[data-side]');
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  stage.setPointerCapture(e.pointerId);
  if(pointers.size===1)gesture={kind:'pending',side:target&&!fixedRole?Number(target.dataset.side):null,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY};
  else gesture={kind:'pinch',distance:distance()};
  scene?.setInteracting(true);
 });
 stage.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId)||!gesture)return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size>1){
   if(!fixedRole)return;
   const d=distance();if(gesture.distance>0&&d>0)scene?.zoomBy(d/gesture.distance);
   gesture={kind:'pinch',distance:d};return;
  }
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
  if(gesture.kind==='pending'&&Math.hypot(dx,dy)>8)gesture.kind=!fixedRole?(Math.abs(dx)>Math.abs(dy)?'role-switch':'switch'):'orbit';
  if(gesture.kind==='orbit')scene?.orbitBy(e.clientX-gesture.lastX,e.clientY-gesture.lastY);
  gesture.lastX=e.clientX;gesture.lastY=e.clientY;
 });
 function finish(e,cancel=false){
  if(!pointers.has(e.pointerId))return;
  if(!cancel&&pointers.size===1&&gesture?.kind==='switch'){
   const d=e.clientY-gesture.y;if(Math.abs(d)>=22)change(gesture.side??1,d<0?1:-1);
  }
  if(!cancel&&pointers.size===1&&gesture?.kind==='role-switch'){const d=e.clientX-gesture.x;if(Math.abs(d)>=22)change(0,d<0?1:-1)}
  if(!cancel&&pointers.size===1&&gesture?.kind==='pending'&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<8){const r=stage.getBoundingClientRect();if(!fixedRole)q('[data-room-enter]').click();else scene?.tapAt(e.clientX-r.left,e.clientY-r.top)}
  pointers.delete(e.pointerId);
  if(pointers.size===0){gesture=null;scene?.setInteracting(false)}else gesture={kind:'pinch',distance:distance()};
 }
 stage.addEventListener('pointerup',e=>finish(e));
 stage.addEventListener('pointercancel',e=>finish(e,true));
 stage.addEventListener('lostpointercapture',e=>finish(e,true));
 stage.addEventListener('wheel',e=>{e.preventDefault();if(fixedRole)scene?.zoomBy(Math.exp(-e.deltaY*.0015))},{passive:false});
 for(const button of root.querySelectorAll('[data-side]')){
  const i=Number(button.dataset.side);
  button.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();change(i,e.key==='ArrowUp'?1:-1)}});
 }
 if(!fixedRole){q('[data-room-close]').onclick=close;
 q('[data-room-options]').onclick=()=>{const options=q('.roomOptions');options.hidden=!options.hidden;q('[data-room-options]').setAttribute('aria-expanded',String(!options.hidden))};}
 q('[data-room-tone]').onchange=e=>{tone=e.target.value;try{if(initialPalette===undefined)localStorage.setItem('be.couple.room.tone',tone)}catch{}const {role,mask}=state();palette(role,mask)};
 async function act(fn){if(busy)return;busy=true;update();try{await fn(state())}catch(e){messages[0]=String(e.message??e)}finally{busy=false;if(root.isConnected)update()}}
 function handoff(){
  // Keep this exact canvas, renderer, avatar queue and floating phase alive.
  // The destination must adopt the existing DOM synchronously.
  const rect=stage.getBoundingClientRect();
  return {root,attach(role,mask,host,slot,routeHandler){
   navigate=routeHandler??navigate;
   const scrollRect=slot.parentElement.getBoundingClientRect();
   root.style.setProperty('--room-handoff-top',Math.max(0,rect.top-scrollRect.top)+'px');
   root.style.setProperty('--room-handoff-height',rect.height+'px');
   root.style.setProperty('--room-handoff-width',rect.width+'px');
   fixedRole=role;mid=mask.id;cid=role.id;settingsHost=host;
   root.id=slot.id;slot.replaceWith(root);embedChrome();update();configureMemory();
  }};
 }
 if(!fixedRole){q('[data-room-prev]').onclick=()=>change(0,-1);q('[data-room-next]').onclick=()=>change(0,1);q('[data-room-mask]').onclick=()=>change(1,1);q('[data-room-enter]').onclick=()=>act(({role,mask})=>role&&enter(role,mask,handoff()));
 q('[data-room-manage]').onclick=()=>act(({mask})=>mask&&manage(mask));}
 position(0,32,42);position(1,68,42);update();
 import('./phone-couple-room-render.mjs?v=17').then(module=>{
  if(!root.isConnected)return;
  scene=module.mountCoupleRoom(stage,{onAvatar:avatarState,onError:msg=>{status.textContent=msg;for(let i=0;i<2;i++)avatarState(i,false,msg)},onPosition:position,canExplore:()=>!!fixedRole,onMemoryMode:memoryUI,onMemoryNavigate:memoryNavigate,onMemoryError:msg=>{const page=root.closest('.beCouplePage');if(page)delete page.dataset.memoryReady;status.textContent=msg;memoryUI(null)}});scene.setTheme(theme);update();if(fixedRole)configureMemory();else scene.openPreview();
 }).catch(e=>{if(root.isConnected)status.textContent='3D 暂不可用，仍可选择角色和面具'});
}
