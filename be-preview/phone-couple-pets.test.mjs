import test from 'node:test';
import assert from 'node:assert/strict';
import * as pet from './phone-couple-pets.mjs';
import * as space from './phone-couple-space.mjs';
import {createImageService} from './phone-image-api.mjs';

test('both caregivers drive growth, and an adult job pays exactly once after a reload',()=>{
 const photo='data:image/jpeg;base64,/9j/';
 const initial=Date.parse('2026-12-14T08:00:00Z');
 let s=pet.adopt({status:'active'},{name:'泡泡',species:'海马',features:'左侧有两道白纹'},photo,'p',initial);
 assert.equal(pet.startJob(s,'p','scout',initial),null);
 assert.equal(pet.savePortrait(s,'p',2,photo),null);
 for(let round=0;round<6;round++){
  const time=initial+round*28800000;
  s=pet.feed(s,'p','user',time);
  assert.equal(pet.feed(s,'p','user',time+60000),null);
  const action=space.parseSpaceAction('我来喂。\n[[COUPLE_ACTION:{"type":"pet-feed","id":"p"}]]').action;
  const out=space.applyAction(s,action,{id:'r'+round,time:new Date(time).toISOString()});
  assert.equal(space.activities(out.space).at(-1).kind,'pet-fed');
  s=out.space;
  assert.equal(pet.stage(pet.pets(s)[0]),round===5?2:round>=1?1:0);
 }
 const grown='data:image/jpeg;base64,/9j/AA==';
 s=pet.savePortrait(s,'p',2,grown);
 assert.equal(pet.pets(s)[0].photos[0],photo);
 assert.match(pet.portraitPrompt(pet.pets(s)[0],2),/左侧有两道白纹/);
 assert.match(space.memoryMaterials(s).find(x=>x.id==='pet:p').text,/成年/);
 const start=initial+6*28800000;
 s=JSON.parse(JSON.stringify(pet.startJob(s,'p','scout',start)));
 assert.equal(pet.finishJob(s,'p',start+1),null);
 s=pet.finishJob(s,'p',start+3600000);
 assert.equal(pet.pets(s)[0].coins,8);
 assert.equal(pet.finishJob(s,'p',start+7200000),null);
});

test('growth portrait uses a multipart reference image and never falls back to text only',async()=>{
 const requests=[];
 const service=createImageService({storage:{getItem:()=>null,setItem:()=>{}},fetcher:async(url,opts)=>{
  requests.push({url,opts});return new Response(null,{status:400});
 }});
 service.save({enabled:true,url:'https://images.example/v1',key:'mock',model:'mock'});
 const reference=new Blob([new Uint8Array([255,216,255])],{type:'image/jpeg'});
 await assert.rejects(service.edit('same pet as reference',reference),/HTTP 400/);
 assert.equal(requests.length,1);
 assert.match(requests[0].url,/\/images\/edits$/);
 assert.ok(requests[0].opts.body instanceof FormData);
 assert.equal(requests[0].opts.body.get('image').size,3);
 assert.match(requests[0].opts.body.get('prompt'),/same pet as reference/);
});


test('local 3D adoption never needs a portrait or video and keeps the same model while growing',()=>{
 const initial=Date.parse('2026-12-14T08:00:00Z');
 let s=pet.adoptLocal({status:'active'},{name:'团子',model:'shiba'},'local1',initial);
 assert.equal(pet.adoptLocal(s,{name:'重复',model:'shiba'},'local1',initial),null);
 assert.equal(pet.adoptLocal(s,{name:'其他',model:'__proto__'},'bad',initial),null);
 assert.equal(pet.adoptLocal(s,{name:'其他',model:'rabbit'},'bad',initial),null);
 assert.equal(pet.localPetModel(s.pets[0]).name,'柴犬');
 assert.deepEqual(s.pets[0].photos,{});
 const initialRow=pet.localModelRow(s.pets[0]);
 assert.equal(initialRow.growthScale,.65);
 assert.equal(initialRow.appearance.breed,'shiba');
 assert.equal(pet.careContext(s)[0].name,'团子');
 assert.match(pet.petMemory(s)[0].text,/柴犬/);
 for(let i=0;i<6;i++){
  const now=initial+i*28800000;
  s=pet.feed(s,'local1','user',now);
  s=space.applyAction(s,{type:'pet-feed',id:'local1'},{id:'local-'+i,time:new Date(now).toISOString()}).space;
 }
 s=JSON.parse(JSON.stringify(s));
 assert.equal(pet.stage(s.pets[0]),2);
 const adult=pet.localModelRow(s.pets[0]);
 assert.equal(adult.growthScale,1);
 assert.deepEqual(adult.appearance,initialRow.appearance);
 assert.deepEqual(s.pets[0].photos,{});
 assert.equal(pet.localModelRow({name:'旧照片宠物'},0),null);
});
