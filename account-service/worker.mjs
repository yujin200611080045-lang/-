import {activationCode,codeDigest,digest,equal,passwordHash,randomHex} from './security.mjs';
import {socialRoute} from '../social-service/social.mjs';
import {adminHtml,resetHtml} from './admin.mjs';
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const DAY=86400000, SESSION_TTL=30*DAY, CODE_TTL=30*DAY;
const json=(o,status=200)=>Response.json(o,{status,headers:{'Cache-Control':'no-store'}});
const html=s=>new Response(s,{headers:{'Content-Type':'text/html; charset=UTF-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
const username=x=>{if(typeof x!=='string'||!/^[\p{L}\p{N}_.-]{3,32}$/u.test(x.normalize('NFKC')))fail(400,'用户名需为 3–32 位字母、数字、汉字或 _.-');return x.normalize('NFKC')};
const pass=x=>{if(typeof x!=='string'||x.length<10||x.length>128)fail(400,'密码需为 10–128 位');return x};
const vtext=(x,max,label,empty=false)=>{if(typeof x!=='string'||x.trim().length>max||(!empty&&!x.trim()))fail(400,label+'无效');return x.trim()};
const bearer=r=>r.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/)?.[1]||'';
const code=x=>{if(typeof x!=='string'||!/^\s*[A-HJ-NP-Z2-9]{8}\s*$/i.test(x))fail(400,'激活码或重置码格式错误');return x.trim().toUpperCase()};
const rawBody=async(r,max=65536)=>{
 const limit=r.headers.get('Content-Length');if(limit&&Number(limit)>max)fail(413,'请求过大');
 const reader=r.body?.getReader();if(!reader)return '';
 let total=0,chunks=[];
 while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel();fail(413,'请求过大')}chunks.push(value)}
 const bytes=new Uint8Array(total);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength}return new TextDecoder().decode(bytes);
};
const payload=async(r,max)=>{let p;try{p=JSON.parse(await rawBody(r,max))}catch(e){if(e.status)throw e;fail(400,'无效请求')}if(!p||typeof p!=='object'||Array.isArray(p))fail(400,'无效请求');return p};
const origins=e=>new Set((e.PHONE_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean));
function cors(r,resp,env){
 const h=new Headers(resp.headers),o=r.headers.get('Origin');
 if(o&&origins(env).has(o)){h.set('Access-Control-Allow-Origin',o);h.set('Vary','Origin');h.set('Access-Control-Allow-Methods','GET, POST, PUT, OPTIONS');h.set('Access-Control-Allow-Headers','Authorization, Content-Type, X-Be-Revision');h.set('Access-Control-Max-Age','600')}
 return new Response(resp.body,{status:resp.status,headers:h});
}
export async function handleRequest(req,env){
 const now=Date.now(),db=env.DB,storage=env.SNAPSHOTS,url=new URL(req.url),path=url.pathname;
 if(req.headers.get('Origin')&&req.headers.get('Origin')!==url.origin&&!origins(env).has(req.headers.get('Origin')))return json({error:'来源未授权'},403);
 if(req.method==='OPTIONS')return cors(req,new Response(null,{status:204}),env);
 if(path==='/admin'&&req.method==='GET')return html(adminHtml);
 if(path==='/reset'&&req.method==='GET')return html(resetHtml);
 if(!env.CODE_SECRET||env.CODE_SECRET.length<32||!env.ADMIN_TOKEN||env.ADMIN_TOKEN.length<32)return cors(req,json({error:'服务尚未安全初始化'},503),env);
 const q=(s,...a)=>db.prepare(s).bind(...a),one=async(s,...a)=>await q(s,...a).first(),all=async(s,...a)=>(await q(s,...a).all()).results,run=async(s,...a)=>q(s,...a).run();
 const audit=(id,action)=>q('INSERT INTO be_audit VALUES(?,?,?,?)',crypto.randomUUID(),id,action,now);
 const auth=async()=>{
  const token=bearer(req);if(!/^[a-f0-9]{64}$/.test(token))fail(401,'请重新登录');
  const user=await one("SELECT a.id,a.username,a.owner,l.status,l.social_enabled,COALESCE(s.revision,0) revision FROM be_sessions t JOIN be_accounts a ON a.id=t.account_id JOIN be_licenses l ON l.id=a.license_id LEFT JOIN be_snapshots s ON s.account_id=a.id WHERE t.digest=? AND t.expires>? AND l.status='active'",await digest(token),now);
  if(!user)fail(401,'登录已过期或购买授权已撤销');return user;
 };
 const publicUser=u=>({id:u.id,username:u.username,owner:!!u.owner,revision:u.revision??0});
 const issueSession=async(id)=>{
  const token=randomHex(32);await db.batch([q('DELETE FROM be_sessions WHERE account_id=? AND expires<=?',id,now),q("INSERT INTO be_sessions(digest,account_id,expires,created_at) SELECT ?,id,?,? FROM be_accounts WHERE id=? AND EXISTS(SELECT 1 FROM be_licenses l WHERE l.id=license_id AND l.status='active')",await digest(token),now+SESSION_TTL,now,id),q('UPDATE be_accounts SET last_login=? WHERE id=?',now,id)]);return token;
 };
 const limit=async(scope,max,period,identifier)=>{
  const slot=Math.floor(now/period),key=await digest(scope+':'+slot+':'+identifier);
  const row=await one('INSERT INTO be_auth_limits(bucket,attempts,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts',key,(slot+1)*period);
  if(row.attempts>max)fail(429,'尝试次数过多，请稍后再试');
 };
 const ip=req.headers.get('CF-Connecting-IP')||'unknown';
 const throttle=async(kind)=>{await limit(kind,15,600000,ip);await limit(kind+'-global',400,600000,'all')};
 const admin=()=>{
  if(!equal(bearer(req),env.ADMIN_TOKEN))fail(401,'管理员认证失败');
 };
 const linkFor=activation=>{try{const target=new URL(env.PHONE_URL);if(target.protocol!=='https:'||target.username||target.password)return undefined;target.hash='activate='+activation;return target.href}catch{return undefined}};
 const makeLicense=async(entry)=>{
  const no=vtext(entry.orderNo,100,'订单号'),buyer=vtext(entry.buyerRef??'',100,'购买人备注',true);
  const previous=await one('SELECT id,status FROM be_licenses WHERE order_no=?',no);
  if(previous)return {orderNo:no,existing:true,status:previous.status};
  const id=crypto.randomUUID(),activation=activationCode();
  await db.batch([q('INSERT INTO be_licenses(id,order_no,buyer_ref,status,code_digest,code_expires,created_at,updated_at) VALUES(?,?,?,\'pending\',?,?,?,?)',id,no,buyer,await codeDigest(env.CODE_SECRET,'activate:'+activation),now+CODE_TTL,now,now),audit(id,'order_registered')]);
  return {id,orderNo:no,activationCode:activation,activationLink:linkFor(activation),expires:now+CODE_TTL};
 };
 try{
  let result;
  if(path==='/health'&&req.method==='GET')result=json({ok:true,service:'be-authorized-account',version:1});
  else if(path==='/register'&&req.method==='POST'){
   await throttle('register');const b=await payload(req),u=username(b.username),p=pass(b.password),activation=code(b.invite);
   const h=await codeDigest(env.CODE_SECRET,'activate:'+activation),license=await one("SELECT id FROM be_licenses WHERE code_digest=? AND code_expires>? AND status='pending'",h,now);
   if(!license)fail(403,'激活码无效、已使用或已过期');
   const id=crypto.randomUUID(),salt=randomHex(16),ph=await passwordHash(p,salt);
   try{await db.batch([
    q("INSERT INTO be_accounts(id,license_id,username,password_hash,salt,created_at) SELECT ?,id,?,?,?,? FROM be_licenses WHERE id=? AND status='pending' AND code_digest=? AND code_expires>?",id,u,ph,salt,now,license.id,h,now),
    q("UPDATE be_licenses SET status='active',code_digest=NULL,code_expires=NULL,updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM be_accounts WHERE id=? AND license_id=be_licenses.id)",now,license.id,id),
    q('INSERT INTO be_audit SELECT ?,?,\'activated\',? WHERE EXISTS(SELECT 1 FROM be_accounts WHERE id=?)',crypto.randomUUID(),license.id,now,id)
   ])}catch{fail(409,'用户名已被使用或激活码已兑换')}
   if(!await one('SELECT id FROM be_accounts WHERE id=?',id))fail(409,'激活码已兑换');
   result=json({...publicUser({id,username:u}),token:await issueSession(id)},201);
  }else if(path==='/login'&&req.method==='POST'){
   await throttle('login');const b=await payload(req),u=username(b.username),p=pass(b.password);await limit('login-account',15,600000,u.toLowerCase());
   const row=await one("SELECT a.*,l.status,COALESCE(s.revision,0) revision FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id LEFT JOIN be_snapshots s ON s.account_id=a.id WHERE a.username=? COLLATE NOCASE",u);
   const hash=await passwordHash(p,row?.salt||'00000000000000000000000000000000');
   if(!row||!equal(hash,row.password_hash)||row.status!=='active')fail(401,'账号、密码或购买授权无效');
   result=json({...publicUser(row),token:await issueSession(row.id)});
  }else if(path==='/password-reset'&&req.method==='POST'){
   await throttle('reset');const b=await payload(req),h=await codeDigest(env.CODE_SECRET,'reset:'+code(b.code)),p=pass(b.password),a=await one("SELECT a.id FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE a.reset_digest=? AND a.reset_expires>? AND l.status='active'",h,now);
   if(!a)fail(403,'重置码无效或已过期');
   const salt=randomHex(16),ph=await passwordHash(p,salt);
   const update=await run('UPDATE be_accounts SET password_hash=?,salt=?,reset_digest=NULL,reset_expires=NULL WHERE id=? AND reset_digest=? AND reset_expires>?',ph,salt,a.id,h,now);
   if(!update.meta.changes)fail(409,'重置码已使用');
   await run('DELETE FROM be_sessions WHERE account_id=?',a.id);result=json({ok:true});
  }else if(path.startsWith('/admin/api/')){
   admin();
   if(path==='/admin/api/orders'&&req.method==='GET'){
    const search=(url.searchParams.get('q')||'').slice(0,100),like='%'+search.replace(/[\\%_]/g,m=>'\\'+m)+'%',status=url.searchParams.get('status')||'',offset=Math.max(0,Math.min(1000000,Number(url.searchParams.get('offset'))||0));
    const rows=await all("SELECT l.id,l.order_no,l.buyer_ref,l.status,l.social_enabled,l.created_at,l.updated_at,l.code_expires,a.id account_id,a.username,a.last_login FROM be_licenses l LEFT JOIN be_accounts a ON a.license_id=l.id WHERE (?='' OR l.status=?) AND (l.order_no LIKE ? ESCAPE '\\' OR l.buyer_ref LIKE ? ESCAPE '\\' OR a.username LIKE ? ESCAPE '\\' OR a.id=?) ORDER BY l.created_at DESC,l.id LIMIT 100 OFFSET ?",status,status,like,like,like,search,offset);
    const totals=await all('SELECT status,COUNT(*) count FROM be_licenses GROUP BY status');result=json({rows,totals,next:rows.length===100?offset+100:null});
   }else if(path==='/admin/api/import'&&req.method==='POST'){
    const b=await payload(req);if(!Array.isArray(b.orders)||!b.orders.length||b.orders.length>10)fail(400,'每个请求请导入 1–10 个订单');
    // Validate all input first. Each order is an independent idempotent transaction.
    const orders=b.orders.map(o=>({orderNo:vtext(o?.orderNo,100,'订单号'),buyerRef:vtext(o?.buyerRef??'',100,'购买人备注',true)}));
    const issued=[];for(const o of orders){try{issued.push(await makeLicense(o))}catch{issued.push({orderNo:o.orderNo,error:'登记失败，可安全重试'})}}result=json({issued});
   }else if(path==='/admin/api/migrate'&&req.method==='POST'){
    // Explicit administrator-only import from a verified legacy export. Preserve account ID/revision.
    const b=await payload(req,26*1024*1024),id=vtext(b.id,128,'原账号 ID'),u=username(b.username);
    const orderNo=vtext(b.orderNo,100,'订单号'),buyer=vtext(b.buyerRef??'',100,'购买人备注',true);
    const revision=b.revision;
    if(!Number.isSafeInteger(revision)||revision<0||((typeof b.raw!=='string')&&(revision!==0||b.noSnapshot!==true)))fail(400,'必须提供原云端存档或明确确认原账号没有云端存档');
    if(typeof b.raw==='string'){
     let p;try{p=JSON.parse(b.raw)}catch{fail(400,'原存档格式无效')}
     const root=p?.format==='be-pool-v1'?p.data:p;
     if(!root||!Array.isArray(root.presets)||!Array.isArray(root.cards)||root.presets.some(x=>x?.savedKey||x?.rememberKey))fail(400,'原存档格式无效或包含 API Key');
     if(revision===0)fail(400,'有云端存档时必须保留原版本号');
    }
    if(await one('SELECT id FROM be_accounts WHERE id=? OR username=? COLLATE NOCASE',id,u)||await one('SELECT id FROM be_licenses WHERE order_no=?',orderNo))fail(409,'原账号、用户名或订单已存在，不会覆盖现有数据');
    const license=crypto.randomUUID(),reset=activationCode(),salt=randomHex(16),ph=await passwordHash(randomHex(32),salt);
    const key=typeof b.raw==='string'?'snapshot/'+encodeURIComponent(id)+'/'+crypto.randomUUID():null;
    if(key)await storage.put(key,b.raw);
    try{await db.batch([
     q("INSERT INTO be_licenses(id,order_no,buyer_ref,status,created_at,updated_at) VALUES(?,?,?,'active',?,?)",license,orderNo,buyer,now,now),
     q('INSERT INTO be_accounts(id,license_id,username,password_hash,salt,owner,created_at,reset_digest,reset_expires) VALUES(?,?,?,?,?,?,?,?,?)',id,license,u,ph,salt,b.owner===true?1:0,now,await codeDigest(env.CODE_SECRET,'reset:'+reset),now+DAY),
     ...(key?[q('INSERT INTO be_snapshots VALUES(?,?,?,?)',id,revision,key,now)]:[]),
     audit(license,'legacy_imported')
    ])}catch{if(key)await storage.delete(key);fail(409,'迁移冲突，未覆盖已有数据')}
    result=json({id,orderNo,resetCode:reset,revision});
   }else if(path==='/admin/api/action'&&req.method==='POST'){
    const b=await payload(req),ids=b.ids;if(!Array.isArray(ids)||!ids.length||ids.length>10)fail(400,'每个请求请选择 1–10 个订单');
    const action=b.action;if(!['freeze','refund','restore','reissue','disable-social','enable-social','reset'].includes(action))fail(400,'未知管理操作');
    const records=[];
    for(const id of [...new Set(ids)]){
     const l=await one('SELECT l.*,a.id account_id FROM be_licenses l LEFT JOIN be_accounts a ON a.license_id=l.id WHERE l.id=?',vtext(id,128,'授权编号'));if(!l){records.push({id,error:'订单不存在'});continue}
     if(action==='reissue'){
      if(l.status!=='pending'||l.account_id){records.push({id,error:'只有未激活订单可重发激活码'});continue}
      const fresh=activationCode();await db.batch([q("UPDATE be_licenses SET code_digest=?,code_expires=?,updated_at=? WHERE id=? AND status='pending'",await codeDigest(env.CODE_SECRET,'activate:'+fresh),now+CODE_TTL,now,id),audit(id,'code_reissued')]);records.push({id,orderNo:l.order_no,activationCode:fresh,activationLink:linkFor(fresh)});continue;
     }
     if(action==='reset'){
      if(!l.account_id||l.status!=='active'){records.push({id,error:'仅正常授权账号可重置密码'});continue}
      const reset=activationCode();await db.batch([q('UPDATE be_accounts SET reset_digest=?,reset_expires=? WHERE id=?',await codeDigest(env.CODE_SECRET,'reset:'+reset),now+DAY,l.account_id),audit(id,'password_reset_issued')]);records.push({id,orderNo:l.order_no,resetCode:reset});continue;
     }
     if(action==='disable-social'||action==='enable-social'){
      await db.batch([q('UPDATE be_licenses SET social_enabled=?,updated_at=? WHERE id=?',action==='enable-social'?1:0,now,id),audit(id,action)]);records.push({id,ok:true});continue;
     }
     if(action==='restore'){
      if(!['frozen','refunded'].includes(l.status)){records.push({id,error:'只有冻结或已退款订单可恢复'});continue}
      const next=l.account_id?'active':'pending',fresh=l.account_id?null:activationCode();
      await db.batch([q('UPDATE be_licenses SET status=?,code_digest=?,code_expires=?,updated_at=? WHERE id=?',next,fresh?await codeDigest(env.CODE_SECRET,'activate:'+fresh):null,fresh?now+CODE_TTL:null,now,id),audit(id,'restored')]);records.push({id,ok:true,...(fresh?{orderNo:l.order_no,activationCode:fresh,activationLink:linkFor(fresh)}:{})});continue;
     }
     const next=action==='refund'?'refunded':'frozen';
     await db.batch([q('UPDATE be_licenses SET status=?,code_digest=NULL,code_expires=NULL,updated_at=? WHERE id=?',next,now,id),q('DELETE FROM be_sessions WHERE account_id IN(SELECT id FROM be_accounts WHERE license_id=?)',id),q('UPDATE be_accounts SET reset_digest=NULL,reset_expires=NULL WHERE license_id=?',id),audit(id,action)]);
     // Keep snapshots and historical relationships intact; no permanent deletion on refund.
     records.push({id,ok:true});
    }
    result=json({records});
   }else fail(404,'未知管理接口');
  }else{
   const u=await auth();
   if(path==='/session'&&req.method==='GET')result=json(publicUser(u));
   else if(path==='/logout'&&req.method==='POST'){await run('DELETE FROM be_sessions WHERE digest=?',await digest(bearer(req)));result=json({ok:true})}
   else if(path==='/invite'&&req.method==='POST')fail(403,'请在购买授权管理后台登记订单');
   else if(path.startsWith('/social/')){if(!u.social_enabled)fail(403,'联机权限已暂停');result=await socialRoute(req,db,u,{isOwnerAllowed:async id=>!!await one("SELECT 1 FROM be_accounts a JOIN be_licenses l ON a.license_id=l.id WHERE a.id=? AND l.status='active' AND l.social_enabled=1",id)})}
   else if(path==='/snapshot'&&req.method==='GET'){
    const s=await one('SELECT * FROM be_snapshots WHERE account_id=?',u.id);
    const raw=s?.object_key?await storage.get(s.object_key):null;
    if(s?.object_key&&!raw)fail(503,'云端存档暂时无法读取');
    result=json({revision:s?.revision||0,raw:raw?await raw.text():null});
   }else if(path==='/snapshot'&&req.method==='PUT'){
    const header=req.headers.get('X-Be-Revision');if(!header||!/^\d+$/.test(header))fail(400,'缺少存档版本');
    const revision=Number(header);if(!Number.isSafeInteger(revision)||revision!==u.revision)fail(409,'存档已更新');
    const raw=await rawBody(req,25*1024*1024);let parsed;try{parsed=JSON.parse(raw)}catch{fail(400,'存档格式无效')}
    const root=parsed?.format==='be-pool-v1'?parsed.data:parsed;if(!root||!Array.isArray(root.presets)||!Array.isArray(root.cards))fail(400,'存档格式无效');
    if(root.presets.some(p=>p?.savedKey||p?.rememberKey))fail(400,'云端存档不得包含 API Key');
    const key='snapshot/'+encodeURIComponent(u.id)+'/'+crypto.randomUUID();await storage.put(key,raw);
    const saved=await run("INSERT INTO be_snapshots(account_id,revision,object_key,updated_at) SELECT ?,1,?,? WHERE ?=0 AND EXISTS(SELECT 1 FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE a.id=? AND l.status='active') ON CONFLICT(account_id) DO NOTHING",u.id,key,now,revision,u.id);
    let changed=saved.meta.changes;
    if(revision>0){const update=await run("UPDATE be_snapshots SET revision=revision+1,object_key=?,updated_at=? WHERE account_id=? AND revision=? AND EXISTS(SELECT 1 FROM be_accounts a JOIN be_licenses l ON l.id=a.license_id WHERE a.id=? AND l.status='active')",key,now,u.id,revision,u.id);changed=update.meta.changes}
    if(!changed){await storage.delete(key);fail(409,'存档已变化或授权已撤销')}
    result=json({revision:revision+1});
   }else fail(404,'未知接口');
  }
  return cors(req,result,env);
 }catch(e){return cors(req,json({error:e.status?e.message:'服务暂时不可用'},e.status||500),env)}
}
export default {fetch:handleRequest};
