import test from 'node:test';
import assert from 'node:assert/strict';
import {createImageValidator} from './phone-image-cache.mjs';
test('bounded validation preserves original acceptance rules even after eviction',()=>{
 const check=createImageValidator({maxChars:80,maxEntries:2});
 const values=['data:image/jpeg;base64,abc=','data:image/jpeg;base64,AAA=','data:image/jpeg;base64,bbb=','data:image/jpeg;base64,'+'A'.repeat(300),'data:image/png;base64,abc','data:image/jpeg;base64,abc<script>',null,3];
 for(let round=0;round<3;round++)for(const x of values)assert.equal(check(x),typeof x==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x));
});
test('wallpaper sampling caches only bounded valid rasters and retries failed images',async()=>{
 const oldImage=global.Image,oldDocument=global.document;let loads=0,fail=false;
 global.Image=class{naturalWidth=100;naturalHeight=100;set src(value){loads++;queueMicrotask(()=>fail?this.onerror():this.onload())}};
 global.document={createElement(){return {getContext(){return {drawImage(){},getImageData(){return {data:new Uint8Array(4)}}}}}}};
 try{
  const {loadWallpaper}=await import('./chat-contrast.mjs');
  const a='a'.repeat(1024*1024),b='b'.repeat(1024*1024),c='c'.repeat(1024*1024);
  await loadWallpaper(a);await loadWallpaper(b);await loadWallpaper(a);assert.equal(loads,2);
  await loadWallpaper(c);await loadWallpaper(b);assert.equal(loads,4);
  fail=true;await loadWallpaper('failed');await Promise.resolve();fail=false;assert.ok(await loadWallpaper('failed'));assert.equal(loads,6);
 }finally{global.Image=oldImage;global.document=oldDocument}
});
