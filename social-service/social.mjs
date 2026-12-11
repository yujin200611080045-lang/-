import {homeVisitRoute} from './home-visit.mjs';
// Integrate after existing account session verification. Never trusts client-supplied owner IDs.
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const str=(x,max,label,{empty=false}={})=>{
 if(typeof x!=='string'||x.trim().length>max||(!empty&&!x.trim()))fail(400,label+'无效');
 return x.trim();
};
const pair=(a,b)=>[a,b].sort();
const pub=x=>({id:x.id,kind:x.kind,name:x.name,bio:x.bio,discoverable:!!x.discoverable});
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function socialRoute(request,db,user,{isOwnerAllowed}={}){
 try{
  if(!user?.id||typeof user.username!=='string')fail(401,'请重新登录');
  const owner=String(user.id), player='p:'+owner, now=Date.now();
  const q=(sql,...values)=>db.prepare(sql).bind(...values);
  const one=async(sql,...v)=>await q(sql,...v).first();
  const all=async(sql,...v)=>(await q(sql,...v).all()).results;
  const run=async(sql,...v)=>await q(sql,...v).run();
  const profile=async(id)=>{const x=await one('SELECT * FROM social_profiles WHERE id=?',id);if(!x)fail(404,'身份不存在');return x};
  const actor=async(id)=>{const x=await profile(str(id,180,'身份'));if(x.owner_id!==owner)fail(403,'不能使用其他账号的身份');return x};
  const friend=async(a,b)=>await one('SELECT * FROM social_friends WHERE a=? AND b=?',...pair(a,b));
  const requireFriend=async(a,b)=>{if((await friend(a,b))?.status!=='accepted')fail(403,'需要先成为好友')};
  const member=async(room,id)=>{const m=await one('SELECT * FROM social_members WHERE room_id=? AND profile_id=?',room,id);if(m?.status!=='active')fail(403,'不是该会话成员');return m};
  const roomFor=async(id)=>{const r=await one('SELECT * FROM social_rooms WHERE id=?',str(id,180,'会话'));if(!r)fail(404,'会话不存在');return r};
  const url=new URL(request.url), path=url.pathname.replace(/\/$/,'');
  if(!path.startsWith('/social/'))fail(404,'未知接口');
  if(!['GET','POST'].includes(request.method))fail(405,'不支持该请求');
  // Do not auto-publish username. Initial display name is private until the user enables discovery.
  await run("INSERT OR IGNORE INTO social_profiles(id,owner_id,kind,local_id,name,updated_at) VALUES(?,?,'player','',?,?)",player,owner,'玩家',now);
  let b={};
  if(request.method==='POST'){
   const raw=await request.text();
   if(raw.length>16000)fail(413,'内容过长');
   try{b=JSON.parse(raw)}catch{fail(400,'请求格式错误')}
   if(!b||Array.isArray(b)||typeof b!=='object')fail(400,'请求格式错误');
  }
  if(path.startsWith('/social/home/'))return await homeVisitRoute({request,path,b,url,db,actor,profile,requireFriend,now,isOwnerAllowed});
  if(request.method==='GET'&&path==='/social/state'){
   const mine=(await all('SELECT * FROM social_profiles WHERE owner_id=? ORDER BY kind,name',owner)).map(x=>({...pub(x),localId:x.local_id}));
   const links=await all('SELECT f.*, a.name an,a.kind ak,a.bio ab,b.name bn,b.kind bk,b.bio bb FROM social_friends f JOIN social_profiles a ON a.id=f.a JOIN social_profiles b ON b.id=f.b WHERE (a.owner_id=? OR b.owner_id=?) AND f.status!=\'declined\' ORDER BY f.updated_at DESC LIMIT 300',owner,owner);
   const conversations=await all("SELECT r.*,m.profile_id,m.status,m.joined_at FROM social_members m JOIN social_rooms r ON r.id=m.room_id JOIN social_profiles p ON p.id=m.profile_id WHERE p.owner_id=? AND m.status IN ('active','invited') ORDER BY r.created_at DESC LIMIT 300",owner);
   const rooms=[];
   for(const r of conversations){
    const participants=await all("SELECT p.id,p.kind,p.name,m.status FROM social_members m JOIN social_profiles p ON p.id=m.profile_id WHERE m.room_id=? AND m.status!='left' ORDER BY p.name",r.id);
    rooms.push({id:r.id,kind:r.kind,name:r.name,profileId:r.profile_id,status:r.status,participants});
   }
   return json({mine,links:links.map(f=>({a:{id:f.a,name:f.an,kind:f.ak,bio:f.ab},b:{id:f.b,name:f.bn,kind:f.bk,bio:f.bb},requester:f.requester,status:f.status})),rooms});
  }
  if(request.method==='GET'&&path==='/social/search'){
   const term=str(url.searchParams.get('q')??'',64,'搜索词',{empty:true}).toLowerCase();
   const like='%'+term.replace(/[\\%_]/g,m=>'\\'+m)+'%';
   const rows=await all("SELECT * FROM social_profiles WHERE discoverable=1 AND owner_id!=? AND (lower(name) LIKE ? ESCAPE '\\' OR lower(id)=?) ORDER BY name,id LIMIT 50",owner,like,term);
   return json({profiles:rows.map(pub)});
  }
  if(request.method==='POST'&&path==='/social/profile'){
   const kind=b.kind;
   if(!['player','role'].includes(kind))fail(400,'身份类型无效');
   const localId=kind==='player'?'':str(b.localId,128,'角色编号');
   const name=str(b.name,48,'展示名称'),bio=str(b.bio??'',240,'公开简介',{empty:true});
   if(typeof b.discoverable!=='boolean')fail(400,'公开设置无效');
   const id=kind==='player'?player:'r:'+crypto.randomUUID();
   const old=await one('SELECT id FROM social_profiles WHERE owner_id=? AND kind=? AND local_id=?',owner,kind,localId);
   if(!old&&kind==='role'&&(await one("SELECT COUNT(*) n FROM social_profiles WHERE owner_id=? AND kind='role'",owner)).n>=50)fail(429,'公开身份数量已达上限');
   await run('INSERT INTO social_profiles(id,owner_id,kind,local_id,name,bio,discoverable,updated_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(owner_id,kind,local_id) DO UPDATE SET name=excluded.name,bio=excluded.bio,discoverable=excluded.discoverable,updated_at=excluded.updated_at',id,owner,kind,localId,name,bio,+b.discoverable,now);
   return json({ok:true});
  }
  if(request.method==='POST'&&path==='/social/friend'){
   const a=await actor(b.actor),t=await profile(str(b.target,180,'好友'));
   if(a.id===t.id||!t.discoverable)fail(403,'该身份未开放交友');
   const edge=await friend(a.id,t.id);
   if(edge?.status==='accepted'||edge?.status==='pending')return json({ok:true});
   if(edge&&now-edge.updated_at<60000)fail(429,'请稍后再申请');
   if((await one("SELECT COUNT(*) n FROM social_friends WHERE requester=? AND status='pending'",a.id)).n>=50)fail(429,'待处理申请过多');
   await run("INSERT INTO social_friends(a,b,requester,status,updated_at) VALUES(?,?,?,'pending',?) ON CONFLICT(a,b) DO UPDATE SET requester=excluded.requester,status='pending',updated_at=excluded.updated_at WHERE social_friends.status='declined'",...pair(a.id,t.id),a.id,now);
   return json({ok:true});
  }
  if(request.method==='POST'&&path==='/social/friend/respond'){
   const a=await actor(b.actor),t=await profile(str(b.target,180,'好友'));
   if(typeof b.accept!=='boolean')fail(400,'操作无效');
   const result=await run("UPDATE social_friends SET status=?,updated_at=? WHERE a=? AND b=? AND requester=? AND status='pending'",b.accept?'accepted':'declined',now,...pair(a.id,t.id),t.id);
   if(!result.meta.changes)fail(409,'申请已处理或不存在');
   return json({ok:true});
  }
  if(request.method==='POST'&&path==='/social/friend/remove'){
   const a=await actor(b.actor),t=await profile(str(b.target,180,'好友'));
   await run("UPDATE social_friends SET status='declined',updated_at=? WHERE a=? AND b=? AND status!='declined'",now,...pair(a.id,t.id));
   return json({ok:true});
  }
  if(request.method==='POST'&&path==='/social/dm'){
   const a=await actor(b.actor),t=await profile(str(b.target,180,'好友'));
   await requireFriend(a.id,t.id);
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(pair(a.id,t.id))));
   const id='d:'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
   await db.batch([q("INSERT OR IGNORE INTO social_rooms VALUES(?,'dm','',?,?)",id,a.id,now),...pair(a.id,t.id).map(x=>q("INSERT OR IGNORE INTO social_members VALUES(?,?,'active',?)",id,x,now))]);
   return json({id});
  }
  if(request.method==='POST'&&path==='/social/group'){
   const a=await actor(b.actor),name=str(b.name,48,'群名称');
   if(!Array.isArray(b.targets)||b.targets.length<1||b.targets.length>20)fail(400,'请选择1至20位好友');
   const targets=[...new Set(b.targets.map(x=>str(x,180,'成员')))];
   if(targets.includes(a.id))fail(400,'不能邀请自己');
   for(const id of targets)await requireFriend(a.id,id);
   const id='g:'+crypto.randomUUID();
   await db.batch([q("INSERT INTO social_rooms VALUES(?,'group',?,?,?)",id,name,a.id,now),q("INSERT INTO social_members VALUES(?,?,'active',?)",id,a.id,now),...targets.map(t=>q("INSERT INTO social_members VALUES(?,?,'invited',0)",id,t))]);
   return json({id});
  }
  if(request.method==='POST'&&path==='/social/group/respond'){
   const a=await actor(b.actor),r=await roomFor(b.room);
   if(r.kind!=='group'||typeof b.accept!=='boolean')fail(400,'操作无效');
   const result=await run("UPDATE social_members SET status=?,joined_at=? WHERE room_id=? AND profile_id=? AND status='invited'",b.accept?'active':'left',now,r.id,a.id);
   if(!result.meta.changes)fail(409,'邀请已处理或不存在');
   return json({ok:true});
  }
  if(request.method==='POST'&&path==='/social/group/leave'){
   const a=await actor(b.actor),r=await roomFor(b.room);
   if(r.kind!=='group')fail(400,'不是群聊');
   await run("UPDATE social_members SET status='left' WHERE room_id=? AND profile_id=? AND status='active'",r.id,a.id);
   return json({ok:true});
  }
  if(path==='/social/messages'){
   const a=await actor(request.method==='GET'?url.searchParams.get('actor'):b.actor);
   const r=await roomFor(request.method==='GET'?url.searchParams.get('room'):b.room);
   const m=await member(r.id,a.id);
   if(request.method==='GET'){
    const rows=await all('SELECT s.id,s.sender,p.name,p.kind,s.body,s.sent_at FROM social_messages s JOIN social_profiles p ON p.id=s.sender WHERE s.room_id=? AND s.sent_at>=? ORDER BY s.sent_at DESC,s.id DESC LIMIT 100',r.id,m.joined_at);
    return json({messages:rows.reverse()});
   }
   if(r.kind==='dm'){
    const others=await all('SELECT profile_id FROM social_members WHERE room_id=? AND profile_id!=?',r.id,a.id);
    if(others.length!==1)fail(409,'会话异常');
    await requireFriend(a.id,others[0].profile_id);
   }
   const body=str(b.body,2000,'消息'),clientId=str(b.clientId,128,'消息编号');
   const old=await one('SELECT id FROM social_messages WHERE room_id=? AND sender=? AND client_id=?',r.id,a.id,clientId);
   if(old)return json({id:old.id});
   if((await one('SELECT COUNT(*) n FROM social_messages WHERE sender=? AND sent_at>?',a.id,now-60000)).n>=60)fail(429,'消息过于频繁，请稍后再试');
   const id=crypto.randomUUID();
   // Recheck membership within insert so a concurrent leave cannot send.
   await run("INSERT OR IGNORE INTO social_messages SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM social_members WHERE room_id=? AND profile_id=? AND status='active')",id,r.id,a.id,body,now,clientId,r.id,a.id);
   const saved=await one('SELECT id FROM social_messages WHERE room_id=? AND sender=? AND client_id=?',r.id,a.id,clientId);
   if(!saved)fail(403,'会话已退出');
   return json({id:saved.id});
  }
  fail(404,'未知接口');
 }catch(e){return json({error:e.status?e.message:'社交服务暂时不可用'},e.status||500)}
}
