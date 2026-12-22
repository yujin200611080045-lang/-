import test from 'node:test';import assert from 'node:assert/strict';
import {atlasState,atlasTerrain,atlasWorld,mapPoint,worldPointOnMap,mapLand,atlasLanding} from './island-atlas.mjs';
import {createOriginalTerrain} from './original-terrain.mjs';
test('atlas coastline is the actual terrain and coordinate conversion is reversible',()=>{
 const state=atlasState({}),a=atlasTerrain(state),b=createOriginalTerrain(state.seed,state.terrainEdits);
 for(const [x,z] of [[0,0],[50,20],[-80,-30],[128,128],[-12,20]]){assert.deepEqual(a.sample(x,z),b.sample(x,z));const [i,j]=mapPoint(x,z,a.overviewSpan,720);const p=worldPointOnMap(i,j,a.overviewSpan,720);assert.ok(Math.abs(x-p.x)<1e-8&&Math.abs(z-p.z)<1e-8)}
 assert.equal(mapLand(a,{x:130,z:130}),false);
});
test('map reflects active saved trees and rejects unsafe teleport points',()=>{
 const s=atlasState({}),a=atlasWorld(s),tree=[...a.objects.values()].find(o=>o.kind==='tree'&&a.isActive(o));assert.ok(tree);
 const next=atlasWorld({...s,objects:{...s.objects,[tree.id]:{removed:true}}});assert.equal(next.isActive(next.objects.get(tree.id)),false);
 assert.equal(atlasLanding(next.terrain,next,{x:132,z:132}),null);
 let found=null;for(let x=-90;x<=90&&!found;x+=5)for(let z=-85;z<=85&&!found;z+=5){found=atlasLanding(next.terrain,next,{x,z})}
 assert.ok(found&&Number.isFinite(found.feet));
});

import {atlasTransform,atlasScreen,atlasHit,zoomAtlas,showIslandAtlas} from './island-atlas.mjs';
test('zoom keeps the same world position under the fingers and pan converts precisely',()=>{
 for(const [w,h] of [[390,844],[844,390]]){
  const view=atlasTransform(w,h,1,{x:0,z:0},133),a={x:42.27,z:-13.51},[x,y]=atlasScreen(a,view),next=zoomAtlas(view,8,x,y);
  const p=atlasHit(x,y,next);assert.ok(Math.abs(p.x-a.x)<1e-8&&Math.abs(p.z-a.z)<1e-8);assert.ok(Math.abs(next.scale/view.scale-8)<1e-8);
  const dragged={...next,center:{x:next.center.x+4.2,z:next.center.z-3.1}},[i,j]=atlasScreen(a,dragged);assert.ok(Math.abs(atlasHit(i,j,dragged).x-a.x)<1e-8);
  assert.equal(zoomAtlas(view,100,x,y).zoom,12);
 }
});
test('tap selects only; explicit confirmation transfers after safe-point check',()=>{
 const old={document:globalThis.document,ResizeObserver:globalThis.ResizeObserver,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame,devicePixelRatio:globalThis.devicePixelRatio,localStorage:globalThis.localStorage};
 class E{
  constructor(tag){this.tagName=tag;this.children=[];this.events={};this.dataset={};this.style={};this.clientWidth=390;this.clientHeight=844;this.hidden=false;this.disabled=false}
  append(...xs){this.children.push(...xs)} prepend(...xs){this.children.unshift(...xs)} replaceChildren(...xs){this.children=xs} remove(){this.removed=true} setAttribute(){} get firstChild(){return this.children[0]} closest(){return null}
  getBoundingClientRect(){return {left:0,top:0,width:390,height:844,right:390,bottom:844}} setPointerCapture(){} addEventListener(n,fn){this.events[n]=fn}
  getContext(){return new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>{})})}
 }
 Object.assign(globalThis,{document:{createElement:t=>new E(t)},ResizeObserver:class {observe(){}disconnect(){}},requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},devicePixelRatio:1,localStorage:{getItem:()=>null,setItem(){}}});
 try{
  const stage=new E('section'),world={terrain:{overviewSpan:133,experimental:true,sample:(x,z)=>({shore:Math.abs(x)<100&&Math.abs(z)<100?10:-10,y:5,waterLevel:null,slope:.1})},objects:new Map(),isActive:()=>true,blocksWalking:()=>false};
  const state={seed:1,map:'original-v137',buildings:[],outdoor:{objects:[],farm:{plants:{}}}};
  let travel=null;const ctrl=new AbortController();showIslandAtlas(stage,{state,world,signal:ctrl.signal,initial:'detail',onTravel:p=>{travel=p;return true}});
  const panel=stage.children[0],canvas=panel.children.find(x=>x.className==='beAtlasViewport'),dock=panel.children.find(x=>x.className==='beAtlasDock'),confirm=dock.children[1].children[2];
  assert.equal(confirm.disabled,true);
  const evt={pointerId:1,clientX:195,clientY:422,button:0,preventDefault(){}};
  canvas.events.pointerdown(evt);canvas.events.pointerup(evt);
  assert.equal(travel,null);assert.equal(confirm.disabled,false);confirm.onclick();assert.deepEqual(travel,{x:0,z:0});assert.equal(panel.removed,true);ctrl.abort();
 }finally{Object.assign(globalThis,old)}
});
