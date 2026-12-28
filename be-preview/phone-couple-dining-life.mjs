// Scoped shared dining life. All writes are immutable and validate actual authors and evidence.
const trim=(x,n=1000)=>typeof x==='string'?x.trim().slice(0,n):'';
const idOK=x=>typeof x==='string'&&/^[A-Za-z0-9_:.|@-]{1,180}$/.test(x);
const timeOK=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const actors=['user','assistant'],groups=['recipes','tastes','fridge','favorites'];
export const diningRoutes=Object.freeze({recipes:'两个人的食谱',tastes:'口味备忘录',fridge:'冰箱留言','food-favorites':'美食收藏夹',kitchen:'共同厨房'});
export const diningCollection=route=>route==='food-favorites'?'favorites':route;
export function diningLife(s){
 const raw=s?.diningLife||{},out={};
 for(const k of groups)out[k]=(Array.isArray(raw[k])?raw[k]:[]).filter(x=>idOK(x?.id)&&actors.includes(x.actor)&&timeOK(x.time)&&typeof x.title==='string'&&typeof x.content==='string');
 out.cooks=(Array.isArray(raw.cooks)?raw.cooks:[]).filter(x=>idOK(x?.id)&&Array.isArray(x.steps)&&x.steps.length===3&&timeOK(x.time));
 out.homeMeals=(Array.isArray(raw.homeMeals)?raw.homeMeals:[]).filter(x=>idOK(x?.id)&&actors.includes(x.actor)&&timeOK(x.time));
 return out;
}
const kinds={recipes:['想做','做过','失败'],tastes:['喜欢','不喜欢','不确定'],fridge:['便签'],favorites:['想尝试','已尝试']};
export function normalizeDiningAction(a){
 if(a?.type==='cook-step'&&idOK(a.id)&&Number.isInteger(a.step)&&a.step>=0&&a.step<3)return {type:a.type,id:a.id,step:a.step,content:trim(a.content,300)};
 if(a?.type==='dining-remove'&&groups.includes(a.collection)&&idOK(a.id))return {type:a.type,collection:a.collection,id:a.id};
 if(a?.type!=='dining-record'||!groups.includes(a.collection))return null;
 const collection=a.collection,title=trim(a.title,100),content=trim(a.content,1800),kind=kinds[collection].includes(a.kind)?a.kind:kinds[collection][0];
 if(!title||!content)return null;
 return {type:a.type,collection,title,content,kind,...(idOK(a.id)?{id:a.id}:{}),...(collection==='tastes'?{subject:a.subject==='partner'?'partner':'self',basis:trim(a.basis,300)}:{}),...(collection==='fridge'&&idOK(a.parentId)?{parentId:a.parentId}:{}),...(collection==='recipes'?{ingredients:trim(a.ingredients,400),method:trim(a.method,1200)}:{})};
}
export function applyDining(s,action,{actor,id,time}){
 if(s?.status!=='active'||!actors.includes(actor)||!idOK(id)||!timeOK(time))return null;
 const a=normalizeDiningAction(action),life=diningLife(s);if(!a)return null;
 if(a.type==='cook-step'){
  const cook=life.cooks.find(x=>x.id===a.id),step=cook?.steps[a.step];
  if(!cook||cook.status!=='active'||!step||step.actor!==actor||step.doneAt||cook.steps.slice(0,a.step).some(x=>!x.doneAt))return null;
  const steps=cook.steps.map((x,i)=>i===a.step?{...x,doneAt:time,note:a.content}:x),done=steps.every(x=>x.doneAt);
  const next={...cook,steps,status:done?'completed':'active',...(done?{completedAt:time}:{})};
  return {...s,diningLife:{...life,cooks:life.cooks.map(x=>x.id===cook.id?next:x)}};
 }
 const rows=life[a.collection],old=a.id?rows.find(x=>x.id===a.id):null;
 if(a.id&&(!old||old.actor!==actor))return null;
 if(a.type==='dining-remove'){
  if(!old)return null;
  return {...s,diningLife:{...life,[a.collection]:rows.filter(x=>x.id!==old.id)}};
 }
 if(a.collection==='tastes'&&a.subject==='partner'&&!a.basis)return null;
 if(a.parentId&&(!rows.some(x=>x.id===a.parentId)||a.parentId===a.id))return null;
 if(old&&(old.parentId||'')!==(a.parentId||''))return null;
 const {type,collection,...data}=a,row={...data,id:old?.id||id,actor,time:old?.time||time,updatedAt:time};
 if(!old&&rows.some(x=>x.id===id))return null;
 if(rows.some(x=>x.id!==old?.id&&x.actor===actor&&x.title===row.title&&x.content===row.content&&x.kind===row.kind&&(x.subject||'')===(row.subject||'')&&(x.parentId||'')===(row.parentId||'')))return null;
 return {...s,diningLife:{...life,[collection]:old?rows.map(x=>x.id===old.id?row:x):[...rows,row]}};
}
export const cookSteps=Object.freeze(['处理食材','烹饪','装盘']);
export function startCook(s,{id,time,title,ingredients,method='',partner=false,recipeId=''}){
 if(s?.status!=='active'||!idOK(id)||!timeOK(time)||!trim(title,100)||!trim(ingredients,400))return null;
 const life=diningLife(s);if(life.cooks.some(x=>x.status==='active'||x.id===id))return null;
 const row={id,time,title:trim(title,100),ingredients:trim(ingredients,400),method:trim(method,1200),recipeId:idOK(recipeId)?recipeId:'',status:'active',steps:cookSteps.map((label,i)=>({label,actor:partner&&i===1?'assistant':'user',doneAt:null,note:''}))};
 return {...s,diningLife:{...life,cooks:[...life.cooks,row]}};
}
export function changeCook(s,id,mode,time){
 if(s?.status!=='active'||!timeOK(time)||!['solo','cancel'].includes(mode))return null;
 const life=diningLife(s),row=life.cooks.find(x=>x.id===id&&x.status==='active');if(!row)return null;
 const next=mode==='cancel'?{...row,status:'cancelled',cancelledAt:time}:{...row,steps:row.steps.map(x=>x.doneAt?x:{...x,actor:'user'})};
 return {...s,diningLife:{...life,cooks:life.cooks.map(x=>x.id===id?next:x)}};
}
export function recordHomeMeal(s,{id,time,actor}){
 if(s?.status!=='active'||!idOK(id)||!timeOK(time)||!actors.includes(actor))return null;
 const life=diningLife(s);if(life.homeMeals.some(x=>x.id===id))return null;
 return {...s,diningLife:{...life,homeMeals:[...life.homeMeals,{id,time,actor}]}};
}
export function diningMemory(s){
 if(s?.status!=='active')return [];
 const l=diningLife(s),result=[];
 for(const k of groups)for(const n of l[k]){
  const who=n.actor==='assistant'?'本人':'对方',target=n.subject==='partner'?'对另一方的观察':'自己的表述';
  result.push({id:'couple-dining:'+k+':'+n.id,text:who+'在'+diningRoutes[k==='favorites'?'food-favorites':k]+'记录：'+n.title+'；'+n.content+(k==='tastes'?'；'+n.kind+'；'+target+(n.basis?'；依据：'+n.basis:''):'')+(k==='recipes'?'；状态：'+n.kind:'')+(k==='favorites'?'；状态：'+n.kind:''),basis:k==='tastes'?'带来源的主观口味记录，可能被新证据纠正；不把一次分享当长期偏好': '实际保存的共享记录；想做、想尝试或便签不证明事件已经发生',kind:'subjective',time:n.updatedAt||n.time});
 }
 for(const c of l.cooks.filter(x=>x.status==='completed'))result.push({id:'couple-cook:'+c.id,text:'在情侣空间完成烹饪玩法：'+c.title+'；'+c.steps.map(x=>x.label+'：'+(x.actor==='assistant'?'本人':'对方')).join('；'),basis:'虚拟厨房已完成的实际操作，不等同于现实饮食或家园烹饪',kind:'subjective',time:c.completedAt});
 for(const n of l.homeMeals)result.push({id:'couple-home-meal:'+n.id,text:(n.actor==='assistant'?'本人':'对方')+'在家园炉灶制作了一份家常料理',basis:'家园实际保存的烹饪操作；不是现实进食证据',kind:'subjective',time:n.time});
 return result;
}
export function diningContext(s){
 const l=diningLife(s),compact=x=>({id:x.id,actor:x.actor,title:x.title,content:x.content.slice(0,350),kind:x.kind,subject:x.subject,basis:x.basis,parentId:x.parentId,ingredients:x.ingredients,method:x.method?.slice(0,350),time:x.updatedAt||x.time});
 return Object.fromEntries([...groups.map(k=>[k,l[k].slice(-6).map(compact)]),['activeCook',l.cooks.find(x=>x.status==='active')||null],['recentCooks',l.cooks.filter(x=>x.status==='completed').slice(-3).map(x=>({title:x.title,completedAt:x.completedAt,steps:x.steps}))],['homeMeals',l.homeMeals.slice(-3)]]);
}
export const diningGuide='餐厅另有食谱、口味备忘录、冰箱留言、美食收藏与共同厨房。可自主用 dining-record（collection 为 recipes/tastes/fridge/favorites，title、content 必填，kind：recipes=想做/做过/失败，tastes=喜欢/不喜欢/不确定，fridge=便签，favorites=想尝试/已尝试；食谱可附 ingredients 和 method；口味附 subject=self/partner、basis，partner 必须依据对方明确表达，不猜测；冰箱回复附 parentId；编辑自己的记录附实际 id），或 dining-remove（collection,id，仅本人记录）。实际参与当前虚拟烹饪时可用 cook-step（id 为当前 activeCook.id，step 为从0开始的待完成步骤索引，content 为简短动作或感受），只能完成分给自己的当前步骤，不跳过前序，不替对方完成。可不操作，不为填表而记录，不把计划当完成，也不把虚拟烹饪当现实经历。';
