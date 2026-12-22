import {photoPoses,actionLabel} from './pair-catalog.mjs?v=5';
import {interactionIntent} from './interaction-intent.mjs?v=4';
// Island-scoped roster, invitations and local behavior selection. No inference is written to chat relationships.
export const MAX_GUESTS=3;
export const guestActions=['面对面聊天','并肩散步','一起欣赏风景','挥手','一起拍照','共同坐在沙发上','共同用餐','牵手','拥抱','一起照顾宠物','一起照顾植物',...photoPoses.filter(n=>n!=='面对面拥抱')];
const cleanPoint=p=>p&&[p.x,p.z,p.feet].every(Number.isFinite)?{x:p.x,z:p.z,feet:p.feet,yaw:Number.isFinite(p.yaw)?p.yaw:0}:null;
export function readHousehold(input,now=Date.now()){
 const members={};
 for(const [key,m] of Object.entries(input?.members??{})){
  if(!key.startsWith('card:')||Object.keys(members).length>=MAX_GUESTS||!['visit','stay','resident'].includes(m?.kind)||m.kind==='stay'&&!(m.until>now)||m.kind==='visit'&&m.until!=null&&!(m.until>now))continue;
  members[key]={kind:m.kind,joined:Number.isFinite(m.joined)?m.joined:now,until:m.kind==='stay'||m.kind==='visit'?m.until??null:null,position:cleanPoint(m.position),bed:typeof m.bed==='string'?m.bed:null,room:typeof m.room==='string'?m.room:null,activity:typeof m.activity==='string'?m.activity.slice(0,60):null,updated:Number.isFinite(m.updated)?m.updated:now};
 }
 return {version:2,members,useSupplies:input?.useSupplies===true,history:Array.isArray(input?.history)?input.history.slice(-30):[],plans:Array.isArray(input?.plans)?input.plans.filter(p=>p?.status==='pending'&&typeof p.id==='string').slice(-20):[]};
}
export const willingness=interactionIntent;
export function invite(house,key,kind,role,now=Date.now(),hours=12){
 const h=readHousehold(house,now),decision=willingness(role,kind,kind==='stay'?'留宿或暂住':'');
 if(!key.startsWith('card:')||!['visit','stay','resident'].includes(kind))throw Error('请选择角色与邀请类型');
 if(!h.members[key]&&Object.keys(h.members).length>=MAX_GUESTS)throw Error('当前最多支持三位岛上角色');
 if(decision.accept)h.members[key]={...h.members[key],kind,joined:h.members[key]?.joined??now,until:kind==='stay'?now+Math.max(1,Math.min(720,Number(hours)||12))*3600000:null,updated:now};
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
 return {id,action:actionLabel(action),participants:[...participants],location:cleanPoint(location),started,ended,result,important:/共同用餐|拥抱|牵手|一起拍照|一起照顾/.test(action)};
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

// A new homestead entry never resurrects a temporary visit. Persistent stays have an explicit deadline.
export function enteredHousehold(input,now=Date.now()){
 const household=readHousehold(input,now),departed=[];
 for(const [key,m] of Object.entries(input?.members??{})){if(m?.kind==='visit'||m?.kind==='stay'&&!(m.until>now)){departed.push({key,member:m});delete household.members[key]}}
 return {household,departed};
}
export function residenceEvent(key,primary,kind,at,position){
 const action={visit:'接受临时来访',stay:'双方同意留宿或暂住',resident:'双方同意共同居住',leave:'结束访问或居住'}[kind];
 if(!action||!cleanPoint(position)||key===primary)return null;
 return {id:'home-residence:'+primary+':'+key+':'+kind+':'+at,action,participants:[primary,key],location:cleanPoint(position),started:at,ended:at,result:'completed',important:true};
}
