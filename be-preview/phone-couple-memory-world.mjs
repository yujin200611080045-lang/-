import * as T from './park-vendor/three.module.js';
import {buildMemoryMeshes,memoryIds,memoryPositions,memorySizes,memoryNames,memoryActions,diningAnchors,diningBounds} from './phone-couple-memory-models.mjs?v=16';
import {createAlbumModel} from './phone-couple-album-model.mjs?v=3';
import {roomThemes} from './phone-couple-room-state.mjs?v=7';
const vertex='attribute vec3 memoryColor; attribute float memoryAlpha; varying vec3 vN,vC; varying float vA; void main(){vN=normal;vC=memoryColor;vA=memoryAlpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const fragment='uniform float memoryFog;uniform vec3 memoryBackground; varying vec3 vN,vC; varying float vA; void main(){vec3 n=normalize(vN);float d=max(dot(n,normalize(vec3(-.65,1.6,1.))),0.);float f=max(dot(n,normalize(vec3(1.,.5,-.6))),0.);float k=.78+.22*d+.07*f;gl_FragColor=vec4(mix(clamp(vC*k+vec3(.018),0.,1.),memoryBackground,memoryFog),vA);}';
const vec=a=>new T.Vector3(...a),clamp=T.MathUtils.clamp;
const focal=7.8,tanHalf=2.42/focal;
const overviewCenter=vec([-2,-.8,-2]);
const roomCenter=i=>vec(memoryPositions[i]).add(new T.Vector3(0,.9,0));
export function createMemoryWorld(renderer,host,{palette='neutral',dark=false,flowerCount=()=>0,preview=false,instantOverview=false,interactiveFurniture=false,onMode=()=>{},onNavigate=()=>{},onReturn=()=>{}}={}){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.28,200);
 let closed=false,mode=preview?'preview':'overview',selected=0,zoom=preview?.72:instantOverview?.39:.86,targetZoom=preview?.72:.39,yaw=Math.PI/4,pitch=.49,center=instantOverview&&!preview?overviewCenter.clone():roomCenter(0),targetCenter=preview?roomCenter(0):overviewCenter.clone(),last=0,returning=false,themeKey=palette,rooms=[],furniture=null,roomYaw=null,roomPitch=null,album=null,turning=null,folding=null,foldValue=0,albumView=null,albumEdges=[];
 const albumRotation=new T.Quaternion(),qX=new T.Quaternion(),qY=new T.Quaternion();
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches??false;
 const layer=document.createElement('div');layer.className='beMemoryLabels';host.append(layer);
 const shadows=document.createElement('div');shadows.className='beMemoryShadows';host.prepend(shadows);
 const hotspotLayer=document.createElement('div');hotspotLayer.className='beMemoryHotspots';const leaders=document.createElementNS('http://www.w3.org/2000/svg','svg');leaders.setAttribute('class','beMemoryLeaders');leaders.setAttribute('aria-hidden','true');host.append(leaders,hotspotLayer);
 // Keep captions clear of the open diary, bowls and game board.
 const captionOffsets={study:[0,27,-35,-34,20],pet:[-29,18,-29,28],collection:[-29,25,-32,24],games:[-22,-29]};
 const anchors=[[[-.66,1.62,-1.30],[.24,.70,.51],[.20,1.20,-1.06],[1.32,.50,.66],[-.16,.76,1.34],[1.33,.82,-.42]],diningAnchors,[[.13,.91,-.83],[-.30,.65,.72],[.51,1.07,-1.027],[-.98,1.25,-.84],[1.05,1.05,-.95]],[[-.75,.58,-.34],[-.95,.42,.22],[1.02,1.31,-.89],[0,.21,.76]],[[.46,1.14,-.49],[-.75,.94,.46],[-.62,1.06,-1.02],[.65,.51,.48]],[[.58,1.46,-1.24],[-.94,.98,-.38]]];
 const right=new T.Vector3(),up=new T.Vector3(),forward=new T.Vector3(),vertical=new T.Vector3(0,1,0);
 function basis(){forward.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));right.set(Math.cos(yaw),0,-Math.sin(yaw));up.crossVectors(forward,right).normalize()}
 function mesh(a,glass=false){
  if(!a.length)return null;
  const g=new T.BufferGeometry(),data=new T.InterleavedBuffer(a,10);
  for(const [name,n,o] of [['position',3,0],['normal',3,3],['memoryColor',3,6],['memoryAlpha',1,9]])g.setAttribute(name,new T.InterleavedBufferAttribute(data,n,o));
  g.computeBoundingBox();g.computeBoundingSphere();
  const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,transparent:glass,depthWrite:!glass,uniforms:{memoryFog:{value:0},memoryBackground:{value:new T.Vector3(dark?.09:1,dark?.09:1,dark?.09:1)}}});
  // The original preview intentionally renders both sides of the single glass batch once.
  m.forceSinglePass=true;
  const out=new T.Mesh(g,m);out.frustumCulled=false;return out;
 }
 function clearAlbum(){if(album){scene.remove(album.group);album.dispose();album=null}turning=null;folding=null;foldValue=0;albumView=null;albumEdges=[];albumRotation.identity()}
 function buildAlbum(){clearAlbum();const theme=roomThemes[themeKey]||roomThemes.neutral,neutral=themeKey==='neutral';album=createAlbumModel({cover:neutral?'#edc4d0':theme.cabinet,edge:neutral?'#e1c9d4':theme.trim,paper:neutral?'#fff9f7':themeKey==='midnight'?'#e6f0f5':theme.rug});album.group.position.copy(vec(memoryPositions[0])).add(new T.Vector3(.30,1.12,.65));album.group.visible=false;foldValue=1;album.setClosed(1);scene.add(album.group)}
 function clearModels(){for(const r of rooms){for(const o of r.group.children){o.geometry.dispose();o.material.dispose()}scene.remove(r.group);r.label.remove();r.shadow.remove()}rooms=[]}
 function build(){
  clearModels();
  rooms=buildMemoryMeshes(themeKey==='neutral'?null:roomThemes[themeKey]||null).map((r,i)=>{
   const group=new T.Group(),opaque=mesh(r.opaque),glass=mesh(r.glass,true),feature=mesh(r.feature),decor=mesh(r.tableDecor);
   if(opaque)group.add(opaque);if(glass)group.add(glass);if(feature)group.add(feature);if(decor)group.add(decor);
   group.position.copy(vec(memoryPositions[i]));group.scale.setScalar(memorySizes[i]);scene.add(group);
   const label=document.createElement('button');label.className='beMemoryLabel';label.type='button';label.textContent=memoryNames[i];label.onclick=()=>focus(i);layer.append(label);
   const shadow=document.createElement('div');shadow.className='beMemoryShadow';shadows.append(shadow);
   return {livingCuts:r.livingCuts,group,label,shadow,opaque,glass,feature,decor,count:(r.opaque.length+r.glass.length+r.feature.length+r.tableDecor.length)/30,hit:null};
  });
 }
 function notify(){hotspotLayer.replaceChildren();leaders.replaceChildren();host.dataset.memoryRoom=memoryNames[selected];if(mode==='focus')memoryActions[selected].forEach(([label,route],i)=>{const b=document.createElement('button');b.type='button';b.className='beMemoryHotspot';b.textContent=label;b.disabled=!route;b.setAttribute('aria-label',label+(route?'':'，待开放'));b.onclick=()=>{if(route){if(route==='daily'&&interactiveFurniture)approach(route);else onNavigate(route)}};b.dataset.anchor=String(i);b.dataset.route=route||'';hotspotLayer.append(b);const line=document.createElementNS('http://www.w3.org/2000/svg','line');line.style.display='none';leaders.append(line)});onMode({mode,selected,name:memoryNames[selected],route:furniture?.route,actions:mode==='focus'?memoryActions[selected]:[]})}
 function local(i,a){const angle=[0,-.19,.13,.20,-.25,.07][i],ca=Math.cos(angle),sa=Math.sin(angle);return new T.Vector3(a[0]*ca+a[2]*sa,a[1],-a[0]*sa+a[2]*ca).multiplyScalar(memorySizes[i]).add(rooms[i].group.position)}
 function approach(route){if(furniture)return;if(route==='meals'){onNavigate(route);return}if(route!=='daily')return;selected=0;rooms[selected].group.position.copy(vec(memoryPositions[selected]));if(!album)buildAlbum();targetCenter.copy(album.group.position);targetZoom=2.05;furniture={route,start:null,fromYaw:yaw,fromPitch:pitch,ready:false};roomYaw=null;roomPitch=null;mode='furniture';notify()}
 function overview(){clearAlbum();furniture=null;roomYaw=Math.PI/4;roomPitch=.49;returning=false;mode='overview';targetZoom=.39;targetCenter.copy(overviewCenter);notify()}
 function focus(i){
  if(closed||!Number.isInteger(i)||i<0||i>=rooms.length)return;
  clearAlbum();furniture=null;selected=i;targetZoom=i===1?1.00:.86;targetCenter.copy(roomCenter(i));
  roomYaw=i===1?-.19:Math.PI/4;roomPitch=i===1?.60:.49;returning=false;mode='focus';notify()
 }
 function back(){if(mode==='furniture'){focus(selected);return true}if(mode==='focus'){overview();return true}return false}
 function zoomBy(factor){if(furniture){if(furniture.ready&&furniture.route==='daily')targetZoom=clamp(targetZoom*factor,.75,2.2);return}if(closed||!Number.isFinite(factor)||factor<=0)return;returning=false;targetZoom=clamp(targetZoom*factor,.24,1.45);if(targetZoom<.77&&mode==='focus')overview()}
 function panBy(dx,dy){basis();const k=2*tanHalf*focal/(Math.max(1,host.clientWidth)*targetZoom);targetCenter.addScaledVector(right,-dx*k).addScaledVector(up,dy*k);targetCenter.clampScalar(-35,35)}
 function orbitBy(dx,dy){roomYaw=null;roomPitch=null;yaw=clamp(yaw-dx*.006,-.85,1.44);pitch=clamp(pitch+dy*.004,.19,.82)}
 function dragBy(dx,dy){if(furniture){if(furniture.ready&&furniture.route==='daily'&&album){basis();qX.setFromAxisAngle(right,dy*.008);qY.setFromAxisAngle(up,dx*.008);albumRotation.premultiply(qX).premultiply(qY).normalize()}return}if(mode==='overview')panBy(dx,dy);else orbitBy(dx,dy)}
 function tap(x,y){if(furniture?.route==='daily'&&album&&furniture.ready&&!turning&&!folding){const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(x/host.clientWidth*2-1,1-y/host.clientHeight*2),camera);const hit=album.pageHit(ray.ray);if(album.coverHit(ray.ray,foldValue>.99)||(foldValue<.01&&hit&&hit.side===-1&&(Math.abs(hit.p.x)>1.02||Math.abs(hit.p.y)>.75))){host.querySelector('.beFurniturePlane')?.dispatchEvent(new CustomEvent('be-album-toggle'))}return}if(mode!=='overview')return;const hits=rooms.map((r,i)=>({r,i})).filter(({r})=>r.hit&&x>=r.hit.b[0]&&x<=r.hit.b[2]&&y>=r.hit.b[1]&&y<=r.hit.b[3]).sort((a,b)=>a.r.hit.d-b.r.hit.d);if(hits.length)focus(hits[0].i)}
 function render(t){
  if(closed)return;
  const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
  const dt=last?Math.min(80,t-last):50;last=t;
  const ease=reduced?1:1-Math.pow(.84,dt/33);zoom+=(targetZoom-zoom)*ease;center.lerp(targetCenter,ease);
  if(returning&&Math.abs(zoom-targetZoom)<.008&&center.distanceTo(targetCenter)<.06){onReturn();return}
  if(furniture&&!furniture.ready){furniture.start??=t;const f=reduced?1:clamp((t-furniture.start)/630,0,1),q=f*f*(3-2*f);yaw=furniture.fromYaw+((furniture.route==='daily'?-.29:-.19)-furniture.fromYaw)*q;pitch=furniture.fromPitch+((furniture.route==='daily'?.25:1.30)-furniture.fromPitch)*q;if(f>=1){center.copy(targetCenter);zoom=targetZoom;furniture.ready=true}}
  else if(!furniture&&roomYaw!==null){yaw+=(roomYaw-yaw)*ease;pitch+=(roomPitch-pitch)*ease;if(Math.abs(yaw-roomYaw)+Math.abs(pitch-roomPitch)<.002){yaw=roomYaw;pitch=roomPitch;roomYaw=null;roomPitch=null}}
  basis();const distance=focal/zoom;
  camera.aspect=w/h;camera.fov=2*Math.atan(tanHalf*h/w)*180/Math.PI;camera.position.copy(center).addScaledVector(forward,distance);camera.up.copy(up);camera.lookAt(center);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  function project(p){const q=p.clone().sub(center),d=distance-q.dot(forward);if(d<=.28)return null;const k=w/(2*tanHalf*d);return [w/2+q.dot(right)*k,h/2-q.dot(up)*k,d]}
  let visible=0,triangles=0;
  rooms.forEach((r,i)=>{
   const scale=memorySizes[i],offset=vec(memoryPositions[i]);
   if(!reduced&&!(furniture&&i===selected))offset.add(new T.Vector3(Math.sin(t/4500+i*1.7)*.06,Math.sin(t/(2100+i*170)+i*1.3)*.09,0));
   r.group.position.copy(offset);
   const p=project(offset.clone().add(new T.Vector3(0,1.05*scale,0)));
   let b=null,show=false;if(p){const points=[];for(const x of (i===1?[-diningBounds.x,diningBounds.x]:[-2.15,2.15]))for(const y of [-.23,2.66])for(const z of (i===1?[-diningBounds.z,diningBounds.z]:[-2.15,2.15])){const q=project(offset.clone().add(new T.Vector3(x,y,z).multiplyScalar(scale)));if(q)points.push(q)}if(points.length===8){b=[Math.min(...points.map(q=>q[0])),Math.min(...points.map(q=>q[1])),Math.max(...points.map(q=>q[0])),Math.max(...points.map(q=>q[1]))];show=b[2]>0&&b[0]<w&&b[3]>0&&b[1]<h&&p[2]<95}}
   if(mode==='preview'&&i!==0||mode==='focus'&&zoom>.79&&i!==selected||mode==='furniture'&&i!==selected)show=false;if(mode==='furniture'&&i===selected)show=furniture.route==='meals'||!furniture.ready;
   const reveal=i===5&&i!==selected?clamp((.58-zoom)/.15,0,1):1;if(reveal<.025)show=false;
   const fog=p?1-(1-clamp((p[2]-11)*.010,0,.30))*reveal:0;
   r.group.visible=show;
   // Dining remains a complete original room. Only the sample food props are cleared for actual shares.
   if(i===0&&show){
    const n=flowerCount(),limit=n>=6?Infinity:r.livingCuts[n>=4?1:0];
    if(r.opaque.geometry.drawRange.count!==limit)r.opaque.geometry.setDrawRange(0,limit);
   }
   if(r.opaque)r.opaque.visible=true;if(r.glass)r.glass.visible=true;if(r.decor)r.decor.visible=true;if(r.feature)r.feature.visible=true;
   if(show){visible++;triangles+=r.count;for(const o of r.group.children)o.material.uniforms.memoryFog.value=fog}
   r.hit=show&&b&&p&&reveal>.45?{b,d:p[2]}:null;
   const label=show&&b&&p&&reveal>.55&&mode==='overview'&&b[0]>-10&&b[2]<w+10&&b[3]<h-12&&b[1]>-15;
   r.label.style.left=(show&&p?p[0]:-100)+'px';r.label.style.top=(show&&b?b[3]+10:-100)+'px';r.label.style.opacity=label?String(1-fog):'0';r.label.style.pointerEvents=label?'auto':'none';r.label.tabIndex=label?0:-1;
   r.shadow.style.opacity=show&&b&&mode!=='furniture'?String((1-fog)*.85):'0';if(show&&b){r.shadow.style.left=((b[0]+b[2])/2)+'px';r.shadow.style.top=(b[3]+7)+'px';r.shadow.style.width=((b[2]-b[0])*.80)+'px';r.shadow.style.height=((b[2]-b[0])*.19)+'px'}
  });
  if(mode==='focus'&&rooms[selected]){
   const placed=[],dining=selected===1;
   for(const b of hotspotLayer.children){
    const idx=Number(b.dataset.anchor),a=anchors[selected]?.[idx],p=a&&project(local(selected,a)),line=leaders.children[idx];if(line)line.style.display='none';
    b.hidden=!(p&&zoom>.65);if(b.hidden)continue;
    const bw=b.offsetWidth||64,bh=b.offsetHeight||38,x=clamp(p[0],bw/2+7,w-bw/2-7),y=clamp(p[1]+(captionOffsets[memoryIds[selected]]?.[idx]??0),bh/2+7,h-bh/2-7);
    const shifts=dining?[0,-32,32,-64,64,-96,96,-128,128]:[0,-48,48,-96,96,-144,144,-192,192];
    const offsets=shifts.flatMap(dy=>shifts.map(dx=>({dx,dy}))).sort((a,b)=>Math.hypot(a.dx,a.dy)-Math.hypot(b.dx,b.dy));
    const fits=(cx,cy)=>!placed.some(r=>Math.abs(r.x-cx)<(r.w+bw)/2+7&&Math.abs(r.y-cy)<(r.h+bh)/2+7);
    let chosen=null;
    for(const {dx,dy} of offsets){const cx=clamp(x+dx,bw/2+7,w-bw/2-7),cy=clamp(y+dy,bh/2+7,h-bh/2-7);if(fits(cx,cy)){chosen={x:cx,y:cy};break}}
    if(!chosen&&dining){const candidates=[];for(let cy=bh/2+7;cy<=h-bh/2-7;cy+=12)for(let cx=bw/2+7;cx<=w-bw/2-7;cx+=12)if(fits(cx,cy))candidates.push({x:cx,y:cy});chosen=candidates.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0]}
    if(!chosen){b.hidden=true;continue}
    placed.push({...chosen,w:bw,h:bh});b.style.left=chosen.x+'px';b.style.top=chosen.y+'px';
    if(line&&Math.hypot(chosen.x-p[0],chosen.y-p[1])>18){line.setAttribute('x1',p[0]);line.setAttribute('y1',p[1]);line.setAttribute('x2',chosen.x);line.setAttribute('y2',chosen.y);line.style.display=''}
   }
  }
  const plane=host.querySelector('.beFurniturePlane');
  if(album){
   album.group.visible=furniture?.route==='daily';const progress=furniture?.ready?1:clamp((t-(furniture?.start??t))/630,0,1),q=progress*progress*(3-2*progress);
   album.group.position.copy(vec(memoryPositions[0])).add(new T.Vector3(.24,.70,.51).lerp(new T.Vector3(.30,1.12,.65),q));album.group.scale.setScalar(.12+.88*q);
   album.group.quaternion.slerp(albumRotation,reduced?1:1-Math.exp(-dt/42));album.group.updateMatrixWorld(true);
  }
  if(plane){
   const ready=furniture?.ready;
   if(furniture?.route==='daily'){
    // All album content is a real GPU texture on the paper or cover, never a projected DOM panel.
    plane.style.visibility='hidden';plane.style.transform='none';
    if(ready&&album){
     if(turning){const turn=turning;turn.start??=t;const f=reduced?1:clamp((t-turn.start)/680,0,1),q=f*f*(3-2*f);
      album.turn(turn.direction,q);
      if(f>=1){album.stop();album.setSpread(turn.next);albumView=turn.next;turning=null;turn.commit()}
     }else if(plane.__albumView&&plane.__albumView!==albumView){albumView=plane.__albumView;album.setSpread(albumView)}
     if(folding){const fold=folding;fold.start??=t;const f=reduced?1:clamp((t-fold.start)/720,0,1),q=f*f*(3-2*f);foldValue=fold.from+(fold.to-fold.from)*q;album.setClosed(foldValue);if(f>=1){folding=null;fold.commit()}}
     albumEdges=[];
     const normal=new T.Vector3(0,0,1).applyQuaternion(album.group.quaternion);
     if(!turning&&!folding&&foldValue<.01&&normal.dot(forward)>.45){
      for(const direction of [-1,1]){const outer=direction*1.10,inner=direction*.58;
       const top=project(album.edgeWorld(direction,outer,.80)),bottom=project(album.edgeWorld(direction,outer,-.80)),inside=project(album.edgeWorld(direction,inner,0));
       if(top&&bottom&&inside){const x=(top[0]+bottom[0])/2,y=(top[1]+bottom[1])/2;albumEdges.push({direction,top,bottom,dx:inside[0]-x,dy:inside[1]-y})}
      }
     }
    }
   }else{
    plane.style.visibility='hidden';
   }
  }
  const shadowEnabled=renderer.shadowMap.enabled;renderer.shadowMap.enabled=false;
  try{renderer.render(scene,camera)}finally{renderer.shadowMap.enabled=shadowEnabled}
  host.dataset.memoryTriangles=String(triangles);host.dataset.memoryTotalTriangles=String(rooms.reduce((s,r)=>s+r.count,0));host.dataset.memoryCalls=String(renderer.info.render.calls);host.dataset.memoryVisible=String(visible);host.dataset.memoryZoom=zoom.toFixed(4);host.dataset.memoryMode=mode;host.dataset.memoryYaw=yaw.toFixed(4);host.dataset.memoryPitch=pitch.toFixed(4);host.dataset.memoryFurniture=furniture?.route||'';host.dataset.memoryFurnitureReady=String(!!furniture?.ready);host.dataset.memoryDiningIntact=String(furniture?.route==='meals'&&rooms[1]?.opaque?.visible===true&&rooms[1]?.feature?.visible===true);host.dataset.memoryAlbumTurning=String(!!turning);host.dataset.memoryAlbumClosed=foldValue.toFixed(3);host.dataset.memoryAlbumRotation=album?.group.quaternion.toArray().map(x=>x.toFixed(3)).join(',')||'';
 }
 function albumTurn(e){if(furniture?.route!=='daily'||!furniture.ready||turning||folding||foldValue>.01||!album||!albumView)return;const {direction,commit,next}=e.detail||{};if(typeof commit!=='function'||![-1,1].includes(direction)||!next)return;e.preventDefault();album.beginTurn(direction,albumView,next);turning={direction,commit,next,start:null}}
 function albumClose(e){if(furniture?.route!=='daily'||!furniture.ready||turning||folding||!album)return;const {closed,commit}=e.detail||{};if(typeof commit!=='function')return;e.preventDefault();folding={from:foldValue,to:closed?1:0,commit,start:null};targetZoom=closed?2.05:1.72}
 function albumReset(){if(furniture?.route!=='daily')return;albumRotation.identity();targetZoom=foldValue>.5?2.05:1.72}
 function albumEdgeAt(x,y){for(const edge of albumEdges){const [ax,ay]=edge.top,[bx,by]=edge.bottom,dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy;if(!len)continue;const u=((x-ax)*dx+(y-ay)*dy)/len;if(u<0||u>1)continue;if(Math.hypot(x-ax-u*dx,y-ay-u*dy)<22)return edge}return null}
 host.addEventListener('be-album-turn',albumTurn);host.addEventListener('be-album-close',albumClose);host.addEventListener('be-album-reset',albumReset);
 function setTheme(key){if(key!==themeKey){const active=!!album,rotation=albumRotation.clone(),value=folding?folding.to:foldValue;if(turning)turning.commit();if(folding)folding.commit();themeKey=key;build();if(active){buildAlbum();foldValue=value;albumRotation.copy(rotation);album.setClosed(value)}}}
 function setTone(value){dark=!!value;for(const r of rooms)for(const o of r.group.children)o.material.uniforms.memoryBackground.value.setScalar(dark?.09:1)}
 function dispose(){if(closed)return;closed=true;host.removeEventListener('be-album-turn',albumTurn);host.removeEventListener('be-album-close',albumClose);host.removeEventListener('be-album-reset',albumReset);clearAlbum();clearModels();layer.remove();shadows.remove();hotspotLayer.remove();leaders.remove();for(const key of ['memoryTriangles','memoryTotalTriangles','memoryCalls','memoryVisible','memoryZoom','memoryMode','memoryYaw','memoryPitch','memoryFurniture','memoryFurnitureReady'])delete host.dataset[key]}
 build();notify();
 return {render,zoomBy,dragBy,orbitBy,panBy,tap,overview,focus,approach,back,albumEdgeAt,setTheme,setTone,dispose,get mode(){return mode},get furnitureRoute(){return furniture?.route}};
}
