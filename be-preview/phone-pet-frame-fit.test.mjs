import test from 'node:test';
import assert from 'node:assert/strict';
import {petHomeSquareSize,petFrameRatio,petVerticalCrop,padPetHomeVertically,fitPetHomeVertically} from './phone-pet-frame-fit.mjs';
import {homePortraitPrompt} from './phone-couple-pets.mjs';
import {createImageService} from './phone-image-api.mjs';
test('preserve the fixed slot height and every horizontal pixel',()=>{
 const ratio=petFrameRatio(710,586);
 assert.equal(ratio,710/586);
 assert.equal(petFrameRatio(390),390/322);
 const crop=petVerticalCrop(1024,1024,ratio);
 assert.equal(crop.width,1024);assert.equal(crop.x,0);assert.equal(crop.height,845);
 assert.equal(crop.y,89);
 assert.deepEqual(petVerticalCrop(1536,1024,ratio),{x:0,y:0,width:1536,height:1024});
 for(const size of ['1536x1024','1024x1536','1792x1024','1024x1792'])assert.equal(petHomeSquareSize(size),'1024x1024');
 for(const size of ['1024x1024','512x512','256x256','auto'])assert.equal(petHomeSquareSize(size),size);
});
test('outpaint prompt only extends real top and bottom content, with an untouched central reference',()=>{
 const prompt=homePortraitPrompt({species:'边牧',features:'异色眼'},0,'cream',{keepRoom:true,vertical:true,frameRatio:1.21});
 for(const word of ['禁止改变原画面','裁切左右边缘','仅填充上方和下方透明/空白区域','原图左右边缘完整可见','不使用模糊色块','1.21','水碗'])assert.ok(prompt.includes(word),word);
 assert.throws(()=>homePortraitPrompt({species:'边牧',features:'异色眼'},0,'cream',{vertical:true}));
});
test('padding and fitting use local canvas, keep full original width and only trim vertical surplus',async()=>{
 const oldDocument=globalThis.document,oldImage=globalThis.Image;let dims=[1536,1024],drawn=[],encodes=[];
 globalThis.Image=class{set src(_){this.naturalWidth=dims[0];this.naturalHeight=dims[1];queueMicrotask(()=>this.onload())}};
 globalThis.document={createElement(tag){
  assert.equal(tag,'canvas');
  return {width:0,height:0,getContext:()=>({drawImage(...args){drawn.push(args.slice(1))}}),toBlob(cb,type){encodes.push({width:this.width,height:this.height,type});cb(new Blob(['pixels'],{type}))}};
 }};
 try{
  const raw=new Blob(['original'],{type:'image/jpeg'}),padded=await padPetHomeVertically(raw);
  assert.equal(padded.type,'image/png');assert.deepEqual(drawn[0],[0,256,1536,1024]);assert.deepEqual(encodes[0],{width:1536,height:1536,type:'image/png'});
  dims=[1024,1024];
  await fitPetHomeVertically(new Blob(['generated'],{type:'image/png'}),710/586);
  assert.deepEqual(drawn[1],[0,89,1024,845,0,0,1024,845]);assert.equal(encodes[1].width,1024);
  dims=[1536,1024];assert.equal(await fitPetHomeVertically(raw,710/586),raw);
 }finally{globalThis.document=oldDocument;globalThis.Image=oldImage}
});
test('one square edit only; global image configuration is unchanged',async()=>{
 const requests=[];
 const svc=createImageService({storage:{getItem:()=>null,setItem:()=>{}},fetcher:async(url,opts)=>{
  requests.push([url,opts]);return new Response(new Uint8Array([255,216,255,217]),{headers:{'Content-Type':'image/jpeg'}});
 }});
 svc.save({enabled:true,url:'https://images.example/v1',key:'mock',model:'mock',size:'1536x1024'});
 const cfg=svc.getConfig();
 await svc.generate(homePortraitPrompt({species:'边牧',features:'异色眼'},0,'cream',{keepRoom:true,vertical:true,frameRatio:1.21}),{...cfg,size:petHomeSquareSize(cfg.size)},new Blob([new Uint8Array([255,216,255])],{type:'image/jpeg'}));
 assert.equal(requests.length,1);assert.match(requests[0][0],/\/images\/edits$/);assert.equal(requests[0][1].body.get('size'),'1024x1024');
 assert.equal(svc.getConfig().size,'1536x1024');
});
