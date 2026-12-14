import {mountPetVideos} from './phone-pet-video-ui.mjs?v=1';
import {adopt,careContext,feed,finishJob,jobs,nextFeed,pets,portraitPrompt,savePortrait,stage,startJob} from './phone-couple-pets.mjs?v=1';
const stageNames=['幼崽','少年','成年'];

export function mountPets(root,{read,commit,generate,edit,newId,roleName,esc,videoService,scopeKey,openVideoSettings}){
 let selected=pets(read())[0]?.id,draft=null,preview=null,busy=false,timer;
 const failedJobs=new Set(),videoState={};let disposeVideos=()=>{};
 const date=ms=>new Date(ms).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
 const pet=()=>pets(read()).find(p=>p.id===selected);
 async function act(callback){
  if(busy)return;
  busy=true;
  const status=root.querySelector('[data-pet-status]');
  for(const button of root.querySelectorAll('button,select,input,textarea'))button.disabled=true;
  status.textContent='处理中…';
  try{await callback();busy=false;if(root.isConnected)render()}
  catch(error){busy=false;if(root.isConnected){render();root.querySelector('[data-pet-status]').textContent=error.message}}
 }
 function render(){
  disposeVideos();disposeVideos=()=>{};clearTimeout(timer);
  const animals=pets(read()),p=pet(),age=p?stage(p):0,now=Date.now(),coins=animals.reduce((total,x)=>total+x.coins,0);
  const back='<button type="button" data-pet-back>返回宠物</button>';
  root.innerHTML='<header><h2>我们的宠物</h2><span>'+coins+' 金币</span></header><div data-pet-body></div><p class="bePetStatus" data-pet-status role="status"></p>';
  const body=root.querySelector('[data-pet-body]');
  if(draft){
   body.innerHTML='<form data-pet-form><label>名字<input required name="name" maxlength="24" value="'+esc(draft.name)+'"></label><label>物种<input required name="species" maxlength="60" placeholder="例如银狐、虎皮鹦鹉、海马" value="'+esc(draft.species)+'"></label><label>外观辨识特征<textarea required name="features" maxlength="240" placeholder="例如左耳尖黑色，右眼下有一小块白斑">'+esc(draft.features)+'</textarea></label><button>生成幼崽照片</button></form>'+back+(preview?.age===0?'<img class="bePetPhoto" alt="领养候选照片" src="'+esc(preview.photo)+'"><button type="button" data-pet-confirm>确认外观并领养</button>':'');
  }else if(p){
   const shownAge=[age,1,0].find(k=>k<=age&&p.photos[k]);
   const missing=age>0&&!p.photos[age];
   const rounds=Math.min(p.feeds.user.count,p.feeds.assistant.count);
   const userReady=p.feeds.user.count<=p.feeds.assistant.count&&now>=nextFeed(p,'user');
   const roleReady=careContext(read(),now).find(x=>x.id===p.id)?.canRoleFeed;
   body.innerHTML='<div class="bePetSelect"><select aria-label="切换宠物">'+animals.map(x=>'<option value="'+esc(x.id)+'"'+(x.id===selected?' selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select><button type="button" data-pet-add>领养新宠物</button></div>'+
    '<img class="bePetPhoto" alt="'+esc(p.name+'的'+stageNames[shownAge]+'照片')+'" src="'+esc(p.photos[shownAge])+'"><h3>'+esc(p.name)+'</h3><p>'+esc(p.species)+' · '+stageNames[age]+'</p><details><summary>外观档案</summary><p>'+esc(p.features)+'</p></details>'+
    (missing?'<button type="button" data-pet-grow>用幼崽参考图生成'+stageNames[age]+'照</button>':'')+
    (preview?.id===p.id&&preview.age===age?'<img class="bePetPhoto" alt="成长候选照片" src="'+esc(preview.photo)+'"><button type="button" data-pet-confirm>确认是同一只</button><button type="button" data-pet-reject>放弃此照片</button>':'')+
    (age<2?'<section><h3>共同喂养</h3><progress max="6" value="'+rounds+'"></progress><p>已完成 '+rounds+'／6 轮。每轮你和'+esc(roleName)+'各喂一次，每人间隔至少 8 小时。</p><button type="button" data-pet-feed '+(userReady?'':'disabled')+'>喂养</button><p>'+(!userReady?(p.feeds.user.count>p.feeds.assistant.count?'等'+esc(roleName)+'喂完这一轮。':'下次可喂养 '+date(nextFeed(p,'user'))+'。'):'你可以喂养了。')+(roleReady?' '+esc(roleName)+'可以在聊天中或自主照顾它。':'')+'</p></section>':
     '<section><h3>任务</h3>'+(p.job?'<p>'+esc(p.job.label)+(now>=p.job.endsAt?' · 已完成':' · 预计 '+date(p.job.endsAt)+' 完成')+'</p>'+(now>=p.job.endsAt?'<button type="button" data-pet-collect>领取 '+p.job.coins+' 金币</button>':''):jobs.map(job=>'<button type="button" data-pet-job="'+job.id+'">'+job.label+' · '+job.hours+' 小时 · '+job.coins+' 金币</button>').join(''))+'</section>')+
    (p.log.length?'<details><summary>照料与任务记录</summary><ul>'+p.log.slice(-8).reverse().map(e=>'<li>'+date(e.at)+' · '+(e.kind==='feed'?esc(e.actor==='user'?'你':roleName)+'喂养了它':esc(e.label)+' · 获得 '+e.coins+' 金币')+'</li>').join('')+'</ul></details>':'');

  }else{
   body.innerHTML='<p>从一张幼崽照片开始，一起养大它。</p><button type="button" data-pet-add>领养宠物</button>';
  }
  if(p&&!draft&&videoService){const videoRoot=document.createElement('div');videoRoot.className='bePetVideoRoot';body.append(videoRoot);disposeVideos=mountPetVideos(videoRoot,{pet:p,age,service:videoService,scope:scopeKey,esc,state:videoState,openSettings:openVideoSettings})}
  const bind=(selector,callback)=>body.querySelector(selector)?.addEventListener('click',callback);
  body.querySelector('.bePetSelect select')?.addEventListener('change',e=>{selected=e.target.value;preview=null;render()});
  bind('[data-pet-add]',()=>{draft={name:'',species:'',features:''};preview=null;render()});
  bind('[data-pet-back]',()=>{draft=null;preview=null;render()});
  const form=body.querySelector('[data-pet-form]');
  form?.addEventListener('input',()=>{
   const fields=new FormData(form);
   draft=Object.fromEntries(fields);
   if(preview){preview=null;body.querySelector('[data-pet-confirm]')?.remove();body.querySelector('img')?.remove()}
  });
  form?.addEventListener('submit',e=>{
   e.preventDefault();
   draft=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
   act(async()=>{
    if(Object.values(draft).some(v=>!v))throw Error('请填写名字、物种和辨识特征');
    preview={age:0,photo:await generate(portraitPrompt(draft,0))};
   });
  });
  bind('[data-pet-confirm]',()=>act(async()=>{
   if(draft){
    const id=newId();
    await commit(s=>adopt(s,draft,preview.photo,id,Date.now()));
    selected=id;draft=null;
   }else await commit(s=>savePortrait(s,selected,preview.age,preview.photo));
   preview=null;
  }));
  bind('[data-pet-reject]',()=>{preview=null;render()});
  bind('[data-pet-feed]',()=>act(()=>commit(s=>feed(s,selected,'user',Date.now()))));
  bind('[data-pet-grow]',()=>act(async()=>{preview={id:p.id,age,photo:await edit(portraitPrompt(p,age),p.photos[0])}}));
  bind('[data-pet-collect]',()=>act(()=>commit(s=>finishJob(s,selected,Date.now()))));
  for(const button of body.querySelectorAll('[data-pet-job]'))button.onclick=()=>act(()=>commit(s=>startJob(s,selected,button.dataset.petJob,Date.now())));
  const pendingJobs=animals.filter(x=>x.job&&!failedJobs.has(x.id));
  const due=pendingJobs.find(x=>x.job.endsAt<=now);
  const future=pendingJobs.map(x=>x.job.endsAt);
  if(p&&stage(p)<2&&nextFeed(p,'user')>now)future.push(nextFeed(p,'user'));
  if(due)timer=setTimeout(()=>{
   if(!root.isConnected||busy)return;
   void act(async()=>{
    try{await commit(s=>finishJob(s,due.id,Date.now()))}
    catch(e){failedJobs.add(due.id);throw e}
   });
  },100);
  else if(future.length)timer=setTimeout(()=>{if(root.isConnected&&!busy)render()},Math.min(Math.min(...future)-now+100,60000));
 }
 render();
 return ()=>{if(!busy&&root.isConnected)render()};
}
