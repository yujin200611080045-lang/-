// Safari and embedded iOS browsers may lock the real viewport in portrait.
// Rotate only the island shell as a fallback; its CSS layout and WebGL canvas
// use landscape logical dimensions, not a stretched portrait render.
export function orientationLayout(width,height,preference='auto'){
 const native=width>height;
 const rotated=preference==='landscape'&&!native;
 return {landscape:native||rotated,rotated};
}
export function toLogicalPoint(rect,width,height,x,y,rotated=false){
 if(!rect.width||!rect.height)return [0,0];
 return rotated?[(y-rect.top)*width/rect.height,(rect.right-x)*height/rect.width]:
  [(x-rect.left)*width/rect.width,(y-rect.top)*height/rect.height];
}
export function localPoint(element,x,y){
 const rect=element.getBoundingClientRect();
 return toLogicalPoint(rect,element.clientWidth,element.clientHeight,x,y,!!element.closest('[data-island-rotated="true"]'));
}
export function attachIslandOrientation(stage,button,signal,{preference='auto',onChange=()=>{}}={}){
 const shell=stage.parentElement,key='be-homestead-screen-v1';
 let value=preference==='landscape'?'landscape':'auto';
 try{const cached=localStorage.getItem(key);if(cached==='auto'||cached==='landscape')value=cached}catch{}
 function update(){
  if(signal.aborted)return;
  // Layout viewport, not device sensors (which need permission) or the keyboard's visual viewport.
  const width=document.documentElement.clientWidth||innerWidth,height=document.documentElement.clientHeight||innerHeight;
  const next=orientationLayout(width,height,value);
  shell.dataset.islandLayout=next.landscape?'landscape':'portrait';
  shell.dataset.islandRotated=String(next.rotated);
  stage.dataset.islandLandscape=String(next.landscape);
  button.textContent=value==='landscape'?(next.rotated?'竖屏':'自动'):'横屏';
  button.title=value==='landscape'?'恢复自动竖屏／横屏':'横屏显示（即使设备锁定竖屏）';
  button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(value==='landscape'));
 }
 function set(next){value=next==='landscape'?'landscape':'auto';try{localStorage.setItem(key,value)}catch{};update();onChange(value)}
 button.addEventListener('click',()=>set(value==='landscape'?'auto':'landscape'),{signal});
 window.addEventListener('resize',update,{signal});
 window.addEventListener('orientationchange',update,{signal});
 window.visualViewport?.addEventListener('resize',update,{signal});
 screen.orientation?.addEventListener?.('change',update,{signal});
 signal.addEventListener('abort',()=>{delete shell.dataset.islandLayout;delete shell.dataset.islandRotated;delete stage.dataset.islandLandscape},{once:true});
 update();
 return {set,get:()=>value,update};
}
