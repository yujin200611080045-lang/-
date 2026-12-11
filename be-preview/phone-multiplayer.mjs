const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b};
const field=(label,input)=>{const l=el('label',label);l.append(input);return l};
const input=(value='',max=48)=>{const n=el('input');n.value=value;n.maxLength=max;return n};
const kind=x=>x?.kind==='role'?'AI 角色':'玩家';
export function createMultiplayer({shell,api,cards,generate,close,signOut}){
 let root,timer,version=0,busy=false,loading=false,state,actorId,tab='discover',roomId,profiles=[],messages=[],query='',draft='',problem='',lastState=0,homeRooms=[],homeRoomId=null,homePresence=null;
 const active=v=>root?.isConnected&&v===version;
 const getActor=()=>state?.mine.find(x=>x.id===actorId);
 const getRoom=()=>state?.rooms.find(x=>x.id===roomId&&x.profileId===actorId&&x.status==='active');
 const relations=()=>state?.links.filter(x=>x.a.id===actorId||x.b.id===actorId).map(x=>({...x,other:x.a.id===actorId?x.b:x.a}))||[];
 const get=(path)=>api('/social/'+path);
 const post=(path,payload)=>api('/social/'+path,{method:'POST',payload});
 function notice(text){problem=text;if(root?.isConnected){const n=root.querySelector('.beMultiplayerStatus');if(n)n.textContent=text}}
 function stop(){clearTimeout(timer);timer=undefined;version++;root=null;busy=false;loading=false;}
 function schedule(v){clearTimeout(timer);if(!active(v))return;timer=setTimeout(async()=>{if(active(v)&&!document.hidden&&!busy&&!loading&&!['profile','create'].includes(tab))await refresh(v,true);if(active(v))schedule(v)},roomId?5000:15000)}
 async function refresh(v,background=false){
  if(loading||!active(v))return;loading=true;
  try{
   if(!background||!state||Date.now()-lastState>18000){
    const next=await get('state');if(!active(v))return;state=next;lastState=Date.now();
    if(!state.mine.some(x=>x.id===actorId)){actorId=state.mine[0]?.id;roomId=null}
    if(roomId&&!getRoom()){roomId=null;draft='';messages=[]}
   }
   if(roomId){
    const id=roomId,who=actorId;
    const next=await get('messages?room='+encodeURIComponent(id)+'&actor='+encodeURIComponent(who));
    if(!active(v)||roomId!==id||actorId!==who)return;
    const changed=JSON.stringify(messages)!==JSON.stringify(next.messages);messages=next.messages;
    if(changed||!background)paintMessages();
   }else if(tab==='home'){
    const who=actorId;const next=await get('home/state?actor='+encodeURIComponent(who));if(!active(v)||actorId!==who||tab!=='home')return;homeRooms=next.rooms;
    if(homeRoomId&&!homeRooms.some(x=>x.id===homeRoomId&&x.status==='accepted')){homeRoomId=null;homePresence=null}
    if(homeRoomId){const id=homeRoomId;const p=await get('home/presence?room='+encodeURIComponent(id)+'&actor='+encodeURIComponent(who));if(!active(v)||actorId!==who||tab!=='home'||homeRoomId!==id)return;homePresence=p}
   }else if(!background&&tab==='discover'){const next=await get('search?q='+encodeURIComponent(query));if(!active(v)||tab!=='discover')return;profiles=next.profiles}
   problem='';
   if(!background||(!roomId&&['rooms','friends','home'].includes(tab)))render();
   else notice('');
  }catch(e){if(active(v)){notice(e.status===404?'联机服务尚未接入线上账号后端，请稍后再试。':e.message);if(!state)render()}}
  finally{if(active(v))loading=false}
 }
 async function action(fn,{refreshAfter=true}={}){
  if(busy)return;if(loading){notice('正在同步，请稍后再试。');return}busy=true;const v=version;notice('正在处理…');
  try{await fn(v);if(active(v)&&refreshAfter){loading=false;await refresh(v)}}
  catch(e){if(active(v))notice(e.message)}
  finally{if(active(v)){busy=false;if(!refreshAfter)render()}}
 }
 function person(x,extra){const row=el('div',undefined,'beMpPerson'),avatar=el('span',x.name?.slice(0,1)||'?', 'beMpAvatar'),info=el('div',undefined,'beMpInfo');info.append(el('strong',x.name),el('small',kind(x)+(x.bio?' · '+x.bio:'')));row.append(avatar,info);if(extra)row.append(extra);return row}
 function listEmpty(body,text){body.append(el('p',text,'beMpEmpty'))}
 function selectTab(t){if(busy)return;tab=t;roomId=null;homeRoomId=null;homePresence=null;homeRooms=[];draft='';messages=[];render();void refresh(version)}
 function profileEditor(body){
  const mine=state.mine,player=mine.find(x=>x.kind==='player');
  const cardList=[{kind:'player',id:'',name:player?.name||'玩家'},...cards().map(x=>({kind:'role',id:String(x.id),name:x.name||'未命名角色'}))];
  body.append(el('p','只有主动公开的名称与简介会进入大厅。角色设定、私聊、API Key 和认知状态不会上传。','beMpHint'));
  for(const c of cardList){
   const existing=mine.find(x=>x.kind===c.kind&&(c.kind==='player'||x.localId===c.id));
   const form=el('form',undefined,'beMpForm'),name=input(existing?.name||c.name),bio=input(existing?.bio||'',240),discover=el('input');discover.type='checkbox';discover.checked=!!existing?.discoverable;
   const submit=el('button','保存公开档案');submit.type='submit';
   form.append(el('strong',kind(c)+' · '+c.name));if(existing){const uid=el('small','公开编号：'+existing.id,'beMpHint');form.append(uid,button('复制编号',()=>navigator.clipboard.writeText(existing.id).then(()=>notice('编号已复制')).catch(()=>notice('请长按编号复制'))))}form.append(field('公开昵称',name),field('公开简介（可留空）',bio),field('允许被大厅搜索与申请好友',discover),submit);
   form.onsubmit=e=>{e.preventDefault();const payload={kind:c.kind,localId:c.id,name:name.value,bio:bio.value,discoverable:discover.checked};void action(()=>post('profile',payload))};body.append(form);
  }
 }
 function discover(body){
  const form=el('form',undefined,'beMpSearch'),search=input(query,64);search.type='search';search.placeholder='搜索昵称或公开编号';
  const submit=el('button','搜索');submit.type='submit';form.append(search,submit);form.onsubmit=e=>{e.preventDefault();query=search.value;void refresh(version)};body.append(form);
  if(!profiles.length)listEmpty(body,'还没有找到已公开的身份。其他账号需要先在大厅的「档案」中开启公开。');
  for(const p of profiles){const link=relations().find(x=>x.other.id===p.id);const b=button(link?.status==='accepted'?'聊天':link?'已申请':'加好友',()=>link?.status==='accepted'?openDm(p.id):action(()=>post('friend',{actor:actorId,target:p.id})));b.disabled=link?.status==='pending';body.append(person(p,b));}
 }
 function openDm(target){void action(async v=>{const r=await post('dm',{actor:actorId,target});if(active(v)){roomId=r.id;tab='rooms';messages=[];draft=''}})}
 function friends(body){
  const rows=relations(),pending=rows.filter(x=>x.status==='pending'),accepted=rows.filter(x=>x.status==='accepted');
  body.append(el('h3','好友申请'));
  if(!pending.length)listEmpty(body,'暂无好友申请');
  for(const r of pending){const controls=el('div',undefined,'beMpActions');if(r.requester===actorId){controls.append(el('small','等待确认'),button('撤回',()=>action(()=>post('friend/remove',{actor:actorId,target:r.other.id}))))}else for(const [label,accept] of [['同意',true],['拒绝',false]])controls.append(button(label,()=>action(()=>post('friend/respond',{actor:actorId,target:r.other.id,accept}))));body.append(person(r.other,controls))}
  body.append(el('h3','我的好友'));
  if(!accepted.length)listEmpty(body,'暂未添加好友');
  for(const r of accepted){const controls=el('div',undefined,'beMpActions');controls.append(button('聊天',()=>openDm(r.other.id)),button('解除',()=>{if(confirm('解除该身份的好友关系？'))void action(()=>post('friend/remove',{actor:actorId,target:r.other.id}))}));body.append(person(r.other,controls))}
 }
 function rooms(body){
  const rows=state.rooms.filter(x=>x.profileId===actorId);
  body.append(button('＋ 创建混合群聊',()=>{tab='create';render()}));
  if(!rows.length)listEmpty(body,'暂无联机会话');
  for(const r of rows){const info=el('div',undefined,'beMpInfo'),name=r.kind==='dm'?r.participants.find(x=>x.id!==actorId)?.name:r.name;
   info.append(el('strong',name||'会话'),el('small',r.kind==='dm'?'私聊':r.participants.filter(x=>x.status==='active').length+' 位成员'));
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
 function paintMessages(){
  const list=root?.querySelector('.beMpMessages');if(!list)return;
  const atBottom=list.scrollHeight-list.scrollTop-list.clientHeight<90;
  list.replaceChildren();
  if(!messages.length)listEmpty(list,'还没有消息');
  for(const m of messages){const n=el('div',undefined,'beMpMessage'+(m.sender===actorId?' mine':''));n.append(el('small',m.name+' · '+kind(m)),el('p',m.body));list.append(n)}
  if(atBottom)list.scrollTop=list.scrollHeight;
 }
 function chat(body){
  const r=getRoom();if(!r){roomId=null;return rooms(body)}
  const name=r.kind==='dm'?r.participants.find(p=>p.id!==actorId)?.name:r.name;
  const head=el('div',undefined,'beMpChatHead');head.append(button('返回会话',()=>selectTab('rooms')),el('strong',name||'联机会话'));
  if(r.kind==='group')head.append(button('退群',()=>{if(confirm('退出群聊？'))void action(async v=>{await post('group/leave',{actor:actorId,room:r.id});if(active(v))roomId=null})}));body.append(head);
  if(r.kind==='group')body.append(el('small',r.participants.filter(p=>p.status==='active').map(p=>p.name+' · '+kind(p)).join(' / '),'beMpHint'));
  body.append(el('div',undefined,'beMpMessages'));
  const compose=el('form',undefined,'beMpCompose'),box=el('textarea');box.maxLength=2000;box.rows=2;box.value=draft;box.placeholder=getActor()?.kind==='role'?'生成后确认角色公开发言':'输入消息';box.oninput=()=>{draft=box.value};compose.append(box);
  if(getActor()?.kind==='role'){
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
  const top=el('header',undefined,'beMpTop');top.append(button('‹ 桌面',close),el('h1','联机大厅'),button('刷新',()=>refresh(version)));root.append(top);if(signOut)root.append(button('切换联机账号',signOut));
  const status=el('p',problem,'beMultiplayerStatus');status.setAttribute('role','status');root.append(status);
  if(!state){root.append(el('p',problem?'账号登录与原有聊天不受影响。':'正在连接联机服务…','beMpHint'));return}
  if(roomId){const body=el('section',undefined,'beMpBody beMpChat');root.append(body);chat(body);return}
  const who=el('select');who.setAttribute('aria-label','使用身份');for(const p of state.mine){const o=el('option',p.name+' · '+kind(p));o.value=p.id;o.selected=p.id===actorId;who.append(o)}who.onchange=()=>{if(busy){who.value=actorId;return}actorId=who.value;roomId=null;homeRoomId=null;homePresence=null;homeRooms=[];messages=[];draft='';render();void refresh(version)};
  root.append(field('当前社交身份',who));
  const nav=el('nav',undefined,'beMpNav');for(const [id,label] of [['discover','大厅'],['friends','好友'],['rooms','会话'],['home','家园'],['profile','档案']]){const b=button(label,()=>selectTab(id));b.setAttribute('aria-pressed',String(tab===id||id==='rooms'&&tab==='create'));nav.append(b)}root.append(nav);
  const body=el('section',undefined,'beMpBody');root.append(body);
  ({discover,friends,rooms,home:homeVisits,profile:profileEditor,create:createRoom}[tab]||discover)(body);
 }
 return {mount(){stop();state=null;profiles=[];messages=[];draft='';roomId=null;problem='';lastState=0;homeRooms=[];homeRoomId=null;homePresence=null;root=el('div',undefined,'beMultiplayer');shell.replaceChildren(root);render();const v=version;void refresh(v);schedule(v)},unmount:stop};
}

 
// Staging authorization is independent of the existing phone account and cloud saves.
export function createAuthorizedMultiplayer(options,phoneAccountId){
 const {shell,close}=options,base='https://be-account-service-test.yujinai.workers.dev';
 const key='be-social-session-v1:'+encodeURIComponent(String(phoneAccountId));
 let token='',inner=null,epoch=0,active=false;
 const read=()=>{try{return localStorage.getItem(key)||''}catch{return ''}};
 const save=t=>{token=t;try{if(t)localStorage.setItem(key,t);else localStorage.removeItem(key)}catch{}};
 async function call(path,{method='GET',payload}={},session=token){
  if(!['/register','/login','/session','/logout','/health'].includes(path)&&!path.startsWith('/social/'))throw Error('联机接口未开放');
  const headers={};if(session)headers.Authorization='Bearer '+session;if(payload)headers['Content-Type']='application/json';
  let res;try{res=await fetch(base+path,{method,headers,credentials:'omit',cache:'no-store',body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(25000)})}catch{throw Error('联机服务暂时无法连接，请检查网络后重试')}
  const data=await res.json().catch(()=>null);if(!res.ok||!data){const e=Error(data?.error||'联机服务暂时不可用');e.status=res.status;throw e}return data;
 }
 function valid(v){return active&&epoch===v}
 function gate(v,initial=''){
  if(!valid(v))return;inner?.unmount();inner=null;
  const root=el('section',undefined,'beMultiplayer');const head=el('header',undefined,'beMpTop');head.append(button('‹ 桌面',close),el('h1','联机大厅'));root.append(head);
  root.append(el('p','首次使用需要购买激活码，已有联机账号可直接登录。不会替换原来的小手机账号或同步私人存档。','beMpHint'));
  const form=el('form'),u=el('input'),p=el('input'),invite=el('input');u.name='username';u.autocomplete='username';u.autocapitalize='none';u.maxLength=32;u.required=true;p.name='password';p.type='password';p.autocomplete='current-password';p.required=true;p.minLength=8;p.maxLength=128;invite.name='invite';invite.autocomplete='one-time-code';invite.autocapitalize='characters';invite.spellcheck=false;invite.maxLength=8;
  const codeField=field('购买激活码',invite),submit=el('button','登录'),toggle=button('使用激活码注册',()=>{register=!register;mode()});submit.type='submit';const status=el('p',initial,'beMultiplayerStatus');status.setAttribute('role','status');let register=false,busy=false;
  function mode(){codeField.hidden=!register;codeField.style.display=register?'':'none';invite.disabled=!register;invite.required=register;p.autocomplete=register?'new-password':'current-password';submit.textContent=register?'注册并登录':'登录';toggle.textContent=register?'已有账号，去登录':'使用激活码注册'}
  form.append(field('用户名（1–32 位）',u),field('密码（至少 8 位）',p),codeField,submit,toggle);root.append(form,status);shell.replaceChildren(root);mode();
  form.onsubmit=async e=>{e.preventDefault();if(busy||!valid(v))return;busy=true;submit.disabled=toggle.disabled=true;status.textContent='正在连接…';try{const payload={username:u.value.trim(),password:p.value};if(register)payload.invite=invite.value.trim().toUpperCase();const result=await call(register?'/register':'/login',{method:'POST',payload},'');if(!valid(v))return;if(typeof result.token!=='string'||!result.token)throw Error('未取得联机会话');save(result.token);p.value='';invite.value='';open(v)}catch(e){if(valid(v))status.textContent=e.message}finally{busy=false;submit.disabled=toggle.disabled=false}};
 }
 async function open(v){if(!valid(v))return;const api=async(path,args)=>{try{return await call(path,args)}catch(e){if(e.status===401&&valid(v)){save('');gate(++epoch,'联机登录已过期，请重新登录')}throw e}};
  inner=createMultiplayer({...options,api,signOut:async()=>{if(!valid(v)||!confirm('退出当前联机账号？原有小手机账号和存档不受影响。'))return;const t=token;save('');gate(++epoch);try{await call('/logout',{method:'POST'},t)}catch{}}});inner.mount();
 }
 return {mount(){this.unmount();active=true;const v=++epoch;token=read();if(!token){gate(v);return}const root=el('section',undefined,'beMultiplayer');root.append(button('‹ 桌面',close),el('p','正在验证联机账号…'));shell.replaceChildren(root);call('/session').then(()=>open(v)).catch(e=>{if(!valid(v))return;if(e.status===401)save('');gate(v,e.message)})},unmount(){active=false;epoch++;inner?.unmount();inner=null}};
}
