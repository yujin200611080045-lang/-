// One record per active couple. Physical furniture stores no copy of private records.
export const furnitureLinks=Object.freeze({
 sofa:[['共同片单','films']],armchair:[['共同片单','films']],
 'coffee-table':[['共同片单','films']],plant:[['一起养花','plant']],monstera:[['一起养花','plant']],
 'retro-fridge':[['冰箱留言','fridge'],['美食收藏','food-favorites']],
 'kitchen-cabinet':[['食谱','recipes']],stove:[['食谱','recipes'],['共同厨房','kitchen']],
 'bread-oven':[['食谱','recipes']],'dining-table':[['口味备忘录','tastes'],['美食收藏','food-favorites']]
});
export function sharedLife(s){
 const data=s?.sharedLife;
 const films=Array.isArray(data?.films)?data.films.filter(f=>f?.id&&typeof f.title==='string'):[];
 const plant=data?.plant||{};
 return {films,plant:{...plant,count:Math.max(0,Number(plant.count)||0),visits:Array.isArray(plant.visits)?plant.visits.slice(-10):[]}};
}
export function changeSharedLife(s,a,{actor,id,time,day}){
 if(s?.status!=='active'||!['assistant','user'].includes(actor)||!id||!Number.isFinite(Date.parse(time)))return null;
 let {films,plant}=sharedLife(s);
 if(a.type==='film-add'){
  const title=String(a.title||'').trim().slice(0,80);
  if(!title||films.some(f=>f.id===id||f.title.toLowerCase()===title.toLowerCase()))return null;
  films=[...films,{id,actor,time,title,note:String(a.note||'').trim().slice(0,240)}];
 }else if(a.type==='plant-water'){
  if(!/^\d{4}-\d\d-\d\d$/.test(day)||plant[actor]>=day)return null;
  plant={...plant,[actor]:day,count:plant.count+1,visits:[...plant.visits,{actor,time,day}].slice(-10)};
 }else if(actor==='user'&&films.some(f=>f.id===a.id)){
  if(a.type==='film-seen')films=films.map(f=>f.id===a.id?{...f,seenAt:f.seenAt?null:time}:f);
  else if(a.type==='film-remove')films=films.filter(f=>f.id!==a.id);
  else return null;
 }else return null;
 return {...s,sharedLife:{...s.sharedLife,films,plant}};
}
export function sharedContext(s){
 const {plant,films}=sharedLife(s);
 return {watchlist:films.slice(-8).map(({title,note,actor,seenAt})=>({title,note,actor,seenAt})),flower:{count:plant.count,lastWateredByMe:plant.assistant,lastWateredByPartner:plant.user}};
}
export function sharedMemories(s){
 const {plant,films}=sharedLife(s);
 const who=actor=>actor==='assistant'?'我':'对方';
 return [...films.map(f=>({id:'shared-film:'+f.id,time:f.seenAt||f.time,kind:'subjective',text:who(f.actor)+'加入片单的《'+f.title+'》'+(f.note?'，留言：'+f.note:'')+(f.seenAt?'，已标记看过':'，待看'),basis:'共同片单'})),
 ...plant.visits.slice(-2).map(v=>({id:'shared-plant:'+v.day+v.actor,kind:'subjective',time:v.time,text:who(v.actor)+'在'+v.day+'给共同养的花浇了水',basis:'共同盆栽的照料记录'}))];
}
