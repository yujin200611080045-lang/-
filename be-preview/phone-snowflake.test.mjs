import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSnowflake,snowflakeMarkup,angleDelta,wrapAngle,snowColor} from './phone-snowflake.mjs';
import {normalizeDesktop,desktopSpan,gridFirst} from './phone-desktop.mjs';
test('snowflake settings are bounded and only local image data can enter markup',()=>{
 const a=normalizeSnowflake({photo:'" onerror="x',thickness:500,angle:-90,zoom:0,density:-1,shape:'bad',color:'red'});
 assert.equal(a.photo,'');assert.equal(a.thickness,23);assert.equal(a.angle,270);assert.equal(a.zoom,1);assert.equal(a.density,0);assert.equal(a.shape,'classic');
 assert.equal(snowColor(normalizeSnowflake({autoColor:false,color:'#123456'})),'#123456');
 assert.equal(snowColor(normalizeSnowflake({photoColor:'#ab9876'})),'#ab9876');
});
test('all three masks have six thick arms and use only transparent exterior',()=>{
 for(const shape of ['classic','fern','crystal']){
  const html=snowflakeMarkup({shape,photo:'data:image/png;base64,YQ=='});
  const mask=decodeURIComponent(html.match(/data:image\/svg\+xml,([^&]+)/)[1]);
  assert.equal((mask.match(/<g transform="rotate/g)||[]).length,6);
  assert.match(mask,/stroke-width="14"/);
  assert.match(html,/background:transparent/);
  assert.match(html,/<img src="data:image\/png;base64,YQ=="/);
 }
});
test('unlimited rotation crosses the 0° seam without jumping',()=>{
 assert.equal(angleDelta(1,359),2);assert.equal(angleDelta(-179,179),2);assert.equal(angleDelta(179,-179),-2);
 assert.equal(wrapAngle(1084),4);assert.equal(wrapAngle(-721),359);
});
test('new snowflake lives alongside existing tiles and supports 2×2 packing and deletion',()=>{
 const id='snowflake-abc',state=normalizeDesktop({pages:[[id,'photo-h-aa','candy-abc']],snowflakes:{[id]:{thickness:18}},photos:{'photo-h-aa':{}},candies:{'candy-abc':{}}});
 assert.equal(state.snowflakes[id].thickness,18);assert.ok(state.pages[0].includes(id));assert.ok(state.pages[0].includes('photo-h-aa'));assert.ok(state.pages[0].includes('candy-abc'));
 assert.deepEqual(desktopSpan(id),[2,2]);assert.deepEqual(gridFirst([],id,4),{id,row:0,col:0,cols:2,rows:2});
 delete state.snowflakes[id];assert.ok(!normalizeDesktop(state).pages.flat().includes(id));
});
test('rotation emits bounded same-color flakes, then stops; stationary tap opens editor',async()=>{
 const {mountSnowflake}=await import('./phone-snowflake.mjs');
 const originals=new Map();function global(name,value){originals.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{configurable:true,writable:true,value})}
 let now=1000,next=0,taps=0,swipes=0;const frames=new Map();
 class Element extends EventTarget{
  constructor(){super();this.isConnected=true;this.children=[];this.style={setProperty:(k,v)=>this.style[k]=v};this.classList={contains:()=>true}}
  get childElementCount(){return this.children.length}
  append(v){this.children.push(v);v.remove=()=>{this.children=this.children.filter(c=>c!==v)}}
  replaceChildren(){this.children=[]}
  closest(){return null}
  getBoundingClientRect(){return {left:0,top:0,width:200,height:200}}
  setPointerCapture(){}
 }
 const tile=new Element(),stage=new Element(),rotor=new Element(),particles=new Element();
 tile.querySelector=()=>stage;stage.querySelector=s=>s==='.beSnowRotor'?rotor:particles;tile.closest=s=>s==='.beDesktopPages'?{dispatchEvent(){swipes++}}:null;
 function event(type,x,y){const e=new Event(type,{cancelable:true});Object.assign(e,{pointerId:1,button:0,clientX:x,clientY:y,pointerType:'touch'});stage.dispatchEvent(e)}
 try{
  global('document',{hidden:false,createElement:()=>new Element()});global('matchMedia',()=>({matches:false}));global('performance',{now:()=>now});global('requestAnimationFrame',fn=>{frames.set(++next,fn);return next});global('cancelAnimationFrame',id=>frames.delete(id));
  const c=mountSnowflake(tile,{density:1,photoColor:'#f0aabb'},{onTap:()=>taps++});
  event('pointerdown',100,10);event('pointerup',100,10);tile.dispatchEvent(new Event('click'));assert.equal(taps,1);assert.equal(particles.childElementCount,0);assert.equal(frames.size,0);
  event('pointerdown',100,10);now+=40;event('pointermove',190,100);now+=40;event('pointerup',190,100);
  assert.equal(c.getAngle(),90);assert.equal(swipes,1);assert.equal(particles.childElementCount,1);assert.equal(particles.children[0].textContent,'❄︎');assert.equal(frames.size,1);
  tile.dispatchEvent(new Event('click'));assert.equal(taps,1);
  for(let i=0;i<200&&frames.size;i++){now+=16;const jobs=[...frames.entries()];frames.clear();for(const [,fn] of jobs)fn(now)}
  assert.equal(frames.size,0);assert.ok(particles.childElementCount<=18);
  for(const flake of [...particles.children])flake.dispatchEvent(new Event('animationend'));
  assert.equal(particles.childElementCount,0);c.stop();
 }finally{for(const [name,descriptor] of originals)if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name]}
});
