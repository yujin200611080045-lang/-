import test from 'node:test';
import assert from 'node:assert/strict';
import {createVideoService} from './phone-video-api.mjs';
import {petVideoActions,petVideoPrompt} from './phone-pet-video-prompts.mjs';
const photo='data:image/jpeg;base64,YWJj';
const make=({provider='dmx',fetcher,polls=2}={})=>{
 const values=new Map(),clips=new Map();
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const clipStore={keys:async()=>[...clips.keys()],get:async k=>clips.get(k),put:async(k,v)=>clips.set(k,v)};
 const factory=()=>createVideoService({accountId:'test',storage,clipStore,fetcher,polls,wait:async()=>{}});
 const service=factory();
 service.save({enabled:true,provider,url:'https://relay.example/v1',key:'secret',model:'model',seconds:'5',size:provider==='openai'?'720x1280':provider==='dashscope'?'480P':'720P',ratio:'1:1'});
 return {service,factory,storage,clips};
};
const task={scope:'pair',petId:'pet',age:0,action:'idle',photo,prompt:'同一只宠物',loop:true};
const json=x=>Response.json(x);
const video=()=>new Response(new Blob(['mp4'],{type:'video/mp4'}));
test('25 templates, species/identity and natural loop instructions',()=>{
 assert.deepEqual([0,1,2].map(a=>petVideoActions(a).length),[6,9,10]);
 for(const age of [0,1,2])for(const action of petVideoActions(age)){
  const p=petVideoPrompt({name:'星星',species:'银狐',features:'左耳黑色'},age,action.id);
  assert.match(p,/银狐/);assert.match(p,/左耳黑色/);assert.match(p,/固定机位/);assert.match(p,/不长大/);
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
test('unknown request result locks against duplicate submission and permits explicit recovery',async()=>{
 let posts=0;const {service}=make({fetcher:async(u,o)=>{if(o.method==='POST'){posts++;throw Error('lost response')}if(u.endsWith('/task_3'))return json({id:'task_3',status:'completed',url:'https://cdn.example/v.mp4'});return video()}});
 await assert.rejects(service.generate(task),/网络/);assert.equal(service.pending().status,'unconfirmed');
 await assert.rejects(service.generate(task),/上一段/);await service.recover('task_3');await service.resume();assert.equal(posts,1);
});
test('DashScope uses original photo and async polling endpoint',async()=>{
 const {service}=make({provider:'dashscope',fetcher:async(u,o)=>{if(o.method==='POST'){assert.match(u,/\/api\/v1\/services\/aigc\/video-generation\/video-synthesis$/);assert.equal(o.headers['X-DashScope-Async'],'enable');assert.equal(JSON.parse(o.body).input.img_url,photo);return json({output:{task_id:'id',task_status:'PENDING'}})}if(u.endsWith('/tasks/id'))return json({output:{task_id:'id',task_status:'SUCCEEDED',video_url:'https://cdn.example/v.mp4'}});return video()}});
 assert.equal((await service.generate(task)).status,'completed');
});
test('OpenAI compatible uploads reference and downloads authenticated content',async()=>{
 const {service}=make({provider:'openai',fetcher:async(u,o)=>{if(o.method==='POST'){assert.equal(o.body.get('input_reference').type,'image/jpeg');assert.equal(o.body.get('prompt'),task.prompt);return json({id:'vid',status:'queued'})}if(u.endsWith('/vid'))return json({id:'vid',status:'completed'});assert.match(u,/\/vid\/content$/);assert.equal(o.headers.Authorization,'Bearer secret');return video()}});
 assert.equal((await service.generate(task)).status,'completed');
});
test('missing photo prevents charge; failed regeneration preserves existing clip',async()=>{
 let fail=false,posts=0;const {service}=make({fetcher:async(u,o)=>{if(o.method==='POST'){posts++;return json({id:'task_4',status:fail?'failed':'completed',url:fail?undefined:'https://cdn.example/v.mp4'})}return video()}});
 await assert.rejects(service.generate({...task,photo:null}),/照片/);assert.equal(posts,0);
 await service.generate(task);const first=await service.get('pair','pet',0,'idle');fail=true;await assert.rejects(service.generate(task),/拒绝/);assert.deepEqual(await service.get('pair','pet',0,'idle'),first);assert.equal(service.pending(),null);
});

test('DashScope 403 balance rejection displays provider code and does not leave paid task locked',async()=>{
 let posts=0;const {service}=make({provider:'dashscope',fetcher:async(u,o)=>{posts++;return Response.json({code:'Arrearage',message:'Access denied, please make sure your account is in good standing.'},{status:403})}});
 await assert.rejects(service.generate(task),e=>e.http===403&&/Arrearage/.test(e.message)&&/余额不足/.test(e.message));
 assert.equal(service.pending(),null);assert.equal(posts,1);
});
test('restricted model error describes permissions and redacts credentials',async()=>{
 const {service}=make({provider:'dashscope',fetcher:async()=>Response.json({error:{code:'access_denied',message:'Access denied by API-Key restrictions. Bearer secret sk-ws-ABC.DEF-GHIJK123'}},{status:403})});
 await assert.rejects(service.generate(task),e=>/模型/.test(e.message)&&!/secret|ABC\.DEF/.test(e.message));
 assert.equal(service.pending(),null);
});
test('non-JSON error retains status and helpful hint without displaying HTML',async()=>{
 const {service}=make({provider:'dashscope',fetcher:async()=>new Response('<html>denied</html>',{status:403})});
 await assert.rejects(service.generate(task),/HTTP 403.*余额.*模型权限/);
});
