// Original sixfold geometry. No external image assets or animation dependencies.
const colorOK=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
const number=(v,d,min,max)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):d;
export function normalizeSnowflake(value={}){
 const a=value||{};
 return {
  photo:typeof a.photo==='string'&&/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(a.photo)?a.photo:'',
  shape:['classic','fern','crystal'].includes(a.shape)?a.shape:'classic',
  thickness:number(a.thickness,14,8,23),opacity:number(a.opacity,1,0,1),
  zoom:number(a.zoom,1,1,3),x:number(a.x,50,0,100),y:number(a.y,50,0,100),
  angle:wrapAngle(number(a.angle,0,-360,360)),color:colorOK(a.color)?a.color:'#bdd9ed',
  autoColor:a.autoColor!==false,photoColor:colorOK(a.photoColor)?a.photoColor:'#bdd9ed',
  density:number(a.density,0.65,0,1),size:number(a.size,1,.5,1.8),
  shadow:a.shadow===true,glow:a.glow===true,
 };
}
export function wrapAngle(a){return ((a%360)+360)%360}
export function angleDelta(a,b){return ((a-b+540)%360)-180}
export function snowColor(a){return a.autoColor?a.photoColor:a.color}
function snowShape(a){
 const branch=a.shape==='fern'?'M0 -22 -24 -46 M0 -22 24 -46 M0 -49 -20 -69 M0 -49 20 -69 M0 -73 -11 -89 M0 -73 11 -89':a.shape==='crystal'?'M0 -29 -27 -56 M0 -29 27 -56 M0 -59 -15 -76 M0 -59 15 -76 M0 -92 -11 -79 0 -66 11 -79Z':'M0 -32 -29 -61 M0 -32 29 -61 M0 -64 -17 -82 M0 -64 17 -82';
 const arms=Array.from({length:6},(_,i)=>'<g transform="rotate('+i*60+')"><path d="M0 0V-94" stroke-width="'+a.thickness+'"/><path d="'+branch+'" stroke-width="'+(a.thickness*.77)+'"/></g>').join('');
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-112 -112 224 224"><g fill="none" stroke="white" stroke-linecap="round" stroke-linejoin="round">'+arms+'</g></svg>';
}
export function snowflakeMarkup(value){
 const a=normalizeSnowflake(value),mask='url(&quot;data:image/svg+xml,'+encodeURIComponent(snowShape(a))+'&quot;)';
 const background=a.photo?'transparent':'radial-gradient(circle at 68% 25%, #ffffff 0%, transparent 22%), linear-gradient(142deg,#ecf7ff 4%,#a7c8df 44%,#7895b0 75%,#e4f2ff)';
 return '<div class="beSnowStage" style="--snow-color:'+snowColor(a)+'"><div class="beSnowRotor" style="transform:rotate('+a.angle+'deg);opacity:'+a.opacity+';'+(a.shadow?'filter:drop-shadow(0 4px 5px #0004) ':'')+(a.glow?(a.shadow?'':'filter:')+'drop-shadow(0 0 6px '+snowColor(a)+')':'')+'"><div class="beSnowMask" style="-webkit-mask-image:'+mask+';mask-image:'+mask+';background:'+background+';background-size:cover;background-position:'+a.x+'% '+a.y+'%">'+(a.photo?'<img src="'+a.photo+'" alt="" draggable="false" style="object-position:'+a.x+'% '+a.y+'%;transform:scale('+a.zoom+');transform-origin:'+a.x+'% '+a.y+'%">':'')+'</div></div><div class="beSnowParticles" aria-hidden="true"></div></div>';
}
export async function extractSnowColor(photo){
 if(!photo)return '#bdd9ed';
 try{
  const img=new Image();img.src=photo;await img.decode();
  const c=document.createElement('canvas');c.width=c.height=24;const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0,24,24);const data=ctx.getImageData(0,0,24,24).data;
  let r=0,g=0,b=0,n=0;
  for(let i=0;i<data.length;i+=4){if(data[i+3]<128)continue;const w=.25+(Math.max(data[i],data[i+1],data[i+2])-Math.min(data[i],data[i+1],data[i+2]))/255;r+=data[i]*w;g+=data[i+1]*w;b+=data[i+2]*w;n+=w}
  if(!n)return '#bdd9ed';
  return '#'+[r,g,b].map(v=>Math.round(v/n).toString(16).padStart(2,'0')).join('');
 }catch{return '#bdd9ed'}
}
// Rotation starts only after actual movement. Stationary long presses remain
// available to the desktop's existing drag-and-drop controller.
export function mountSnowflake(tile,value,{onTap=()=>{},onAngle=()=>{}}={}){
 const a=normalizeSnowflake(value),stage=tile.querySelector('.beSnowStage'),rotor=stage.querySelector('.beSnowRotor'),particles=stage.querySelector('.beSnowParticles');
 let angle=a.angle,gesture=null,frame=0,lastEmit=0,suppress=0;
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const active=()=>stage.isConnected&&!document.hidden&&!tile.closest('[inert]')&&!tile.closest('[data-dragging="true"]');
 const pointAngle=(x,y)=>{const r=stage.getBoundingClientRect();return Math.atan2(y-r.top-r.height/2,x-r.left-r.width/2)*180/Math.PI};
 const render=()=>{angle=wrapAngle(angle);rotor.style.transform='rotate('+angle+'deg)'};
 function emit(speed){
  const now=performance.now();if(reduced()||!a.density||particles.childElementCount>=18||now-lastEmit<Math.max(45,190-100*a.density-Math.abs(speed)*70))return;
  lastEmit=now;const flake=document.createElement('span');flake.className='beSnowParticle';flake.textContent='❄︎';
  flake.style.setProperty('--sx',(18+Math.random()*64)+'%');flake.style.setProperty('--sy',(12+Math.random()*62)+'%');flake.style.setProperty('--dx',(-35+Math.random()*70)+'px');flake.style.setProperty('--dy',(40+Math.random()*78)+'px');flake.style.setProperty('--spin',(-180+Math.random()*360)+'deg');flake.style.setProperty('--dur',(650+Math.random()*650)+'ms');flake.style.fontSize=(6+Math.random()*8)*a.size+'px';
  particles.append(flake);flake.addEventListener('animationend',()=>flake.remove(),{once:true});
 }
 function cancelFrame(){if(frame)cancelAnimationFrame(frame);frame=0}
 function coast(velocity){
  let last=performance.now();
  function tick(now){frame=0;if(!active())return;if(reduced()||Math.abs(velocity)<.012){onAngle(angle);return}
   const dt=Math.min(now-last,35);last=now;angle+=velocity*dt;velocity*=Math.exp(-dt/260);render();emit(velocity);frame=requestAnimationFrame(tick)}
  if(!reduced()&&Math.abs(velocity)>.025)frame=requestAnimationFrame(tick);else onAngle(angle);
 }
 stage.addEventListener('pointerdown',e=>{
  if(e.button!==0||gesture||!active())return;cancelFrame();gesture={id:e.pointerId,x:e.clientX,y:e.clientY,angle:pointAngle(e.clientX,e.clientY),time:performance.now(),speed:0,moved:false};
 });
 stage.addEventListener('pointermove',e=>{
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  if(!active()){gesture=null;return}
  if(!g.moved){if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<8)return;g.moved=true;tile.closest('.beDesktopPages')?.dispatchEvent(new CustomEvent('be-widget-swipe'));try{stage.setPointerCapture(e.pointerId)}catch{}}
  const now=performance.now(),next=pointAngle(e.clientX,e.clientY),delta=angleDelta(next,g.angle);
  angle+=delta;g.speed=Math.max(-1.6,Math.min(1.6,delta/Math.max(8,now-g.time)));g.angle=next;g.time=now;render();emit(g.speed);
  suppress=Date.now()+500;if(e.cancelable)e.preventDefault();
 });
 function finish(e,cancelled=false){const g=gesture;if(!g||g.id!==e.pointerId)return;gesture=null;if(!g.moved)return;suppress=Date.now()+500;
  if(cancelled||!active())return;coast(performance.now()-g.time<100?g.speed:0);
 }
 stage.addEventListener('pointerup',e=>finish(e));
 stage.addEventListener('pointercancel',e=>finish(e,true));
 stage.addEventListener('lostpointercapture',e=>finish(e,true));
 stage.addEventListener('pointerleave',e=>{if(gesture&&!gesture.moved&&e.pointerType==='mouse')gesture=null});
 const clickTarget=tile.classList.contains('beSnowTile')?tile:stage;
 clickTarget.addEventListener('click',e=>{if(Date.now()<suppress){e.preventDefault();e.stopPropagation();return}onTap()});
 clickTarget.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onTap()}});
 return {getAngle:()=>angle,stop(){cancelFrame();gesture=null;particles.replaceChildren()}};
}
