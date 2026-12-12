// Tiny desktop terrariums. The model/renderer is loaded only when a globe is visible.
export const terrariumThemes={forest:'湿润森林',winter:'冬日雪林',spring:'春日花溪',autumn:'深秋枫林',night:'荧光夜林',alpine:'高山溪谷'};
export function normalizeTerrarium(a={}){
 const num=(k,d,min,max)=>Number.isFinite(a?.[k])?Math.max(min,Math.min(max,a[k])):d;
 return {theme:Object.hasOwn(terrariumThemes,a?.theme)?a.theme:'forest',glass:num('glass',.65,0,1),density:num('density',.75,.2,1),water:a?.water!==false,hang:a?.hang!==false,motion:a?.motion!==false,daylight:a?.daylight!==false,weather:a?.weather!==false,angle:num('angle',0,0,359),seed:Math.floor(num('seed',341,1,999999)),plantedAt:num('plantedAt',0,0,8640000000000000)};
}
export function terrariumId(size,nonce){return 'terrarium-'+(size==='large'?'l':'s')+'-'+nonce}
export function terrariumGrowth(a,now=Date.now()){return a.plantedAt?Math.min(1,Math.max(.55,.55+(now-a.plantedAt)/864000000/2.2)):1}
export function terrariumMarkup(input){
 const a=normalizeTerrarium(input);
 return '<div class="beTerrarium" data-theme="'+a.theme+'" data-hang="'+a.hang+'" style="--eco-glass:'+a.glass+'"><div class="beEcoThread"></div><div class="beEcoGlobe"><svg class="beEcoFallback" viewBox="0 0 200 200" aria-hidden="true"><path fill="#283a25" d="M18 133Q36 100 62 123Q81 103 104 140Q130 108 158 120L182 139Q163 193 100 196Q37 193 18 133Z"/><path fill="#66804b" d="M20 137Q40 109 65 127Q85 115 101 141Q135 112 160 125L180 139Q145 152 100 155Q50 160 20 137Z"/><path fill="none" stroke="#92b6aa" stroke-width="6" d="M102 140Q91 148 110 160T95 190"/><g stroke="#8ea46b" stroke-width="2" fill="none"><path d="M45 128Q34 89 45 71M45 117q-19-16-25-9M45 106q16-20 25-17M45 94q-12-20-20-15M151 130q9-34 0-47m2 26 20-12m-20 1-17-12"/></g></svg><canvas class="beEcoCanvas" aria-hidden="true"></canvas><span class="beEcoGlass"></span><span class="beEcoDew"></span><span class="beEcoRipple"></span></div></div>';
}
let engineJob, observer, mutations, timer=0;
const mounted=new Set();
const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const active=m=>m.visible&&!m.host.closest('[inert]')&&(!document.querySelector('dialog[open]')||!!m.host.closest('dialog[open]'));
function schedule(){if(timer||!mounted.size||document.hidden)return;timer=setTimeout(tick,120)}
function tick(){
 timer=0;
 for(const m of [...mounted]){
  if(!m.host.isConnected){m.stop();continue}
  if(!active(m)||document.hidden){if(m.scene||m.loading)m.release();continue}
  if(!m.scene){m.start();continue}
  const now=performance.now(), moving=m.input.motion&&!reduced();
  if(m.dirty||now-m.last>(moving?(m.interacting?120:650):60000)){
   try{m.scene.draw(m.canvas,m.angle,{motion:moving,weather:window.__beWeather?.effect?.()??m.host.closest('.beDesktop')?.dataset.weatherEffect, ripple:Math.max(0,1-(now-m.rippleAt)/1300)});m.last=now;m.dirty=false;m.stage.dataset.ready='true'}catch{m.release();m.failed=true}
  }
 }
 if([...mounted].some(m=>active(m)&&!m.failed))schedule();
}
function onVisibility(){if(document.hidden){clearTimeout(timer);timer=0;for(const m of mounted)m.release()}else schedule()}
function init(){
 if(observer)return;
 observer=new IntersectionObserver(entries=>{for(const entry of entries){const m=[...mounted].find(x=>x.host===entry.target);if(m){m.visible=entry.isIntersecting;if(!m.visible)m.release();else m.dirty=true}}schedule()},{threshold:.15});
 mutations=new MutationObserver(()=>{for(const m of [...mounted])if(!m.host.isConnected)m.stop();schedule()});
 mutations.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['inert','open']});
 document.addEventListener('visibilitychange',onVisibility);
}
export function mountTerrarium(host,input,{preview=false,onAngle}={}){
 const stage=host.querySelector('.beTerrarium'),canvas=stage?.querySelector('canvas');if(!canvas)return {stop(){}};
 init();
 const a=normalizeTerrarium(input), m={host,stage,canvas,input:a,angle:a.angle,visible:false,dirty:true,last:0,rippleAt:-Infinity,interacting:false,scene:null,loading:false,failed:false,generation:0};
 m.release=()=>{m.generation++;m.scene?.dispose();m.scene=null;m.dirty=true};
 m.start=async()=>{
  if(m.loading||m.failed)return;
  m.loading=true;const generation=m.generation;
  try{
   const engine=await (engineJob??=import('./phone-terrarium-3d.mjs?v=1').catch(e=>{engineJob=null;throw e}));
   if(!mounted.has(m)||!active(m)||document.hidden||generation!==m.generation)return;
   const s=engine.createTerrariumScene(a);
   if(!mounted.has(m)||generation!==m.generation){s.dispose();return}
   m.scene=s;m.dirty=true;
  }catch{m.failed=true}finally{m.loading=false;schedule()}
 };
 let drag=null;
 function down(e){if(e.button!==0||!preview)return;drag={id:e.pointerId,x:e.clientX,start:m.angle};m.interacting=true;stage.setPointerCapture?.(e.pointerId)}
 function move(e){if(drag?.id!==e.pointerId)return;m.angle=((drag.start+(e.clientX-drag.x)*2)%360+360)%360;m.dirty=true;onAngle?.(m.angle);schedule()}
 function up(){drag=null;m.interacting=false}
 function tap(){if(!a.water)return;m.rippleAt=performance.now();m.dirty=true;stage.classList.remove('beEcoTouched');void stage.offsetWidth;stage.classList.add('beEcoTouched');schedule()}
 stage.addEventListener('pointerdown',down);stage.addEventListener('pointermove',move);stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);stage.addEventListener('click',tap);
 m.stop=()=>{if(!mounted.delete(m))return;observer.unobserve(host);m.release();stage.removeEventListener('pointerdown',down);stage.removeEventListener('pointermove',move);stage.removeEventListener('pointerup',up);stage.removeEventListener('pointercancel',up);stage.removeEventListener('click',tap);if(!mounted.size){clearTimeout(timer);timer=0;mutations.disconnect();observer.disconnect();observer=null;mutations=null;document.removeEventListener('visibilitychange',onVisibility)}};
 mounted.add(m);observer.observe(host);schedule();
 return {stop:m.stop,getAngle:()=>m.angle};
}
