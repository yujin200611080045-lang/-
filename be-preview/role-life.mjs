// Local, deterministic wardrobe and lifestyle decisions; identity keyed, no API calls.
import {normalizeLook} from './avatar-look.mjs?v=6';
import {ecologyClimate} from './homestead/ecology.mjs';
const allowed=['base','pig','sailor'], modes=['manual','recommend','auto'];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const bounded=(s,n=180)=>typeof s==='string'?s.slice(0,n):'';
export function readLife(hub,id,look){
 const p=obj(hub?.lifeProfiles?.[id]);
 const current=normalizeLook(look,'card');
 return {mode:modes.includes(p.mode)?p.mode:'manual',owned:[...new Set(['base',current.mochiOutfit,...(Array.isArray(p.owned)?p.owned:[])])].filter(x=>allowed.includes(x)),preferences:obj(p.preferences),frequency:obj(p.frequency),history:Array.isArray(p.history)?p.history.slice(-60):[],saved:Array.isArray(p.saved)?p.saved.slice(-12):[],lastDay:bounded(p.lastDay,32),lastActivity:bounded(p.lastActivity),lastAt:Number.isFinite(p.lastAt)?p.lastAt:0,lifeState:obj(p.lifeState),activities:Array.isArray(p.activities)?p.activities.slice(-30):[],sharedExperiences:Array.isArray(p.sharedExperiences)?p.sharedExperiences.slice(-40):[]};
}
export function putLife(hub,id,profile){return {...(hub?.version===1?hub:{version:1,branches:{}}),lifeProfiles:{...obj(hub?.lifeProfiles),[id]:profile}}}
export function lifeContext(seed,now=Date.now(),state={},activity=''){
 const c=ecologyClimate(seed,now),date=new Date(now),hour=date.getHours(),day=[date.getFullYear(),date.getMonth()+1,date.getDate()].join('-');
 const temp={winter:7,spring:17,summer:27,autumn:15}[c.season]-(c.raining?3:0)+(hour>=10&&hour<17?3:-2);
 const phase=(hour<7||hour>=22)?'sleep':activity|| (hour<7||hour>=22?'sleep':hour<9?'home':hour<12?'study':hour<14?'meal':hour<17?(c.raining?'home':'outside'):hour<20?'rest':'home');
 const traits=[...state.personality??[],...state.habits??[],...state.mood??[],...state.emotion??[],...state.relationships??[],...state.memory??[]].slice(-24).map(x=>[x.label,x.text,x.reason].filter(Boolean).join(' ')).join(' ');
 return {day,hour,phase,season:c.season,raining:c.raining,temp,traits:traits.slice(0,1800)};
}
export function compatibleLook(input,available,owned){if(input?.mochiOutfit!==undefined&&!allowed.includes(input.mochiOutfit))return null;const v=normalizeLook(input,'card');if(!available.includes(v.mochiOutfit)||!owned.includes(v.mochiOutfit))return null;
 if(v.mochiOutfit==='sailor')v.mochiSailorParts={...v.mochiSailorParts,top:true,bottom:true,shoes:true};
 return v;
}
export function lookKey(l){return l.mochiOutfit+(l.mochiOutfit==='sailor'?':'+l.mochiSailorColor:'')}
function score(l,p,c){
 const outfit=l.mochiOutfit,k=lookKey(l),pref=Number(p.preferences[k])||0;
 let s=clamp(pref,-4,4)*2;
 if(c.phase==='sleep'||c.phase==='home'||c.phase==='rest')s+=outfit==='base'?4:outfit==='pig'?2:0;
 if(c.temp<15)s+=outfit==='pig'?5:outfit==='sailor'?1:0;
 if(c.temp>23)s+=outfit==='base'?4:outfit==='pig'?-5:1;
 if(c.raining)s+=outfit==='pig'?2:0;
 if(['study','meal','special'].includes(c.phase))s+=outfit==='sailor'?4:0;
 if(c.phase==='outside')s+=outfit==='pig'&&c.temp<20?3:outfit==='base'?2:0;
 if(/可爱|柔软|毛绒|舒适/.test(c.traits)&&outfit==='pig')s+=2;
 if(/简约|低调|素净/.test(c.traits)&&outfit==='base')s+=2;
 if(/水手服|正式|纪念/.test(c.traits)&&outfit==='sailor')s+=2;
 for(const [color,word] of [['pink','粉'],['black','黑'],['white','白']])if(outfit==='sailor'&&l.mochiSailorColor===color){if(c.traits.includes('喜欢'+word))s+=3;if(c.traits.includes('不喜欢'+word))s-=6}
 return s-Math.min(2,(Number(p.frequency[k])||0)*.10);
}
export function decideLook(current,p,ctx,available,{proposal}={}){
 if(p.mode==='manual')return null;
 if(p.mode==='auto'&&p.lastDay===ctx.day&&p.lastActivity===ctx.phase&&!proposal)return null;
 if(p.mode==='recommend'&&!proposal)return null;
 const old=normalizeLook(current,'card'),choices=p.owned.flatMap(outfit=>outfit==='sailor'?['white','pink','black'].map(color=>({...old,mochiOutfit:outfit,mochiSailorColor:color})):[{...old,mochiOutfit:outfit}]).map(l=>compatibleLook(l,available,p.owned)).filter(Boolean);
 if(!choices.length)return null;
 const best=choices.reduce((a,b)=>score(b,p,ctx)>score(a,p,ctx)?b:a);
 const candidate=proposal?compatibleLook(proposal,available,p.owned):best;
 const accepted=!!candidate&&(!proposal||score(candidate,p,ctx)>=score(best,p,ctx)-2);
 return {look:accepted?candidate:old,accepted,reason:accepted?`依照${({spring:'春季',summer:'夏季',autumn:'秋季',winter:'冬季'})[ctx.season]}、${ctx.raining?'雨天':'非雨天'}、约${ctx.temp}℃、${({sleep:'睡眠',home:'居家',study:'学习',meal:'用餐',outside:'户外',rest:'休息',special:'纪念场合'})[ctx.phase]??ctx.phase}及已有审美偏好选择 ${({base:'基础服',pig:'小猪卫衣',sailor:'水手服'})[candidate.mochiOutfit]}${candidate.mochiOutfit==='sailor'?'（'+({white:'白蓝',pink:'粉色',black:'黑色'})[candidate.mochiSailorColor]+'）':''}`:'当前建议不属于已拥有的兼容服装，或不符合活动与偏好',context:ctx,source:proposal?'recommend':'auto'};
}
export function recordLook(p,look,decision,now=Date.now()){
 const key=lookKey(look),accepted=decision.accepted!==false,source=decision.source??'manual';
 const history=[...p.history,{at:now,source,accepted,look:key,reason:bounded(decision.reason,350),context:decision.context?{day:decision.context.day,phase:decision.context.phase,season:decision.context.season,temp:decision.context.temp,raining:decision.context.raining}:null}].slice(-60);
 const preferences={...p.preferences};if(accepted)preferences[key]=clamp((Number(preferences[key])||0)+(source==='auto'?.10:.5),-4,4);
 const frequency={...p.frequency};if(accepted)frequency[key]=(Number(frequency[key])||0)+1;
 return {...p,history,preferences,frequency,lastAt:now,lastDay:decision.context?.day??p.lastDay,lastActivity:decision.context?.phase??p.lastActivity,owned:accepted&&source==='manual'?[...new Set([...p.owned,look.mochiOutfit])]:p.owned};
}
export function rememberCombination(p,look){const v=normalizeLook(look,'card');return {...p,saved:[...p.saved.filter(x=>lookKey(x)!==lookKey(v)),v].slice(-12)}}
export function activityPlan(ctx){return {sleep:['睡觉'],study:['阅读','学习'],meal:['用餐','共同用餐','烹饪'],home:['换装','休息'],special:['换装','休息'],rest:['休息','坐下'],outside:[]}[ctx.phase]??[]}

export function recordActivity(p,name,ctx,location,now=Date.now()){
 const prior=p.lifeState?.at??0;
 const detail={name:bounded(name,60),at:now,day:ctx.day,phase:ctx.phase,location:location?{x:Math.round(location.x*10)/10,z:Math.round(location.z*10)/10}:null,elapsedHours:prior?Math.min(72,Math.max(0,(now-prior)/3600000)):0};
 return {...p,lifeState:detail,activities:[...p.activities,detail].slice(-30)};
}
