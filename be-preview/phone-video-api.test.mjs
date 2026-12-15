import test from 'node:test';
import assert from 'node:assert/strict';
import {createVideoService,VIDEO_PROVIDERS,videoTaskStatus,supportsPetVideoEndFrame} from './phone-video-api.mjs';
import {DEFAULT_PET_HAND_APPEARANCE,PET_HAND_APPEARANCE_LIMIT,isDogPet,normalizePetHandAppearance,petHandAppearanceClause,petVideoActions,petVideoPrompt,updatePetHandAppearancePrompt} from './phone-pet-video-prompts.mjs';
const photo='data:image/jpeg;base64,YWJj';
const make=({provider='dmx',fetcher,polls=2,config={}}={})=>{
 const values=new Map(),clips=new Map();
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const clipStore={keys:async()=>[...clips.keys()],get:async k=>clips.get(k),put:async(k,v)=>clips.set(k,v)};
 const factory=()=>createVideoService({accountId:'test',storage,clipStore,fetcher,polls,wait:async()=>{}});
 const service=factory();
 service.save({enabled:true,provider,url:'https://relay.example/v1',key:'secret',model:'model',seconds:'5',size:provider==='openai'?'720x1280':provider==='dashscope'?'480P':'720P',ratio:'1:1',...(provider==='minimax'?{...VIDEO_PROVIDERS.minimax,size:'768P'}:{}),...config});
 return {service,factory,storage,clips};
};
const task={scope:'pair',petId:'pet',age:0,action:'idle',photo,prompt:'同一只宠物',loop:true};
const oneShot={...task,action:'eat',loop:false};
const json=x=>Response.json(x);
const video=()=>new Response(new Blob(['mp4'],{type:'video/mp4'}));
test('core clips are seven for other species and eight for dogs at every age; optional paid IDs remain available',()=>{
 for(const age of [0,1,2]){
  for(const [species,expected] of [['边牧',8],['虎皮鹦鹉',7]]){
   const list=petVideoActions(age,{species});
   assert.equal(list.filter(a=>a.core).length,expected);
   assert.deepEqual(list.filter(a=>a.core).map(a=>a.id),['idle','eat','sleep','sleep_idle','name_call','wake_call','pet',...(expected===8?['belly']:[])]);
   for(const id of ['drink','observe','hand','play','happy'])assert.equal(list.find(a=>a.id===id)?.core,false);
   if(age===2)assert.equal(list.find(a=>a.id==='work')?.core,false);
  }
 }
});
test('one-shot prompts return to awake reference without adding extra transition clips',()=>{
 const dog={name:'连木',species:'边牧',features:'黑白毛色'};
 for(const age of [0,1,2]){
  for(const a of petVideoActions(age,dog).filter(x=>!x.loop&&!['sleep','wake_call'].includes(x.id))){
   const prompt=petVideoPrompt(dog,age,a.id,'奶油客厅');
   assert.match(prompt,/末帧自然恢复参考照的原待机位置和姿势，稳定停留/);
  }
  assert.match(petVideoPrompt(dog,age,'belly','奶油客厅'),/慢慢起身回到原待机姿势/);
  assert.match(petVideoPrompt(dog,age,'eat','奶油客厅'),/沿原路回到原待机位置/);
  assert.match(petVideoPrompt(dog,age,'wake_call','奶油客厅'),/末帧回到清醒待机位置，保持清醒/);
  assert.doesNotMatch(petVideoPrompt(dog,age,'sleep','奶油客厅'),/末帧自然恢复参考照的原待机位置和姿势/);
  assert.doesNotMatch(petVideoPrompt(dog,age,'sleep_idle','奶油客厅'),/末帧回到清醒待机位置/);
 }
});
test('daily and first-person templates are available at every age',()=>{
 assert.deepEqual([0,1,2].map(a=>petVideoActions(a).length),[12,14,15]);
 for(const age of [0,1,2])for(const action of petVideoActions(age)){
  const p=petVideoPrompt({name:'星星',species:'银狐',features:'左耳黑色'},age,action.id);
  assert.match(p,/固定机位/);if(action.loop){assert.match(p,/保持参考照片里的(?:姿势|睡姿)不动/)}else{assert.match(p,/银狐/);assert.match(p,/左耳黑色/);assert.match(p,/年龄和体型/)}
 }
 assert.throws(()=>petVideoPrompt({name:'X'},0,'work'));
});
test('DMX single POST, same reference for loop, save downloaded blob without forwarding key',async()=>{
 const seen=[];const {service}=make({fetcher:async(u,o)=>{seen.push([u,o]);if(o.method==='POST'){const p=JSON.parse(o.body);assert.equal(p.first_frame,photo);assert.equal(p.last_frame,photo);return json({id:'task_1',status:'queued'})}if(u.endsWith('/task_1'))return json({id:'task_1',status:'completed',video_url:'https://cdn.example/video.mp4'});return video()}});
 assert.equal((await service.generate(task)).status,'completed');assert.equal(service.pending(),null);
 assert.equal(seen.filter(([,o])=>o.method==='POST').length,1);assert.equal(seen[2][1].headers.Authorization,undefined);
 assert.equal((await service.get('pair','pet',0,'idle')).blob.size,3);
});
test('pending survives reload; resume GET only; other generation blocked',async()=>{
 let done=false,posts=0;const {service,factory}=make({polls:2,fetcher:async(u,o)=>{if(o.method==='POST'){posts++;return json({id:'task_2',status:'queued'})}if(u.endsWith('/task_2'))return json({id:'task_2',status:done?'completed':'in_progress',...(done?{url:'https://cdn.example/v.mp4'}:{})});return video()}});
 assert.equal((await service.generate(task)).status,'pending');
 const next=factory();await assert.rejects(next.generate({...task,action:'happy'}),/上一段/);
 done=true;assert.equal((await next.resume()).status,'completed');assert.equal(posts,1);
});
test('existing paid task exposes provider queue state, time and single-query recovery without another POST',async()=>{
 let posts=0,queries=0,phase='Queueing';
 const {service,factory}=make({provider:'minimax',polls:2,fetcher:async(u,o)=>{
  if(o.method==='POST'){posts++;return json({task_id:'473975007097379',base_resp:{status_code:0}})}
  if(u.includes('/query/')){queries++;return json({data:[{task_id:473975007097379,status:phase,file_id:phase==='Success'?1234567890:undefined}],base_resp:{status_code:0}})}
  if(u.includes('/files/retrieve?'))return json({file:{download_url:'https://cdn.example/clip.mp4'},base_resp:{status_code:0}});
  return video();
 }});
 assert.equal((await service.generate(task)).status,'pending');assert.equal(service.pending().providerStatus,'queueing');
 assert.ok(Number.isFinite(service.pending().lastCheckedAt));assert.equal(videoTaskStatus(service.pending()).label,'排队中');
 const reload=factory(),before=queries;phase=' Processing ';
 await reload.resume({once:true});assert.equal(queries,before+1);assert.equal(videoTaskStatus(reload.pending()).label,'生成中');
 phase='NEW_STATE';await reload.resume({once:true});assert.match(videoTaskStatus(reload.pending()).detail,/状态未识别（new_state）/);
 assert.equal(posts,1);assert.equal(reload.pending().id,'473975007097379');
 phase='Success';assert.equal((await reload.resume({once:true})).status,'completed');assert.equal(posts,1);assert.equal(reload.pending(),null);
});
test('a manually verified original video can rescue pending task without releasing lock or resubmitting',async()=>{
 let posts=0;
 const {service}=make({polls:1,fetcher:async(u,o)=>{if(o.method==='POST'){posts++;return json({id:'existing',status:'queued'})}throw Error('no request expected')}});
 await service.generate(task);
 const file=new Blob(['original video'],{type:'video/mp4'});
 await assert.rejects(service.importResult(file),/请确认/);
 assert.equal(service.pending().id,'existing');
 assert.equal((await service.importResult(file,{verified:true})).status,'completed');
 assert.equal(posts,1);assert.equal(service.pending(),null);
 assert.ok(await service.get('pair','pet',0,'idle'));
});
test('unknown missing status never masquerades as generating; elapsed is informational only',()=>{
 const status=videoTaskStatus({id:'t',status:'unknown',createdAt:0,lastCheckedAt:2400000},3600000);
 assert.equal(status.label,'状态未识别');assert.match(status.detail,/已等待 1 小时 0 分钟/);
 assert.equal(videoTaskStatus({id:'t',status:'processing',createdAt:0},3600000).label,'生成中');
});
test('unknown request result locks against duplicate submission and permits explicit recovery',async()=>{
 let posts=0;const {service}=make({fetcher:async(u,o)=>{if(o.method==='POST'){posts++;throw Error('lost response')}if(u.endsWith('/task_3'))return json({id:'task_3',status:'completed',url:'https://cdn.example/v.mp4'});return video()}});
 await assert.rejects(service.generate(task),/网络/);assert.equal(service.pending().status,'unconfirmed');
 await assert.rejects(service.generate(task),/上一段/);await service.recover('task_3');await service.resume();assert.equal(posts,1);
});
test('DashScope uses original photo and async polling endpoint',async()=>{
 const {service}=make({provider:'dashscope',fetcher:async(u,o)=>{if(o.method==='POST'){assert.match(u,/\/api\/v1\/services\/aigc\/video-generation\/video-synthesis$/);assert.equal(o.headers['X-DashScope-Async'],'enable');assert.equal(JSON.parse(o.body).input.img_url,photo);return json({output:{task_id:'id',task_status:'PENDING'}})}if(u.endsWith('/tasks/id'))return json({output:{task_id:'id',task_status:'SUCCEEDED',video_url:'https://cdn.example/v.mp4'}});return video()}});
 assert.equal((await service.generate(oneShot)).status,'completed');
});
test('OpenAI compatible uploads reference and downloads authenticated content',async()=>{
 const {service}=make({provider:'openai',fetcher:async(u,o)=>{if(o.method==='POST'){assert.equal(o.body.get('input_reference').type,'image/jpeg');assert.equal(o.body.get('prompt'),task.prompt);return json({id:'vid',status:'queued'})}if(u.endsWith('/vid'))return json({id:'vid',status:'completed'});assert.match(u,/\/vid\/content$/);assert.equal(o.headers.Authorization,'Bearer secret');return video()}});
 assert.equal((await service.generate(oneShot)).status,'completed');
});
test('missing photo prevents charge; failed regeneration preserves existing clip',async()=>{
 let fail=false,posts=0;const {service}=make({fetcher:async(u,o)=>{if(o.method==='POST'){posts++;return json({id:'task_4',status:fail?'failed':'completed',url:fail?undefined:'https://cdn.example/v.mp4'})}return video()}});
 await assert.rejects(service.generate({...task,photo:null}),/照片/);assert.equal(posts,0);
 await service.generate(task);const first=await service.get('pair','pet',0,'idle');fail=true;await assert.rejects(service.generate(task),/拒绝/);assert.deepEqual(await service.get('pair','pet',0,'idle'),first);assert.equal(service.pending(),null);
});

test('DashScope 403 balance rejection displays provider code and does not leave paid task locked',async()=>{
 let posts=0;const {service}=make({provider:'dashscope',fetcher:async(u,o)=>{posts++;return Response.json({code:'Arrearage',message:'Access denied, please make sure your account is in good standing.'},{status:403})}});
 await assert.rejects(service.generate(oneShot),e=>e.http===403&&/Arrearage/.test(e.message)&&/余额不足/.test(e.message));
 assert.equal(service.pending(),null);assert.equal(posts,1);
});
test('restricted model error describes permissions and redacts credentials',async()=>{
 const {service}=make({provider:'dashscope',fetcher:async()=>Response.json({error:{code:'access_denied',message:'Access denied by API-Key restrictions. Bearer secret sk-ws-ABC.DEF-GHIJK123'}},{status:403})});
 await assert.rejects(service.generate(oneShot),e=>/模型/.test(e.message)&&!/secret|ABC\.DEF/.test(e.message));
 assert.equal(service.pending(),null);
});
test('non-JSON error retains status and helpful hint without displaying HTML',async()=>{
 const {service}=make({provider:'dashscope',fetcher:async()=>new Response('<html>denied</html>',{status:403})});
 await assert.rejects(service.generate(oneShot),/HTTP 403.*余额.*模型权限/);
});

test('MiniMax defaults use the inexpensive 512P model; validates duration before saving',()=>{
 const {service}=make({provider:'minimax',config:{size:'512P'}});
 assert.match(VIDEO_PROVIDERS.minimax.label,/海螺/);
 const cfg=service.getConfig();
 assert.equal(cfg.url,'https://api.minimax.cn');
 assert.equal(cfg.model,'MiniMax-Hailuo-02');
 assert.equal(cfg.seconds,'6');assert.equal(cfg.size,'512P');
 assert.throws(()=>service.save({...cfg,seconds:'5'}),/6 或 10 秒/);
 assert.throws(()=>service.save({...cfg,size:'480P'}),/512P/);
 assert.throws(()=>service.save({...cfg,model:'MiniMax-Hailuo-2.3-Fast'}),/512P/);
 assert.throws(()=>service.save({...cfg,model:'MiniMax-H3-Lite'}),/协议支持/);
 assert.doesNotThrow(()=>service.save({...cfg,size:'768P',model:'MiniMax-Hailuo-2.3-Fast'}));
});

test('MiniMax submits once, queries by task ID, retrieves file, downloads without key',async()=>{
 const seen=[];
 const {service}=make({provider:'minimax',polls:3,config:{url:'https://api.minimax.cn/v1/video_generation',size:'512P'},fetcher:async(u,o)=>{
  seen.push([u,o]);
  if(o.method==='POST'){
   assert.equal(u,'https://api.minimax.cn/v1/video_generation');
   assert.equal(o.headers.Authorization,'Bearer secret');
   assert.deepEqual(JSON.parse(o.body),{model:'MiniMax-Hailuo-02',prompt:'[Static shot] '+task.prompt,first_frame_image:photo,duration:6,resolution:'512P',prompt_optimizer:false});
   return json({task_id:'task-1',base_resp:{status_code:0}});
  }
  if(u.includes('/query/')){
   assert.equal(u,'https://api.minimax.cn/v1/query/video_generation?task_id=task-1');
   return json({task_id:'task-1',status:'Success',file_id:'123456789012345678',base_resp:{status_code:0}});
  }
  if(u.includes('/files/')){
   assert.equal(u,'https://api.minimax.cn/v1/files/retrieve?file_id=123456789012345678');
   assert.equal(o.headers.Authorization,'Bearer secret');
   return json({file:{download_url:'https://cdn.example/clip.mp4'},base_resp:{status_code:0}});
  }
  assert.equal(u,'https://cdn.example/clip.mp4');assert.equal(o.headers.Authorization,undefined);return video();
 }});
 assert.equal((await service.generate(oneShot)).status,'completed');assert.equal(service.pending(),null);
 assert.equal(seen.filter(([,o])=>o.method==='POST').length,1);
 assert.equal((await service.get('pair','pet',0,'eat')).blob.size,3);
});

test('MiniMax HTTP-200 balance refusal is surfaced and does not mark a submitted job',async()=>{
 let posts=0;
 const {service}=make({provider:'minimax',fetcher:async()=>{posts++;return json({base_resp:{status_code:1008,status_msg:'insufficient balance: secret'}})}});
 await assert.rejects(service.generate(task),e=>/1008/.test(e.message)&&/余额不足/.test(e.message)&&!e.message.includes('secret'));
 assert.equal(service.pending(),null);assert.equal(posts,1);
});

test('MiniMax a completed task with a blocked CDN download retries retrieval, never generation',async()=>{
 let posts=0,retrievals=0,done=false;
 const {service,factory}=make({provider:'minimax',polls:2,fetcher:async(u,o)=>{
  if(o.method==='POST'){posts++;return json({task_id:'t',base_resp:{status_code:0}})}
  if(u.includes('/query/'))return json({task_id:'t',status:'Success',file_id:'f',base_resp:{status_code:0}});
  if(u.includes('/files/retrieve_content'))return new Response('unavailable',{status:404});
  if(u.includes('/files/')){retrievals++;return json({file:{download_url:'https://cdn.example/'+retrievals+'.mp4'},base_resp:{status_code:0}})}
  if(!done)throw Error('CORS');
  assert.equal(u,'https://cdn.example/2.mp4');assert.equal(o.headers.Authorization,undefined);return video();
 }});
 await assert.rejects(service.generate(task),/跨域/);
 assert.equal(service.pending().status,'completed');assert.equal(service.pending().fileId,'f');
 assert.equal(service.pending().resultUrl,'https://cdn.example/1.mp4');
 done=true;assert.equal((await factory().resume()).status,'completed');assert.equal(posts,1);assert.equal(retrievals,2);
});

test('MiniMax Fail clears pending job, retains existing video and no automatic resubmit',async()=>{
 let fail=false,posts=0;
 const {service}=make({provider:'minimax',polls:2,fetcher:async(u,o)=>{
  if(o.method==='POST'){posts++;return json({task_id:'t',base_resp:{status_code:0}})}
  if(u.includes('/query/'))return json({task_id:'t',status:fail?'Fail':'Success',file_id:fail?'':'f',base_resp:{status_code:0}});
  if(u.includes('/files/'))return json({file:{download_url:'https://cdn.example/clip.mp4'},base_resp:{status_code:0}});
  return video();
 }});
 await service.generate(task);const old=await service.get('pair','pet',0,'idle');
 fail=true;await assert.rejects(service.generate(task),/生成失败/);
 assert.equal(service.pending(),null);assert.deepEqual(await service.get('pair','pet',0,'idle'),old);assert.equal(posts,2);
});

test('selecting MiniMax in settings fills URL/model/512P/6s and does not reuse old key or generate',async()=>{
 const {mountVideoSettings}=await import('./phone-video-settings.mjs');
 const {service}=make({provider:'dashscope',fetcher:async()=>assert.fail('settings must not call the video API')});
 const nodes=new Map();
 const host={innerHTML:'',querySelector(sel){
  if(!nodes.has(sel))nodes.set(sel,{value:'',textContent:'',checked:false,type:'password'});
  return nodes.get(sel);
 }};
 mountVideoSettings(host,service);
 assert.match(host.innerHTML,/option value="minimax"/);
 const get=id=>host.querySelector('#'+id);
 get('vidKey').value='old-key';
 get('vidProvider').value='minimax';get('vidProvider').onchange();
 assert.equal(get('vidUrl').value,'https://api.minimax.cn');
 assert.equal(get('vidModel').value,'MiniMax-Hailuo-02');
 assert.equal(get('vidSeconds').value,'6');assert.equal(get('vidSize').value,'512P');
 assert.equal(get('vidKey').value,'');assert.equal(get('vidRatioLabel').hidden,true);
 assert.match(get('vidHint').textContent,/0.60/);
 get('vidEnabled').checked=true;get('vidKey').value='new-key';get('vidSave').onclick();
 assert.equal(service.getConfig().provider,'minimax');assert.equal(service.getConfig().key,'new-key');
 assert.match(get('vidStatus').textContent,/已保存/);
});

test('room video clips are isolated from original clips and other rooms',async()=>{
 let posts=0;
 const {service}=make({fetcher:async(u,o)=>{if(o.method==='POST'){posts++;return json({id:'task-'+posts,status:'completed',url:'https://cdn.example/'+posts+'.mp4'})}return video()}});
 await service.generate(task);
 const original=await service.get('pair','pet',0,'idle');
 await service.generate({...task,sceneKey:'home:cream:room-1',sceneLabel:'奶油客厅'});
 await service.generate({...task,sceneKey:'home:window:room-2',sceneLabel:'木质窗边'});
 assert.deepEqual(await service.get('pair','pet',0,'idle'),original);
 assert.ok(await service.get('pair','pet',0,'idle','home:cream:room-1'));
 assert.ok(await service.get('pair','pet',0,'idle','home:window:room-2'));
 assert.equal((await service.keys()).length,3);
 assert.equal(service.taskKey('pair','pet',0,'idle'),JSON.stringify(['pair','pet',0,'idle']));
 assert.equal(posts,3);
 assert.match(petVideoPrompt({name:'团子',species:'边牧',features:'白鼻'},0,'idle','奶油客厅'),/小狗保持参考照片里的姿势不动。固定机位。/);
});

test('first-person prompts distinguish daily care from hands and toys',()=>{
 const p={name:'团团',species:'边牧',features:'鼻尖白斑'};
 for(const age of [0,1,2]){
  const actions=petVideoActions(age,p);
  assert.deepEqual(actions.filter(a=>a.group==='interactive').map(a=>a.id),['observe','name_call','wake_call','pet','belly','hand','play','happy']);
  assert.deepEqual(actions.filter(a=>a.group==='daily').map(a=>a.id),['idle','eat','sleep','sleep_idle','drink']);
  for(const action of actions){
   const prompt=petVideoPrompt(p,age,action.id,'木质窗边');
   assert.match(prompt,/固定机位/);
   if(action.loop){assert.match(prompt,/保持参考照片里的(?:姿势|睡姿)不动/);assert.doesNotMatch(prompt,/手与前臂|玩具|第一人称/);continue}
   assert.match(prompt,/镜头就是我的眼睛/);assert.match(prompt,action.id==='wake_call'?/保持睡姿参考照的初始构图和姿势/:/第一帧完全沿用参考照/);assert.match(prompt,/鼻尖白斑/);
   assert.match(prompt,/所有固定物件保持位置/);
   if(action.prop)assert.match(prompt,/我的一只自然真实的手/);
   else assert.doesNotMatch(prompt,/手与前臂外观/);
  }
  assert.match(petVideoPrompt(p,age,'eat','木质窗边'),/原有的食盆/);
  assert.match(petVideoPrompt(p,age,'sleep','木质窗边'),/固定宠物窝/);
  assert.match(petVideoPrompt(p,age,'play','木质窗边'),/玩具/);
 }
});

test('belly rub is a dog-specific voluntary first-person action across stages',()=>{
 for(const species of ['边牧','金毛','萨摩耶','伯恩山','黑白色边境牧羊犬','Border Collie','Golden Retriever','小狗']){
  const dog={species,name:'团团',features:'黑白毛色'};
  assert.equal(isDogPet(dog),true,species);
  for(const age of [0,1,2]){
   const action=petVideoActions(age,dog).find(a=>a.id==='belly');
   assert.equal(action.label,'摸摸肚皮');assert.equal(action.prop,'hand');assert.equal(action.loop,false);
   const prompt=petVideoPrompt(dog,age,'belly','木质窗边');
   for(const re of [/镜头就是我的眼睛/,/自愿放松地趴下/,/顺势自然侧躺/,/手腕和少量前臂/,/四肢及爪子数量正确/,/允许它自愿回应/,/固定机位/])assert.match(prompt,re);
  }
 }
 for(const species of ['玉米蛇','短毛猫','虎皮鹦鹉','银狐','cat']){
  const pet={species,name:'小可爱',features:'白色'};
  assert.equal(isDogPet(pet),false);assert.equal(petVideoActions(0,pet).some(a=>a.id==='belly'),false);
  assert.throws(()=>petVideoPrompt(pet,0,'belly'));
 }
});

test('all hand and toy motions share the customizable appearance; hands-free actions do not',()=>{
 const p={name:'团团',species:'边牧',features:'黑白毛色'};
 const custom='小麦肤色，手指匀称，灰蓝色针织长袖，银色指环。';
 for(const age of [0,1,2])for(const a of petVideoActions(age,p)){
  const defaultPrompt=petVideoPrompt(p,age,a.id,'木质窗边');
  const prompt=petVideoPrompt(p,age,a.id,'木质窗边',custom);
  if(a.prop){
   for(const re of [/成年女性/,/手指细长/,/冷白肤色/,/裸露的前臂皮肤/,/没有衣袖遮盖/])assert.match(defaultPrompt,re);
   assert.ok(prompt.includes(custom));assert.ok(!prompt.includes('冷白肤色'));assert.ok(!prompt.includes('没有衣袖遮盖'));
   assert.match(prompt,/保持同一位照料者/);
  }else{assert.equal(prompt,defaultPrompt);assert.ok(!prompt.includes(custom));assert.ok(!prompt.includes(DEFAULT_PET_HAND_APPEARANCE))}
 }
 assert.equal(normalizePetHandAppearance('  '),DEFAULT_PET_HAND_APPEARANCE);
 assert.equal(normalizePetHandAppearance('a'.repeat(500)).length,PET_HAND_APPEARANCE_LIMIT);
 const original=petVideoPrompt(p,0,'belly','木质窗边')+' 追加：动作慢一点';
 const changed=updatePetHandAppearancePrompt(original,DEFAULT_PET_HAND_APPEARANCE,custom);
 assert.equal(changed,petVideoPrompt(p,0,'belly','木质窗边',custom)+' 追加：动作慢一点');
 const special='饰品标记 $&';
 assert.ok(updatePetHandAppearancePrompt(original,DEFAULT_PET_HAND_APPEARANCE,special).includes(petHandAppearanceClause(special)));
});

test('hand appearance is account-local, survives reload, and does not mutate API settings or call providers',async()=>{
 let requests=0;
 const {service,factory,storage,clips}=make({fetcher:async()=>{requests++;throw Error('Unexpected provider request')}});
 const other=createVideoService({accountId:'another-player',storage,clipStore:{get:async k=>clips.get(k),keys:async()=>[...clips.keys()],put:async(k,v)=>clips.set(k,v)},fetcher:async()=>{requests++;throw Error('Unexpected provider request')}});
 const config=service.getConfig();
 assert.equal(service.getHandAppearance(),DEFAULT_PET_HAND_APPEARANCE);
 const customized='暖色皮肤、有雀斑，深色长袖。';
 assert.equal(service.saveHandAppearance(customized),customized);
 assert.equal(factory().getHandAppearance(),customized);
 assert.equal(other.getHandAppearance(),DEFAULT_PET_HAND_APPEARANCE);
 assert.deepEqual(service.getConfig(),config);assert.equal(service.pending(),null);assert.equal(requests,0);
 service.save({...config,enabled:false});
 assert.equal(factory().getHandAppearance(),customized);
 assert.equal(service.saveHandAppearance(''),DEFAULT_PET_HAND_APPEARANCE);
 assert.equal(factory().getHandAppearance(),DEFAULT_PET_HAND_APPEARANCE);
 assert.equal(requests,0);
});

test('idle prompts request only a stationary pose and static camera; no movement or breathing terms',()=>{
 for(const species of ['边牧','虎皮鹦鹉','锦鲤','玉米蛇']){
  const pet={name:'团团',species,features:'固定花纹'};
  for(const age of [0,1,2]){
   const idle=petVideoActions(age,pet).find(a=>a.id==='idle');assert.equal(idle.loop,true);
   const subject=species==='边牧'?'小狗':'宠物';
   assert.equal(petVideoPrompt(pet,age,'idle','木质窗边'),subject+'保持参考照片里的姿势不动。固定机位。');
   assert.equal(petVideoPrompt(pet,age,'sleep_idle','木质窗边'),subject+'保持参考照片里的睡姿不动。固定机位。');
   assert.match(petVideoPrompt(pet,age,'eat','木质窗边'),/完整动作一次/);
  }
 }
});

test('completed but unsaved job takes priority over generation, with clear recovery action',async()=>{
 const {petVideoGate}=await import('./phone-pet-video-ui.mjs');
 const base={working:false,job:null,ref:photo,readiness:{ready:true},homeMode:true,stageLabel:'幼崽',selectedAge:0,currentAge:0};
 assert.equal(petVideoGate(base).kind,'generate');
 const done={status:'completed',id:'previous',resultUrl:'https://cdn.example/old.mp4'};
 const blocked=petVideoGate({...base,job:done,ref:null,readiness:{ready:false,reason:'未启用'}});
 assert.equal(blocked.kind,'save');assert.match(blocked.label,/保存上一段/);assert.match(blocked.reason,/已生成.*尚未保存/);
 assert.equal(petVideoGate({...base,job:{status:'queued',id:'t'}}).kind,'pending');
 assert.equal(petVideoGate({...base,job:done,working:true}).kind,'working');
 assert.match(petVideoGate({...base,ref:null,selectedAge:2}).reason,/还未成长/);
 assert.equal(petVideoGate({...base,readiness:{ready:false,reason:'请填写视频 API Key'}}).reason,'请填写视频 API Key');
});

test('an already-paid original scene clip can be imported to release the next generation lock',async()=>{
 let posts=0,downloads=0;
 const {service,factory}=make({provider:'minimax',fetcher:async(u,o)=>{
  if(o.method==='POST'){posts++;return json({task_id:'paid',base_resp:{status_code:0}})}
  if(u.includes('/query/'))return json({task_id:'paid',status:'Success',file_id:'paidfile',base_resp:{status_code:0}});
  if(u.includes('/files/'))return json({file:{download_url:'https://cdn.example/paid.mp4'},base_resp:{status_code:0}});
  downloads++;throw Error('CORS');
 }});
 await assert.rejects(service.generate(task),/跨域/);
 const reload=factory();assert.equal(reload.pending().status,'completed');
 await assert.rejects(reload.generate({...task,action:'pet',sceneKey:'home:window:1'}),/上一段/);
 await assert.rejects(reload.resume(),/跨域/);
 assert.equal(posts,1);assert.equal(downloads,2);
 const result=await reload.importResult(new Blob(['video bytes'],{type:'video/mp4'}));
 assert.equal(result.status,'completed');assert.equal(reload.pending(),null);assert.equal(posts,1);
 assert.ok(await reload.get('pair','pet',0,'idle'));
 assert.equal(await reload.get('pair','pet',0,'idle','home:window:1'),undefined);
});

test('video primary saves a completed task first, then requires explicit inline generation confirmation',async()=>{
 const {mountPetVideos}=await import('./phone-pet-video-ui.mjs');
 const OldObserver=globalThis.MutationObserver,oldDocument=globalThis.document;
 globalThis.MutationObserver=class{observe(){}disconnect(){}};
 globalThis.document={body:{}};
 let job={scope:'pair',petId:'pet',age:0,action:'idle',id:'paid',status:'completed',resultUrl:'https://cdn.example/paid.mp4'},resumed=0,generated=0;
 let html='',nodes=new Map();
 const root={isConnected:true,set innerHTML(v){html=v;nodes=new Map()},get innerHTML(){return html},querySelector(s){
   const attr=s.match(/^\[([^\]]+)\]$/)?.[1];if(!attr||!html.includes(attr))return null;
   if(!nodes.has(s))nodes.set(s,{value:s==='[data-video-prompt]'?'示例提示词':'',open:false,hidden:true,disabled:false,textContent:'',addEventListener(){},scrollIntoView(){}});
   return nodes.get(s);
  },querySelectorAll(){return []}};
 const svc={keys:async()=>[JSON.stringify(['pair','pet',0,'drink',undefined])],pending:()=>job,busy:()=>false,readiness:()=>({ready:true,reason:''}),getHandAppearance:()=>DEFAULT_PET_HAND_APPEARANCE,taskKey:(...v)=>JSON.stringify(v),resume:async()=>{resumed++;job=null;return {status:'completed'}},generate:async()=>{generated++;return {status:'completed'}}};
 let dispose;
 try{
  dispose=mountPetVideos(root,{pet:{id:'pet',name:'团团',species:'边牧',features:'黑白',photos:{0:photo}},age:0,service:svc,scope:'pair',state:{},esc:s=>String(s??''),context:'original'});
  await new Promise(setImmediate);
  assert.match(root.innerHTML,/保存上一段已生成视频/);
  assert.match(root.innerHTML,/核心 0 \/ 8/);
  assert.match(root.innerHTML,/选配动作 <span>已保存 1 段/);
  assert.match(root.innerHTML,/喝水 ✓/);
  assert.match(root.innerHTML,/data-video-optional >/);

  root.querySelector('[data-video-generate]').onclick();
  await new Promise(setImmediate);
  assert.equal(resumed,1);assert.equal(generated,0);
  root.querySelector('[data-video-generate]').onclick();
  assert.equal(root.querySelector('[data-video-confirm-box]').hidden,false);assert.equal(generated,0);
  root.querySelector('[data-video-confirm]').onclick();
  await new Promise(setImmediate);
  assert.equal(generated,1);
 }finally{dispose?.();globalThis.MutationObserver=OldObserver;globalThis.document=oldDocument}
});

test('open action panel automatically checks only the existing task and updates status without rebuilding',async()=>{
 const {mountPetVideos}=await import('./phone-pet-video-ui.mjs');
 const beforeObserver=globalThis.MutationObserver,beforeDocument=globalThis.document;
 globalThis.MutationObserver=class{observe(){}disconnect(){}};
 globalThis.document={body:{},hidden:false};
 let job={scope:'pair',petId:'pet',age:0,action:'idle',id:'existing',status:'queued',createdAt:Date.now()},queries=0,rendered=0,html='',nodes=new Map();
 const root={isConnected:true,set innerHTML(v){html=v;nodes=new Map();rendered++},get innerHTML(){return html},querySelector(s){
   const attr=s.match(/^\[([^\]]+)\]$/)?.[1];if(!attr||!html.includes(attr))return null;
   if(!nodes.has(s))nodes.set(s,{open:s==='[data-video-panel]',value:'',hidden:true,disabled:false,textContent:'',addEventListener(){},scrollIntoView(){}});
   return nodes.get(s);
  },querySelectorAll(){return []}};
 const svc={keys:async()=>[],pending:()=>job,busy:()=>false,readiness:()=>({ready:true,reason:''}),getHandAppearance:()=>DEFAULT_PET_HAND_APPEARANCE,taskKey:(...v)=>JSON.stringify(v),resume:async({once})=>{assert.equal(once,true);queries++;job={...job,status:'processing',providerStatus:'processing',lastCheckedAt:Date.now()};return {status:'pending'}}};
 let dispose;
 try{
  dispose=mountPetVideos(root,{pet:{id:'pet',name:'连木',species:'边牧',features:'黑白',photos:{0:photo}},age:0,service:svc,scope:'pair',state:{petId:'pet',age:0,sceneContext:'original',action:'idle',open:true},esc:s=>String(s??''),context:'original'});
  await new Promise(setImmediate);
  assert.match(root.innerHTML,/任务编号：existing/);assert.match(root.innerHTML,/排队中/);assert.match(root.innerHTML,/导入原任务视频/);
  await new Promise(resolve=>setTimeout(resolve,1350));
  assert.equal(queries,1);assert.equal(rendered,1);assert.equal(root.querySelector('[data-video-job-label]').textContent,'生成中');
  assert.match(root.querySelector('[data-video-job-detail]').textContent,/最近查询/);
 }finally{dispose?.();globalThis.MutationObserver=beforeObserver;globalThis.document=beforeDocument}
});
test('MiniMax direct download failure falls back to in-app signed video without another generation',async()=>{
 const {downloadPetVideoInApp}=await import('./phone-video-api.mjs');
 const storage=new Map(),clips=new Map(),seen=[];const bytes=new Uint8Array(2*1024*1024+37);
 let submissions=0,proxyParts=0;
 const fetcher=async(u,o)=>{
  seen.push([u,o]);
  if(u==='https://be-pocket-music.onrender.com/api/pet-video-download'){
   proxyParts++;const body=JSON.parse(o.body);assert.equal(body.url,'https://video-product.cdn.minimax.io/output.mp4');assert.equal(o.headers.Authorization,'Bearer phone-session');assert.equal(body.mode,'authorized');
   assert.ok(!o.body.includes('secret'));
   const end=Math.min(bytes.length,body.start+2*1024*1024);
   return new Response(bytes.slice(body.start,end),{status:206,headers:{'content-type':'video/mp4','content-range':'bytes '+body.start+'-'+(end-1)+'/'+bytes.length}})
  }
  if(o.method==='POST'){submissions++;return json({task_id:'already-paid',base_resp:{status_code:0}})}
  if(u.includes('/query/'))return json({task_id:'already-paid',status:'Success',file_id:'paidfile',base_resp:{status_code:0}});
  if(u.includes('/files/'))return json({file:{download_url:'https://video-product.cdn.minimax.io/output.mp4'},base_resp:{status_code:0}});
  assert.equal(o.headers.Authorization,undefined);throw Error('CORS');
 };
 const factory=()=>createVideoService({accountId:'inapp',storage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},clipStore:{keys:async()=>[...clips.keys()],get:async k=>clips.get(k),put:async(k,v)=>clips.set(k,v)},fetcher,wait:async()=>{},downloadProxy:url=>downloadPetVideoInApp(url,{fetcher,getToken:()=> 'phone-session',mode:'authorized'})});
 const service=factory();
 service.save({...VIDEO_PROVIDERS.minimax,provider:'minimax',enabled:true,key:'secret',size:'768P'});
 assert.equal((await service.generate(task)).status,'completed');assert.equal(submissions,1);assert.equal(proxyParts,2);assert.equal(service.pending(),null);
 assert.equal((await factory().get('pair','pet',0,'idle')).blob.size,bytes.length);
});

test('failed in-app saving leaves completed job locked and retryable without extra generation',async()=>{
 const {downloadPetVideoInApp}=await import('./phone-video-api.mjs');
 await assert.rejects(downloadPetVideoInApp('https://cdn.minimax.io/v.mp4',{getToken:()=> 'session',mode:'legacy',fetcher:async()=>new Response('partial',{status:206,headers:{'content-range':'bytes 0-19/20','content-type':'video/mp4'}})}),/不完整/);
 await assert.rejects(downloadPetVideoInApp('https://cdn.minimax.io/v.mp4',{getToken:()=>null,fetcher:async()=>{throw Error('must not call')}}),/登录/);
});

test('MiniMax official content endpoint can recover a paid clip despite CDN CORS without using the backend',async()=>{
 let posts=0,contents=0;
 const {service}=make({provider:'minimax',fetcher:async(u,o)=>{
  if(o.method==='POST'){posts++;return json({task_id:'paid',base_resp:{status_code:0}})}
  if(u.includes('/query/'))return json({task_id:'paid',status:'Success',file_id:'123450000000000000',base_resp:{status_code:0}});
  if(u.includes('/files/retrieve_content')){
   contents++;assert.equal(u,'https://api.minimax.cn/v1/files/retrieve_content?file_id=123450000000000000');
   assert.equal(o.method,'GET');assert.equal(o.headers.Authorization,'Bearer secret');assert.equal(o.redirect,'error');return video()
  }
  if(u.includes('/files/retrieve?'))return json({file:{download_url:'https://cdn.minimax.io/v.mp4'},base_resp:{status_code:0}});
  assert.equal(o.headers.Authorization,undefined);throw Error('CORS');
 }});
 assert.equal((await service.generate(task)).status,'completed');assert.equal(contents,1);assert.equal(posts,1);assert.equal(service.pending(),null);
 assert.equal((await service.get('pair','pet',0,'idle')).blob.size,3);
});

test('a partial or truncated direct result is never marked saved; resume retrieves original without generating again',async()=>{
 let posts=0,attempt=0;
 const {service,factory}=make({provider:'minimax',fetcher:async(u,o)=>{
  if(o.method==='POST'){posts++;return json({task_id:'paid'})}
  if(u.includes('/query/'))return json({task_id:'paid',status:'Success',file_id:'file'});
  if(u.includes('/files/retrieve?'))return json({file:{download_url:'https://cdn.minimax.io/v.mp4'}});
  if(u.includes('/files/retrieve_content'))return new Response('unavailable',{status:404});
  if(attempt===0)return new Response('part',{status:206,headers:{'content-type':'video/mp4','content-range':'bytes 0-3/20'}});
  if(attempt===1)return new Response('part',{headers:{'content-type':'video/mp4','content-length':'20'}});
  return new Response('complete',{headers:{'content-type':'binary/octet-stream'}});
 }});
 await assert.rejects(service.generate(task),/部分/);
 assert.equal(service.pending().status,'completed');assert.equal(await service.get('pair','pet',0,'idle'),undefined);
 attempt=1;await assert.rejects(factory().resume(),/不完整/);
 attempt=2;const reopened=factory();assert.equal((await reopened.resume()).status,'completed');
 assert.equal((await reopened.get('pair','pet',0,'idle')).blob.type,'video/mp4');assert.equal(posts,1);
});

test('signed download retries only the interrupted chunk and reports completed bytes',async()=>{
 const {downloadPetVideoInApp}=await import('./phone-video-api.mjs');
 const CHUNK=2*1024*1024,total=CHUNK+9,starts=[],progress=[];
 let failed=false;
 const blob=await downloadPetVideoInApp('https://cdn.hailuoai.com/video.mp4',{
  getToken:()=> 'session',mode:'legacy',wait:async()=>{},onProgress:(a,b)=>progress.push([a,b]),
  fetcher:async(u,o)=>{
   const {start}=JSON.parse(o.body);starts.push(start);
   if(start===CHUNK&&!failed){failed=true;return Response.json({error:'temporary'},{status:503})}
   const end=Math.min(total,start+CHUNK);
   return new Response(new Uint8Array(end-start),{status:206,headers:{'content-type':'video/mp4','content-range':'bytes '+start+'-'+(end-1)+'/'+total}})
  }
 });
 assert.deepEqual(starts,[0,CHUNK,CHUNK]);assert.deepEqual(progress,[[CHUNK,total],[total,total]]);assert.equal(blob.size,total);
});

test('local storage failure retains paid job and retry never resubmits',async()=>{
 const storage=new Map(),clips=new Map();let posts=0,fail=true;
 const service=createVideoService({accountId:'quota',storage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  clipStore:{get:async k=>clips.get(k),keys:async()=>[...clips.keys()],put:async(k,v)=>{if(fail)throw Object.assign(Error('quota'),{name:'QuotaExceededError'});clips.set(k,v)}},
  fetcher:async(u,o)=>{if(o.method==='POST'){posts++;return json({id:'paid',status:'completed',url:'https://cdn.example/v.mp4'})}return video()}
 });
 service.save({enabled:true,provider:'dmx',url:'https://relay.example/v1',model:'model',key:'secret',seconds:'5',size:'720P',ratio:'1:1'});
 await assert.rejects(service.generate(task),/存储空间不足/);
 assert.equal(service.pending().status,'completed');assert.equal(clips.size,0);
 fail=false;assert.equal((await service.resume()).status,'completed');
 assert.equal(posts,1);assert.equal(clips.size,1);
});

test('sleeping in the existing bed allows natural side or back poses without changing room camera',()=>{
 const p=petVideoPrompt({name:'连木',species:'边牧',features:'黑白毛色'},0,'sleep','奶油客厅');
 for(const phrase of ['固定机位','固定宠物窝','沿短距离路径','侧脸或背影自然可见','最后保持睡姿','最后在原窝保持安静睡姿'])assert.ok(p.includes(phrase),phrase);
 assert.equal(petVideoActions(0,{species:'边牧'}).find(a=>a.id==='sleep').loop,false);
});

test('only compatible Hailuo models lock endpoint images, with no automatic resolution upgrades',async()=>{
 const awake='data:image/jpeg;base64,ZGVm';
 for(const [model,size,action,loop,endPhoto,expected] of [
  ['MiniMax-Hailuo-02','512P','eat',false,undefined,undefined],
  ['MiniMax-Hailuo-02','768P','idle',true,undefined,photo],
  ['MiniMax-Hailuo-02','1080P','wake_call',false,awake,awake],
  ['MiniMax-Hailuo-02','768P','sleep_idle',true,undefined,photo],
  ['MiniMax-Hailuo-02','768P','sleep',false,undefined,undefined],
  ['MiniMax-Hailuo-2.3','768P','eat',false,awake,undefined],
  ['MiniMax-Hailuo-2.3-Fast','768P','eat',false,awake,undefined]
 ]){
  let posts=0;const {service}=make({provider:'minimax',config:{model,size},fetcher:async(u,o)=>{
   if(o.method==='POST'){posts++;const payload=JSON.parse(o.body);assert.equal(payload.model,model);assert.equal(payload.resolution,size);assert.equal(payload.duration,6);assert.equal(payload.first_frame_image,photo);assert.equal(payload.last_frame_image,expected);assert.equal(payload.prompt,'[Static shot] '+task.prompt);assert.equal(payload.prompt_optimizer,false);return json({task_id:'123',status:'Preparing'})}
   return json({task_id:'123',status:'Processing'});
  }});
  await service.generate({...task,action,loop,endPhoto});
  assert.equal(posts,1);assert.equal(service.getConfig().size,size);assert.equal(service.pending().prompt,'[Static shot] '+task.prompt);
  assert.equal(supportsPetVideoEndFrame(service.getConfig()),model==='MiniMax-Hailuo-02'&&size!=='512P');
 }
});
test('DMX wake uses awake endpoint; disabling paid clips preserves files across reload and never posts',async()=>{
 let posts=0;
 const awake='data:image/jpeg;base64,ZGVm';
 const {service,clips,factory}=make({fetcher:async(u,o)=>{
  if(o.method==='POST'){posts++;assert.equal(JSON.parse(o.body).last_frame,awake);return json({id:'wake_1',status:'completed',video_url:'https://cdn.example/video.mp4'})}return video();
 }});
 await service.generate({...task,action:'wake_call',loop:false,endPhoto:awake});
 const key=service.taskKey(task.scope,task.petId,task.age,'wake_call');
 const saved=clips.get(key);
 assert.ok(saved);await service.setClipEnabled(key,false);
 assert.deepEqual(await factory().usableKeys(),[]);assert.deepEqual(await factory().keys(),[key]);assert.equal(clips.get(key),saved);
 await factory().setClipEnabled(key,true);
 assert.deepEqual(await service.usableKeys(),[key]);assert.equal(posts,1);
});

test('regeneration is only confirmed after new bytes and task identity are saved; disabled old slot is re-enabled',async()=>{
 let posts=0;const {service,factory}=make({provider:'minimax',fetcher:async(u,o)=>{
  assert.equal(o.cache,'no-store');
  if(o.method==='POST'){posts++;return json({task_id:'task-'+posts,status:'Processing'})}
  if(u.includes('/query/')){const id=new URL(u).searchParams.get('task_id');return json({task_id:id,status:'Success',file_id:'file-'+id})}
  if(u.includes('/files/retrieve?')){const fileId=new URL(u).searchParams.get('file_id');return json({file:{file_id:fileId,download_url:'https://cdn.example/'+fileId+'.mp4'}})}
  return new Response(new Blob([u.includes('task-1')?'old movie':'new movie'],{type:'video/mp4'}));
 }});
 await service.generate(task);
 const old=await service.get(task.scope,task.petId,task.age,task.action);
 await service.setClipEnabled(service.taskKey(task.scope,task.petId,task.age,task.action),false);
 const replacement=await service.generate(task);
 assert.equal(replacement.replaced,true);assert.equal(replacement.taskId,'task-2');
 const saved=await factory().get(task.scope,task.petId,task.age,task.action);
 assert.equal(await saved.blob.text(),'new movie');assert.notEqual(saved.revision,old.revision);
 assert.equal(saved.taskId,'task-2');assert.equal(saved.fileId,'file-task-2');
 assert.equal(factory().history()[0].id,'task-2');assert.equal(factory().history()[0].status,'saved');
 assert.equal(factory().history()[1].id,'task-1');
 assert.deepEqual(await factory().usableKeys(),[]); // A newly downloaded loop must be reviewed before playback.
 assert.equal(service.pending(),null);assert.equal(posts,2);
});
test('silent failed replacement leaves old clip and paid task recoverable; GET-only retry replaces exactly once',async()=>{
 const values=new Map(),clips=new Map();let posts=0,ignoreWrites=false;
 const service=createVideoService({accountId:'recover',storage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},clipStore:{
  keys:async()=>[...clips.keys()],get:async k=>clips.get(k),put:async(k,v)=>{if(!ignoreWrites)clips.set(k,v)}
 },wait:async()=>{},fetcher:async(u,o)=>{
  if(o.method==='POST'){posts++;return json({id:'job-'+posts,status:'completed',video_url:'https://cdn.example/'+posts+'.mp4'})}
  return new Response(new Blob([u.endsWith('/1.mp4')?'old':'new'],{type:'video/mp4'}));
 }});
 service.save({enabled:true,provider:'dmx',url:'https://relay.example/v1',model:'model',key:'secret',seconds:'5',size:'720P',ratio:'1:1'});
 await service.generate(task);ignoreWrites=true;
 await assert.rejects(service.generate(task),/回读校验失败/);
 assert.equal(await (await service.get('pair','pet',0,'idle')).blob.text(),'old');
 assert.equal(service.pending().id,'job-2');assert.equal(service.pending().status,'completed');
 ignoreWrites=false;await service.resume({once:true});
 assert.equal(await (await service.get('pair','pet',0,'idle')).blob.text(),'new');
 assert.equal(service.pending(),null);assert.equal(posts,2);
});
test('an existing paid task can be recovered from its exact identifier even with no pending lock, never POSTing',async()=>{
 let posts=0,queries=0;
 const {service,factory}=make({provider:'minimax',fetcher:async(u,o)=>{
  if(o.method==='POST'){posts++;throw Error('Must not generate')}
  if(u.includes('/query/')){queries++;assert.equal(new URL(u).searchParams.get('task_id'),'paid-existing');return json({task_id:'paid-existing',status:'Success',file_id:'existing-file'})}
  if(u.includes('/files/retrieve?'))return json({file:{file_id:'existing-file',download_url:'https://cdn.example/new.mp4'}});
  return new Response(new Blob(['recovered bytes'],{type:'video/mp4'}));
 }});
 const chosen={...task,sceneKey:'room-one',sceneLabel:'客厅'};
 const recovered=await service.recoverExisting({...chosen,id:'paid-existing'});
 assert.equal(recovered.taskId,'paid-existing');assert.equal(service.pending(),null);
 assert.equal(await (await factory().get('pair','pet',0,'idle','room-one')).blob.text(),'recovered bytes');
 await assert.rejects(factory().recoverExisting({...chosen,sceneKey:'room-two',id:'paid-existing'}),/其他宠物/);
 assert.equal(queries,1);assert.equal(posts,0);
 assert.equal(factory().history()[0].status,'saved');
});
test('local import replaces selected clip without a provider request',async()=>{
 let calls=0;const {service,factory}=make({fetcher:async()=>{calls++;throw Error('Unexpected API request')}});
 const chosen={...task,sceneKey:'new-room'};
 await service.importSavedClip({...chosen,blob:new Blob(['downloaded old'],{type:'video/mp4'})});
 await service.importSavedClip({...chosen,blob:new Blob(['downloaded new'],{type:'video/mp4'})});
 assert.equal(await (await factory().get('pair','pet',0,'idle','new-room')).blob.text(),'downloaded new');
 assert.equal(calls,0);assert.equal(service.pending(),null);
});
test('if backend returns same file ID for a different task, keep new task locked and never mark old file as new',async()=>{
 let posts=0;
 const {service}=make({provider:'minimax',fetcher:async(u,o)=>{
  if(o.method==='POST')return json({task_id:'job-'+(++posts),status:'Processing'});
  if(u.includes('/query/'))return json({task_id:new URL(u).searchParams.get('task_id'),status:'Success',file_id:'same-file'});
  if(u.includes('/files/retrieve?'))return json({file:{file_id:'same-file',download_url:'https://cdn.example/old.mp4'}});
  return video();
 }});
 await service.generate(task);
 await assert.rejects(service.generate(task),/旧任务的视频文件编号/);
 assert.equal(service.pending().id,'job-2');
 assert.equal((await service.get('pair','pet',0,'idle')).taskId,'job-1');
 assert.equal(posts,2);
});

test('new task returning identical bytes to a legacy clip does not falsely report replacement',async()=>{
 let posts=0;const {service,clips}=make({fetcher:async(u,o)=>{
  if(o.method==='POST'){posts++;return json({id:'new-task',status:'completed',video_url:'https://cdn.example/clip.mp4'})}
  return video();
 }});
 const key=service.taskKey(task.scope,task.petId,task.age,task.action);
 const legacy={blob:new Blob(['mp4'],{type:'video/mp4'}),prompt:'old'};
 clips.set(key,legacy);
 await assert.rejects(service.generate(task),/字节完全相同/);
 assert.equal(clips.get(key),legacy);assert.equal(service.pending().id,'new-task');assert.equal(posts,1);
});
test('action panel labels old saved clip separately while replacement task remains pending',async()=>{
 const {mountPetVideos}=await import('./phone-pet-video-ui.mjs');
 const oldObserver=globalThis.MutationObserver,oldDocument=globalThis.document;
 globalThis.MutationObserver=class{observe(){}disconnect(){}};
 globalThis.document={body:{}};
 const key=JSON.stringify(['pair','pet',0,'idle']);
 let html='',nodes=new Map();
 const root={isConnected:true,set innerHTML(v){html=v;nodes=new Map()},get innerHTML(){return html},querySelector(s){
   const attr=s.match(/^\[([^\]]+)\]$/)?.[1];if(!attr||!html.includes(attr))return null;
   if(!nodes.has(s))nodes.set(s,{value:'示例提示词',open:false,hidden:true,disabled:false,textContent:'',addEventListener(){},scrollIntoView(){}});
   return nodes.get(s);
  },querySelectorAll(){return []}};
 const svc={keys:async()=>[key],pending:()=>({clipKey:key,scope:'pair',petId:'pet',age:0,action:'idle',id:'new-task',status:'processing'}),busy:()=>false,readiness:()=>({ready:true,reason:''}),getHandAppearance:()=>DEFAULT_PET_HAND_APPEARANCE,taskKey:(s,p,a,x,k)=>JSON.stringify(k?[s,p,a,x,k]:[s,p,a,x]),history:()=>[]};
 const dispose=mountPetVideos(root,{pet:{id:'pet',name:'连木',species:'边牧',features:'黑白',photos:{0:photo}},age:0,service:svc,scope:'pair',state:{},esc:s=>String(s??''),context:'original'});
 try{await new Promise(setImmediate);assert.match(html,/正在替换 · 生成中/);assert.match(html,/下方是旧视频/);assert.match(html,/任务编号：new-task/)}finally{dispose();globalThis.MutationObserver=oldObserver;globalThis.document=oldDocument}
});

test('unsupported rest loops stop before POST, do not change the paid configuration, and one-shot actions stay available',async()=>{
 for(const [provider,config] of [['minimax',{size:'512P'}],['minimax',{size:'768P',model:'MiniMax-Hailuo-2.3'}],['openai',{}],['dashscope',{}]]){
  let posts=0;
  const {service}=make({provider,config,fetcher:async(u,o)=>{if(o.method==='POST'){posts++;return json({id:'single',status:'completed',url:'https://cdn.example/single.mp4'})}return video()}});
  const original=service.getConfig();
  for(const action of ['idle','sleep_idle'])await assert.rejects(service.generate({...task,action,loop:false}),/阻止待机循环/);
  assert.equal(posts,0);assert.equal(service.pending(),null);assert.deepEqual(service.getConfig(),original);
  await service.generate(oneShot);assert.equal(posts,1);
 }
});
test('rest loops always send actual identical endpoints, even if the caller supplies a different end frame',async()=>{
 let posts=0;
 const {service}=make({provider:'minimax',fetcher:async(u,o)=>{if(o.method==='POST'){posts++;const p=JSON.parse(o.body);assert.equal(p.first_frame_image,photo);assert.equal(p.last_frame_image,photo);return json({id:'same',status:'completed',url:'https://cdn.example/same.mp4'})}return video()}});
 await service.generate({...task,loop:false,endPhoto:'data:image/jpeg;base64,ZGVm'});assert.equal(posts,1);
});
test('unreviewed loops are held out of autoplay; approval is revision-specific and costs no API requests',async()=>{
 let posts=0;
 const {service,factory}=make({fetcher:async(u,o)=>{if(o.method==='POST'){posts++;return json({id:'review-'+posts,status:'completed',url:'https://cdn.example/'+posts+'.mp4'})}return new Response(new Blob([u],{type:'video/mp4'}))}});
 await service.generate(task);
 const key=service.taskKey(task.scope,task.petId,task.age,task.action),clip=await service.get(task.scope,task.petId,task.age,task.action),token=service.reviewToken(clip);
 assert.deepEqual(await service.keys(),[key]);assert.deepEqual(await service.usableKeys(),[]);
 await service.approveLoop(key,token);assert.deepEqual(await factory().usableKeys(),[key]);assert.equal(posts,1);
 await service.generate(task);assert.deepEqual(await factory().usableKeys(),[]);
 await assert.rejects(service.approveLoop(key,token),/已经改变/);assert.equal(posts,2);
});
test('local sampled-frame comparison flags seam jumps and large mid-clip movement even when endpoints match',async()=>{
 const {assessLoopFrames}=await import('./phone-pet-loop-review.mjs');
 const width=64,height=64,base=new Uint8ClampedArray(width*height*4).fill(100),changed=base.slice(),small=base.slice();
 for(let y=24;y<32;y++)for(let x=24;x<32;x++){const i=(y*width+x)*4;changed.fill(230,i,i+3);small.fill(105,i,i+3)}
 assert.equal(assessLoopFrames([base,small,base],width,height).ok,true);
 assert.equal(assessLoopFrames([base,base,changed],width,height).seamOK,false);
 const result=assessLoopFrames([base,changed,base],width,height);assert.equal(result.seamOK,true);assert.equal(result.motionOK,false);assert.equal(result.ok,false);
});
