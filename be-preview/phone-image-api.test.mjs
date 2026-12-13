import test from 'node:test';
import assert from 'node:assert/strict';
import {createImageService,imageEndpoints,installMealImageBridge,DEFAULT_IMAGE_STYLE_PROMPT,buildImagePrompt,normalizeImageConfig} from './phone-image-api.mjs';
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)}};
const config={enabled:true,url:'https://api.example.com/v1',key:'private',model:'image-model',size:'1024x1024',format:'auto'};
const png=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0]);
test('normalizes generation endpoint and rejects insecure/credential URLs',()=>{
 assert.deepEqual(imageEndpoints('https://api.example.com/v1/images/generations/'),{generation:'https://api.example.com/v1/images/generations',models:'https://api.example.com/v1/models'});
 for(const url of ['http://host/v1','https://user:pw@host/v1','https://host/v1?key=test'])assert.throws(()=>imageEndpoints(url));
});
test('account-scoped local config and optional bridge enable/disable',()=>{
 const db=storage(),target={};let refresh=()=>{};
 const service=createImageService({accountId:'a',storage:db,onChange:()=>refresh()});
 refresh=installMealImageBridge(target,service);
 assert.equal(target.__beGenerateMealImage,undefined);service.save(config);assert.equal(typeof target.__beGenerateMealImage,'function');
 assert.equal(createImageService({accountId:'a',storage:db}).getConfig().key,'private');
 assert.equal(createImageService({accountId:'b',storage:db}).getConfig().key,'');
 service.save({...config,enabled:false});assert.equal(target.__beGenerateMealImage,undefined);
});
test('lists models and generates base64 using independent key and standard payload',async()=>{
 const calls=[];const service=createImageService({accountId:'a',storage:storage(),fetcher:async(url,options)=>{
  calls.push({url,options});return new Response(JSON.stringify(url.endsWith('/models')?{data:[{id:'z'},{id:'a'},{id:'z'}]}:{data:[{b64_json:Buffer.from(png).toString('base64')}]}));
 }});
 service.save(config);assert.deepEqual(await service.listModels(),['a','z']);
 const target={};installMealImageBridge(target,service);
 const blob=await target.__beGenerateMealImage({prompt:'meal photo'});assert.equal(blob.type,'image/png');
 assert.deepEqual(JSON.parse(calls[1].options.body),{model:'image-model',prompt:'meal photo\n\n【画面风格】\n'+DEFAULT_IMAGE_STYLE_PROMPT,n:1,size:'1024x1024'});
 assert.equal(calls[1].options.headers.Authorization,'Bearer private');assert.equal(calls[1].options.credentials,'omit');
});
test('downloads returned image without sending API key to image host',async()=>{
 const calls=[];const service=createImageService({storage:storage(),fetcher:async(url,opt)=>{
 calls.push({url,opt});return url.includes('images/generations')?new Response(JSON.stringify({data:[{url:'https://cdn.example.com/img.png?sig=x'}]})):new Response(png,{headers:{'content-type':'image/png'}});
 }});
 assert.equal((await service.generate('photo',{...config,format:'url'})).type,'image/png');
 assert.equal(calls[1].opt.headers,undefined);assert.equal(calls[1].opt.credentials,'omit');assert.equal(JSON.parse(calls[0].opt.body).response_format,'url');
});
test('errors do not expose provider bodies or accept nonimages',async()=>{
 let service=createImageService({storage:storage(),fetcher:async()=>new Response('private secret',{status:401})});
 await assert.rejects(service.generate('photo',config),{message:'服务返回 HTTP 401，请检查接口、密钥、模型或额度'});
 service=createImageService({storage:storage(),fetcher:async()=>new Response(JSON.stringify({data:[{b64_json:'aGVsbG8='}]}))});
 await assert.rejects(service.generate('photo',config),/有效的 PNG/);
});

test('legacy config gets default realistic photographic style, custom and intentionally empty styles persist',()=>{
 const db=storage(),service=createImageService({accountId:'a',storage:db});
 service.save(config);
 assert.equal(service.getConfig().stylePrompt,DEFAULT_IMAGE_STYLE_PROMPT);
 service.save({...config,stylePrompt:'阴天手机随手拍'});
 assert.equal(createImageService({accountId:'a',storage:db}).getConfig().stylePrompt,'阴天手机随手拍');
 service.save({...config,stylePrompt:''});
 assert.equal(createImageService({accountId:'a',storage:db}).getConfig().stylePrompt,'');
 assert.equal(buildImagePrompt('一盘面',''),'一盘面');
 assert.throws(()=>buildImagePrompt('','custom'),/缺少生图提示词/);
 assert.equal(normalizeImageConfig({stylePrompt:'x'.repeat(5000)}).stylePrompt.length,4000);
});
test('actual generation applies saved style or unsaved testing draft without losing scene',async()=>{
 const calls=[],service=createImageService({storage:storage(),fetcher:async(_,opt)=>{calls.push(JSON.parse(opt.body).prompt);return new Response(png,{headers:{'content-type':'image/png'}})}});
 service.save({...config,stylePrompt:'日常自然光'});
 const bridge={};installMealImageBridge(bridge,service);
 await bridge.__beGenerateMealImage({prompt:'草莓放在陶瓷碗里'});
 await service.generate('一杯茶',{...config,stylePrompt:'柔和的胶片质感'});
 await service.generate('白瓷杯',{...config,stylePrompt:''});
 assert.deepEqual(calls,['草莓放在陶瓷碗里\n\n【画面风格】\n日常自然光','一杯茶\n\n【画面风格】\n柔和的胶片质感','白瓷杯']);
 assert.equal(service.getConfig().stylePrompt,'日常自然光');
});

test('untouched V317 preset migrates, custom styles do not',()=>{
 const old='自然真实的日常生活摄影，像普通人用手机随手拍下的一张照片，而不是商业广告或精修写真。以画面描述为准，保留生活场景本来的细节、物品形态与人物特征；如果画面中有人物，呈现真实人像、自然的皮肤纹理、表情与姿态，不刻意摆拍。使用现场自然光或普通室内照明，色彩自然，保留恰当的阴影和曝光变化，构图随意但合理，可有日常生活痕迹。食物与物品具有真实质感，不刻意布景，不凭空添加人物、文字或无关物品。避免动漫、插画、3D渲染、塑料质感、过度磨皮、夸张滤镜和过强的电影感。';
 assert.equal(normalizeImageConfig({stylePrompt:old}).stylePrompt,DEFAULT_IMAGE_STYLE_PROMPT);
 assert.equal(normalizeImageConfig({stylePrompt:old+' 手绘'}).stylePrompt,old+' 手绘');
 assert.match(DEFAULT_IMAGE_STYLE_PROMPT,/生活条件/);
});
