import {DurableObject} from 'cloudflare:workers';
import {timingSafeEqual} from 'node:crypto';
import webPush from 'web-push';

const validPairingKey=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const day=24*60*60*1000;
const retention=30*day;
const pushRetries=[5000,30000,120000,600000,3600000];
const validId=value=>typeof value==='string'&&/^[\w-]{1,100}$/.test(value);
const error=(message,status=400)=>Response.json({error:message},{status});

async function readPayload(request){
 const reader=request.body?.getReader();
 if(!reader)return null;
 const decoder=new TextDecoder();
 let body='',bytes=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.length;
   if(bytes>8192){await reader.cancel();return null}
   body+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(body+decoder.decode());
 }catch{return null}
 finally{reader.releaseLock()}
}

function validSubscription(value){
 if(typeof value?.endpoint!=='string'||value.endpoint.length>2048)return false;
 let url;
 try{url=new URL(value.endpoint)}catch{return false}
 const allowed=['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'];
 return url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&!url.hash&&
  (allowed.includes(url.hostname)||url.hostname.endsWith('.push.apple.com'))&&
  /^[\w-]{87}$/.test(value.keys?.p256dh||'')&&/^[\w-]{22}$/.test(value.keys?.auth||'');
}

export default {
 async fetch(request,env){
  const origin=request.headers.get('Origin');
  if(origin!==env.PHONE_ORIGIN)return error('来源未获授权',403);
  const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Cache-Control':'no-store','Vary':'Origin'};
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  const reply=response=>new Response(response.body,{status:response.status,headers:{...Object.fromEntries(response.headers),...cors}});
  const path=new URL(request.url).pathname;
  if(path==='/health'&&request.method==='GET'){
   return reply(Response.json({service:'be-personal-role-messages',version:1,configured:validPairingKey(env.PAIRING_KEY)}));
  }
  if(!validPairingKey(env.PAIRING_KEY))return reply(error('请在 Cloudflare 中设置 PAIRING_KEY',503));
  const token=request.headers.get('Authorization')?.slice(7);
  if(!validPairingKey(token)||!timingSafeEqual(Buffer.from(token),Buffer.from(env.PAIRING_KEY))){
   return reply(error('配对密钥不匹配',401));
  }
  try{return reply(await env.MAILBOXES.getByName('owner').fetch(request))}
  catch{return reply(error('消息服务暂时不可用，请重试',503))}
 }
};

export class RoleMailbox extends DurableObject {
 constructor(ctx,env){
  super(ctx,env);
  this.sql=ctx.storage.sql;
  this.sql.exec(`CREATE TABLE IF NOT EXISTS jobs (
   id TEXT PRIMARY KEY, cid TEXT NOT NULL, mid TEXT NOT NULL, content TEXT NOT NULL,
   due_at INTEGER NOT NULL, delay_ms INTEGER NOT NULL, created_at INTEGER NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS jobs_due ON jobs(due_at) WHERE cancelled=0;
  CREATE TABLE IF NOT EXISTS inbox (
   seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL,
   sent_at INTEGER NOT NULL, push_at INTEGER, attempts INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS inbox_push_at ON inbox(push_at);
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, endpoint TEXT UNIQUE NOT NULL, subscription TEXT NOT NULL);`);
 }

 pushKeys(){
  const row=this.sql.exec("SELECT value FROM settings WHERE key='vapid'").toArray()[0];
  if(row)return JSON.parse(row.value);
  const keys=webPush.generateVAPIDKeys();
  this.sql.exec("INSERT INTO settings VALUES ('vapid',?)",JSON.stringify(keys));
  return keys;
 }

 async arm(){
  const {next}=this.sql.exec(`SELECT MIN(t) AS next FROM (
   SELECT MIN(j.due_at) t FROM jobs j LEFT JOIN inbox i USING(id) WHERE j.cancelled=0 AND i.id IS NULL
   UNION ALL SELECT MIN(push_at) FROM inbox
   UNION ALL SELECT MIN(created_at + ?) FROM jobs WHERE cancelled=1
   UNION ALL SELECT MIN(sent_at + ?) FROM inbox
  )`,retention,retention).one();
  if(next===null)await this.ctx.storage.deleteAlarm();
  else await this.ctx.storage.setAlarm(Math.max(Date.now(),next));
 }

 async fetch(request){
  const url=new URL(request.url);
  if(request.method==='GET'&&url.pathname==='/inbox'){
   const after=Number(url.searchParams.get('after')??0);
   if(!Number.isSafeInteger(after)||after<0)return error('消息游标无效');
   const messages=this.sql.exec(`SELECT i.seq,j.id,j.cid,j.mid,j.content,i.sent_at AS sentAt
    FROM inbox i JOIN jobs j USING(id) WHERE i.seq>? ORDER BY i.seq LIMIT 50`,after).toArray();
   return Response.json({messages});
  }
  if(request.method==='GET'&&url.pathname==='/pending'){
   return Response.json({jobs:this.sql.exec(`SELECT j.id,j.cid,j.mid,j.content,j.due_at AS dueAt FROM jobs j
    LEFT JOIN inbox i USING(id) WHERE j.cancelled=0 AND i.id IS NULL ORDER BY j.due_at LIMIT 64`).toArray()});
  }
  if(request.method==='GET'&&url.pathname==='/push')return Response.json({publicKey:this.pushKeys().publicKey});
  if(request.method!=='POST')return error('接口不存在',404);
  const payload=await readPayload(request);
  if(!payload||typeof payload!=='object')return error('请求内容无效');

  if(url.pathname==='/schedule'){
   const {id,cid,mid,delayMs}=payload;
   const content=typeof payload.content==='string'?payload.content.trim():'';
   if(![id,cid,mid].every(validId)||!content||content.length>500||(!Number.isSafeInteger(delayMs)||delayMs<10000||delayMs>7*day))return error('定时消息内容无效');
   const existing=this.sql.exec('SELECT due_at AS dueAt,delay_ms AS delayMs,cid,mid,content,cancelled FROM jobs WHERE id=?',id).toArray()[0];
   let dueAt;
   if(existing){
    if(existing.cancelled)return error('该消息已取消',409);
    if(existing.cid!==cid||existing.mid!==mid||existing.content!==content||existing.delayMs!==delayMs)return error('该消息编号已使用',409);
    dueAt=existing.dueAt;
   }else{
    const now=Date.now();
    dueAt=now+delayMs;
    const {count}=this.sql.exec('SELECT COUNT(*) count FROM jobs j LEFT JOIN inbox i USING(id) WHERE j.cancelled=0 AND i.id IS NULL').one();
    if(count>=64)return error('待发送消息已满',429);
    this.sql.exec('INSERT INTO jobs (id,cid,mid,content,due_at,delay_ms,created_at) VALUES (?,?,?,?,?,?,?)',id,cid,mid,content,dueAt,delayMs,now);
   }
   await this.arm();
   return Response.json({id,dueAt}, {status:existing?200:201});
  }

  if(url.pathname==='/cancel'){
   if(!validId(payload.id))return error('消息编号无效');
   const changed=this.sql.exec('UPDATE jobs SET cancelled=1 WHERE id=? AND cancelled=0 AND id NOT IN (SELECT id FROM inbox) RETURNING id',payload.id).toArray().length;
   await this.arm();
   return changed?Response.json({ok:true}):error('该消息已发送或已取消',409);
  }

  if(url.pathname==='/push'){
   if(!validId(payload.id))return error('设备编号无效');
   if(payload.subscription===null)this.sql.exec('DELETE FROM devices WHERE id=?',payload.id);
   else{
    if(!validSubscription(payload.subscription))return error('设备通知订阅无效');
    const s=payload.subscription;
    this.ctx.storage.transactionSync(()=>{
     this.sql.exec('DELETE FROM devices WHERE endpoint=?',s.endpoint);
     const others=this.sql.exec('SELECT COUNT(*) count FROM devices WHERE id<>?',payload.id).one().count;
     if(others>=5)this.sql.exec('DELETE FROM devices WHERE id IN (SELECT id FROM devices WHERE id<>? ORDER BY rowid LIMIT ?)',payload.id,others-4);
     this.sql.exec('INSERT OR REPLACE INTO devices (id,endpoint,subscription) VALUES (?,?,?)',payload.id,s.endpoint,JSON.stringify({endpoint:s.endpoint,keys:{p256dh:s.keys.p256dh,auth:s.keys.auth}}));
    });
   }
   return Response.json({ok:true});
  }

  return error('接口不存在',404);
 }

 async alarm(){
  const now=Date.now(), cutoff=now-retention;
  this.ctx.storage.transactionSync(()=>{
   this.sql.exec('DELETE FROM jobs WHERE (cancelled=1 AND created_at<=?) OR id IN (SELECT id FROM inbox WHERE sent_at<=?)',cutoff,cutoff);
   this.sql.exec('DELETE FROM inbox WHERE sent_at<=?',cutoff);
   this.sql.exec(`INSERT INTO inbox (id,sent_at,push_at)
    SELECT j.id,?,? FROM jobs j LEFT JOIN inbox i USING(id)
    WHERE j.cancelled=0 AND j.due_at<=? AND i.id IS NULL ORDER BY j.due_at,j.id`,now,now,now);
  });

  const batch=this.sql.exec('SELECT id,attempts FROM inbox WHERE push_at<=? ORDER BY push_at LIMIT 4',now).toArray();
  for(const job of batch){
   // Persist the retry before the network call. A restart can repeat a
   // notification, so the service worker replaces it using a stable tag.
   const backoff=pushRetries[job.attempts];
   this.sql.exec('UPDATE inbox SET attempts=attempts+1,push_at=? WHERE id=?',backoff===undefined?null:Date.now()+backoff,job.id);
   const ok=await this.notify(job.id);
   if(ok)this.sql.exec('UPDATE inbox SET push_at=NULL WHERE id=?',job.id);
  }
  await this.arm();
 }

 async notify(id){
  const devices=this.sql.exec('SELECT endpoint,subscription FROM devices').toArray();
  if(!devices.length)return true;
  const {publicKey,privateKey}=this.pushKeys();
  const results=await Promise.allSettled(devices.map(async device=>{
   const subscription=JSON.parse(device.subscription);
   const {endpoint,headers,body}=webPush.generateRequestDetails(subscription,JSON.stringify({id}),{
    TTL:86400,vapidDetails:{subject:this.env.VAPID_SUBJECT,publicKey,privateKey}
   });
   const {status}=await fetch(endpoint,{method:'POST',headers,body,redirect:'manual',signal:AbortSignal.timeout(5000)});
   if(status===404||status===410)this.sql.exec('DELETE FROM devices WHERE endpoint=?',device.endpoint);
   else if(status>=500||status===429)throw Error('推送服务暂时不可用');
  }));
  return results.every(result=>result.status==='fulfilled');
 }
}
