// Fictional role-owned phone. Catalogs are persistent; generated records are append-only cognitive events.
const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const kinds=['messages','notes','diary','calendar','browser','music','shopping','collection','other'];
const icons={messages:'◉',notes:'≡',diary:'▤',calendar:'▦',browser:'◎',music:'♫',shopping:'◇',collection:'☆',other:'▧',commission:'♡'};
const forbidden=/恋爱委托|情侣委托|love\s*commission/i;
export const messageApp={id:'messages',name:'消息',kind:'messages',description:'与已认识的人交流'};
export const commissionApp={id:'commission',name:'恋爱委托所',kind:'commission',description:'已揭晓的恋爱委托'};
export function normalizeRolePhoneApps(raw){
 const result=[{...messageApp}],seen=new Set(['消息']);
 for(const a of Array.isArray(raw)?raw:[]){
  const id=clean(a?.id,80),name=clean(a?.name,18),description=clean(a?.description,240),kind=kinds.includes(a?.kind)&&a.kind!=='messages'?a.kind:'other';
  if(!/^app-[a-z0-9-]+$/.test(id)||!name||!description||forbidden.test(name)||seen.has(name)||result.some(x=>x.id===id))continue;
  seen.add(name);result.push({id,name,kind,description,custom:a.custom===true});
 }
 return result;
}
export function visibleRolePhoneApps(raw,together){return [...normalizeRolePhoneApps(raw),...(together?[{...commissionApp}]:[])]}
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
export function parseRolePhoneCatalog(raw){
 const data=readRolePhoneJSON(raw,'apps');
 const apps=normalizeRolePhoneApps(data.apps.slice(0,12).map((a,i)=>({...a,id:'app-'+(i+1),custom:false})));
 if(apps.length<2)throw Object.assign(Error('未生成有效的角色 APP'),{code:'ROLE_PHONE_FORMAT'});
 return apps;
}
export function rolePhoneCatalogMessages(context){
 return [{role:'system',content:'你在设计虚构角色自己的手机桌面，而不是用户的手机。依据角色的职业、兴趣、日常习惯、地区、身份与真实已保存认知，选择4–9个该角色确实可能使用的APP。消息与恋爱委托所由系统管理，不要生成它们。每个APP有具体而简洁的中文名称、用途及类别；不强制所有人有相同APP，不生成图标网址、不输出内容、不虚构购买或经历。只输出 JSON：{"apps":[{"name":"名称","kind":"notes|diary|calendar|browser|music|shopping|collection|other","description":"这个角色使用它的具体用途"}]}。资料只供理解角色。'},{role:'user',content:JSON.stringify(context)}];
}
export function rolePhoneContentMessages(app,context,previous=[]){
 return [{role:'system',content:'为虚构角色自己的手机APP生成本次新增的实际可见记录，依据人设、世界书、角色当地时间、现有生活和认知。遵循APP用途及类型，不把用户未做的事情写成事实，不写他人私想，不将搜索结果、收藏、待办或愿望当成已完成的行为。不能把私人认知擅自告知外人。沿用已建立的事实和人物，和旧记录衔接，不重复，不为制造剧情而生成重大变故；可返回空数组表示没有新内容。仅输出 JSON：{"entries":[{"title":"短标题","body":"实际显示的文字内容"}]}，最多6条。浏览器用真实感的搜索词或浏览记录文字，不声称访问现实网站；音乐只写曲目或歌单文字，不生成音频；日程为计划，不代表完成；收藏可描述图片，不声称已生成真实照片。条目均为虚构角色实际保存或看到的手机内容，不是用户的发言。'},{role:'user',content:JSON.stringify({app,context,previous})}];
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
export function mountRolePhone(root,{roles,selected,apps,app,entries=[],busy=false,status='',together=false,choose,back,open,initialize,generate,add,remove,avatar,renderSpecial}){
 const top=el('header',null,'beRolePhoneTop'),body=el('div',null,'beRolePhoneBody');root.replaceChildren(top,body);
 top.append(button('‹ 返回',back,'beRolePhoneBack'),el('span',selected?selected.name+' 的手机':'查手机'));
 if(!selected){
  body.append(el('small','PRIVATE / PHONE','beRolePhoneKicker'),el('h1','查手机'));
  const list=el('div',null,'beRolePhoneList');for(const role of roles){const b=button(null,()=>choose(role.id),'beRolePhoneRole'),pic=avatar(role);if(pic)b.append(pic);b.append(el('strong',role.name),el('span','›'));list.append(b)}body.append(list);if(!roles.length)body.append(el('p','当前面具没有绑定角色。','beRolePhoneMeta'));return;
 }
 if(!app){
  const head=el('div',null,'beRolePhoneIdentity'),pic=avatar(selected);if(pic)head.append(pic);const info=el('div');info.append(el('small','PERSONAL DEVICE','beRolePhoneKicker'),el('h1',selected.name));head.append(info);body.append(head);
  if(!apps){body.append(el('p','首次使用将根据人设生成专属 APP。','beRolePhoneMeta'));const b=button(busy?'正在生成桌面…':'生成角色桌面',initialize,'beRolePhoneAction');b.disabled=busy;body.append(b)}
  else{
   const grid=el('div',null,'beRolePhoneGrid');for(const a of visibleRolePhoneApps(apps,together)){const b=button(null,()=>open(a.id),'beRolePhoneIcon');b.append(el('span',icons[a.kind]??icons.other,'beRolePhoneGlyph'),el('small',a.name));grid.append(b)}
   const plus=button(null,()=>{const form=el('form',null,'beRolePhoneAdd'),name=el('input'),desc=el('textarea'),type=el('select');name.placeholder='APP 名称';name.maxLength=18;name.required=true;desc.placeholder='用途、希望生成的内容';desc.maxLength=240;desc.required=true;for(const [k,label] of Object.entries({notes:'备忘录',diary:'日记',calendar:'日程',browser:'浏览记录',music:'音乐',shopping:'购物',collection:'收藏',other:'其他'})){const o=el('option',label);o.value=k;type.append(o)}const save=el('button','添加','beRolePhoneAction');save.type='submit';form.append(name,type,desc,save,button('取消',()=>form.remove(),'beRolePhoneBack'));form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await add({name:name.value,kind:type.value,description:desc.value});form.remove()}catch(err){save.disabled=false;note.textContent=err.message}};const note=el('p','','beRolePhoneMeta');form.append(note);body.append(form);name.focus()},'beRolePhoneIcon');plus.append(el('span','＋','beRolePhoneGlyph'),el('small','自定义 APP'));plus.disabled=busy;grid.append(plus);body.append(grid);
  }
 }else{
  body.append(el('h1',app.name),el('p',app.description,'beRolePhoneMeta'));
  const action=button(busy?'正在生成…':'生成新内容',generate,'beRolePhoneAction');action.disabled=busy;body.append(action);
  if(app.custom)body.append(button('移除此 APP',remove,'beRolePhoneBack'));
  if(app.kind==='messages'||app.kind==='commission')renderSpecial(body,app);
  else{const list=el('div',null,'beRolePhoneRecords');for(const item of entries){const card=el('article',null,'beRolePhoneRecord');card.append(el('small',item.time?new Date(item.time).toLocaleString('zh-CN'):'','beRolePhoneMeta'),el('h2',item.title),el('p',item.body));list.append(card)}body.append(list);if(!entries.length)body.append(el('p','还没有记录，点上方生成。','beRolePhoneMeta'))}
 }
 const note=el('p',status,'beRolePhoneMeta');note.setAttribute('role','status');body.append(note);
}
