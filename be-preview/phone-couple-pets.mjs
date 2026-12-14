const hour=3600000;
const stages=['幼崽','少年','成年'];
const allowedPhoto=value=>typeof value==='string'&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(value);
export const jobs=[
 {id:'scout',label:'栖息地巡查',hours:1,coins:8},
 {id:'photo',label:'自然图鉴拍摄',hours:3,coins:20},
 {id:'search',label:'寻找自然标本',hours:6,coins:35}
];
export const pets=s=>Array.isArray(s?.pets)?s.pets:[];
export function stage(p){
 const rounds=Math.min(p.feeds.user.count,p.feeds.assistant.count);
 return rounds>=6?2:rounds>=2?1:0;
}
export function portraitPrompt(p,age){
 const identity=JSON.stringify({species:p.species,features:p.features});
 return '写实动物摄影，一只'+stages[age]+'阶段的宠物，物种与辨识特征以这组资料为准 '+identity+'。呈现符合该物种的解剖和该阶段的自然比例，置于适合它的栖息环境中，呈现真实皮毛、鳞片、羽毛或皮肤。自然光，画面只出现这一只动物，脸部或最有辨识度的部位清楚可见，无文字。'+(age>0?'参考照片中的动物是同一个个体。保留脸部结构和辨识点、眼色、花纹位置与朝向、独特缺口及左右不对称特征。只改变符合生长阶段的体型、年龄比例和发育成熟度。':'');
}
export function adopt(s,input,photo,id,now){
 const name=input.name.trim().slice(0,24),species=input.species.trim().slice(0,60),features=input.features.trim().slice(0,240);
 if(s?.status!=='active'||!name||!species||!features||!id||!allowedPhoto(photo)||pets(s).some(p=>p.id===id))return null;
 const pet={id,name,species,features,photos:{0:photo},adoptedAt:now,coins:0,feeds:{user:{count:0,at:0},assistant:{count:0,at:0}},log:[]};
 return {...s,pets:[...pets(s),pet]};
}
// Only models actually bundled with the app are offered. Keep appearance
// immutable for this individual; growth never needs an image or video request.
export const localPetModels=Object.freeze({
 shiba:Object.freeze({kind:'dog',breed:'shiba',name:'柴犬',features:'柴犬，资源原始毛色'}),
 husky:Object.freeze({kind:'dog',breed:'husky',name:'哈士奇',features:'哈士奇，资源原始毛色'}),
 corgi:Object.freeze({kind:'dog',breed:'corgi',name:'柯基',features:'柯基，资源原始毛色'}),
 pug:Object.freeze({kind:'dog',breed:'pug',name:'巴哥犬',features:'巴哥犬，资源原始毛色'}),
 cat:Object.freeze({kind:'cat',breed:'quaternius',name:'短毛猫',features:'短毛猫，资源原始毛色'}),
});
export function localPetModel(p){
 return p?.model&&Object.hasOwn(localPetModels,p.model)?localPetModels[p.model]:null;
}
export function adoptLocal(s,input,id,now){
 const name=typeof input?.name==='string'?input.name.trim().slice(0,24):'';
 const model=localPetModel(input);
 if(s?.status!=='active'||!name||!model||!id||pets(s).some(p=>p.id===id))return null;
 const pet={id,name,species:model.name,features:model.features,model:input.model,photos:{},adoptedAt:now,coins:0,feeds:{user:{count:0,at:0},assistant:{count:0,at:0}},log:[]};
 return {...s,pets:[...pets(s),pet]};
}
export function localModelRow(p,age=stage(p)){
 const model=localPetModel(p);
 if(!model)return null;
 return {id:p.id,kind:model.kind,appearance:{breed:model.breed,coat:0},birth:0,growthScale:[.65,.82,1][age]??.65};
}
export function nextFeed(p,actor){
 const food=p.feeds[actor];
 return food.at?food.at+8*hour:0;
}
function update(s,id,change){
 if(s?.status!=='active')return null;
 const pet=pets(s).find(p=>p.id===id),next=pet&&change(pet);
 return next?{...s,pets:pets(s).map(p=>p.id===id?next:p)}:null;
}
function line(p,entry){return [...p.log,entry].slice(-24)}
export function feed(s,id,actor,now){
 if(!['user','assistant'].includes(actor))return null;
 return update(s,id,p=>{
  if(stage(p)===2||now<nextFeed(p,actor)||p.feeds[actor].count>p.feeds[actor==='user'?'assistant':'user'].count)return null;
  const feeds={...p.feeds,[actor]:{count:p.feeds[actor].count+1,at:now}};
  return {...p,feeds,log:line(p,{at:now,actor,kind:'feed'})};
 });
}
export function savePortrait(s,id,age,photo){
 if(![1,2].includes(age)||!allowedPhoto(photo))return null;
 return update(s,id,p=>stage(p)<age||p.photos[age]?null:{...p,photos:{...p.photos,[age]:photo}});
}
export function startJob(s,id,jobId,now){
 const job=jobs.find(x=>x.id===jobId);
 if(!job)return null;
 return update(s,id,p=>stage(p)!==2||p.job?null:{...p,job:{id:job.id,label:job.label,coins:job.coins,endsAt:now+job.hours*hour}});
}
export function finishJob(s,id,now){
 return update(s,id,p=>{
  if(!p.job||now<p.job.endsAt)return null;
  const {label,coins}=p.job;
  return {...p,job:null,coins:p.coins+coins,log:line(p,{at:now,kind:'job',label,coins})};
 });
}
export function careContext(s,now=Date.now()){
 return pets(s).map(p=>({id:p.id,name:p.name,species:p.species,stage:stages[stage(p)],canRoleFeed:stage(p)<2&&p.feeds.assistant.count<=p.feeds.user.count&&now>=nextFeed(p,'assistant'),lastRoleFeed:p.feeds.assistant.at||null,lastUserFeed:p.feeds.user.at||null}));
}
export function petMemory(s){
 return pets(s).flatMap(p=>[
  {id:'pet:'+p.id,text:'双方领养了'+p.species+'「'+p.name+'」，辨识特征为'+p.features+'，目前是'+stages[stage(p)]+'。',time:new Date(p.adoptedAt).toISOString(),kind:'subjective',basis:'情侣空间宠物档案'},
  ...p.log.slice(-4).map(e=>({id:'pet:'+p.id+':'+e.at+':'+(e.actor||e.kind),text:e.kind==='feed'?(e.actor==='user'?'对方':'本人')+'喂养了'+p.name:p.name+'完成'+e.label+'，获得'+e.coins+'金币。',time:new Date(e.at).toISOString(),kind:'subjective',basis:'情侣空间宠物照料记录'}))
 ]);
}

