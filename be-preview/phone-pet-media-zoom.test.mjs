import test from 'node:test';
import assert from 'node:assert/strict';
import {clampPetView,mountPetMediaZoom,petTapZoomPoint,petViewBounds} from './phone-pet-media-zoom.mjs';

class Node {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.hidden=false;this.events={};this.attrs={};this.style={values:{},setProperty:(k,v)=>{this.style.values[k]=v},removeProperty:k=>{delete this.style.values[k]}}}
 append(...children){for(const c of children){this.children.push(c);c.parent=this}}
 remove(){const a=this.parent?.children;if(a){const i=a.indexOf(this);if(i>=0)a.splice(i,1)}}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(k,fn){(this.events[k]??=new Set()).add(fn)}
 removeEventListener(k,fn){this.events[k]?.delete(fn)}
 emit(k,data={}){const e={preventDefault(){},stopPropagation(){},...data};for(const fn of this.events[k]||[])fn(e)}
 querySelector(sel){return sel==='img'?this.children.find(c=>c.tag==='img'):this.children.find(c=>c.tag==='video'&&!c.hidden)}
 getBoundingClientRect(){return {left:10,top:100,width:390,height:322}}
 setPointerCapture(){}
}
function fixture({videoControls=false}={}){
 const frame=new Node('div');frame.ownerDocument={createElement:tag=>new Node(tag)};
 const media=new Node(videoControls?'video':'img');
 if(videoControls){media.videoWidth=1024;media.videoHeight=1024;media.controls=true;media.paused=false;media.play=async()=>{media.paused=false};media.pause=()=>{media.paused=true}}
 else{media.naturalWidth=1024;media.naturalHeight=1024}
 frame.append(media);const view=mountPetMediaZoom(frame);
 const surface=frame.children.find(n=>n.className==='bePetZoomSurface');
 const event=(type,x,y,time)=>surface.emit(type,{pointerId:1,pointerType:'touch',button:0,isPrimary:true,clientX:x,clientY:y,timeStamp:time});
 const tap=(x,y,time)=>{event('pointerdown',x,y,time);event('pointerup',x,y,time+30);event('lostpointercapture',x,y,time+31)};
 return {frame,media,view,surface,event,tap};
}

test('square source pan is bounded by true contained image pixels, not the blurred frame',()=>{
 const b=petViewBounds(390,322,1024,1024);
 assert.deepEqual(b,{x:127,y:161});
 assert.deepEqual(clampPetView(999,-999,b),{x:127,y:-161});
 const wide=petViewBounds(390,322,1536,1024);
 assert.deepEqual(wide,{x:195,y:99});
 assert.deepEqual(petTapZoomPoint({x:380,y:250},{left:10,top:100,width:390,height:322},b),{x:-127,y:22});
});
test('double tap zooms at the tapped area; drag pans; second double tap restores even after pointer capture release',()=>{
 const {frame,tap,event,view}=fixture();
 tap(360,250,100);assert.equal(frame.dataset.petZoomed,'false');
 tap(360,250,190);assert.equal(frame.dataset.petZoomed,'true');
 assert.equal(frame.style.values['--be-pet-scale'],'2');
 assert.equal(frame.style.values['--be-pet-offset-x'],'-127px');
 event('pointerdown',220,250,500);event('pointermove',350,350,540);event('pointerup',350,350,560);event('lostpointercapture',350,350,561);
 assert.equal(frame.style.values['--be-pet-offset-x'],'3px');
 assert.equal(frame.style.values['--be-pet-offset-y'],'122px');
 tap(220,250,800);tap(220,250,900);
 assert.equal(frame.dataset.petZoomed,'false');assert.equal(frame.style.values['--be-pet-offset-x'],'0px');
 view.dispose();assert.equal(frame.children.length,1);assert.equal(frame.dataset.petZoomed,undefined);
});
test('vertical scrolling or a canceled gesture does not trigger zoom',()=>{
 const {frame,tap,event,view}=fixture();
 event('pointerdown',200,180,100);event('pointermove',200,260,150);event('pointercancel',200,260,151);
 tap(200,260,200);assert.equal(frame.dataset.petZoomed,'false');
 tap(340,260,280);assert.equal(frame.dataset.petZoomed,'false');
 view.dispose();
});
test('preview zoom leaves playback running and restores native controls after zoom out',()=>{
 const {frame,media,tap,view}=fixture({videoControls:true});
 tap(300,200,100);tap(300,200,200);
 assert.equal(frame.dataset.petZoomed,'true');assert.equal(media.controls,false);assert.equal(media.paused,false);
 const play=frame.children.find(n=>n.className==='bePetZoomPlayback');
 assert.equal(play.hidden,false);assert.equal(play.textContent,'暂停');play.onclick();assert.equal(media.paused,true);
 const reset=frame.children.find(n=>n.className==='bePetZoomReset');reset.onclick();
 assert.equal(media.controls,true);assert.equal(frame.dataset.petZoomed,'false');assert.equal(play.hidden,true);view.dispose();
});
test('photo to video replacement preserves zoom while clamping to the new source dimensions',()=>{
 const {frame,tap,view}=fixture();
 tap(389,250,100);tap(389,250,200);
 assert.equal(frame.dataset.petZoomed,'true');
 const video=new Node('video');video.videoWidth=1536;video.videoHeight=1024;frame.append(video);frame.emit('loadedmetadata');
 assert.equal(frame.style.values['--be-pet-scale'],'2');
 assert.equal(frame.style.values['--be-pet-offset-x'],'-127px');
 view.dispose();
});
