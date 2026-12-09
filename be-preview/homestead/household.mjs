// Island-scoped roster, invitations and local behavior selection. No inference is written to chat relationships.
export const MAX_GUESTS=3;
export const guestActions=['面对面聊天','并肩散步','一起欣赏风景','挥手','一起拍照','共同坐在沙发上','共同用餐','牵手','拥抱','一起照顾宠物','一起照顾植物'];
const cleanPoint=p=>p&&[p.x,p.z,p.feet].every(Number.isFinite)?{x:p.x,z:p.z,feet:p.feet}:null;
export function readHousehold(input,now=Date.now()){
 const members={};
 for(const [key,m] of Object.entries(input?.members??{})){
  if(!key.startsWith('card:')||Object.keys(members).length>=MAX_GUESTS||!['visit','resident'].includes(m?.kind)||m.kind==='visit'&&!(m.until>now))continue;
  members[key]={kind:m.kind,joined:Number.isFinite(m.joined)?m.joined:now,until:m.kind==='visit'?m.until:null,position:cleanPoint(m.position),bed:typeof m.bed==='string'?m.bed:null,room:typeof m.room==='string'?m.room:null,activity:typeof m.activity==='string'?m.activity.slice(0,60):null,updated:Number.isFinite(m.updated)?m.updated:now};
 }
 return {version:1,members,useSupplies:input?.useSupplies===true,history:Array.isArray(input?.history)?input.history.slice(-30):[],plans:Array.isArray(input?.plans)?input.plans.filter(p=>p?.status==='pending'&&typeof p.id==='string').slice(-20):[]};
}
export function willingness(role,kind='visit',action=''){
 const s=role?.state??{},rows=[...s.personality??[],...s.relationships??[],...s.mood??[],...s.emotion??[],...s.motivation??[]];
 const words=rows.map(r=>[r.label,r.text,r.reason].filter(Boolean).join(' ')).join(' ');
 const likes=rows.filter(r=>/好感|信任|亲近|依恋|喜欢|亲密/.test(r.label??'')).map(r=>Number(r.value)).filter(Number.isFinite);
 const positive=likes.some(v=>v>=45),negative=likes.some(v=>v< -15);
 if(negative||/拒绝来访|不愿来访|不想见面|需要独处|拒绝共同居住|不愿共同居住/.test(words))return {accept:false,reason:'当前关系或角色偏好不支持这项邀请'};
 if(kind==='resident'&&!role?.together&&!positive)return {accept:false,reason:'没有足够的关系依据支持共同居住，可先邀请来访'};
 if(/牵手|拥抱|摸头|依靠肩膀|双人舞|贴贴|脸颊相靠|靠着对方肩膀|一起趴在床上/.test(action)&&(!role?.together&&!positive||/拒绝亲密|不喜欢拥抱|不愿牵手|不愿摸头|不愿依靠|不愿跳舞/.test(words)))return {accept:false,reason:'当前没有足够意愿依据进行亲密互动'};
 return {accept:true,reason:'本地角色状态判断接受（不改变聊天关系）'};
}
export function invite(house,key,kind,role,now=Date.now()){
 const h=readHousehold(house,now),decision=willingness(role,kind);
 if(!key.startsWith('card:')||!['visit','resident'].includes(kind))throw Error('请选择角色与邀请类型');
 if(!h.members[key]&&Object.keys(h.members).length>=MAX_GUESTS)throw Error('当前最多支持三位岛上角色');
 if(decision.accept)h.members[key]={...h.members[key],kind,joined:h.members[key]?.joined??now,until:kind==='visit'?now+4*3600000:null,updated:now};
 h.history=[...h.history,{key,kind,at:now,...decision}].slice(-30);return {household:h,...decision};
}
export function leave(house,key,now=Date.now()){const h=readHousehold(house,now);delete h.members[key];return h}
export function activityChoices(ctx,role,last='',random=Math.random){
 const traits=ctx.traits??'',night=ctx.phase==='sleep',rain=ctx.raining;
 const weighted=[['睡觉',night?12:0],['休息',night?2:4],['阅读',/阅读|书|学习/.test(traits)?8:4],['学习',ctx.phase==='study'?6:2],['换装',ctx.phase==='home'?5:1],['散步',rain||night?0:6],['欣赏风景',rain||night?0:4],['避雨',rain?10:0],['照顾植物',rain||night?0:4],['与宠物互动',night?0:4],['寻找同伴',night?0:5],['用餐',ctx.phase==='meal'?10:1],['烹饪',ctx.phase==='meal'?5:1]];
 const ranked=weighted.filter(([,w])=>w>0).map(([name,w])=>({name,rank:-Math.log(Math.max(.0001,random()))/(w*(name===last?.25:1))})).sort((a,b)=>a.rank-b.rank);
 return ranked.map(x=>x.name);
}
export function completedEvent({id,action,participants,location,started,ended,result}){
 if(!id||!action||result!=='completed'||!Array.isArray(participants)||participants.length<2||new Set(participants).size!==participants.length||!cleanPoint(location)||!Number.isFinite(started)||!Number.isFinite(ended)||ended-started<500)return null;
 return {id,action,participants:[...participants],location:cleanPoint(location),started,ended,result,important:/共同用餐|拥抱|牵手|一起拍照|一起照顾/.test(action)};
}

// Only explicit prospective messages become candidate plans. Confirmation and physical execution are separate.
export function planFromChat(key,messages){
 const patterns=[['共同用餐',/一起吃饭|一起用餐|一起吃晚饭|一起吃午饭/],['并肩散步',/一起散步|一起走走/],['一起欣赏风景',/一起看风景|一起看日落|一起欣赏风景/],['一起拍照',/一起拍照|一起合照|拍张合照/],['面对面聊天',/见面聊|当面聊/]];
 const out=[];for(const [i,row] of (messages??[]).slice(-24).entries()){
  const text=typeof row.content==='string'?row.content:'';
  if(row.role!=='user'&&row.role!=='assistant'||!/明天|今晚|今天|等会|待会|一会儿|之后|下次|周末|想和你|我们去|约好|要不要/.test(text)||/不想|不会|不要一起|取消/.test(text))continue;
  const item=patterns.find(([,pattern])=>pattern.test(text));if(!item)continue;
  const source=String(row.id??row.time??i).slice(0,100);out.push({id:'chat-plan:'+key+':'+source+':'+item[0],key,action:item[0],source,excerpt:text.slice(0,100),status:'pending',created:Date.now()});
 }return out.slice(-5).reverse();
}
