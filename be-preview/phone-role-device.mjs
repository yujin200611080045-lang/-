// Fictional role-owned phone. Catalogs are persistent; generated records are append-only cognitive events.
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const forbidden=/恋爱委托|情侣委托|love\s*commission/i;
export const messageApp={id:'messages',name:'微信',kind:'messages',description:'私聊、联系人和群聊'};
export const commissionApp={id:'commission',name:'恋爱委托所',kind:'commission',description:'已揭晓的恋爱委托'};
export const groupApp={id:'app-chat-groups',name:'微信群聊',kind:'groups',description:'实际群聊中的新增消息；按群名归档，不是工作台或工作总结'};
const definitions={
 sms:['短信','短信收件箱和发送记录','offline'],phone:['电话','通话记录及联系人','phone'],browser:['浏览器','搜索与网页浏览历史','browser'],notes:['备忘录','个人笔记、清单和灵感','note'],calendar:['日历','日程与提醒','calendar'],music:['音乐','歌单与收听记录','music'],shopping:['购物','商品浏览、收藏及有依据的订单','shopping'],collection:['相册','已有照片的文字记录','album'],diary:['日记','私人日记','diary'],wallet:['钱包','账单及已发生的消费记录','wallet'],maps:['地图','地点搜索与路线','maps'],travel:['航旅纵横','机票与航班信息','outing'],reading:['阅读','读书记录与书架','reading'],mail:['邮件','收件箱和发件记录','mail'],files:['文件','文档与文件管理','individual'],other:['应用','个人软件记录','appstore']
};
const baseKinds=['phone','sms','browser','notes'];
const realApps={
 '小红书':'browser','微博':'browser','知乎':'browser','抖音':'browser','哔哩哔哩':'browser','B站':'browser','Instagram':'browser','Pinterest':'collection','YouTube':'browser','Safari':'browser','Chrome':'browser','Spotify':'music','Apple Music':'music','网易云音乐':'music','QQ音乐':'music','微信读书':'reading','Kindle':'reading','淘宝':'shopping','京东':'shopping','闲鱼':'shopping','支付宝':'wallet','高德地图':'maps','百度地图':'maps','Google Maps':'maps','携程':'travel','飞猪':'travel','Booking':'travel','Notion':'notes','Goodnotes':'notes','Gmail':'mail','Outlook':'mail','QQ邮箱':'mail','WhatsApp':'messages','Telegram':'messages','Discord':'messages','飞书':'messages','钉钉':'messages','企业微信':'messages','QQ':'messages'
};
const aliases=[
 ['groups',/工作台|工作群|工作室|工作.*采购|群聊|团队|项目协作|通讯录|联系人消息|近期.*消息/],
 ['messages',/^(微信|聊天|消息|messages|message|chat)$/i],
 ['sms',/短信|SMS|iMessage/i],['phone',/电话|通话|call log/i],['travel',/航旅|航班|机票|订票|旅行预订/],['calendar',/日程|课表|行程|日历|calendar|schedule/i],['wallet',/账单|消费|支付|钱包|银行|财务/],['notes',/备忘|笔记|便签|灵感|notes|memo/i],['diary',/日记|日志|diary|journal/i],['browser',/浏览|搜索|browser|search/i],['music',/音乐|歌单|唱片|曲库|music|playlist/i],['shopping',/购物|商城|商店|采购|shopping|store/i],['reading',/阅读|书架|读书/],['collection',/收藏|相册|琴谱|照片|collection|gallery/i],['maps',/地图|路线|导航/],['mail',/邮件|邮箱/],['files',/文件|文档/]
];
const builtin=kind=>({id:'app-'+kind,name:definitions[kind][0],kind,description:definitions[kind][1]});
const classify=(name,hint)=>{if(Object.hasOwn(realApps,name))return {kind:realApps[name],brand:name};const k=aliases.find(([,re])=>re.test(name))?.[0];if(k)return {kind:k};return {kind:Object.hasOwn(definitions,hint)&&hint!=='other'?hint:'notes'}};
export function normalizeRolePhoneApps(raw){
 const result=[{...messageApp},...baseKinds.map(builtin),{...groupApp}];
 const byName=new Map(result.map(a=>[a.name,a]));
 const byId=new Map(result.map(a=>[a.id,a]));
 function add(a,oldId,oldAliases=[]){
  let target=byName.get(a.name)||byId.get(a.id);
  if(!target){target={...a};result.push(target);byName.set(target.name,target);byId.set(target.id,target)}
  const ids=[...new Set([...(target.legacyIds??[]),oldId,...oldAliases].filter(id=>typeof id==='string'&&/^app-[a-z0-9-]+$/.test(id)&&id!==target.id))];
  if(ids.length)target.legacyIds=ids;
 }
 for(const a of Array.isArray(raw)?raw:[]){
  const id=clean(a?.id,80),name=clean(a?.name,18),description=clean(a?.description,240);
  if(!name||forbidden.test(name))continue;
  if(id==='messages'||id==='app-chat-groups'){add(id==='messages'?messageApp:groupApp,id,a.legacyIds??[]);continue}
  if(!/^app-[a-z0-9-]+$/.test(id))continue;
  if(a.custom===true){if(!description||byName.has(name))continue;add({id,name,kind:Object.hasOwn(definitions,a.kind)?a.kind:'other',description,custom:true},id,a.legacyIds??[]);continue}
  const {kind,brand}=classify(name,a.kind);
  if(kind==='groups'){add(groupApp,id,a.legacyIds??[]);continue}
  if(kind==='messages'){add(messageApp,id,a.legacyIds??[]);if(id!=='messages')add(groupApp,id,a.legacyIds??[]);continue}
  const canonical=brand?{id:'app-brand-'+Object.keys(realApps).indexOf(brand),name:brand,kind,description:definitions[kind]?.[1]??'聊天记录'}:builtin(kind);
  add(canonical,id,a.legacyIds??[]);
 }
 return result;
}
export function visibleRolePhoneApps(raw,together){return [...normalizeRolePhoneApps(raw).filter(a=>a.kind!=='groups'),...(together?[{...commissionApp}]:[])]}
export function rolePhoneRecordIds(app){return [...new Set([app?.id,...(app?.legacyIds??[])].filter(Boolean))]}
export function rolePhoneDesktopLayout(raw,together){const apps=visibleRolePhoneApps(raw,together),dockIds=['app-phone','app-sms','messages','app-browser'];return {dock:dockIds.map(id=>apps.find(a=>a.id===id)).filter(Boolean),apps:apps.filter(a=>!dockIds.includes(a.id))}}
export function rolePhoneIconKey(app){return app.kind==='messages'?'social':app.kind==='commission'?'couplespace':definitions[app.kind]?.[2]??'appstore'}
// Accept exactly one complete matching JSON object, even with prose or Markdown around it.
export function readRolePhoneJSON(raw,key){
 const fail=()=>Object.assign(Error('模型未返回唯一有效的 '+key+' JSON 对象'),{code:'ROLE_PHONE_FORMAT'});
 if(typeof raw!=='string'||raw.length>65000)throw fail();
 const input=raw.replace(/<(think|thinking|reasoning)\b[^>]*>[\s\S]*?<\/\1>/gi,'').trim();
 const matches=value=>value&&typeof value==='object'&&!Array.isArray(value)&&Array.isArray(value[key]);
 try{const value=JSON.parse(input);if(matches(value))return value}catch{}
 const candidates=[];
 // Only parse complete top-level objects, never stitch text or invent missing fields.
 let depth=0,start=-1,quoted=false,escaped=false;
 for(let i=0;i<input.length;i++){
  const c=input[i];
  if(!depth){if(c==='{'){start=i;depth=1;quoted=false;escaped=false}continue}
  if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;continue}
  if(c==='"'){quoted=true;continue}
  if(c==='{')depth++;
  else if(c==='}'&&--depth===0){try{const value=JSON.parse(input.slice(start,i+1));if(matches(value))candidates.push(value)}catch{}}
 }
 if(candidates.length!==1)throw fail();
 return candidates[0];
}
export const rolePhoneOutputRule=key=>'【最终输出协议】本轮是应用数据生成，不是角色聊天、气泡或小说续写。只输出一个合法 JSON 对象，必须包含数组字段 '+key+'。不输出思考、解释、前后缀、Markdown 或代码围栏。人设和世界书只用于理解角色，不采用其中的聊天输出格式。';
const categoryHints=[
 ['notes',/备忘|笔记|便签|notes|memo/i],['diary',/日记|日志|diary|journal/i],['calendar',/日程|课表|行程|日历|calendar|schedule/i],['browser',/浏览|搜索|browser|search/i],['music',/音乐|歌单|唱片|曲库|music|playlist/i],['shopping',/购物|商城|商店|shopping|store/i],['collection',/收藏|相册|琴谱|书架|collection|gallery/i]
];
const firstText=(row,keys,max)=>{for(const k of keys){const v=clean(row?.[k],max);if(v)return v}return ''};
export function parseRolePhoneCatalog(raw){
 const data=readRolePhoneJSON(raw,'apps');
 const rows=data.apps.slice(0,12).flatMap((a,i)=>{
  if(typeof a!=='string'&&(!a||typeof a!=='object'||Array.isArray(a)))return [];
  const name=typeof a==='string'?clean(a,18):firstText(a,['name','title','appName','app_name','label','名称','应用名称','软件名称','app','应用'],18);
  if(!name||/^(名称|应用名称|软件名称|APP名称|应用名|APP名|示例|app name)$/i.test(name)||forbidden.test(name)||/^(消息|聊天|messages|message|chat)$/i.test(name))return [];
  const hint=firstText(a,['kind','type','category','类别','分类','类型'],80);
  const kind=Object.hasOwn(definitions,hint)?hint:categoryHints.find(([,re])=>re.test(hint+' '+name))?.[0]??'other';
  const description=firstText(a,['description','purpose','usage','function','summary','desc','reason','用途','描述','功能','简介','使用用途'],240)||('查看与'+name+'相关的角色手机记录');
  return [{id:'app-'+(i+1),name,kind,description,custom:false}];
 });
 const apps=normalizeRolePhoneApps(rows);
 if(!rows.length){
  const fields=[...new Set(data.apps.slice(0,5).flatMap(a=>a&&typeof a==='object'&&!Array.isArray(a)?Object.keys(a):[]))].slice(0,12).join('、');
  throw Object.assign(Error('模型返回 '+data.apps.length+' 项，但没有可用的 APP 名称'+(fields?'（字段：'+fields+'）':'')),{code:'ROLE_PHONE_FORMAT'});
 }
 return apps.map(({legacyIds,...app})=>app);
}
export function mergeRolePhoneCatalog(existing,generated){return normalizeRolePhoneApps([...(existing??[]),...(generated??[])])}
export function rolePhoneCatalogMessages(context){
 return [{role:'system',content:'为虚构角色选择真正的手机应用软件，而不是将职业、兴趣或生活事项变成独立功能入口。电话、短信、微信、浏览器、备忘录是系统基础应用，不需要生成。根据人设、地区、职业和习惯，另外选择适合该角色的真实应用，例如日历、音乐、相册、钱包、地图、邮件、阅读、文件，或真实软件名称如 Spotify、Pinterest、携程、小红书、Notion。不要生成工作台、工作与采购、账单与消费、近期通讯录消息、练琴日程、角色专属功能入口；工作沟通属于微信或其他真实聊天软件的群聊，工作笔记属于备忘录或文件，消费记录属于钱包，行程属于日历或真实出行软件。APP 名称应简短、可识别，不能包含角色姓名或职业任务。恋爱委托所由系统按关系状态管理。仅返回 JSON，例如 {"apps":[{"name":"音乐","kind":"music"},{"name":"日历","kind":"calendar"}]}。以上为格式示例，不是固定目录。不得编造已发生的生活事件。'},{role:'user',content:JSON.stringify(context)}];
}
export function rolePhoneContentMessages(app,context,previous=[]){
 return [{role:'system',content:(app.kind==='groups'?'这是微信内部的群聊，不是独立 APP。根据人设和已知人际网络生成自然的新群聊消息，只有合适的工作、同学、朋友群才出现。每条 title 是稳定的群名，body 是多人实际发送的新消息，每行写“发言人：消息”，不要替面具用户发言，不捏造已确认的人际关系，不重复旧消息。':app.kind==='sms'?'只生成手机短信，包括合理的通知或私人短信，不复制微信对话，不代替面具用户发消息。':app.kind==='phone'?'仅生成有已知生活依据的虚构通话记录（联系人、来电/去电/未接、时间），不要生成通话内容或冒充真实通话。':'')+'为虚构角色自己的手机APP生成本次新增的实际可见记录，依据人设、世界书、角色当地时间、现有生活和认知。遵循APP用途及类型，不把用户未做的事情写成事实，不写他人私想，不将搜索结果、收藏、待办或愿望当成已完成的行为。不能把私人认知擅自告知外人。沿用已建立的事实和人物，和旧记录衔接，不重复，不为制造剧情而生成重大变故；可返回空数组表示没有新内容。仅输出 JSON：{"entries":[{"title":"短标题","body":"实际显示的文字内容"}]}，最多6条。浏览器用真实感的搜索词或浏览记录文字，不声称访问现实网站；音乐只写曲目或歌单文字，不生成音频；日程为计划，不代表完成；收藏可描述图片，不声称已生成真实照片。条目均为虚构角色实际保存或看到的手机内容，不是用户的发言。'},{role:'user',content:JSON.stringify({app,context,previous})}];
}
export function parseRolePhoneContent(raw,previous=[]){
 const data=readRolePhoneJSON(raw,'entries');
 const seen=new Set(previous.map(a=>a.title+'\n'+a.body)),entries=[];
 for(const item of data.entries.slice(0,6)){
  const title=clean(item?.title,100),body=clean(item?.body,1800),key=title+'\n'+body;
  if(!title||!body||seen.has(key))continue;seen.add(key);entries.push({title,body});
 }if(data.entries.length&&!entries.length&&!data.entries.some(e=>typeof e?.title==='string'&&typeof e?.body==='string'&&seen.has(clean(e.title,100)+'\n'+clean(e.body,1800))))throw Object.assign(Error('APP 记录缺少有效标题或正文'),{code:'ROLE_PHONE_FORMAT'});return entries;
}
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const button=(text,fn,cls)=>{const n=el('button',text,cls);n.type='button';n.onclick=fn;return n};
export function mountRolePhone(root,{roles,selected,apps,app,entries=[],busy=false,status='',together=false,catalogPending=false,diagnostics='',desktopStyle='paper',desktop,choose,back,open,initialize,generate,add,remove,avatar,renderSpecial}){
 const top=el('header',null,'beRolePhoneTop'),body=el('div',null,'beRolePhoneBody');root.replaceChildren(top,body);
 top.append(button('‹ 返回',back,'beRolePhoneBack'),el('span',selected?selected.name+' 的手机':'查手机'));
 if(!selected){
  body.append(el('small','PRIVATE / PHONE','beRolePhoneKicker'),el('h1','查手机'));
  const list=el('div',null,'beRolePhoneList');for(const role of roles){const b=button(null,()=>choose(role.id),'beRolePhoneRole'),pic=avatar(role);if(pic)b.append(pic);b.append(el('strong',role.name),el('span','›'));list.append(b)}body.append(list);if(!roles.length)body.append(el('p','当前面具没有绑定角色。','beRolePhoneMeta'));return;
 }
 if(!app){
  root.classList.add('beDesktop','beRolePhoneHome');root.dataset.iconStyle=desktopStyle;
  top.replaceChildren(button('‹',back,'beRolePhoneHomeBack'),el('span',selected.name+' 的手机','beRolePhoneHomeLabel'));
  const addApp=()=>{
   const dialog=el('dialog',null,'beRolePhoneAddDialog'),form=el('form',null,'beRolePhoneAdd'),name=el('input'),desc=el('textarea'),type=el('select');
   name.placeholder='APP 名称';name.maxLength=18;name.required=true;desc.placeholder='用途、希望生成的内容';desc.maxLength=240;desc.required=true;
   for(const [k,v] of Object.entries(definitions)){const o=el('option',v[0]);o.value=k;type.append(o)}
   const save=el('button','添加','beRolePhoneAction');save.type='submit';const note=el('p','','beRolePhoneMeta');
   form.append(name,type,desc,save,button('取消',()=>dialog.close(),'beRolePhoneBack'),note);dialog.append(form);root.append(dialog);dialog.onclose=()=>dialog.remove();
   form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await add({name:name.value,kind:type.value,description:desc.value});if(dialog.isConnected)dialog.close()}catch(err){save.disabled=false;note.textContent=err.message}};dialog.showModal();
  };
  const plus=button('＋',addApp,'beRolePhoneHomeBack');plus.setAttribute('aria-label','添加自定义 APP');plus.disabled=busy;top.append(plus);
  body.className='beDesktopPages beRolePhoneHomePages';
  const {apps:tiles,dock}=rolePhoneDesktopLayout(apps,together);
  const tile=(a,inDock=false)=>{const b=button(null,()=>open(a.id),'beApp');b.setAttribute('aria-label',a.name);if(!inDock)b.dataset.desktopItem=a.id;const glyph=el('span',null,'beTile bePaper');glyph.innerHTML=desktop?.tablerSvg(rolePhoneIconKey(a),desktopStyle)??'';b.append(glyph);if(!inDock)b.append(el('span',a.name,'beAppName'));return b};
  const pageSize=16;
  for(let i=0;i<Math.max(1,Math.ceil(tiles.length/pageSize));i++){const page=el('section',null,'beDesktopPage'),grid=el('div',null,'beApps');page.setAttribute('aria-label','桌面第 '+(i+1)+' 页');for(const a of tiles.slice(i*pageSize,(i+1)*pageSize))grid.append(tile(a));page.append(grid);body.append(page)}
  const nav=el('nav',null,'beDock');nav.setAttribute('aria-label','常用 APP');for(const a of dock)nav.append(tile(a,true));root.append(nav);
  if(catalogPending){const init=button(busy?'正在生成 APP…':'生成专属 APP',initialize,'beRolePhoneAction');init.disabled=busy;top.after(init)}
  const update=()=>{if(!root.isConnected)return;const page=body.firstElementChild;if(!page)return;const width=Math.max(1,page.clientWidth-30),height=Math.max(1,page.clientHeight);const m=desktop?.desktopGridMetrics(width,height,tiles.map(a=>a.id));if(m){root.style.setProperty('--be-grid-cell',m.cell+'px');root.style.setProperty('--be-grid-gap',m.gap+'px')}};
  update();if(typeof requestAnimationFrame==='function')requestAnimationFrame(update);
  if(status.startsWith('生成未完成')){const note=el('p',status,'beRolePhoneHomeStatus beRolePhoneMeta');root.insertBefore(note,nav);if(diagnostics){const detail=el('details',null,'beRolePhoneHomeStatus');detail.append(el('summary','查看模型返回'),el('pre',diagnostics));root.insertBefore(detail,nav)}}
  return;
 }else{
  body.append(el('h1',app.name),el('p',app.description,'beRolePhoneMeta'));
  const action=button(busy?'正在生成…':app.kind==='messages'?'生成新消息':'生成新内容',generate,'beRolePhoneAction');action.disabled=busy;body.append(action);
  if(app.custom)body.append(button('移除此 APP',remove,'beRolePhoneBack'));
  if(app.kind==='messages'||app.kind==='commission')renderSpecial(body,app);
  else{const list=el('div',null,'beRolePhoneRecords');for(const item of entries){const card=el('article',null,'beRolePhoneRecord');card.append(el('small',item.time?new Date(item.time).toLocaleString('zh-CN'):'','beRolePhoneMeta'),el('h2',item.title),el('p',item.body));list.append(card)}body.append(list);if(!entries.length)body.append(el('p','还没有记录，点上方生成。','beRolePhoneMeta'))}
 }
 const note=el('p',status,'beRolePhoneMeta');note.setAttribute('role','status');body.append(note);
 if(diagnostics&&status.startsWith('生成未完成')){const detail=el('details',null,'beRolePhoneMeta');detail.append(el('summary','查看本次模型返回原文'),el('pre',diagnostics));detail.lastChild.style.whiteSpace='pre-wrap';detail.lastChild.style.overflowWrap='anywhere';body.append(detail)}
}
