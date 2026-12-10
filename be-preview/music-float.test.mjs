import test from 'node:test';
import assert from 'node:assert/strict';
import {createMusicFloat} from './music-float.mjs';
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.events={};this.className='';this.style={setProperty(){}};this.clientWidth=100;this.clientHeight=58;this.offsetTop=100;this.offsetHeight=58;this.scrollWidth=180;this.classList={toggle:(name,on)=>{const s=new Set(this.className.split(' '));if(on)s.add(name);else s.delete(name);this.className=[...s].join(' ')},add:name=>this.classList.toggle(name,true)}}
 get isConnected(){return this===body||!!this.parent?.isConnected}
 append(...nodes){for(const n of nodes){this.children.push(n);n.parent=this}}
 replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes)}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(k,v){this.events[k]=v}
 remove(){this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=null}
 getBoundingClientRect(){if(this.className==='beMusicFloatHost')return this.rect||{left:0,right:390,top:0,width:390,height:844};return {left:50,right:350,top:100,width:this.className.includes('compact')?58:300,height:58}}
}
let body;
test('single floating view keeps controls, current track, lyrics, compact mode and lifecycle synchronized',()=>{
 body=new Node('body');const original={document:global.document,window:global.window,requestAnimationFrame:global.requestAnimationFrame,getComputedStyle:global.getComputedStyle,innerHeight:global.innerHeight};
 global.document={body,documentElement:{dataset:{}},createElement:t=>new Node(t),createElementNS:(ns,t)=>new Node(t),createTextNode:t=>Object.assign(new Node('#text'),{textContent:t})};
 global.window=new EventTarget();global.requestAnimationFrame=fn=>fn();global.getComputedStyle=()=>({paddingTop:"44px",paddingBottom:"10px"});global.innerHeight=844;
 const calls=[];const f=createMusicFloat({toggle:()=>calls.push('toggle'),step:d=>calls.push(d)});
 const track={source:'netease',id:'1',title:'Song',cover:'https://example.test/cover'};
 try{
  f.update({visible:false,track,playing:true,line:'first'});assert.equal(body.children.length,0);
  f.update({visible:true,track,playing:true,line:'first'});
  const host=body.children[0];host.clientWidth=390;host.clientHeight=844;const root=host.children[0], [cover,info,controls]=root.children,[title,lyric]=info.children,[prev,play,next]=controls.children;
  assert.equal(title.textContent,'Song');assert.equal(cover.children[1].src,track.cover);assert.equal(lyric.children[0].textContent,'first');assert.equal(play.attrs['aria-label'],'暂停');
  play.onclick();prev.onclick();next.onclick();assert.deepEqual(calls,['toggle',-1,1]);
  cover.onclick();assert.ok(root.className.includes('compact'));assert.equal(cover.attrs['aria-expanded'],'false');
  f.update({visible:true,track:{...track,id:'2',title:'Second'},playing:false,line:'next lyric'});assert.equal(title.textContent,'Second');assert.equal(lyric.children[0].textContent,'next lyric');assert.equal(play.attrs['aria-label'],'播放');assert.ok(root.className.includes('compact'));
  cover.onclick();assert.ok(!root.className.includes('compact'));assert.equal(cover.attrs['aria-expanded'],'true');
  f.update({visible:false,track,playing:true,line:'third'});assert.equal(root.hidden,true);
  f.update({visible:true,track,playing:true,line:'third'});assert.equal(root.hidden,false);assert.equal(body.children.length,1);
  // A horizontal swipe never offsets the left anchor; vertical motion still works.
  root.setPointerCapture=()=>{};
  root.events.pointerdown({button:0,target:{closest:()=>null},pointerId:1,clientX:100,clientY:100});
  root.events.pointermove({pointerId:1,clientX:230,clientY:100,preventDefault(){}});
  assert.equal(root.style.left,undefined);assert.equal(root.style.right,undefined);assert.equal(root.style.top,'100px');
  root.events.pointermove({pointerId:1,clientX:20,clientY:350,preventDefault(){}});
  assert.equal(root.style.left,undefined);assert.equal(root.style.top,'350px');
  // Forced landscape rotates both the overlay and drag axis; no new audio view.
  document.documentElement.dataset={beIslandLayout:'landscape',beIslandRotated:'true'};
  host.clientWidth=844;host.clientHeight=390;host.rect={left:0,right:390,top:0,width:390,height:844};
  window.dispatchEvent(new Event('be-island-orientationchange'));assert.equal(root.style.top,'');
  root.events.pointerdown({button:0,target:{closest:()=>null},pointerId:2,clientX:290,clientY:100});
  root.events.pointermove({pointerId:2,clientX:200,clientY:100,preventDefault(){}});
  assert.equal(root.style.top,'190px');assert.equal(body.children.length,1);
  document.documentElement.dataset={beIslandLayout:'landscape',beIslandRotated:'true',beIslandAngle:'-90'};
  window.dispatchEvent(new Event('be-island-orientationchange'));
  root.events.pointerdown({button:0,target:{closest:()=>null},pointerId:3,clientX:100,clientY:100});
  root.events.pointermove({pointerId:3,clientX:190,clientY:100,preventDefault(){}});
  assert.equal(root.style.top,'190px');
  document.documentElement.dataset={};host.clientWidth=390;host.clientHeight=844;
  window.dispatchEvent(new Event('be-island-orientationchange'));assert.equal(root.style.top,'350px');
  f.dispose();assert.equal(body.children.length,0);
 }finally{Object.assign(global,original)}
});
