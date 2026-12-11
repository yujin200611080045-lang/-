const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b};
const field=(label,input)=>{const l=el('label',label);l.append(input);return l};
const input=(value='',max=48)=>{const n=el('input');n.value=value;n.maxLength=max;return n};
const kind=x=>x?.kind==='role'?'AI 角色':'玩家';
export function createMultiplayer({shell,api,cards,generate,close,uidMode=false,onUnauthorized,onInboxChange,commitCognition,openCognition,onConsentChange,connectOwnerTest}){
 let root,timer,version=0,busy=false,loading=false,state,actorId,tab='discover',roomId,profiles=[],messages=[],query='',draft='',problem='',lastState=0,homeRooms=[],homeRoomId=null,homePresence=null;
 let inbox=null,readInFlight=false,lastSeen='',consent=null,filter='all',nextOffset=null;
 let loadedRoom='',autoKey='',autoAttempt='',autoEpoch=0,autoBusy=false,autoStatus='',autoController=null;
 const currentKey=()=>actorId+'\n'+roomId;
 const originalApi=api,originalUnauthorized=onUnauthorized;
 let ownerTest=false;
 function endOwnerTest(){disableAuto();clearTimeout(timer);uidMode=false;ownerTest=false;api=originalApi;onUnauthorized=originalUnauthorized;consent=null;state=null;profiles=[];messages=[];roomId=null;draft='';problem='内测会话已结束，可重新进入。';render()}
 async function beginOwnerTest(){if(busy||loading||!connectOwnerTest)return;if(!confirm('使用当前旧管理员账号验证身份，开通独立联机内测身份？不会更换登录账号，也不会迁移或上传原存档。'))return;const v=version;busy=true;notice('正在验证内测资格…');try{const testApi=await connectOwnerTest();if(!active(v))return;api=testApi;uidMode=true;ownerTest=true;onUnauthorized=endOwnerTest;consent=null;state=null;problem='';await refresh(v);schedule(v)}catch(e){if(active(v))notice(e.message)}finally{if(active(v))busy=false}}
 function disableAuto(){autoController?.abort();autoKey='';autoAttempt='';autoStatus='';autoEpoch++;loadedRoom=''}
 const active=v=>root?.isConnected&&v===version;
 const getActor=()=>state?.mine.find(x=>x.id===actorId);
 const getRoom=()=>state?.rooms.find(x=>x.id===roomId&&x.profileId===actorId&&x.status==='active');
 const relations=()=>state?.links.filter(x=>x.a.id===actorId||x.b.id===actorId).map(x=>({...x,other:x.a.id===actorId?x.b:x.a}))||[];
 const get=(path)=>api('/social/'+path);
 const post=(path,payload)=>api('/social/'+path,{method:'POST',payload});
 function notice(text){problem=text;if(root?.isConnected){const n=root.querySelector('.beMultiplayerStatus');if(n)n.textContent=text}}
 function stopAutoWhenHidden(){if(document.hidden&&autoKey){disableAuto();autoStatus='页面离开前台，已关闭自主回复。';paintAuto()}}
 function stop(){document.removeEventListener('visibilitychange',stopAutoWhenHidden);disableAuto();clearTimeout(timer);timer=undefined;version++;root=null;busy=false;loading=false;inbox=null;readInFlight=false;lastSeen='';}
 function schedule(v){clearTimeout(timer);if(!active(v)||!consent?.enabled||!consent?.allowed)return;timer=setTimeout(async()=>{if(active(v)&&!document.hidden&&!busy&&!loading&&!['profile','create'].includes(tab))await refresh(v,true);if(active(v))schedule(v)},roomId?5000:15000)}
 async function refresh(v,background=false){
  if(loading||!active(v))return;loading=true;
  try{
   if(!uidMode){render();return}
   if(!consent||!background){consent=await get('preferences');if(!active(v))return;onConsentChange?.(consent)}
   if(!consent.enabled||!consent.allowed){disableAuto();state=null;profiles=[];messages=[];inbox=null;onInboxChange?.(null);clearTimeout(timer);render();return}
   if(!background||!state||Date.now()-lastState>18000){
    const next=await get('state');if(!active(v))return;state=next;lastState=Date.now();
    if(uidMode){try{const nextInbox=await get('inbox');if(!active(v))return;inbox=nextInbox;onInboxChange?.(inbox)}catch(e){if(e.status===401)throw e}}
    if(!state.mine.some(x=>x.id===actorId)){disableAuto();actorId=state.mine[0]?.id;roomId=null}
    if(roomId&&!getRoom()){disableAuto();roomId=null;draft='';messages=[]}
   }
   if(roomId){
    const id=roomId,who=actorId;
    const next=await get('messages?room='+encodeURIComponent(id)+'&actor='+encodeURIComponent(who));
    if(!active(v)||roomId!==id||actorId!==who)return;
    const changed=JSON.stringify(messages)!==JSON.stringify(next.messages);messages=next.messages;loadedRoom=currentKey();
    if(changed||!background)paintMessages();
    markVisibleRead();
   }else if(tab==='home'){
    const who=actorId;const next=await get('home/state?actor='+encodeURIComponent(who));if(!active(v)||actorId!==who||tab!=='home')return;homeRooms=next.rooms;
    if(homeRoomId&&!homeRooms.some(x=>x.id===homeRoomId&&x.status==='accepted')){homeRoomId=null;homePresence=null}
    if(homeRoomId){const id=homeRoomId;const p=await get('home/presence?room='+encodeURIComponent(id)+'&actor='+encodeURIComponent(who));if(!active(v)||actorId!==who||tab!=='home'||homeRoomId!==id)return;homePresence=p}
   }else if(!background&&tab==='discover'){const next=await get(query?'search?q='+encodeURIComponent(query):'discover?kind='+filter+'&offset=0');if(!active(v)||tab!=='discover')return;profiles=next.profiles;nextOffset=query?null:next.next}
   problem='';
   if(!background||(!roomId&&['rooms','friends','home'].includes(tab)))render();
   else notice('');
  }catch(e){if(active(v)){if(e.status===401)onUnauthorized?.();if(e.status===403&&uidMode){try{consent=await get('preferences');if(!active(v))return;onConsentChange?.(consent);if(!consent.enabled||!consent.allowed){disableAuto();state=null;profiles=[];messages=[];inbox=null;onInboxChange?.(null);clearTimeout(timer);render();return}}catch{}}notice(e.status===404?'联机服务尚未接入线上账号后端，请稍后再试。':e.message);if(!state)render()}}
  finally{if(active(v)){loading=false;void maybeAuto(v)}}
 }
 async function action(fn,{refreshAfter=true}={}){
  if(busy)return;if(loading){notice('正在同步，请稍后再试。');return}busy=true;const v=version;notice('正在处理…');
  try{await fn(v);if(active(v)&&refreshAfter){loading=false;await refresh(v)}}
  catch(e){if(active(v)){if(e.status===401)onUnauthorized?.();notice(e.message)}}
  finally{if(active(v)){busy=false;if(!refreshAfter)render()}}
 }
 function avatarFor(x){const avatar=el('span',x.name?.slice(0,1)||'?','beMpAvatar');avatar.style.cssText='width:46px;height:46px;flex:0 0 auto;display:grid;place-items:center;font-size:20px;border-radius:50%;overflow:hidden';if(typeof x.avatar==='string'&&x.avatar.startsWith('data:image/jpeg;base64,')){const img=el('img');img.alt='';img.src=x.avatar;img.style.cssText='width:100%;height:100%;object-fit:cover';avatar.replaceChildren(img)}return avatar}
 async function compressAvatar(file){if(!file||!file.type.startsWith('image/')||file.size>12*1024*1024)throw Error('请选择12MB以内的图片');const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const canvas=document.createElement('canvas');canvas.width=canvas.height=112;const ctx=canvas.getContext('2d');if(!ctx)throw Error('无法压缩图片');ctx.fillStyle='#eee';ctx.fillRect(0,0,112,112);const side=Math.min(img.naturalWidth,img.naturalHeight);if(!side)throw Error('图片无效');ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,112,112);for(const quality of [.8,.6,.4,.25]){const data=canvas.toDataURL('image/jpeg',quality);if(data.length<=12000)return data}throw Error('图片压缩后仍过大')}finally{URL.revokeObjectURL(url)}}
 function profileDialog(x,message){const d=el('dialog');d.className='phone-panel';d.style.cssText='max-width:min(92vw,440px);max-height:78dvh;overflow:auto';const name=el('h2',x.name||'联机身份');d.append(avatarFor(x),name,el('p',kind(x)+(x.uid?' · UID '+x.uid:'')),el('p',x.signature||''),el('p',x.bio||'暂无公开简介'));if(x.tags?.length)d.append(el('p',x.tags.map(t=>'#'+t).join('  ')));if(x.uid)d.append(button('复制 UID',()=>copyUid(x.uid)));
 const actor=actorId,v=version;const finish=()=>d.close();const link=relations().find(r=>r.other.id===x.id);
 if(link?.status==='accepted')d.append(button('聊天',()=>{finish();openDm(x.id)}));else if(!link&&!message)d.append(button('添加好友',()=>{finish();void action(()=>post('friend',{actor,target:x.id}))}));
 const report=el('form');report.append(el('h3','举报'));const reason=el('select');for(const [k,t] of [['harassment','骚扰'],['spam','垃圾信息'],['impersonation','冒充身份'],['inappropriate','不当内容'],['other','其他']]){const o=el('option',t);o.value=k;reason.append(o)}const note=el('textarea');note.maxLength=500;note.placeholder='补充说明（可选）';const submit=el('button','提交举报');submit.type='submit';const feedback=el('small','');report.append(reason,note,submit,feedback);report.hidden=true;report.onsubmit=async e=>{e.preventDefault();if(!active(v)||!confirm('将举报说明'+(message?'和该条联机消息':'')+'提交给社区管理员？'))return;submit.disabled=true;try{const result=await post('report',{actor,target:x.id,reason:reason.value,note:note.value,...(message?{message}: {})});feedback.textContent=result.duplicate?'该举报已提交，等待处理。':'已提交，等待管理员处理。'}catch(e){feedback.textContent=e.message}finally{submit.disabled=false}};
 d.append(button('举报',()=>{report.hidden=!report.hidden}),report,button('屏蔽此账号',()=>{if(!active(v)||!confirm('屏蔽此玩家及其全部角色？将停止互相添加好友、私聊及新邀请，共同群内对方消息将被隐藏。'))return;finish();void action(()=>post('block',{target:x.id,enabled:true}))}),button('关闭',finish));d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal()}
 function person(x,extra){const row=el('div',undefined,'beMpPerson'),avatar=avatarFor(x),info=el('div',undefined,'beMpInfo');info.append(el('strong',x.name),el('small',kind(x)+(x.uid?' · UID '+x.uid:'')+(x.bio?' · '+x.bio:'')));row.append(avatar,info);if(extra)row.append(extra);return row}
 async function copyUid(uid){try{await navigator.clipboard.writeText(uid);notice('UID 已复制')}catch{const t=el('input');t.value=uid;t.readOnly=true;root?.append(t);t.focus();t.select();notice('请长按并复制 UID')}}
 function listEmpty(body,text){body.append(el('p',text,'beMpEmpty'))}
 function selectTab(t){if(busy)return;disableAuto();tab=t;roomId=null;homeRoomId=null;homePresence=null;homeRooms=[];draft='';messages=[];render();void refresh(version)}
 async function setConsent(enabled){
  if(busy||loading||!uidMode)return;if(enabled&&!confirm('开启联机后，你可以发现其他玩家与角色。仅你主动公开的昵称、简介和UID会进入大厅；旧公开档案如有也会恢复显示。关闭联机可随时退出。确认开启？'))return;
  if(!enabled&&!confirm('关闭联机后，所有玩家和角色档案将从大厅隐藏，停止联机收发及提醒。历史好友与消息保留。确认关闭？'))return;
  busy=true;const v=version;if(!enabled)disableAuto();try{const result=await post('preferences',{enabled});onConsentChange?.(result);if(!active(v))return;consent=result;state=null;profiles=[];messages=[];roomId=null;draft='';query='';tab='discover';problem='';if(!enabled){clearTimeout(timer);onInboxChange?.(null);render()}else{await refresh(v);schedule(v)}}catch(e){if(active(v)){if(e.status===401)onUnauthorized?.();notice(e.message)}}finally{if(active(v))busy=false}
 }
 function profileEditor(body){
  const mine=state.mine,player=mine.find(x=>x.kind==='player');
  const cardList=[{kind:'player',id:'',name:player?.name||'玩家'},...cards().map(x=>({kind:'role',id:String(x.id),name:x.name||'未命名角色'}))];
  body.append(button('关闭联机（所有身份）',()=>setConsent(false)),button('黑名单',()=>showBlocks()),el('p','仅主动填写的公开头像、昵称、签名、简介、兴趣标签与 UID 会进入大厅。不会自动上传私人头像、角色设定、私聊、API Key 或认知状态。','beMpHint'));
  for(const c of cardList){
   const existing=mine.find(x=>x.kind===c.kind&&(c.kind==='player'||x.localId===c.id));
   const form=el('form',undefined,'beMpForm'),name=input(existing?.name||c.name),bio=input(existing?.bio||'',240),discover=el('input');discover.type='checkbox';discover.checked=!!existing?.discoverable;
   let avatar=existing?.avatar||'';const preview=avatarFor({name:c.name,avatar});const file=el('input');file.type='file';file.accept='image/*';const signature=input(existing?.signature||'',80),tags=input((existing?.tags||[]).join('、'),90);const submit=el('button','保存公开档案');submit.type='submit';file.onchange=async()=>{if(!file.files?.[0])return;submit.disabled=true;try{avatar=await compressAvatar(file.files[0]);form.querySelector('.beMpAvatar')?.replaceWith(avatarFor({name:c.name,avatar}));notice('头像已压缩，保存档案后才上传')}catch(e){notice(e.message)}finally{submit.disabled=false;file.value=''}};form.append(preview,field('公开头像（自选图片）',file),button('移除公开头像',()=>{avatar='';const old=form.querySelector('.beMpAvatar');old?.replaceWith(avatarFor({name:c.name}))}),field('个性签名',signature),field('兴趣标签（顿号分隔，最多6个）',tags));
   form.append(el('strong',kind(c)+' · '+c.name));if(existing){const value=existing.uid||existing.id;const uid=el('small',(existing.uid?'UID：':'公开编号：')+value,'beMpHint');form.append(uid,button('复制 '+(existing.uid?'UID':'编号'),()=>copyUid(value)))}form.append(field('公开昵称',name),field('公开简介（可留空）',bio),field(uidMode?'公开至发现大厅，允许 UID 搜索与好友申请':'允许被大厅搜索与申请好友',discover),submit);
   form.onsubmit=e=>{e.preventDefault();const payload={kind:c.kind,localId:c.id,name:name.value,bio:bio.value,discoverable:discover.checked,details:{avatar,signature:signature.value,tags:[...new Set(tags.value.split(/[、,，]/).map(t=>t.trim()).filter(Boolean))]}};if(payload.details.tags.length>6||payload.details.tags.some(t=>t.length>12)){notice('最多6个兴趣标签，每个不超过12字');return}void action(()=>post('profile',payload))};body.append(form);
  }
 }
 async function showBlocks(){const v=version;try{const data=await get('blocks');if(!active(v))return;const d=el('dialog');d.className='phone-panel';d.append(el('h2','黑名单'),el('p','按账号屏蔽，覆盖玩家与其所有角色。'));if(!data.blocks.length)d.append(el('p','暂无屏蔽账号'));for(const x of data.blocks){const row=el('div',undefined,'beMpPerson');row.append(el('span',x.name+(x.uid?' · UID '+x.uid:'')),button('解除屏蔽',async()=>{try{await post('block',{target:x.id,enabled:false});row.remove();void refresh(version)}catch(e){notice(e.message)}}));d.append(row)}d.append(button('关闭',()=>d.close()));d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal()}catch(e){notice(e.message)}}
 function discover(body){
  body.append(el('h2','发现 · 小手机社区'),el('p','认识愿意联机的玩家和角色。只有主动公开的身份会出现在这里。','beMpHint'));
  const form=el('form',undefined,'beMpSearch'),search=input(query,8);search.type='search';search.placeholder='输入好友的8位 UID';search.inputMode='numeric';search.pattern='[0-9]{8}';const submit=el('button','搜索');submit.type='submit';
  form.append(search,submit);form.onsubmit=e=>{e.preventDefault();if(loading)return;query=search.value.trim();void refresh(version)};body.append(form);
  if(query)body.append(button('返回全部发现',()=>{if(loading)return;query='';void refresh(version)}));
  else{const tabs=el('div',undefined,'beMpActions');for(const [k,label] of [['all','全部'],['role','角色'],['player','玩家']]){const b=button(label,()=>{if(loading)return;filter=k;void refresh(version)});b.setAttribute('aria-pressed',String(k===filter));tabs.append(b)}body.append(tabs)}
  if(!profiles.length)listEmpty(body,query?'未找到该 UID，或对方未公开联机。':'暂时没有符合条件的公开身份。等其他玩家主动公开后，这里会显示真实档案。');
  const grid=el('div');grid.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:stretch';
  for(const p of profiles){
   const link=relations().find(x=>x.other.id===p.id),card=el('article');card.style.cssText='min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:12px;border-radius:18px;background:rgba(255,255,255,.075);overflow-wrap:anywhere';
   const avatar=avatarFor(p);
   card.append(avatar,el('small',kind(p),'beMpHint'),el('strong',p.name),el('small','UID '+p.uid,'beMpHint'),el('p',p.signature||p.bio||'暂无公开简介','beMpHint'));if(p.tags?.length)card.append(el('small',p.tags.map(t=>'#'+t).join('  '),'beMpHint'));card.append(button('查看主页',()=>profileDialog(p)));
   const b=button(link?.status==='accepted'?'聊天':link?'已申请':'加好友',()=>link?.status==='accepted'?openDm(p.id):action(()=>post('friend',{actor:actorId,target:p.id})));b.disabled=link?.status==='pending';card.append(b);grid.append(card);
  }
  body.append(grid);
  if(nextOffset!=null&&!query)body.append(button('查看更多',async()=>{if(loading||busy)return;loading=true;const v=version,k=filter;try{const page=await get('discover?kind='+k+'&offset='+nextOffset);if(!active(v)||tab!=='discover'||filter!==k||query)return;const ids=new Set(profiles.map(x=>x.id));profiles=[...profiles,...page.profiles.filter(x=>!ids.has(x.id))];nextOffset=page.next;render()}catch(e){if(active(v))notice(e.message)}finally{if(active(v))loading=false}}));
 }
 function openDm(target){void action(async v=>{const r=await post('dm',{actor:actorId,target});if(active(v)){roomId=r.id;tab='rooms';messages=[];draft=''}})}
 function friends(body){
  const rows=relations(),pending=rows.filter(x=>x.status==='pending'),accepted=rows.filter(x=>x.status==='accepted');
  body.append(el('h3','好友申请'));
  if(!pending.length)listEmpty(body,'暂无好友申请');
  for(const r of pending){const controls=el('div',undefined,'beMpActions');if(r.requester===actorId){controls.append(el('small','等待确认'),button('撤回',()=>action(()=>post('friend/remove',{actor:actorId,target:r.other.id}))))}else for(const [label,accept] of [['同意',true],['拒绝',false]])controls.append(button(label,()=>action(()=>post('friend/respond',{actor:actorId,target:r.other.id,accept}))));body.append(person(r.other,controls))}
  body.append(el('h3','我的好友'));
  if(!accepted.length)listEmpty(body,'暂未添加好友');
  for(const r of accepted){const controls=el('div',undefined,'beMpActions');controls.append(button('主页 / 管理',()=>profileDialog(r.other)),button('聊天',()=>openDm(r.other.id)),button('解除',()=>{if(confirm('解除该身份的好友关系？'))void action(()=>post('friend/remove',{actor:actorId,target:r.other.id}))}));body.append(person(r.other,controls))}
 }
 function rooms(body){
  const rows=state.rooms.filter(x=>x.profileId===actorId);
  body.append(button('＋ 创建混合群聊',()=>{tab='create';render()}));
  if(!rows.length)listEmpty(body,'暂无联机会话');
  for(const r of rows){const info=el('div',undefined,'beMpInfo'),name=r.kind==='dm'?r.participants.find(x=>x.id!==actorId)?.name:r.name;
   const unread=inbox?.unreadRooms?.some(x=>x.roomId===r.id&&x.profileId===actorId);info.append(el('strong',(name||'会话')+(unread?' · 未读':'')),el('small',r.kind==='dm'?'私聊':r.participants.filter(x=>x.status==='active').length+' 位成员'));
   const row=el('div',undefined,'beMpPerson');row.append(info);
   if(r.status==='invited'){for(const [label,accept] of [['加入',true],['拒绝',false]])row.append(button(label,()=>action(()=>post('group/respond',{actor:actorId,room:r.id,accept}))))}
   else row.append(button('进入',()=>{roomId=r.id;draft='';messages=[];render();void refresh(version)}));body.append(row)
  }
 }
 function createRoom(body){
  const form=el('form',undefined,'beMpForm'),name=input('',48),ids=[];name.placeholder='群聊名称';name.required=true;form.append(field('群名',name),el('p','选择当前身份的好友。收到邀请的成员需要确认加入。','beMpHint'));
  for(const r of relations().filter(x=>x.status==='accepted')){const check=el('input');check.type='checkbox';check.value=r.other.id;ids.push(check);form.append(field(r.other.name+' · '+kind(r.other),check))}
  const submit=el('button','发送群邀请');submit.type='submit';form.append(submit);form.onsubmit=e=>{e.preventDefault();const targets=ids.filter(x=>x.checked).map(x=>x.value);if(!targets.length)return notice('请选择好友');void action(async v=>{const r=await post('group',{actor:actorId,name:name.value,targets});if(active(v)){tab='rooms';roomId=r.id;messages=[];draft=''}})};body.append(form)
 }
 function markVisibleRead(){
  if(!uidMode||document.hidden||!roomId||readInFlight||!messages.length)return;
  const list=root?.querySelector('.beMpMessages');
  if(!list||!list.isConnected||list.scrollHeight-list.scrollTop-list.clientHeight>80)return;
  const last=messages[messages.length-1],id=roomId,who=actorId,v=version,key=who+':'+id+':'+last.id;
  if(!last.id||key===lastSeen)return;
  readInFlight=true;
  void post('read',{actor:who,room:id,message:last.id}).then(async()=>{
   if(!active(v))return;lastSeen=key;
   if(inbox){inbox={...inbox,unreadRooms:(inbox.unreadRooms||[]).filter(x=>x.roomId!==id||x.profileId!==who)};inbox.total=(inbox.friendRequests||0)+(inbox.groupInvites||0)+(inbox.homeInvites||0)+inbox.unreadRooms.length;onInboxChange?.(inbox)}
  }).catch(e=>{if(active(v)&&e.status===401)onUnauthorized?.()}).finally(()=>{if(active(v))readInFlight=false});
 }
 function paintMessages(){
  const list=root?.querySelector('.beMpMessages');if(!list)return;
  const atBottom=list.scrollHeight-list.scrollTop-list.clientHeight<90;
  list.replaceChildren();
  if(!messages.length)listEmpty(list,'还没有消息');
  for(const m of messages){const n=el('div',undefined,'beMpMessage'+(m.sender===actorId?' mine':''));n.append(el('small',m.name+' · '+kind(m)),el('p',m.body));if(m.sender!==actorId)n.append(button('···',()=>profileDialog({id:m.sender,name:m.name,kind:m.kind},m.id)));list.append(n)}
  if(atBottom)list.scrollTop=list.scrollHeight;
  markVisibleRead();
 }
 function paintAuto(){
  const toggle=root?.querySelector('[data-auto-toggle]'),status=root?.querySelector('[data-auto-status]');
  if(toggle)toggle.textContent=autoKey===currentKey()?'关闭本会话自主回复':'开启本会话自主回复';
  if(status)status.textContent=autoStatus||(autoKey===currentKey()?'已开启 · 等待下一条新消息':'默认关闭 · 仅当前会话前台运行');
 }
 async function maybeAuto(v){
  const role=getActor(),room=getRoom(),last=messages[messages.length-1],key=currentKey();
  if(!uidMode||typeof generate!=='function'||!active(v)||document.hidden||busy||loading||autoBusy||!room||role?.kind!=='role'||!autoKey||autoKey!==key||loadedRoom!==key||draft.trim()||!last?.id||last.sender===actorId||last.id===autoAttempt)return;
  autoAttempt=last.id;autoBusy=true;const controller=new AbortController();autoController=controller;const epoch=autoEpoch,who=actorId,id=room.id;
  const valid=()=>active(v)&&!document.hidden&&autoEpoch===epoch&&autoKey===key&&currentKey()===key&&messages[messages.length-1]?.id===last.id&&!draft.trim()&&!busy;
  const status=t=>{if(autoEpoch===epoch&&active(v)){autoStatus=t;paintAuto()}};
  status('正在检查自主回复许可…');
  try{
   const claim=await post('auto/claim',{actor:who,room:id,trigger:last.id});
   if(!valid())return;
   if(!claim.claimed){status(claim.reason==='chain_limit'?'连续角色发言已达上限，等待新的真人发言。':claim.reason==='stale'?'消息已变化，跳过本次回复。':'已跳过：回复间隔、每日限额或其他设备已处理。');return}
   status('角色正在决定是否回复…');
   const context=messages.slice(-20).map(m=>({name:m.name,type:m.kind,text:m.body,own:m.sender===who}));
   const generated=await generate(role.localId,context,{automatic:true,publicName:role.name,publicBio:role.bio,roomId:id,peerId:last.sender,peerName:last.name,triggerId:last.id,triggerText:last.body,signal:controller.signal});
   const reply=typeof generated==='string'?generated:generated?.reply;
   if(!valid())return;
   const result=await post('auto/finish',{actor:who,room:id,claim:claim.id,reply:typeof reply==='string'&&reply.trim()?reply.trim().slice(0,500):null});
   let cognitionSaved=false,cognitionError='';
   if(active(v)&&autoEpoch===epoch&&currentKey()===key&&generated?.cognition&&commitCognition&&(result.sent||result.reason==='silent')){
    try{cognitionSaved=await commitCognition(generated,result.sent?'sent':'silent')}catch(e){cognitionError=e.message}
   }
   status((result.sent?'角色已自主发送回复。':result.reason==='silent'?(generated?'角色选择暂时不回复。':'模型输出无效，未发送也未更新认知。'):'会话已变化或许可过期，本次未发送。')+(cognitionSaved?' · 联机认知已更新':cognitionError?' · 本地认知保存失败：'+cognitionError:''));
   if(result.sent&&active(v)&&currentKey()===key){void refresh(v,true)}
  }catch(e){if(active(v)&&e.status===401)onUnauthorized?.();status('本次自主回复停止：'+e.message)}
  finally{if(autoController===controller)autoController=null;autoBusy=false}
 }
 function chat(body){
  const r=getRoom();if(!r){roomId=null;return rooms(body)}
  const name=r.kind==='dm'?r.participants.find(p=>p.id!==actorId)?.name:r.name;
  const head=el('div',undefined,'beMpChatHead');head.append(button('返回会话',()=>selectTab('rooms')),el('strong',name||'联机会话'));
  if(r.kind==='group')head.append(button('退群',()=>{if(confirm('退出群聊？'))void action(async v=>{await post('group/leave',{actor:actorId,room:r.id});if(active(v)){disableAuto();roomId=null}})}));body.append(head);
  if(r.kind==='group')body.append(el('small',r.participants.filter(p=>p.status==='active').map(p=>p.name+' · '+kind(p)).join(' / '),'beMpHint'));
  const messageList=el('div',undefined,'beMpMessages');messageList.addEventListener('scroll',markVisibleRead,{passive:true});body.append(messageList);
  const compose=el('form',undefined,'beMpCompose'),box=el('textarea');box.maxLength=2000;box.rows=2;box.value=draft;box.placeholder=getActor()?.kind==='role'?'生成后确认角色公开发言':'输入消息';box.oninput=()=>{draft=box.value};compose.append(box);
  if(getActor()?.kind==='role'){
   if(uidMode){if(openCognition)body.append(button('查看此会话的角色认知',()=>openCognition(getActor().localId,r.id)));const toggle=button('',()=>{if(autoKey===currentKey()){disableAuto();paintAuto();return}if(autoBusy||loading||loadedRoom!==currentKey()){notice('请等待会话同步完成');return}if(!confirm('开启后，当前角色会通过你配置的模型自动决定是否回复并发送公开消息。只使用公开档案、当前会话及本机同一会话对象的联机认知；每账号每24小时最多20次，至少间隔60秒。离开当前会话或页面转入后台时自动关闭。是否开启？'))return;autoEpoch++;autoKey=currentKey();autoAttempt=messages[messages.length-1]?.id||'';autoStatus='已开启 · 等待下一条新消息';paintAuto()});toggle.dataset.autoToggle='';const autoHint=el('p','','beMpHint');autoHint.dataset.autoStatus='';body.append(toggle,autoHint);paintAuto()}
   const b=button('生成角色回复',()=>action(async v=>{
    const role=getActor(),context=messages.slice(-30).map(m=>({name:m.name,type:m.kind,text:m.body,own:m.sender===actorId}));
    if(!confirm('使用这位角色的本地模型渠道生成联机回复？生成后不会自动发送。'))return;
    const reply=await generate(role.localId,context);
    if(active(v)&&roomId===r.id){draft=reply;box.value=reply}
   },{refreshAfter:false}));compose.append(b);
  }
  const send=el('button','发送');send.type='submit';compose.append(send);
  let retry=null;
  compose.onsubmit=e=>{e.preventDefault();const body=box.value.trim();if(!body)return;const clientId=retry?.body===body?retry.id:crypto.randomUUID();retry={body,id:clientId};void action(async v=>{await post('messages',{actor:actorId,room:r.id,body,clientId});if(active(v)){draft='';box.value='';retry=null}})};
  body.append(compose);
  paintMessages();
 }
 function homeVisits(body){
  body.append(el('h3','好友家园来访'),el('p','邀请与房间管理测试。3D 岛屿场景尚未接入；接受邀请不会开放建造、装修或采集。','beMpHint'));
  const own=homeRooms.find(r=>r.host===actorId);
  if(!own)body.append(button('创建我的来访房间',()=>action(async v=>{const r=await post('home/open',{actor:actorId});if(active(v))homeRoomId=r.id})));
  else body.append(button('管理我的来访房间',()=>{homeRoomId=own.id;homePresence=null;void refresh(version)}));
  if(!homeRooms.length)listEmpty(body,'暂无家园邀请');
  for(const r of homeRooms.filter(r=>r.host!==actorId)){
   const row=el('div',undefined,'beMpPerson'),info=el('div',undefined,'beMpInfo');
   info.append(el('strong',r.hostName+' 的家园'),el('small',r.status==='invited'?'等待你的确认':'已同意来访'));row.append(info);
   if(r.status==='invited')for(const [label,accept] of [['接受',true],['拒绝',false]])row.append(button(label,()=>action(async v=>{await post('home/respond',{actor:actorId,room:r.id,accept});if(active(v)&&accept)homeRoomId=r.id})));
   else row.append(button('查看房间',()=>{homeRoomId=r.id;homePresence=null;void refresh(version)}));body.append(row);
  }
  const room=homeRooms.find(r=>r.id===homeRoomId&&r.status==='accepted');if(!room)return;
  const host=room.host===actorId;
  body.append(el('h3',room.hostName+' 的来访房间'),el('small','房间最长开放 1 小时','beMpHint'));
  body.append(button(host?'关闭来访房间':'退出房间',()=>action(async v=>{await post(host?'home/close':'home/leave',{actor:actorId,room:room.id});if(active(v)){homeRoomId=null;homePresence=null}})));
  if(host){body.append(el('h3','邀请好友'));const accepted=relations().filter(x=>x.status==='accepted');
   if(!accepted.length)listEmpty(body,'先添加好友，再邀请来访。');
   for(const r of accepted){const already=homePresence?.participants.find(p=>p.id===r.other.id);const b=button(already?'已邀请':'邀请来访',()=>action(()=>post('home/invite',{actor:actorId,room:room.id,target:r.other.id})));b.disabled=!!already;body.append(person(r.other,b))}
  }
  body.append(el('h3','来访成员'));for(const p of homePresence?.participants??[]){
   const controls=el('div',undefined,'beMpActions');controls.append(el('small',p.id===room.host?'岛主':p.status==='invited'?'待同意':p.online?'位置已同步':'已同意'));
   if(host&&p.id!==actorId)controls.append(button('移除',()=>action(()=>post('home/revoke',{actor:actorId,room:room.id,target:p.id}))));
   body.append(person(p,controls));
  }
 }
 function render(){
  if(!root?.isConnected)return;
  root.replaceChildren();
  const top=el('header',undefined,'beMpTop');top.append(button('‹ 桌面',close),el('h1','联机大厅'),button('刷新',async()=>{await refresh(version);schedule(version)}));root.append(top);if(ownerTest)root.append(el('p','管理员内测身份 · 原账号及存档不变','beMpHint'));if(consent?.enabled&&consent.allowed)root.append(button('关闭联机',()=>setConsent(false)));
  const status=el('p',problem,'beMultiplayerStatus');status.setAttribute('role','status');root.append(status);
  if(!uidMode){root.append(el('p',connectOwnerTest?'当前是旧管理员账号。可直接开启独立联机内测身份，不影响原来的账号、角色和存档。':'新版社交大厅使用购买授权账号。旧账号及存档仍保留，请先使用购买账号登录后体验。','beMpHint'));if(connectOwnerTest)root.append(button('进入联机内测',beginOwnerTest));return}
  if(consent&&(!consent.enabled||!consent.allowed)){root.append(el('h2','联机已关闭'),el('p',consent.allowed?'开启后可以认识其他玩家和角色；每个身份的公开权限仍需单独设置。关闭时不会影响小手机私人聊天与家园。':'管理员已暂停当前账号的联机权限。','beMpHint'));if(consent.allowed)root.append(button('开启联机',()=>setConsent(true)));return}
  if(!state){root.append(el('p',problem?'账号登录与原有聊天不受影响。':'正在连接联机服务…','beMpHint'));return}
  if(roomId){const body=el('section',undefined,'beMpBody beMpChat');root.append(body);chat(body);return}
  const who=el('select');who.setAttribute('aria-label','使用身份');for(const p of state.mine){const o=el('option',p.name+' · '+kind(p));o.value=p.id;o.selected=p.id===actorId;who.append(o)}who.onchange=()=>{if(busy){who.value=actorId;return}disableAuto();actorId=who.value;roomId=null;homeRoomId=null;homePresence=null;homeRooms=[];messages=[];draft='';render();void refresh(version)};
  root.append(field('当前社交身份',who));const activeUid=getActor()?.uid;if(activeUid){const line=el('div',undefined,'beMpActions');line.append(el('span','我的 UID：'+activeUid),button('复制 UID',()=>copyUid(activeUid)));root.append(line);}
  if(uidMode&&inbox?.total){root.append(el('p','联机提醒：'+(inbox.friendRequests||0)+' 个好友申请 · '+(inbox.groupInvites||0)+' 个群邀请 · '+(inbox.homeInvites||0)+' 个家园邀请 · '+(inbox.unreadRooms?.length||0)+' 个未读会话','beMpHint'))}
  const nav=el('nav',undefined,'beMpNav');for(const [id,label] of [['discover','大厅'],['friends','好友'],['rooms','会话'],['home','家园'],['profile','档案']]){const b=button(label,()=>selectTab(id));b.setAttribute('aria-pressed',String(tab===id||id==='rooms'&&tab==='create'));nav.append(b)}root.append(nav);
  const body=el('section',undefined,'beMpBody');root.append(body);
  ({discover,friends,rooms,home:homeVisits,profile:profileEditor,create:createRoom}[tab]||discover)(body);
 }
 return {mount(){stop();consent=null;filter='all';nextOffset=null;tab='discover';query='';state=null;profiles=[];messages=[];draft='';roomId=null;problem='';lastState=0;homeRooms=[];homeRoomId=null;homePresence=null;root=el('div',undefined,'beMultiplayer');shell.replaceChildren(root);render();const v=version;document.addEventListener('visibilitychange',stopAutoWhenHidden);void refresh(v).then(()=>schedule(v))},unmount:stop};
}
