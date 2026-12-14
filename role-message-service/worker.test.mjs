import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createECDH,randomBytes} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {test} from 'node:test';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {roleMessageRequest,roleInboxEntry,personalWorkerOrigin} from '../be-preview/phone-role-messages.mjs';

test('识别相对时间和指定内容，普通聊天不创建任务',()=>{
 assert.deepEqual(roleMessageRequest('三分钟后给我发消息'),{delayMs:180000,content:'我来啦。'});
 assert.deepEqual(roleMessageRequest('请你五分钟之后再发消息给我'),{delayMs:300000,content:'我来啦。'});
 assert.deepEqual(roleMessageRequest('５分钟后提醒我喝水'),{delayMs:300000,content:'到时间啦，喝水。'});
 assert.deepEqual(roleMessageRequest('十二分钟后跟我说“睡了吗？”'),{delayMs:720000,content:'睡了吗？'});
 assert.equal(roleMessageRequest('他说三分钟后给我发消息'),null);
 assert.equal(roleMessageRequest('三分钟后我就出门'),null);
 assert.ok(roleMessageRequest('两秒后提醒我').error);
 assert.equal(personalWorkerOrigin('be-role-messages.player.workers.dev'),'https://be-role-messages.player.workers.dev');
 assert.throws(()=>personalWorkerOrigin('https://be-role-messages.player.workers.dev@other.example'));
 assert.throws(()=>personalWorkerOrigin('https://be-role-messages.player.workers.dev/path'));
});

test('个人配对、持久闹钟、幂等、取消和推送失败补收',{timeout:100000},async()=>{
 const dir=await mkdtemp(join(tmpdir(),'be-role-worker-'));
 let mf;
 try{
  const dist=join(dir,'dist');
  execFileSync(process.execPath,['./node_modules/wrangler/bin/wrangler.js','deploy','--dry-run','--outdir',dist],{
   timeout:30000,env:{...process.env,WRANGLER_SEND_METRICS:'false'},stdio:'pipe'
  });
  const origin='https://yujin200611080045-lang.github.io';
  const pushCalls=[];
  const create=()=>new Miniflare(convertV4MiniflareOptions({
   name:'be-role-messages-test',modules:true, modulesRoot:dist, scriptPath:join(dist,'worker.js'),
   compatibilityDate:'2026-12-14',compatibilityFlags:['nodejs_compat'],
   durableObjects:{MAILBOXES:{className:'RoleMailbox',useSQLite:true}},
   resourcePersistencePath:join(dir,'storage'),
   bindings:{PHONE_ORIGIN:origin,PAIRING_KEY:'a'.repeat(64),VAPID_SUBJECT:origin},
   outboundService:async request=>{
    const url=new URL(request.url);
    if(url.hostname==='fcm.googleapis.com'){
     pushCalls.push({authorization:request.headers.get('authorization'),bytes:(await request.arrayBuffer()).byteLength});
     return new Response(null,{status:503});
    }
    return new Response(null,{status:404});
   }
  }));
  mf=create();
  const call=(path,body,{token='a',requestOrigin=origin}={})=>mf.dispatchFetch('https://worker.test'+path,{
   method:body?'POST':'GET',headers:{Origin:requestOrigin,Authorization:'Bearer '+token.repeat(64),'Content-Type':'application/json'},
   body:body?JSON.stringify(body):undefined
  });
  assert.equal((await call('/inbox',null,{token:'c'})).status,401);
  assert.equal((await call('/inbox',null,{requestOrigin:'https://other.example'})).status,403);
  const health=await (await call('/health',null,{token:'c'})).json();
  assert.deepEqual(health,{service:'be-personal-role-messages',version:1,configured:true});
  const {publicKey}=await (await call('/push')).json();
  assert.match(publicKey,/^[\w-]{87}$/);
  const agent=createECDH('prime256v1');
  const subscription={endpoint:'https://fcm.googleapis.com/fcm/send/mock',keys:{p256dh:agent.generateKeys().toString('base64url'),auth:randomBytes(16).toString('base64url')}};
  assert.equal((await call('/push',{id:'device-a',subscription})).status,200);
  assert.equal((await call('/push',{id:'bad',subscription:{...subscription,endpoint:'https://example.org/push'}})).status,400);

  const request={id:'msg-a',cid:'character-a',mid:'mask-a',content:'喝水啦',delayMs:10000};
  const first=await call('/schedule',request);
  assert.equal(first.status,201);
  const accepted=await first.json();
  const replay=await call('/schedule',request);
  assert.equal(replay.status,200);
  assert.deepEqual(await replay.json(),accepted);
  assert.equal((await call('/schedule',{...request,content:'重新排期'})).status,409);
  assert.equal((await call('/pending',null,{token:'b'})).status,401);
  assert.equal((await call('/cancel',{id:'msg-a'},{token:'b'})).status,401);
  assert.equal((await call('/schedule',{...request,id:'cancelled'})).status,201);
  assert.equal((await call('/cancel',{id:'cancelled'})).status,200);
  assert.equal((await call('/schedule',{...request,id:'cancelled'})).status,409);
  assert.deepEqual(await (await call('/inbox')).json(),{messages:[]});
  // Simulate a Worker restart before the due time, with persistent storage.
  await mf.dispose();
  mf=create();
  assert.equal((await (await call('/pending')).json()).jobs.length,1);
  // A push attempt must happen while no page is polling the Worker.
  while(Date.now()<accepted.dueAt+10000&&!pushCalls.length)await pause(150);
  assert.ok(pushCalls.length,'alarm attempted a push without any input request');
  // Re-open the durable inbox in a new worker instance after the attempted push.
  await mf.dispose();
  mf=create();
  const until=accepted.dueAt+10000;
  let messages=[];
  while(Date.now()<until){
   ({messages}=await (await call('/inbox')).json());
   if(messages.length&&pushCalls.length)break;
   await pause(200);
  }
  assert.equal(messages.length,1);
  assert.equal(messages[0].id,'msg-a');
  assert.ok(messages[0].sentAt>=accepted.dueAt);
  assert.equal(roleInboxEntry(messages[0]).content,'喝水啦');
  assert.equal(roleInboxEntry(messages[0]).role,'assistant');
  assert.match(pushCalls[0]?.authorization||'',/^vapid /i);
  assert.ok(pushCalls[0].bytes>0);
  assert.deepEqual(await (await call('/inbox?after='+messages[0].seq)).json(),{messages:[]});
  assert.equal((await call('/inbox',null,{token:'b'})).status,401);
  assert.equal((await (await call('/push')).json()).publicKey,publicKey);
  assert.deepEqual(await (await call('/pending')).json(),{jobs:[]});
 }finally{
  await mf?.dispose();
  await rm(dir,{recursive:true,force:true});
 }
});
