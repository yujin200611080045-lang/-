import * as T from './park-vendor/three.module.js';
import {buildMemoryMeshes,memoryPositions,memorySizes,memoryNames,memoryActions} from './phone-couple-memory-models.mjs?v=2';
import {roomThemes} from './phone-couple-room-state.mjs?v=7';
const vertex='attribute vec3 memoryColor; attribute float memoryAlpha; varying vec3 vN,vC; varying float vA; void main(){vN=normal;vC=memoryColor;vA=memoryAlpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const fragment='uniform float memoryFog;uniform vec3 memoryBackground; varying vec3 vN,vC; varying float vA; void main(){vec3 n=normalize(vN);float d=max(dot(n,normalize(vec3(-.65,1.6,1.))),0.);float f=max(dot(n,normalize(vec3(1.,.5,-.6))),0.);float k=.78+.22*d+.07*f;gl_FragColor=vec4(mix(clamp(vC*k+vec3(.018),0.,1.),memoryBackground,memoryFog),vA);}';
const vec=a=>new T.Vector3(...a),clamp=T.MathUtils.clamp;
const focal=7.8,tanHalf=2.42/focal;
const overviewCenter=vec([-2,-.8,-2]);
const roomCenter=i=>vec(memoryPositions[i]).add(new T.Vector3(0,.9,0));
export function createMemoryWorld(renderer,host,{palette='neutral',dark=false,preview=false,instantOverview=false,onMode=()=>{},onNavigate=()=>{},onReturn=()=>{}}={}){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.28,200);
 let closed=false,mode=preview?'preview':'overview',selected=0,zoom=preview?.72:instantOverview?.39:.86,targetZoom=preview?.72:.39,yaw=Math.PI/4,pitch=.49,center=instantOverview&&!preview?overviewCenter.clone():roomCenter(0),targetCenter=preview?roomCenter(0):overviewCenter.clone(),last=0,returning=false,themeKey=palette,rooms=[],furniture=null;
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches??false;
 const layer=document.createElement('div');layer.className='beMemoryLabels';host.append(layer);
 const shadows=document.createElement('div');shadows.className='beMemoryShadows';host.prepend(shadows);
 const hotspotLayer=document.createElement('div');hotspotLayer.className='beMemoryHotspots';host.append(hotspotLayer);
 const anchors=[[[.32,.64,.32],[-1.38,1.4,.87],[.01,1.62,-1.35]],[[.26,.95,.29],[-.91,1.06,-.49]],[[.13,.91,-.83],[-.98,1.2,-.84],[.51,1.07,-1.027]],[[-.75,.58,-.34],[0,.21,.76]],[[.69,1.14,-.81],[-.75,.65,.46]],[[.58,1.12,-1.24],[-.94,.98,-.38]]];
 const right=new T.Vector3(),up=new T.Vector3(),forward=new T.Vector3(),vertical=new T.Vector3(0,1,0);
 function basis(){forward.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));right.crossVectors(vertical,forward).normalize();up.crossVectors(forward,right).normalize()}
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
 function clearModels(){for(const r of rooms){for(const o of r.group.children){o.geometry.dispose();o.material.dispose()}scene.remove(r.group);r.label.remove();r.shadow.remove()}rooms=[]}
 function build(){
  clearModels();
  rooms=buildMemoryMeshes(themeKey==='neutral'?null:roomThemes[themeKey]||null).map((r,i)=>{
   const group=new T.Group(),opaque=mesh(r.opaque),glass=mesh(r.glass,true);
   if(opaque)group.add(opaque);if(glass)group.add(glass);
   group.position.copy(vec(memoryPositions[i]));group.scale.setScalar(memorySizes[i]);scene.add(group);
   const label=document.createElement('button');label.className='beMemoryLabel';label.type='button';label.textContent=memoryNames[i];label.onclick=()=>focus(i);layer.append(label);
   const shadow=document.createElement('div');shadow.className='beMemoryShadow';shadows.append(shadow);
   return {group,label,shadow,count:(r.opaque.length+r.glass.length)/30,hit:null};
  });
 }
 function notify(){hotspotLayer.replaceChildren();if(mode==='focus')memoryActions[selected].forEach(([label,route],i)=>{const b=document.createElement('button');b.type='button';b.className='beMemoryHotspot';b.textContent=label;b.disabled=!route;b.setAttribute('aria-label',label+(route?'':'，待开放'));b.onclick=()=>{if(route){if(['daily','meals'].includes(route)&&!preview)approach(route);else onNavigate(route)}};b.dataset.anchor=String(i);hotspotLayer.append(b)});onMode({mode,selected,name:memoryNames[selected],actions:mode==='focus'?memoryActions[selected]:[]})}
 function approach(route){if(furniture)return;const a=route==='daily'?[-1.34,1.4,.88]:[.26,.82,.29],angle=selected===1?-.19:0,ca=Math.cos(angle),sa=Math.sin(angle);targetCenter.copy(new T.Vector3(a[0]*ca+a[2]*sa,a[1],-a[0]*sa+a[2]*ca).multiplyScalar(memorySizes[selected]).add(rooms[selected].group.position));targetZoom=2.25;furniture={route,start:null,fromYaw:yaw,fromPitch:pitch};hotspotLayer.replaceChildren()}
 function overview(){if(furniture){yaw=Math.PI/4;pitch=.49}furniture=null;returning=false;mode='overview';targetZoom=.39;targetCenter.copy(overviewCenter);notify()}
 function focus(i){
  if(closed||!Number.isInteger(i)||i<0||i>=rooms.length)return;
  furniture=null;selected=i;targetZoom=.86;targetCenter.copy(roomCenter(i));
  returning=false;mode='focus';notify()
 }
 function zoomBy(factor){if(furniture)return;if(closed||!Number.isFinite(factor)||factor<=0)return;returning=false;targetZoom=clamp(targetZoom*factor,.24,1.45);if(targetZoom<.77&&mode==='focus')overview()}
 function panBy(dx,dy){basis();const k=2*tanHalf*focal/(Math.max(1,host.clientWidth)*targetZoom);targetCenter.addScaledVector(right,-dx*k).addScaledVector(up,dy*k);targetCenter.clampScalar(-35,35)}
 function orbitBy(dx,dy){yaw=clamp(yaw-dx*.006,.12,1.44);pitch=clamp(pitch+dy*.004,.19,.82)}
 function dragBy(dx,dy){if(furniture)return;if(mode==='overview')panBy(dx,dy);else orbitBy(dx,dy)}
 function tap(x,y){if(mode!=='overview')return;const hits=rooms.map((r,i)=>({r,i})).filter(({r})=>r.hit&&x>=r.hit.b[0]&&x<=r.hit.b[2]&&y>=r.hit.b[1]&&y<=r.hit.b[3]).sort((a,b)=>a.r.hit.d-b.r.hit.d);if(hits.length)focus(hits[0].i)}
 function render(t){
  if(closed)return;
  const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
  const dt=last?Math.min(80,t-last):50;last=t;
  const ease=reduced?1:1-Math.pow(.84,dt/33);zoom+=(targetZoom-zoom)*ease;center.lerp(targetCenter,ease);
  if(returning&&Math.abs(zoom-targetZoom)<.008&&center.distanceTo(targetCenter)<.06){onReturn();return}
  if(furniture){furniture.start??=t;const f=clamp((t-furniture.start)/460,0,1),q=f*f*(3-2*f);yaw=furniture.fromYaw+((furniture.route==='daily'?Math.PI/2:0)-furniture.fromYaw)*q;pitch=furniture.fromPitch+((furniture.route==='daily'?0:Math.PI/2-.015)-furniture.fromPitch)*q;if(f>=1||reduced){const route=furniture.route;furniture=null;onNavigate(route);return}}
  basis();const distance=focal/zoom;
  camera.aspect=w/h;camera.fov=2*Math.atan(tanHalf*h/w)*180/Math.PI;camera.position.copy(center).addScaledVector(forward,distance);camera.up.copy(up);camera.lookAt(center);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  function project(p){const q=p.clone().sub(center),d=distance-q.dot(forward);if(d<=.28)return null;const k=w/(2*tanHalf*d);return [w/2+q.dot(right)*k,h/2-q.dot(up)*k,d]}
  let visible=0,triangles=0;
  rooms.forEach((r,i)=>{
   const scale=memorySizes[i],offset=vec(memoryPositions[i]);
   if(!reduced)offset.add(new T.Vector3(Math.sin(t/4500+i*1.7)*.06,Math.sin(t/(2100+i*170)+i*1.3)*.09,0));
   r.group.position.copy(offset);
   const p=project(offset.clone().add(new T.Vector3(0,1.05*scale,0)));
   let b=null,show=false;if(p){const points=[];for(const x of [-2.15,2.15])for(const y of [-.23,2.66])for(const z of [-2.15,2.15]){const q=project(offset.clone().add(new T.Vector3(x,y,z).multiplyScalar(scale)));if(q)points.push(q)}if(points.length===8){b=[Math.min(...points.map(q=>q[0])),Math.min(...points.map(q=>q[1])),Math.max(...points.map(q=>q[0])),Math.max(...points.map(q=>q[1]))];show=b[2]>0&&b[0]<w&&b[3]>0&&b[1]<h&&p[2]<95}}
   if(mode==='preview'&&i!==0||mode==='focus'&&zoom>.79&&i!==selected)show=false;
   const reveal=i===5&&i!==selected?clamp((.58-zoom)/.15,0,1):1;if(reveal<.025)show=false;
   const fog=p?1-(1-clamp((p[2]-11)*.010,0,.30))*reveal:0;
   r.group.visible=show;
   if(show){visible++;triangles+=r.count;for(const o of r.group.children)o.material.uniforms.memoryFog.value=fog}
   r.hit=show&&reveal>.45?{b,d:p[2]}:null;
   const label=show&&reveal>.55&&mode==='overview'&&b[0]>-10&&b[2]<w+10&&b[3]<h-12&&b[1]>-15;
   r.label.style.left=(show?p[0]:-100)+'px';r.label.style.top=(show?b[3]+10:-100)+'px';r.label.style.opacity=label?String(1-fog):'0';r.label.style.pointerEvents=label?'auto':'none';r.label.tabIndex=label?0:-1;
   r.shadow.style.opacity=show?String((1-fog)*.85):'0';if(show){r.shadow.style.left=((b[0]+b[2])/2)+'px';r.shadow.style.top=(b[3]+7)+'px';r.shadow.style.width=((b[2]-b[0])*.80)+'px';r.shadow.style.height=((b[2]-b[0])*.19)+'px'}
  });
  if(mode==='focus'){const room=rooms[selected];if(room){const angle=[0,-.19,.13,.20,-.25,.07][selected],ca=Math.cos(angle),sa=Math.sin(angle);for(const b of hotspotLayer.children){const a=anchors[selected]?.[Number(b.dataset.anchor)];const p=a&&project(new T.Vector3(a[0]*ca+a[2]*sa,a[1],-a[0]*sa+a[2]*ca).multiplyScalar(memorySizes[selected]).add(room.group.position));const visible=p&&zoom>.65&&p[0]>18&&p[0]<w-18&&p[1]>10&&p[1]<h-20;b.hidden=!visible;if(visible){b.style.left=p[0]+'px';b.style.top=p[1]+'px'}}}}
  const shadowEnabled=renderer.shadowMap.enabled;renderer.shadowMap.enabled=false;
  try{renderer.render(scene,camera)}finally{renderer.shadowMap.enabled=shadowEnabled}
  host.dataset.memoryTriangles=String(triangles);host.dataset.memoryTotalTriangles=String(rooms.reduce((s,r)=>s+r.count,0));host.dataset.memoryCalls=String(renderer.info.render.calls);host.dataset.memoryVisible=String(visible);host.dataset.memoryZoom=zoom.toFixed(4);host.dataset.memoryMode=mode;
 }
 function setTheme(key){if(key!==themeKey){themeKey=key;build()}}
 function setTone(value){dark=!!value;for(const r of rooms)for(const o of r.group.children)o.material.uniforms.memoryBackground.value.setScalar(dark?.09:1)}
 function dispose(){if(closed)return;closed=true;clearModels();layer.remove();shadows.remove();hotspotLayer.remove();for(const key of ['memoryTriangles','memoryTotalTriangles','memoryCalls','memoryVisible','memoryZoom','memoryMode'])delete host.dataset[key]}
 build();notify();
 return {render,zoomBy,dragBy,orbitBy,panBy,tap,overview,focus,setTheme,setTone,dispose,get mode(){return mode}};
}
