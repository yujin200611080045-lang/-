import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePeaceApple,peaceAppleMarkup,mountPeaceApple,appleBody} from './phone-peace-apple.mjs';
import {normalizeDesktop,desktopSpan,gridFirst} from './phone-desktop.mjs';
test('apple appearance is normalized, safely escaped and only accepts local image data',()=>{
 const a=normalizePeaceApple({tint:'bad',leaf:'#123456',photo:'" onerror="bad',density:100,glass:0,zoom:3.5,inscription:'abcdefghijklmnopqrstuvwxyz'});
 assert.equal(a.tint,undefined);assert.equal(a.leaf,undefined);assert.equal(a.photo,'');assert.equal(a.density,1);assert.equal(a.glass,.05);assert.equal(a.zoom,3);assert.equal(a.inscription,'abcdefghijkl');
 const html=peaceAppleMarkup({inscription:'<script>&"'});
 assert.match(html,/&lt;script&gt;&amp;&quot;/);assert.doesNotMatch(html,/<script>/);
});
test('unique clip ids preserve alpha and confine image and snow to the apple body',()=>{
 const image='data:image/png;base64,YQ==',one=peaceAppleMarkup({photo:image}),two=peaceAppleMarkup({});
 assert.notEqual(one.match(/id="([^"]+clip)"/)[1],two.match(/id="([^"]+clip)"/)[1]);
 assert.ok(one.includes(appleBody));assert.match(one,/<clipPath[^>]*><path/);
 assert.match(one,/<g clip-path="url\(#[^)]+\)">[\s\S]*<image href="data:image\/png;base64,YQ=="[\s\S]*<g class="beAppleSnow"><\/g>/);
 assert.doesNotMatch(two,/<image/);assert.doesNotMatch(two,/<rect/);
});
test('2×2 independent instances preserve existing snowflake and photo tiles; deletion drops grid placement',()=>{
 const id='peaceapple-ab',s=normalizeDesktop({pages:[[id,'snowflake-zz','photo-h-xx']],peaceApples:{[id]:{tint:'#123456'}},snowflakes:{'snowflake-zz':{}},photos:{'photo-h-xx':{}},grid:[{id,page:0,row:0,col:0}]});
 assert.equal(s.peaceApples[id].tint,undefined);assert.deepEqual(desktopSpan(id),[2,2]);assert.deepEqual(gridFirst([],id,4),{id,row:0,col:0,cols:2,rows:2});
 assert.ok(s.pages[0].includes('snowflake-zz'));assert.ok(s.pages[0].includes('photo-h-xx'));
 delete s.peaceApples[id];const after=normalizeDesktop(s);assert.ok(!after.pages.flat().includes(id));assert.ok(!after.grid.some(p=>p.id===id));
});
test('shake only on interaction, caps particle count and replaces previous burst, then clears',()=>{
 const originals=new Map();function global(name,value){originals.set(name,Object.getOwnPropertyDescriptor(globalThis,name));Object.defineProperty(globalThis,name,{configurable:true,writable:true,value})}
 let next=0;const jobs=new Map();let reduced=false;
 class El extends EventTarget{
  constructor(){super();this.children=[];this.isConnected=true;this.style={setProperty(){}};this.attrs={};const c=new Set();this.classList={contains:k=>c.has(k),add:k=>c.add(k),remove:k=>c.delete(k)}}
  closest(){return null}getBoundingClientRect(){return {width:1}}
  setAttribute(k,v){this.attrs[k]=v}
  append(e){this.children.push(e)}replaceChildren(){this.children=[]}
 }
 const tile=new El(),stage=new El(),glass=new El(),snow=new El();tile.classList.add('beAppleTile');tile.querySelector=()=>stage;stage.querySelector=k=>k==='.beAppleGlass'?glass:snow;
 try{
  global('document',{hidden:false,createElementNS:()=>new El()});global('matchMedia',()=>({matches:reduced}));global('setTimeout',fn=>{jobs.set(++next,fn);return next});global('clearTimeout',id=>jobs.delete(id));
  const c=mountPeaceApple(tile,{density:1});assert.equal(jobs.size,0);assert.equal(snow.children.length,0);
  tile.dispatchEvent(new Event('click'));assert.equal(jobs.size,1);assert.equal(snow.children.length,30);
  c.shake();assert.equal(jobs.size,1);assert.equal(snow.children.length,30);[...jobs.values()][0]();assert.equal(jobs.size,0);assert.equal(snow.children.length,0);
  reduced=true;c.shake();assert.equal(jobs.size,0);assert.equal(snow.children.length,0);c.stop();
 }finally{for(const [name,d] of originals)if(d)Object.defineProperty(globalThis,name,d);else delete globalThis[name]}
});

test('legacy colored fruit, leaf and stem become neutral translucent glass; custom snow and photos survive',()=>{
 const legacy={tint:'#ff0000',leaf:'#00ff00',snow:'#aabbcc',glass:.53,photo:'data:image/png;base64,YQ=='};
 const a=normalizePeaceApple(legacy);assert.equal(a.tint,undefined);assert.equal(a.leaf,undefined);assert.equal(a.snow,'#aabbcc');assert.equal(a.photo,legacy.photo);assert.equal(a.glass,.53);
 const markup=peaceAppleMarkup(legacy);assert.doesNotMatch(markup,/#ff0000|#00ff00|#bca9a0/i);
 for(const m of markup.matchAll(/stop-color="([^"]+)"/g))assert.equal(m[1],'#fff');
 assert.match(markup,/stop-opacity="0\.[0-9]+"/);assert.equal(normalizePeaceApple({snow:'#fff4f6'}).snow,'#ffffff');
});
