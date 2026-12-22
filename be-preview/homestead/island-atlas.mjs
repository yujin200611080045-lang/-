import {atlasZoomLimit,atlasScaleMeters} from './island-view-scale.mjs';
import {createOriginalTerrain,createScaledTerrainCandidate} from './original-terrain.mjs?v=4';
import {expandedMap,expandedGridTier} from './island-map-ids.mjs';
import {createTerrain} from './terrain.mjs?v=6';
import {createWorld} from './world.mjs?v=15';
import {prepareIslandHome,originalMap} from './island-migration.mjs?v=6';
import {readIsland} from './state.mjs?v=33';
import {coveredPlants} from './build-site.mjs?v=8';
import {objectsInVolumes} from './build-space.mjs?v=9';
import {outdoorBoxes,outdoorCollision} from './outdoor-site.mjs?v=9';
import {describePlan,cellSize} from './build-plan.mjs?v=5';
import {safeActorPose} from './avatar-navigation.mjs';
import {localPoint as buildingLocalPoint} from './build-transform.mjs?v=1';
import {renderDetailedAtlas,renderMiniature} from './atlas-render.mjs?v=2';
import {localPoint} from './island-orientation.mjs?v=3';

export function atlasState(home){return readIsland(prepareIslandHome(home,'low').home,'low')}
export function atlasTerrain(state){return state.map===expandedMap?createScaledTerrainCandidate(state.seed,undefined,expandedGridTier):state.map===originalMap?createOriginalTerrain(state.seed,state.terrainEdits):createTerrain(state.seed)}
export function atlasWorld(state){const w=createWorld(state);w.setCover(new Set([...coveredPlants(w,state.buildings),...objectsInVolumes(w,state.outdoor.objects.flatMap(outdoorBoxes),{covered:true}).map(o=>o.id)]));// Landing from the app gate is outdoors only. Match live collision for outdoor fixtures
 // and exclude roof footprints rather than guessing an indoor floor.
 const houses=state.buildings.map(h=>({h,occupied:describePlan(h.plan).occupied}));
 w.blocksStructure=(x,z,feet)=>houses.some(({h,occupied})=>{const [a,b]=buildingLocalPoint(h,x,z);return occupied.has(Math.floor(a/cellSize)+','+Math.floor(b/cellSize))})||outdoorCollision(w,state.outdoor.objects,x,z,feet);
 return w}
export function mapPoint(x,z,span,size){return [(x/span+1)*size/2,(z/span+1)*size/2]}
export function worldPointOnMap(x,y,span,size){return {x:(x/size*2-1)*span,z:(y/size*2-1)*span}}
export function mapLand(terrain,p){const s=terrain.sample(p.x,p.z);return s.shore>.5&&s.y>.18&&(terrain.experimental?s.waterLevel===null:s.wet>.27)}
export function atlasLanding(terrain,world,p){if(!mapLand(terrain,p))return null;const pose=safeActorPose(world,[p],{});return pose&&mapLand(terrain,pose)&&Math.hypot(pose.x-p.x,pose.z-p.z)<=2?pose:null}
const make=(tag,cls,text)=>{const el=document.createElement(tag);el.className=cls;if(text)el.textContent=text;return el};
const btn=(text,fn,cls='')=>{const b=make('button',cls,text);b.type='button';b.onclick=fn;return b};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function atlasTransform(width,height,zoom=1,center={x:0,z:0},span=133){
 const scale=Math.min(width,height)*.94/(span*2)*zoom;
 return {width,height,scale,zoom,center,span};
}
export function atlasScreen(p,v){return [v.width/2+(p.x-v.center.x)*v.scale,v.height/2+(p.z-v.center.z)*v.scale]}
export function atlasHit(x,y,v){return {x:v.center.x+(x-v.width/2)/v.scale,z:v.center.z+(y-v.height/2)/v.scale}}
export function zoomAtlas(v,zoom,x,y){const p=atlasHit(x,y,v),next=atlasTransform(v.width,v.height,clamp(zoom,1,atlasZoomLimit(v.span)),v.center,v.span);return {...next,center:{x:p.x-(x-next.width/2)/next.scale,z:p.z-(y-next.height/2)/next.scale}}}
function bound(v){const a=v.span+v.width*.28/v.scale,b=v.span+v.height*.28/v.scale;v.center={x:clamp(v.center.x,-a,a),z:clamp(v.center.z,-b,b)};return v}
function readFavorites(key){try{const raw=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(raw)?raw.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&typeof p.name==='string').slice(0,60):[]}catch{return []}}
export function showIslandAtlas(stage,{state,world=null,current=null,signal,initial='sea',onExit,onSeaExit,onTravel,onEnter,storageKey='primary'}){
 const panel=make('section','beIslandAtlas beAtlasV189');panel.setAttribute('aria-label','岛屿探索地图');stage.append(panel);
 let page=initial,closed=false,cleanup=()=>{},detail=null,mini=null;
 const release=()=>{cleanup();if(detail)detail.image.width=detail.image.height=1;if(mini)mini.width=mini.height=1;detail=mini=null;panel.remove()};
 const close=()=>{if(closed)return;closed=true;release();onExit?.()};
 signal.addEventListener('abort',()=>{if(!closed){closed=true;release()}},{once:true});
 const favoriteKey='be-home-atlas-favorites:'+storageKey+':'+state.seed+':'+state.map;
 let favorites=readFavorites(favoriteKey);
 const saveFavorites=()=>{try{localStorage.setItem(favoriteKey,JSON.stringify(favorites))}catch{}};
 const name=state.name||'温带森林岛';
 function draw(){
  if(closed)return;cleanup();panel.replaceChildren();panel.dataset.page=page;
  if(!world)world=atlasWorld(state);
  const header=make('div','beAtlasTop');const heading=make('div','beAtlasTitle');heading.append(make('small','',page==='sea'?'HOMESTEAD · ISLANDS':'ISLAND · EXPLORATION'),make('h2','',page==='sea'?'家园群岛':name));
  header.append(btn('‹',()=>{if(page==='detail'){page='sea';draw()}else{close();onSeaExit?.()}},'beAtlasRound'),heading);header.firstChild.setAttribute('aria-label',page==='sea'?'返回桌面':'返回群岛');
  panel.append(header);
  if(page==='sea'){
   if(!mini)mini=renderMiniature(world,state);
   const scenery=make('div','beAtlasSeaScenery'),waves=make('div','beAtlasSeaWaves'),clouds=make('div','beAtlasClouds');scenery.append(waves,clouds);
   const island=btn('',()=>{page='detail';draw()},'beAtlasMiniIsland');island.setAttribute('aria-label','进入'+name);
   const picture=make('canvas','beAtlasMiniCanvas');picture.width=mini.width;picture.height=mini.height;picture.getContext('2d').drawImage(mini,0,0);island.append(picture);
   const label=make('span','beAtlasPlaceName',name);label.append(make('small','','已开放 · 点击探索'));island.append(label);scenery.append(island);panel.prepend(scenery);
   const locked=make('div','beAtlasFogLabel');locked.append(make('span','','✧'),make('small','','未知海域 · 待探索'));panel.append(locked);
   const bottom=make('div','beAtlasSeaBottom');bottom.append(make('span','','01 / 01'),btn('继续探索  ›',()=>{page='detail';draw()},'beAtlasPrimary'));panel.append(bottom);
   cleanup=()=>{picture.width=picture.height=1};return;
  }
  detail??=renderDetailedAtlas(world,state);
  const canvas=make('canvas','beAtlasViewport');canvas.setAttribute('aria-label','可缩放的岛内地图，点击选择降落点');canvas.tabIndex=0;panel.prepend(canvas);
  const ctx=canvas.getContext('2d');let v,selected=null,landing=null,raf=0,dpr=1,gesture=null,markerDrag=false,points=new Map(),moved=false,startPoint=null;
  const tools=make('div','beAtlasMapTools'),zoomIn=btn('+',()=>zoomBy(1.6),'beAtlasRound'),zoomOut=btn('−',()=>zoomBy(1/1.6),'beAtlasRound'),reset=btn('⌖',()=>{v=atlasTransform(v.width,v.height,1,{x:0,z:0},detail.span);schedule()},'beAtlasRound'),star=btn('☆',()=>toggleFavorites(),'beAtlasRound');
  zoomIn.setAttribute('aria-label','放大地图');zoomOut.setAttribute('aria-label','缩小地图');reset.setAttribute('aria-label','恢复全岛视图');star.setAttribute('aria-label','收藏地点');tools.append(zoomIn,zoomOut,reset,star);panel.append(tools);
  const status=make('p','beAtlasSelection','双指缩放 · 拖动地图 · 点击选点');status.setAttribute('role','status');
  const actions=make('div','beAtlasLandingActions'),enter=btn('原位置进入',()=>{if(onEnter?.()!==false)close()},'beAtlasSecondary'),favorite=btn('☆ 收藏',()=>addFavorite(),'beAtlasSecondary'),confirm=btn('确认降落',()=>{if(!landing)return;if(onTravel({x:landing.x,z:landing.z})===false){status.textContent='落点已被占用，请重新选点';landing=null;update();return}close()},'beAtlasPrimary');
  if(current)enter.textContent='返回原位置';confirm.disabled=true;favorite.hidden=true;actions.append(enter,favorite,confirm);
  const footer=make('div','beAtlasDock');footer.append(status,actions);panel.append(footer);
  const compass=make('div','beAtlasCompass','↑ N');panel.append(compass);
  const scaleLabel=make('div','beAtlasScale');panel.append(scaleLabel);
  const favPanel=make('div','beAtlasFavorites');favPanel.hidden=true;panel.append(favPanel);
  function refreshFavorites(){favPanel.replaceChildren(make('strong','','收藏地点'));if(!favorites.length)favPanel.append(make('small','','选好落点后可收藏'));for(const [i,p] of favorites.entries()){const row=make('div','beAtlasFavoriteRow');row.append(btn(p.name,()=>{v=bound(atlasTransform(v.width,v.height,Math.max(5,v.zoom),{x:p.x,z:p.z},detail.span));select(p);favPanel.hidden=true}),btn('×',()=>{favorites.splice(i,1);saveFavorites();refreshFavorites();schedule()},'beAtlasRound'));favPanel.append(row)}}
  function toggleFavorites(){favPanel.hidden=!favPanel.hidden;if(!favPanel.hidden)refreshFavorites()}
  function addFavorite(){if(!landing)return;const n=prompt('收藏地点名称','我的地点 '+(favorites.length+1));if(!n?.trim())return;favorites.push({x:landing.x,z:landing.z,name:n.trim().slice(0,40)});favorites=favorites.slice(-60);saveFavorites();status.textContent='已收藏 · '+n.trim();schedule()}
  function update(){confirm.disabled=!landing;favorite.hidden=!landing;zoomIn.disabled=v.zoom>=atlasZoomLimit(v.span);zoomOut.disabled=v.zoom<=1;schedule()}
  function select(p){selected=p;landing=atlasLanding(world.terrain,world,p);status.textContent=landing?(Math.hypot(landing.x-p.x,landing.z-p.z)>.15?'已调整到旁边安全落点':'落点已选定 · 可拖动调整'):'这里不适合降落 · 请选择平坦陆地';update()}
  function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;paint()})}
  function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;dpr=Math.min(devicePixelRatio||1,2);
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);v=bound(atlasTransform(w,h,v?.zoom??1,v?.center??{x:0,z:0},detail.span));update();
  }
  function zoomBy(mult,x=v.width/2,y=v.height/2){v=bound(zoomAtlas(v,v.zoom*mult,x,y));update()}
  function paint(){
   if(!v)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#649ea3';ctx.fillRect(0,0,v.width,v.height);
   const [x,y]=atlasScreen({x:-v.span,z:-v.span},v),size=v.span*2*v.scale;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(detail.image,x,y,size,size);
   ctx.font='12px system-ui';ctx.textAlign='center';ctx.lineJoin='round';for(const h of detail.houses){const [a,b]=atlasScreen(h,v);if(a<0||a>v.width||b<0||b>v.height)continue;ctx.lineWidth=3;ctx.strokeStyle='#f0f4dd';ctx.strokeText(h.name,a,b-9);ctx.fillStyle='#344339';ctx.fillText(h.name,a,b-9)}
   function pin(p,color,small=false){const [a,b]=atlasScreen(p,v);ctx.save();ctx.translate(a,b);ctx.fillStyle=color;ctx.strokeStyle='#faffef';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,small?4:9,0,Math.PI*2);ctx.fill();ctx.stroke();if(!small){ctx.beginPath();ctx.moveTo(0,15);ctx.lineTo(-5,6);ctx.lineTo(5,6);ctx.closePath();ctx.fill();ctx.fillStyle='#faffef';ctx.beginPath();ctx.arc(0,0,2.2,0,Math.PI*2);ctx.fill()}ctx.restore()}
   if(current)pin(current,'#2c678e',true);for(const p of favorites)pin(p,'#d6a55c',true);
   if(selected){pin(landing??selected,landing?'#305f4c':'#b36b5c')}
   const meters=atlasScaleMeters(v.span,v.zoom);scaleLabel.textContent=meters+' m';scaleLabel.style.width=meters*v.scale+'px';
  }
  function pos(e){return localPoint(canvas,e.clientX,e.clientY)}
  function startGesture(){const list=[...points.values()];if(list.length<2)return;const [a,b]=list;gesture={distance:Math.max(8,Math.hypot(a[0]-b[0],a[1]-b[1])),zoom:v.zoom,anchor:atlasHit((a[0]+b[0])/2,(a[1]+b[1])/2,v)};moved=true;markerDrag=false}
  canvas.addEventListener('pointerdown',e=>{if(!v||e.button>0)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);const p=pos(e);points.set(e.pointerId,p);if(points.size===1){moved=false;startPoint=p;gesture=null;const a=selected?atlasScreen(landing??selected,v):null;markerDrag=!!a&&Math.hypot(p[0]-a[0],p[1]-a[1])<23}else startGesture()});
  canvas.addEventListener('pointermove',e=>{if(!points.has(e.pointerId)||!v)return;e.preventDefault();const old=points.get(e.pointerId),p=pos(e);points.set(e.pointerId,p);
   if(points.size>=2){if(!gesture)startGesture();const [a,b]=[...points.values()],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],z=clamp(gesture.zoom*Math.hypot(a[0]-b[0],a[1]-b[1])/gesture.distance,1,atlasZoomLimit(v.span));const next=atlasTransform(v.width,v.height,z,v.center,v.span);next.center={x:gesture.anchor.x-(mid[0]-next.width/2)/next.scale,z:gesture.anchor.z-(mid[1]-next.height/2)/next.scale};v=bound(next);update();return}
   const dx=p[0]-old[0],dy=p[1]-old[1];if(startPoint&&Math.hypot(p[0]-startPoint[0],p[1]-startPoint[1])>4)moved=true;if(!moved)return;if(markerDrag){select(atlasHit(...p,v));return}v=bound({...v,center:{x:v.center.x-dx/v.scale,z:v.center.z-dy/v.scale}});schedule()
  });
  function end(e,cancel=false){if(!points.has(e.pointerId))return;const p=pos(e);points.delete(e.pointerId);if(!cancel&&!points.size&&!moved)select(atlasHit(...p,v));if(!points.size){gesture=null;markerDrag=false}else{gesture=null;moved=true;markerDrag=false}}
  canvas.addEventListener('pointerup',e=>end(e));canvas.addEventListener('pointercancel',e=>end(e,true));
  canvas.addEventListener('wheel',e=>{e.preventDefault();const [x,y]=pos(e);zoomBy(Math.exp(-e.deltaY*.002),x,y)},{passive:false});
  canvas.addEventListener('keydown',e=>{if(e.key==='+'||e.key==='=')zoomBy(1.6);else if(e.key==='-')zoomBy(1/1.6);else return;e.preventDefault()});
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  cleanup=()=>{observer.disconnect();if(raf)cancelAnimationFrame(raf);canvas.width=canvas.height=1};
 }
 draw();return {close};
}
