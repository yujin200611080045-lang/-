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
 return '写实动物摄影，一只'+stages[age]+'阶段的宠物，物种与辨识特征以这组资料为准 '+identity+'。呈现符合该物种的解剖和该阶段的自然比例，置于适合它的栖息环境中，呈现真实皮毛、鳞片、羽毛或皮肤。自然光，第一人称平视镜头就是照料者的眼睛，宠物正脸正对镜头，双眼或最有辨识度的部位清楚可见，拒绝侧脸、背影、斜侧角度和高位俯拍；全身及周围活动空间可见，画面只出现这一只动物，无文字。'+(age>0?'参考照片中的动物是同一个个体。保留脸部结构和辨识点、眼色、花纹位置与朝向、独特缺口及左右不对称特征。只改变符合生长阶段的体型、年龄比例和发育成熟度。':'');
}
// Home presets are deliberately a stable photographic set, separate from
// identity portraits and previously generated clips.
export const petHomePresets=Object.freeze({
 window:Object.freeze({label:'木质窗边',detail:'浅木地板 · 亚麻软垫',prompt:'日系清爽木质室内，浅橡木地板、左侧一扇宽窗和白色薄纱帘，暖米色亚麻宠物软垫和浅色水碗、小食盆分别在宠物两侧近处，旁边一个简单布玩具。柔和的自然日光。'}),
 cream:Object.freeze({label:'奶油客厅',detail:'米白沙发 · 绒面地毯',prompt:'奶油色极简客厅，低矮的米白色布艺沙发在背景，浅木地板，燕麦色短绒圆地毯，宠物右侧近处有奶白宠物窝，左侧近处有两个素色陶瓷碗，少量柔和色彩。'}),
 greenhouse:Object.freeze({label:'玻璃花房',detail:'阳光玻璃窗 · 深绿植物',prompt:'舒适的室内玻璃阳光房，不是室外草地。浅色木地板，后方大片玻璃窗，窗外可见树影，边缘几盆对该物种安全且不可触及的绿植，宠物近旁分别布置米白软垫、简单水碗和食盆。柔和散射日光。'}),
 bedroom:Object.freeze({label:'暖灯卧室',detail:'原木床边 · 暖色小灯',prompt:'安静舒适的卧室，原木矮床、白色棉麻床品在远处，淡米色地毯，宠物两侧近旁固定的柔软宠物窝与食盆水碗，背景床头小灯提供柔和暖光。'})
});
export const petHomeStyle=p=>Object.hasOwn(petHomePresets,p?.home?.style)?p.home.style:'window';
export function petHomeScene(p,age,style=petHomeStyle(p)){
 if(![0,1,2].includes(age)||!Object.hasOwn(petHomePresets,style))return null;
 const scene=p?.home?.scenes?.[style]?.[age];
 const photo=scene?.source==='portrait'?p?.photos?.[age]:scene?.photo;
 if(!scene?.id||typeof scene.id!=='string'||!allowedPhoto(photo))return null;
 return {id:scene.id,photo,style,label:petHomePresets[style].label,key:'home:'+style+':'+scene.id};
}
export function previousPetHomeScene(p,age,style=petHomeStyle(p)){
 for(let a=age-1;a>=0;a--){const scene=petHomeScene(p,a,style);if(scene)return scene}
 return null;
}
// The pet's new home reference is horizontal without changing the account's
// image configuration. Preserve legacy square-only low-resolution selections.
export function petHomeImageSize(size){
 return ['1024x1024','1024x1536'].includes(size)?'1536x1024':size==='1024x1792'?'1792x1024':size;
}
export function homePortraitPrompt(p,age,style,{newPet=false,growth=false,keepRoom=false,reframe=false,compact=false,vertical=false,frameRatio=null}={}){
 if(!Object.hasOwn(petHomePresets,style)||![0,1,2].includes(age))throw Error('请选择有效的居家风格和成长阶段');
 if(vertical){
  if(!keepRoom||reframe||compact||growth||newPet)throw Error('上下扩展仅用于现有参考照片');
  return '真实手机生活摄影，向上下扩展参考图（outpainting）。参考图内已经存在的宠物与室内画面完整保留，宠物身份：'+JSON.stringify({species:p.species,features:p.features})+'。参考图中非空白的中央原画面，包括宠物的脸、眼睛、花纹、比例、姿势、位置、原有沙发、窗、地毯、窝及完整食盆、水碗，必须保持原位置、大小与朝向；禁止改变原画面、拉伸、放大、裁切左右边缘、移动家具或改变镜头。仅填充上方和下方透明/空白区域：上方自然接续墙面、沙发、窗帘及原有背景，下方自然接续同样的地毯和地板，准确延续原有纹理、透视、日光和阴影。上下新增区域是真实连续房间内容，不使用模糊色块、镜像复制、纯色边框或重复宠物。输出完整方形画布，原非空白图层居中，原图左右边缘完整可见。最终手机展示宽高比约 '+(Number.isFinite(frameRatio)?frameRatio.toFixed(2):'1.21')+'，多出的上下安全区域会本地裁切，只在新增上下区域形成安全余量。画面内只有一只宠物，不出现人、文字、水印或额外用品。';
 }
 if(compact&&(!keepRoom||reframe||growth||newPet))throw Error('靠近布局仅用于明确编辑现有房间');
 const closeLayout=' 以正面待机的宠物为中心，把休息区和取食饮水区分别放在它左右两侧或稍靠后的位置：对可步行的宠物，从待机位置到窝入口、到食盆各只需要两三小步，设施距身体两侧约半至一个体长的净距离。不要放在客厅远处或隔着家具。窝入口朝向可通行的待机区域，食盆和水碗并排且与休息区分离，留足自然转身、躺下和通行空间。其他物种使用相应的近距离安全休憩区和取食区，不强行放置狗猫用品。窝、碗、宠物身体都不能彼此遮挡，不能为了靠近而让设施紧贴动物身体或挤占其活动空间。';
 const identity=JSON.stringify({species:p.species,features:p.features});
 return '真实手机生活摄影，单只'+stages[age]+'阶段宠物，身份资料 '+identity+'。'+
  (newPet?'自然呈现该物种和年龄的外貌。':growth?'严格保留同一个体的脸、眼色、花纹位置与左右方向、独特辨识点，只自然改变到指定成长阶段的体型比例。':'严格保留参考图同一只动物的脸、眼色、花纹位置与左右方向、体型与年龄，不改外貌。')+
  ' 居家环境：'+petHomePresets[style].prompt+
  (keepRoom?(compact?' 只移动原有宠物窝、食盆和水碗，使其靠近参考图中宠物的待机位置；严格保留参考图的宠物位置、身体姿势、朝向、体型、原机位、焦距、窗户、墙面、大件家具、地毯、光线和装修，不改变其他物体。保持原用品造型和数量，不复制用品，不重新装修。': ' 参考图的房间是固定居所，保持原窗口、墙面、家具位置、地毯、宠物用品、灯光方向，不重新装修。以参考图原布局为准，不能因风格说明移动窝或碗。'+(reframe?' 只重新构图为正面平视，参考图中心的宠物身份和已有房间保持不变；向左右自然延展画面，补全原先被裁切的窝、食盆和地面，镜头略向后移而不是改变左右位置或转向。':' 保持原取景方向与房间，使用稍宽的正面构图，让宠物正面朝向我。')):' 只把动物放入上述固定的室内布置，不能保留原图的室外草地等背景。')+
  (!keepRoom||compact?closeLayout:'')+
  ' 按照该物种的真实生活需求合理调整专用设施；爬行动物、鸟类、水生动物等使用适宜的安全栖息箱、笼舍或水族箱，放置在同一室内，不能将它们当狗猫饲养。第一人称主观视角，镜头就是我坐在宠物面前时的眼睛，与宠物的视线高度相近，平视、正对，宠物的脸朝向正前方并看向我的眼睛，双眼（或物种主要面部特征）清晰，不要侧脸、斜侧脸、背影、俯拍或偷拍视角。固定机位，横向稍宽的房间全景（优先横幅画布），适中偏远距离，宠物完整身体约占画面高度的一半至六成，不要给面部特写，不裁切身体；左右扩展到窝和碗之外，两侧各留足约12%的空间，完整展示地面和动物往返路径。画面必须同时清晰展示左或右侧固定食盆/取食区、水碗/饮水区，以及另一侧固定的宠物窝/休息区（按物种调整），两处都是动物能自然到达的实际设施，窝的完整外轮廓、入口、食盆、水碗及其底座都必须完整露出，不能画在画外、被遮挡或只有一半；留出动物从当前位置到食盆和窝的空间。食物或设施不遮挡辨识部位。只出现一只宠物，不出现人、手、文字、水印。';
}
function homeWithScene(p,style,age,scene){
 const home=p.home||{},scenes=home.scenes||{};
 return {...p,home:{...home,style,scenes:{...scenes,[style]:{...(scenes[style]||{}),[age]:scene}}}};
}
export function adopt(s,input,photo,id,now){
 const name=input.name.trim().slice(0,24),species=input.species.trim().slice(0,60),features=input.features.trim().slice(0,240);
 if(s?.status!=='active'||!name||!species||!features||!id||!allowedPhoto(photo)||pets(s).some(p=>p.id===id))return null;
 const pet={id,name,species,features,photos:{0:photo},adoptedAt:now,coins:0,feeds:{user:{count:0,at:0},assistant:{count:0,at:0}},log:[]};
 const withHome=Object.hasOwn(petHomePresets,input.homeStyle)?homeWithScene(pet,input.homeStyle,0,{id:'portrait-0',source:'portrait'}):pet;
 return {...s,pets:[...pets(s),withHome]};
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
export function savePortrait(s,id,age,photo,homeStyle){
 if(![1,2].includes(age)||!allowedPhoto(photo))return null;
 return update(s,id,p=>{
  if(stage(p)<age||p.photos[age])return null;
  const next={...p,photos:{...p.photos,[age]:photo}};
  if(homeStyle===petHomeStyle(p)&&Object.hasOwn(petHomePresets,homeStyle)&&!localPetModel(p)&&!petHomeScene(p,age,homeStyle))
   return homeWithScene(next,homeStyle,age,{id:'portrait-'+age,source:'portrait'});
  return next;
 });
}
export function selectPetHome(s,id,style){
 if(!Object.hasOwn(petHomePresets,style))return null;
 return update(s,id,p=>localPetModel(p)?null:{...p,home:{...(p.home||{}),style}});
}
export function savePetHomeScene(s,id,style,age,photo,sceneId){
 if(!Object.hasOwn(petHomePresets,style)||![0,1,2].includes(age)||!allowedPhoto(photo)||typeof sceneId!=='string'||!sceneId)return null;
 return update(s,id,p=>localPetModel(p)||petHomeStyle(p)!==style||stage(p)!==age||!allowedPhoto(p.photos?.[age])||petHomeScene(p,age,style)?null:homeWithScene(p,style,age,{id:sceneId,photo}));
}
// Reframing creates a new scene identifier; older paid references and videos remain selectable.
const pickScene=(p,style,age)=>p?.home?.scenes?.[style]?.[age];
const bareScene=({versions,...scene})=>scene;
export function petHomeVersions(p,age,style=petHomeStyle(p)){
 const scene=pickScene(p,style,age);
 if(!petHomeScene(p,age,style))return [];
 return [bareScene(scene),...(Array.isArray(scene.versions)?scene.versions:[])].filter(x=>x?.id&&allowedPhoto(x.source==='portrait'?p.photos?.[age]:x.photo)).map(x=>({id:x.id,photo:x.source==='portrait'?p.photos[age]:x.photo,active:x.id===scene.id}));
}
export function reframePetHome(s,id,style,age,photo,sceneId,expectedId){
 if(!Object.hasOwn(petHomePresets,style)||![0,1,2].includes(age)||!allowedPhoto(photo)||typeof sceneId!=='string'||!sceneId)return null;
 return update(s,id,p=>{
  const current=pickScene(p,style,age);
  if(localPetModel(p)||petHomeStyle(p)!==style||stage(p)!==age||!petHomeScene(p,age,style)||current.id!==expectedId||petHomeVersions(p,age,style).some(x=>x.id===sceneId))return null;
  return homeWithScene(p,style,age,{id:sceneId,photo,versions:[bareScene(current),...(current.versions||[])]});
 });
}
export function selectPetHomeVersion(s,id,style,age,sceneId){
 if(!Object.hasOwn(petHomePresets,style)||![0,1,2].includes(age))return null;
 return update(s,id,p=>{
  const current=pickScene(p,style,age);
  if(localPetModel(p)||petHomeStyle(p)!==style||stage(p)!==age||!petHomeScene(p,age,style)||current.id===sceneId)return null;
  const versions=current.versions||[],target=versions.find(x=>x.id===sceneId);
  if(!target||!allowedPhoto(target.source==='portrait'?p.photos?.[age]:target.photo))return null;
  return homeWithScene(p,style,age,{...bareScene(target),versions:[bareScene(current),...versions.filter(x=>x.id!==sceneId)]});
 });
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
 return pets(s).map(p=>({id:p.id,name:p.name,species:p.species,stage:stages[stage(p)],canRoleFeed:stage(p)<2&&p.feeds.assistant.count<=p.feeds.user.count&&now>=nextFeed(p,'assistant'),lastRoleFeed:p.feeds.assistant.at||null,lastUserFeed:p.feeds.user.at||null,...(petHomeScene(p,stage(p))?{home:petHomePresets[petHomeStyle(p)].label}:{})}));
}
export function petMemory(s){
 return pets(s).flatMap(p=>[
  {id:'pet:'+p.id,text:'双方领养了'+p.species+'「'+p.name+'」，辨识特征为'+p.features+'，目前是'+stages[stage(p)]+'。'+(petHomeScene(p,stage(p))?'目前的居家布置为'+petHomePresets[petHomeStyle(p)].label+'。':''),time:new Date(p.adoptedAt).toISOString(),kind:'subjective',basis:'情侣空间宠物档案'},
  ...p.log.slice(-4).map(e=>({id:'pet:'+p.id+':'+e.at+':'+(e.actor||e.kind),text:e.kind==='feed'?(e.actor==='user'?'对方':'本人')+'喂养了'+p.name:p.name+'完成'+e.label+'，获得'+e.coins+'金币。',time:new Date(e.at).toISOString(),kind:'subjective',basis:'情侣空间宠物照料记录'}))
 ]);
}

