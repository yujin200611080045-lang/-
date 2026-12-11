// Temporary read-only visit transport, independent of private island saves.
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const json=data=>Response.json(data,{headers:{'Cache-Control':'no-store'}});
const ident=(value)=>{if(typeof value!=='string'||!value||value.length>180)fail(400,'身份或房间编号无效');return value};
const ttl=60*60*1000, online=45000, maxMembers=8;
const cleanPose=value=>{
 if(!value||typeof value!=='object'||Array.isArray(value))fail(400,'位置无效');
 const {x,z,feet,yaw}=value;
 if(![x,z,feet,yaw].every(Number.isFinite)||Math.abs(x)>10000||Math.abs(z)>10000||Math.abs(feet)>10000||Math.abs(yaw)>Math.PI*8)fail(400,'位置无效');
 return {x,z,feet,yaw};
};
export async function homeVisitRoute({request,path,b,url,db,actor,profile,requireFriend,now,isOwnerAllowed}){
 const q=(sql,...v)=>db.prepare(sql).bind(...v),one=async(sql,...v)=>q(sql,...v).first(),all=async(sql,...v)=>(await q(sql,...v).all()).results,run=async(sql,...v)=>q(sql,...v).run();
 const get=request.method==='GET', who=await actor(ident(get?url.searchParams.get('actor'):b.actor));
 const allowed=async(id)=>{if(!isOwnerAllowed)return;const p=await profile(id);if(!await isOwnerAllowed(p.owner_id))fail(403,'该身份的联机权限已关闭')};
 const room=async(id)=>{const r=await one('SELECT * FROM home_visit_rooms WHERE id=? AND expires_at>?',ident(id),now);if(!r)fail(404,'来访房间已经关闭或过期');await allowed(r.host_id);return r};
 const hostOnly=r=>{if(r.host_id!==who.id)fail(403,'仅岛主可操作')};
 const membership=async(r,{pending=false}={})=>{
  const m=await one('SELECT * FROM home_visit_members WHERE room_id=? AND profile_id=?',r.id,who.id);
  if(!m||!(m.status==='accepted'||pending&&m.status==='invited'))fail(403,'尚未获得岛主邀请');
  if(r.host_id!==who.id)await requireFriend(r.host_id,who.id);
  return m;
 };
 if(get&&path==='/social/home/state'){
  const rows=await all("SELECT r.id,r.host_id,r.expires_at,p.name host_name,m.status FROM home_visit_members m JOIN home_visit_rooms r ON r.id=m.room_id JOIN social_profiles p ON p.id=r.host_id WHERE m.profile_id=? AND m.status IN ('invited','accepted') AND r.expires_at>? ORDER BY r.expires_at DESC LIMIT 50",who.id,now);
  const rooms=[];
  for(const r of rows){if(r.host_id!==who.id){try{await allowed(r.host_id);await requireFriend(r.host_id,who.id)}catch(e){if(e.status===403)continue;throw e;}}rooms.push({id:r.id,host:r.host_id,hostName:r.host_name,status:r.status,expiresAt:r.expires_at})}
  return json({rooms});
 }
 if(!get&&path==='/social/home/open'){
  await run('DELETE FROM home_visit_rooms WHERE host_id=? AND expires_at<=?',who.id,now);
  await run('INSERT OR IGNORE INTO home_visit_rooms(id,host_id,expires_at) VALUES(?,?,?)','h:'+crypto.randomUUID(),who.id,now+ttl);
  const r=await one('SELECT * FROM home_visit_rooms WHERE host_id=?',who.id);
  await run("INSERT OR IGNORE INTO home_visit_members(room_id,profile_id,status) VALUES(?,?,'accepted')",r.id,who.id);
  return json({id:r.id,expiresAt:r.expires_at});
 }
 const r=await room(get?url.searchParams.get('room'):b.room);
 if(!get&&path==='/social/home/invite'){
  hostOnly(r);const target=await profile(ident(b.target));
  if(target.id===who.id)fail(400,'不能邀请自己');
  await allowed(target.id);await requireFriend(who.id,target.id);
  const existing=await one('SELECT status FROM home_visit_members WHERE room_id=? AND profile_id=?',r.id,target.id);
  if(existing?.status==='accepted'||existing?.status==='invited')return json({ok:true});
  const result=await run("INSERT INTO home_visit_members(room_id,profile_id,status) SELECT ?,?,'invited' WHERE (SELECT COUNT(*) FROM home_visit_members WHERE room_id=? AND status!='declined')<? ON CONFLICT(room_id,profile_id) DO UPDATE SET status='invited',pose=NULL,seen_at=0 WHERE home_visit_members.status='declined'",r.id,target.id,r.id,maxMembers);
  if(!result.meta.changes)fail(409,'来访人数已达上限');
  return json({ok:true});
 }
 if(!get&&path==='/social/home/respond'){
  if(typeof b.accept!=='boolean'||r.host_id===who.id)fail(400,'邀请操作无效');
  await membership(r,{pending:true});
  const result=await run("UPDATE home_visit_members SET status=?,pose=NULL,seen_at=0 WHERE room_id=? AND profile_id=? AND status='invited'",b.accept?'accepted':'declined',r.id,who.id);
  if(!result.meta.changes)fail(409,'邀请已处理');
  return json({ok:true});
 }
 if(!get&&path==='/social/home/close'){
  hostOnly(r);await run('DELETE FROM home_visit_rooms WHERE id=?',r.id);return json({ok:true});
 }
 if(!get&&path==='/social/home/revoke'){
  hostOnly(r);const target=ident(b.target);if(target===who.id)fail(400,'不能移除岛主');
  await run("UPDATE home_visit_members SET status='declined',pose=NULL,seen_at=0 WHERE room_id=? AND profile_id=?",r.id,target);return json({ok:true});
 }
 if(!get&&path==='/social/home/leave'){
  if(r.host_id===who.id)fail(400,'岛主请关闭来访房间');
  await membership(r,{pending:true});
  await run("UPDATE home_visit_members SET status='declined',pose=NULL,seen_at=0 WHERE room_id=? AND profile_id=?",r.id,who.id);return json({ok:true});
 }
 const m=await membership(r);
 if(!get&&path==='/social/home/pose'){
  const pose=cleanPose(b.pose);
  if(now-m.seen_at<3000)fail(429,'位置同步过于频繁');
  const updated=await run("UPDATE home_visit_members SET pose=?,seen_at=? WHERE room_id=? AND profile_id=? AND status='accepted' AND seen_at<=?",JSON.stringify(pose),now,r.id,who.id,now-3000);
  if(!updated.meta.changes)fail(409,'来访状态已变化');return json({ok:true});
 }
 if(get&&path==='/social/home/presence'){
  const rows=await all("SELECT m.profile_id id,p.name,p.kind,m.status,m.pose,m.seen_at FROM home_visit_members m JOIN social_profiles p ON p.id=m.profile_id WHERE m.room_id=? AND m.status IN ('accepted','invited') LIMIT ?",r.id,maxMembers);
  const participants=[];
  for(const p of rows){
   if(p.id!==r.host_id){try{await allowed(p.id);await requireFriend(r.host_id,p.id)}catch(e){if(e.status===403)continue;throw e;}}
   if(p.status==='invited'&&who.id!==r.host_id)continue;
   const active=p.status==='accepted'&&p.pose&&p.seen_at>now-online;
   participants.push({id:p.id,name:p.name,kind:p.kind,status:p.status,online:!!active,pose:active?JSON.parse(p.pose):null});
  }
  return json({host:r.host_id,participants,expiresAt:r.expires_at});
 }
 fail(404,'未知家园联机接口');
}
