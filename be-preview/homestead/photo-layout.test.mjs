import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {installHomeHUD} from './home-hud.mjs';
class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.dataset={};this.hidden=false;this.classList=new Set();this.classList.remove=this.classList.delete.bind(this.classList);this.classList.contains=this.classList.has.bind(this.classList);this.classList.toggle=(c,v)=>v?this.classList.add(c):this.classList.delete(c);this.queries=new Map()}
 append(...nodes){this.children.push(...nodes)} prepend(...nodes){this.children.unshift(...nodes)} replaceChildren(...nodes){this.children=nodes} setAttribute(k,v){this.attributes[k]=v} querySelector(s){return this.queries.get(s)} addEventListener(){} add(n){this.children.push(n)}
}
test('photo opens unobstructed, tabs expose all settings separately, and closing restores the preview',async()=>{
 const previousDocument=globalThis.document,previousOption=globalThis.Option;globalThis.document={createElement:t=>new Element(t)};globalThis.Option=class{constructor(text,value){this.textContent=text;this.value=value}};
 try{
 const stage=new Element('section'),nav=new Element('div'),view=new Element('button'),bar=new Element('div'),capture=new Element('button'),exit=new Element('button');stage.queries.set('nav > div',nav);stage.queries.set('[data-island-view-switch]',view);bar.queries.set('[data-photo-capture]',capture);bar.queries.set('[data-photo-exit]',exit);let configured=null,trialConfigured=null;
 const world={actorSnapshot:()=>({ready:true,yaw:0}),actorStop(){},photoConfigure:c=>{configured=c},startRehearsal:async()=>true,configureRehearsal:c=>{trialConfigured=c},endRehearsal(){}};const empty=()=>{};
 const hud=installHomeHUD({stage,primary:()=> 'mask:a',world:()=>world,party:()=>null,roster:()=>({}),notice:empty,closePanels:empty,viewMode:()=> 'third',chooseView:empty,photoBar:bar,signal:new AbortController().signal});
 await hud.openPhoto();const drawer=stage.children.find(n=>n.className==='beHomeDrawer');assert.equal(drawer.hidden,true);assert.equal(stage.classList.has('beIslandPhotoMode'),true);assert.equal(bar.children.length,5);assert.equal(bar.children[0],exit);assert.equal(bar.children[4],capture);
 await bar.children[2].onclick();assert.equal(drawer.hidden,false);assert.equal(stage.dataset.homeDrawer,'photo');assert.deepEqual(drawer.children[1].children.map(n=>n.textContent),['姿势','表情','镜头','拍摄']);assert.ok(drawer.children[2].children.some(n=>n.textContent==='姿势'));
 await drawer.children[1].children[1].onclick();assert.ok(drawer.children[2].children.some(n=>n.textContent==='玩家表情'));assert.ok(!drawer.children[2].children.some(n=>n.textContent==='摄影模式'));
 await drawer.children[1].children[2].onclick();assert.ok(drawer.children[2].children.some(n=>n.textContent==='焦距'));assert.ok(!drawer.children[2].children.some(n=>n.textContent==='玩家表情'));
 await drawer.children[1].children[3].onclick();assert.deepEqual(drawer.children[2].children.map(n=>n.textContent),['倒计时','连拍','拍照诊断']);
 await drawer.children[1].children[0].onclick();await drawer.children[2].children[0].onclick();
 assert.deepEqual(drawer.children[1].children.map(n=>n.textContent),['动作','表情','镜头','播放']);
 await drawer.children[1].children[2].onclick();const distance=drawer.children[2].children.find(n=>n.textContent==='镜头距离');assert.ok(distance);distance.children[0].value='1.2';distance.children[0].oninput();assert.equal(trialConfigured.distance,1.2);
 await drawer.children[1].children[3].onclick();assert.ok(drawer.children[2].children.some(n=>n.textContent==='时间定位'));assert.ok(!drawer.children[2].children.some(n=>n.textContent==='镜头距离'));
 await drawer.children[2].children[1].onclick();
 hud.close();assert.equal(drawer.hidden,true);assert.equal(stage.dataset.homeDrawer,undefined);assert.ok(configured);exit.onclick();assert.equal(stage.classList.has('beIslandPhotoMode'),false);assert.equal(bar.hidden,true);assert.equal(configured,null);
 }finally{globalThis.document=previousDocument;globalThis.Option=previousOption}
});
test('logical landscape and portrait reserve separate settings space and preserve the canvas capture resize',()=>{
 const css=fs.readFileSync(new URL('./island.css',import.meta.url),'utf8'),scene=fs.readFileSync(new URL('./scene.mjs',import.meta.url),'utf8');
 assert.match(css,/data-island-landscape="true"[^\n]*> canvas\{width:calc\(100% - var\(--photo-side\)/);assert.match(css,/not\(\[data-island-landscape="true"\]\)[^\n]*> canvas\{height:calc\(100% - var\(--photo-top\) - var\(--photo-sheet\)/);assert.match(css,/beIslandPhotoBar\{inset:var\(--hud-top\)/);assert.match(scene,/width=canvas.clientWidth,height=canvas.clientHeight/);assert.match(scene,/observer.observe\(canvas\)/);assert.match(scene,/async capturePhoto\(\)/);assert.match(scene,/captureInFlight=false;dirty=true;resume\(\)/);assert.match(scene,/await captureFrame\(still,budget.format,budget.quality\)/);assert.doesNotMatch(scene,/captureInFlight=true;stop\(\)/);
});
