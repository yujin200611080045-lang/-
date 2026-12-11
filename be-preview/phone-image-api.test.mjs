import test from 'node:test';
import assert from 'node:assert/strict';
import {createImageService,imageEndpoints,installMealImageBridge} from './phone-image-api.mjs';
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
 assert.deepEqual(JSON.parse(calls[1].options.body),{model:'image-model',prompt:'meal photo',n:1,size:'1024x1024'});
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
