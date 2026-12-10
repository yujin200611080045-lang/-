// Safari and embedded iOS browsers may lock the real viewport in portrait.
// Rotate only the island shell as a fallback; its CSS layout and WebGL canvas
// use landscape logical dimensions, not a stretched portrait render.
export function orientationLayout(width,height,preference='auto'){
 const native=width>height;
 const landscape=preference==='auto'?native:preference==='landscape';
 return {landscape,rotated:landscape!==native};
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
// A single layout state drives the island and the body-level music overlay.
export function attachIslandOrientation(stage,signal,{onChange=()=>{}}={}){
 const shell=stage.parentElement,root=document.documentElement,key='be-homestead-screen-v2';
 const normalize=v=>['portrait','landscape'].includes(v)?v:'auto';
 let value='auto';
 try{value=normalize(localStorage.getItem(key))}catch{}
 let previous='';
 function update(){
  if(signal.aborted)return;
  const width=innerWidth||root.clientWidth,height=innerHeight||root.clientHeight;
  const next=orientationLayout(width,height,value);
  const layout=next.landscape?'landscape':'portrait',rotated=String(next.rotated);
  shell.dataset.islandLayout=layout;shell.dataset.islandRotated=rotated;
  stage.dataset.islandLandscape=String(next.landscape);
  root.dataset.beIslandLayout=layout;root.dataset.beIslandRotated=rotated;
  const signature=[layout,rotated,width,height].join(':');
  if(signature!==previous){previous=signature;window.dispatchEvent(new Event('be-island-orientationchange'))}
 }
 function set(next){value=normalize(next);try{localStorage.setItem(key,value)}catch{};update();onChange(value)}
 window.addEventListener('resize',update,{signal});
 window.addEventListener('orientationchange',update,{signal});
 screen.orientation?.addEventListener?.('change',update,{signal});
 signal.addEventListener('abort',()=>{
  delete shell.dataset.islandLayout;delete shell.dataset.islandRotated;delete stage.dataset.islandLandscape;
  delete root.dataset.beIslandLayout;delete root.dataset.beIslandRotated;
  window.dispatchEvent(new Event('be-island-orientationchange'));
 },{once:true});
 update();
 return {set,get:()=>value,update};
}
