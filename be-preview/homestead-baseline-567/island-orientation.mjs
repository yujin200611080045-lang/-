// Native viewport first, inertial fallback for portrait-locked mobile browsers.
export function orientationLayout(width,height,preference='auto',physical=0){
 const native=width>height;
 const landscape=preference==='auto'?(native||Math.abs(physical)===90):preference==='landscape';
 const rotated=landscape!==native;
 return {landscape,rotated,...(rotated&&physical===-90?{angle:-90}:{})};
}
// Ignore a phone lying flat or ambiguous diagonal positions. Return null to
// preserve the last stable reading. Gamma is positive with the right edge down.
export function physicalAngle(beta,gamma){
 if(!Number.isFinite(beta)||!Number.isFinite(gamma))return null;
 const b=Math.abs(beta),g=Math.abs(gamma);
 if(g>=55&&b<=65)return gamma>0?-90:90;
 if(b>=40&&g<=35)return 0;
 return null;
}
export function toLogicalPoint(rect,width,height,x,y,rotated=false){
 if(!rect.width||!rect.height)return [0,0];
 if(rotated===-90)return [(rect.bottom??rect.top+rect.height)-y,(x-rect.left)].map((n,i)=>n*[width/rect.height,height/rect.width][i]);
 return rotated?[(y-rect.top)*width/rect.height,(rect.right-x)*height/rect.width]:
  [(x-rect.left)*width/rect.width,(y-rect.top)*height/rect.height];
}
export function localPoint(element,x,y){
 const rect=element.getBoundingClientRect(),shell=element.closest('[data-island-rotated="true"]');
 return toLogicalPoint(rect,element.clientWidth,element.clientHeight,x,y,shell?(Number(shell.dataset.islandAngle)||90):false);
}
let motionPermission='unknown',motionRequest;
export function requestIslandMotion(force=false){
 const permission=window.DeviceOrientationEvent?.requestPermission;
 if(typeof permission!=='function')return Promise.resolve('available');
 if(!force&&motionPermission!=='unknown')return Promise.resolve(motionPermission);
 if(motionRequest)return motionRequest;
 // Called synchronously from a real tap (iOS requires user activation).
 if(!force){try{if(['portrait','landscape'].includes(localStorage.getItem('be-homestead-screen-v2')))return Promise.resolve('fixed')}catch{}}
 try{motionRequest=Promise.resolve(permission.call(window.DeviceOrientationEvent)).then(value=>motionPermission=value).catch(()=> 'unavailable').finally(()=>{motionRequest=null});return motionRequest}
 catch{return Promise.resolve('unavailable')}
}
export function attachIslandOrientation(stage,signal,{onChange=()=>{},onMotion=()=>{}}={}){
 const shell=stage.parentElement,root=document.documentElement,key='be-homestead-screen-v2';
 const normalize=v=>['portrait','landscape'].includes(v)?v:'auto';
 let value='auto';
 try{value=normalize(localStorage.getItem(key))}catch{}
 let previous='',physical=0,candidate=null,timer=0,motionSeen=false;
 function update(){
  if(signal.aborted)return;
  const width=innerWidth||root.clientWidth,height=innerHeight||root.clientHeight;
  const next=orientationLayout(width,height,value,physical);
  const layout=next.landscape?'landscape':'portrait',rotated=String(next.rotated),angle=next.rotated?(next.angle??90):0;
  shell.dataset.islandLayout=layout;shell.dataset.islandRotated=rotated;shell.dataset.islandAngle=String(angle);
  stage.dataset.islandLandscape=String(next.landscape);
  root.dataset.beIslandLayout=layout;root.dataset.beIslandRotated=rotated;root.dataset.beIslandAngle=String(angle);
  const signature=[layout,rotated,angle,width,height].join(':');
  if(signature!==previous){previous=signature;window.dispatchEvent(new Event('be-island-orientationchange'))}
 }
 function sensor(event){
  const angle=physicalAngle(event.beta,event.gamma);
  if(Number.isFinite(event.beta)&&Number.isFinite(event.gamma)&&!motionSeen){motionSeen=true;onMotion(true)}
  if(angle===null){clearTimeout(timer);candidate=null;return}
  if(angle===candidate)return;candidate=angle;clearTimeout(timer);
  if(angle===physical)return;
  // Stability delay prevents flashing through portrait while passing diagonally.
  timer=setTimeout(()=>{if(!signal.aborted){physical=angle;update()}},220);
 }
 function set(next){value=normalize(next);try{localStorage.setItem(key,value)}catch{};update();onChange(value)}
 window.addEventListener('resize',update,{signal});
 window.addEventListener('orientationchange',update,{signal});
 window.visualViewport?.addEventListener('resize',update,{signal});
 window.addEventListener('deviceorientation',sensor,{signal,passive:true});
 screen.orientation?.addEventListener?.('change',update,{signal});
 signal.addEventListener('abort',()=>{
  clearTimeout(timer);
  delete shell.dataset.islandLayout;delete shell.dataset.islandRotated;delete shell.dataset.islandAngle;delete stage.dataset.islandLandscape;
  delete root.dataset.beIslandLayout;delete root.dataset.beIslandRotated;delete root.dataset.beIslandAngle;
  window.dispatchEvent(new Event('be-island-orientationchange'));
 },{once:true});
 update();
 return {set,get:()=>value,update,motionSeen:()=>motionSeen};
}
