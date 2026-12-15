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

test('four home styles preserve old identity photos and archives independently',()=>{
 const original='data:image/jpeg;base64,YWJj',a='data:image/jpeg;base64,YWJjZA==',b='data:image/jpeg;base64,YWJjZGU=';
 let s=pet.adopt({status:'active'},{name:'团子',species:'边牧',features:'右眼小斑'},original,'pet',1);
 assert.equal(Object.keys(pet.petHomePresets).length,4);
 assert.equal(pet.petHomeStyle(s.pets[0]),'window');
 assert.equal(pet.petHomeScene(s.pets[0],0),null);
 assert.equal(pet.selectPetHome(s,'pet','__proto__'),null);
 s=pet.selectPetHome(s,'pet','cream');
 assert.equal(pet.savePetHomeScene(s,'pet','window',0,a,'a'),null);
 assert.equal(pet.savePetHomeScene(s,'pet','cream',1,a,'a'),null);
 assert.equal(pet.savePetHomeScene(s,'pet','cream',0,'not photo','a'),null);
 s=pet.savePetHomeScene(s,'pet','cream',0,a,'a');
 assert.equal(pet.petHomeScene(s.pets[0],0).photo,a);
 assert.equal(pet.savePetHomeScene(s,'pet','cream',0,b,'overwrite'),null);
 assert.equal(pet.careContext(s)[0].home,'奶油客厅');
 assert.match(pet.petMemory(s)[0].text,/奶油客厅/);
 s=pet.selectPetHome(s,'pet','bedroom');
 assert.equal(pet.petHomeScene(s.pets[0],0),null);
 assert.equal(pet.careContext(s)[0].home,undefined);
 s=pet.savePetHomeScene(s,'pet','bedroom',0,b,'b');
 s=JSON.parse(JSON.stringify(pet.selectPetHome(s,'pet','cream')));
 assert.equal(pet.petHomeScene(s.pets[0],0).photo,a);
 assert.equal(pet.petHomeScene(s.pets[0],0,'bedroom').photo,b);
 assert.notEqual(pet.petHomeScene(s.pets[0],0).key,pet.petHomeScene(s.pets[0],0,'bedroom').key);
 assert.equal(s.pets[0].photos[0],original);
});

test('new adoption and later growth reuse one home photo without duplicating it',()=>{
 const baby='data:image/jpeg;base64,YWJj',grown='data:image/jpeg;base64,YWJjZA==';
 let s=pet.adopt({status:'active'},{name:'团子',species:'边牧',features:'右眼小斑',homeStyle:'window'},baby,'pet',1);
 const initial=s.pets[0];assert.equal(pet.petHomeScene(initial,0).photo,baby);
 assert.equal(initial.home.scenes.window[0].source,'portrait');assert.equal(initial.home.scenes.window[0].photo,undefined);
 for(let i=0;i<2;i++){const now=1+i*28800000;s=pet.feed(s,'pet','user',now);s=pet.feed(s,'pet','assistant',now)}
 assert.equal(pet.stage(s.pets[0]),1);assert.equal(pet.previousPetHomeScene(s.pets[0],1).photo,baby);
 s=pet.savePortrait(s,'pet',1,grown,'window');
 assert.equal(pet.petHomeScene(s.pets[0],1).photo,grown);
 assert.equal(pet.petHomeScene(s.pets[0],0).photo,baby);
 assert.equal(s.pets[0].home.scenes.window[1].source,'portrait');
 const local=pet.adoptLocal({status:'active'},{name:'小狗',model:'shiba'},'local',1);
 assert.equal(pet.selectPetHome(local,'local','window'),null);
});

test('home prompts lock identity, room layout and species-appropriate habitat',()=>{
 const animal={species:'玉米蛇',features:'尾部两条橙纹'};
 const p=pet.homePortraitPrompt(animal,0,'greenhouse');
 assert.match(p,/玉米蛇/);assert.match(p,/尾部两条橙纹/);assert.match(p,/不能保留原图的室外草地/);
 assert.match(p,/爬行动物/);assert.match(p,/不改外貌/);
 const g=pet.homePortraitPrompt(animal,1,'greenhouse',{growth:true,keepRoom:true});
 assert.match(g,/不重新装修/);assert.match(g,/指定成长阶段/);
 assert.throws(()=>pet.homePortraitPrompt(animal,0,'__proto__'));
});

test('portrait prompts mandate eye-level face-on view with food, water and nest visible together',()=>{
 const p={name:'团团',species:'边牧',features:'鼻尖白斑'};
 assert.match(pet.portraitPrompt(p,0),/宠物正脸正对镜头/);
 for(const style of Object.keys(pet.petHomePresets)){
  const prompt=pet.homePortraitPrompt(p,0,style,{newPet:true});
  assert.match(prompt,/宠物的脸朝向正前方/);assert.match(prompt,/画面必须同时清晰展示/);
  assert.match(prompt,/固定食盆/);assert.match(prompt,/固定的宠物窝/);
  assert.match(prompt,/不能画在画外/);
 }
 assert.match(pet.homePortraitPrompt(p,0,'window',{keepRoom:true,reframe:true}),/只重新构图为正面平视/);
});
test('new homes keep food and bed within short walking distance; edits preserve existing paid layouts unless explicitly compacted',()=>{
 const animal={name:'连木',species:'黑白边牧',features:'左棕眼右蓝眼'};
 for(const style of Object.keys(pet.petHomePresets)){
  const fresh=pet.homePortraitPrompt(animal,0,style,{newPet:true});
  assert.match(fresh,/两三小步/);assert.match(fresh,/半至一个体长/);
  assert.match(fresh,/休息区分离/);assert.match(fresh,/完整外轮廓/);
  const compact=pet.homePortraitPrompt(animal,0,style,{keepRoom:true,compact:true});
  assert.match(compact,/只移动原有宠物窝、食盆和水碗/);
  assert.match(compact,/原机位、焦距/);assert.match(compact,/不复制用品/);assert.match(compact,/两三小步/);
  const same=pet.homePortraitPrompt(animal,1,style,{keepRoom:true,growth:true});
  assert.match(same,/不能因风格说明移动窝或碗/);assert.doesNotMatch(same,/两三小步/);
  const wide=pet.homePortraitPrompt(animal,0,style,{keepRoom:true,reframe:true});
  assert.doesNotMatch(wide,/只移动原有宠物窝/);assert.doesNotMatch(wide,/两三小步/);
 }
 assert.throws(()=>pet.homePortraitPrompt(animal,0,'window',{compact:true}));
 assert.throws(()=>pet.homePortraitPrompt(animal,0,'window',{keepRoom:true,compact:true,reframe:true}));
});
test('reframing archives existing reference, preserves its clip key and allows free switching',()=>{
 const old='data:image/jpeg;base64,YWJj',next='data:image/jpeg;base64,YWJjZA==';
 let s=pet.adopt({status:'active'},{name:'团团',species:'边牧',features:'鼻尖白斑',homeStyle:'window'},old,'pet',1);
 const before=pet.petHomeScene(s.pets[0],0);
 assert.equal(pet.reframePetHome(s,'pet','window',0,next,'new','wrong'),null);
 s=pet.reframePetHome(s,'pet','window',0,next,'new',before.id);
 assert.equal(s.pets[0].photos[0],old);
 const after=pet.petHomeScene(s.pets[0],0);
 assert.notEqual(before.key,after.key);assert.equal(after.photo,next);
 assert.equal(pet.petHomeVersions(s.pets[0],0).length,2);
 s=JSON.parse(JSON.stringify(s));s=pet.selectPetHomeVersion(s,'pet','window',0,before.id);
 assert.equal(pet.petHomeScene(s.pets[0],0).key,before.key);
 assert.equal(pet.petHomeScene(s.pets[0],0).photo,old);
 s=pet.selectPetHomeVersion(s,'pet','window',0,after.id);
 assert.equal(pet.petHomeScene(s.pets[0],0).key,after.key);
 assert.equal(pet.petHomeVersions(s.pets[0],0).length,2);
});

test('wider room framing keeps identity and requires complete food, water, nest and walking area',()=>{
 const animal={name:'连木',species:'黑白边牧',features:'左棕眼右蓝眼'};
 for(const style of Object.keys(pet.petHomePresets)){
  const prompt=pet.homePortraitPrompt(animal,0,style,{keepRoom:true,reframe:true});
  for(const phrase of ['向左右自然延展画面','补全原先被裁切的窝','而不是改变左右位置或转向','完整身体约占画面高度的一半至六成','完整外轮廓','食盆、水碗及其底座都必须完整露出','不重新装修','左棕眼右蓝眼'])assert.ok(prompt.includes(phrase),phrase);
 }
 assert.equal(pet.petHomeImageSize('1024x1024'),'1536x1024');
 assert.equal(pet.petHomeImageSize('1024x1536'),'1536x1024');
 assert.equal(pet.petHomeImageSize('1024x1792'),'1792x1024');
 for(const legacy of ['auto','512x512','256x256','1536x1024','1792x1024'])assert.equal(pet.petHomeImageSize(legacy),legacy);
});

test('wide home reframe is a single reference-image edit without modifying global image settings',async()=>{
 const requests=[];
 const service=createImageService({storage:{getItem:()=>null,setItem:()=>{}},fetcher:async(url,opts)=>{
  requests.push([url,opts]);return new Response(new Uint8Array([255,216,255,217]),{headers:{'Content-Type':'image/jpeg'}});
 }});
 service.save({enabled:true,url:'https://images.example/v1',key:'mock',model:'mock',size:'1024x1024'});
 const cfg=service.getConfig();
 await service.generate(pet.homePortraitPrompt({species:'边牧',features:'异色眼'},0,'cream',{keepRoom:true,reframe:true}),{...cfg,size:pet.petHomeImageSize(cfg.size)},new Blob([new Uint8Array([255,216,255])],{type:'image/jpeg'}));
 assert.equal(requests.length,1);assert.match(requests[0][0],/\/images\/edits$/);
 assert.equal(requests[0][1].body.get('size'),'1536x1024');
 assert.ok(requests[0][1].body.get('image') instanceof Blob);
 assert.equal(service.getConfig().size,'1024x1024');
});

test('pet care keeps real feeding while room and paid media editing move to management',async()=>{
 const {mountPets}=await import('./phone-couple-pet-ui.mjs');
 const photo='data:image/jpeg;base64,/9j/';
 const state=pet.adopt({status:'active'},{name:'连木',species:'边牧',features:'黑白毛色'},photo,'p',Date.now());
 function render(management){
  const body={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[]};
  const root={innerHTML:'',isConnected:false,querySelector:s=>s==='[data-pet-body]'?body:null,querySelectorAll:()=>[]};
  mountPets(root,{read:()=>state,commit:()=>{throw Error('no mutation during rendering')},roleName:'陈',esc:String,management});
  return body.innerHTML;
 }
 const care=render(false),manage=render(true);
 assert.match(care,/data-pet-feed/);
 assert.doesNotMatch(care,/布置房间|data-pet-home-generate|data-pet-grow/);
 assert.match(manage,/布置房间|data-pet-home-generate/);
 assert.doesNotMatch(manage,/data-pet-feed|data-pet-job/);
 assert.match(care,/连木/);assert.match(manage,/连木/);
});
