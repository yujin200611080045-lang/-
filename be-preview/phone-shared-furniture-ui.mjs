import {sharedLife,changeSharedLife} from './phone-shared-furniture.mjs?v=1';
import {mountDiningLife} from './phone-couple-dining-ui.mjs?v=1';
const esc=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
function flower(count){
 const bloom=count>=6;
 const buds=[[-27,51,-38],[26,37,42],[-21,20,-33],[18,9,34]];
 return '<svg class="beSharedFlower" viewBox="-85 -24 170 176" aria-hidden="true"><ellipse cy="133" rx="55" ry="6" fill="#e8dfd6"/><path d="M0 87Q-7 38 0 '+(bloom?0:27)+'" stroke="#617956" stroke-width="3" fill="none"/>'+
 buds.slice(0,Math.min(4,2+Math.floor(count/2))).map(([x,y,r])=>'<path transform="translate('+x+' '+y+') rotate('+r+')" d="M0 26 Q-29 7 0 -14 Q25 8 0 26" fill="'+(x>0?'#96ae80':'#749668')+'"/>').join('')+
 (bloom?[0,72,144,216,288].map(a=>'<ellipse cy="-10" rx="9" ry="13" fill="#ecb3af" transform="rotate('+a+')"/>').join('')+'<circle r="6" fill="#c88947"/>':count>=4?'<ellipse cy="17" rx="8" ry="12" fill="#df9f99"/>':'')+
 '<path d="M-38 81H38L29 126Q0 138 -29 126Z" fill="#c9876c"/><rect x="-42" y="75" width="84" height="14" rx="6" fill="#dfa48c"/></svg>';
}
export async function openSharedFurniture(parent,{route,roles,owner,read,commit,uid,day,signal,mealEvidence,onKitchen,onChat}){
 if(!parent.isConnected||signal?.aborted||parent.querySelector('.beSharedPanel'))return;
 const dlg=document.createElement('dialog');
 dlg.className='beSharedPanel';dlg.setAttribute('aria-label','共享家具');
 dlg.innerHTML='<div class="beSharedTop"><strong></strong><button type="button" aria-label="关闭">×</button></div><div class="beSharedScroll"></div><p role="status"></p>';
 const title=dlg.querySelector('strong'),host=dlg.querySelector('.beSharedScroll'),status=dlg.querySelector('[role=status]');
 dlg.querySelector('button').onclick=()=>dlg.close();
 parent.append(dlg);
 const close=()=>{if(dlg.open)dlg.close()};
 const observer=new MutationObserver(()=>{if(!dlg.isConnected)close()});
 observer.observe(document.body,{childList:true,subtree:true});
 signal?.addEventListener('abort',close,{once:true});
 const done=new Promise(resolve=>dlg.addEventListener('close',resolve,{once:true}));
 let busy=false;
 const events=new AbortController();
 try{
  dlg.showModal();
  if(roles.length===1)show(roles[0]);
  else{
   title.textContent='选择情侣空间';
   for(const c of roles){
    const b=document.createElement('button');b.type='button';b.textContent=c.name+'　›';b.className='beSharedChoice';b.onclick=()=>show(c);host.append(b);
   }
  }
  await done;
 }finally{events.abort();observer.disconnect();signal?.removeEventListener('abort',close);dlg.remove()}
 function show(c){
  title.textContent=owner.name+'  ×  '+c.name;
  const name=a=>esc(a==='assistant'?c.name:owner.name);
  const current=()=>read(c);
  async function change(action){
   if(busy||!dlg.open)return;
   busy=true;status.textContent='';
   try{
    await commit(c,s=>{
     const next=changeSharedLife(s,action,{id:uid(),time:new Date().toISOString(),day:day(),actor:'user'});
     if(!next)throw Error(action.type==='plant-water'?'今天已经浇过水了':'请检查片名是否重复或记录是否已变化');
     return next;
    });
    if(dlg.open)paint();
   }catch(e){status.textContent=e.message}finally{busy=false}
  }
  function paint(){
   const s=current();if(!s){close();return}
   const {plant,films}=sharedLife(s);
   if(route==='plant'){
    const watered=plant.user===day();
    host.innerHTML='<section class="beSharedPot"><small>OUR GARDEN</small><h2>一起养花</h2>'+flower(plant.count)+'<p>'+(plant.count>=6?'花开了':plant.count>=4?'长出了花苞':'正在长新叶')+' · 已浇水 '+plant.count+' 次</p><button class="beSharedMain" '+(watered?'disabled':'')+'>'+(watered?'今天已浇水':'浇水')+'</button><p>每人每天可浇一次，累计六次开花。</p></section>'+
      plant.visits.slice().reverse().map(v=>'<p class="beSharedVisit">'+esc(v.day)+'　'+name(v.actor)+' 浇了水</p>').join('');
    host.querySelector('button').onclick=()=>change({type:'plant-water'});
   }else if(route==='films'){
    host.innerHTML='<small>MOVIE NIGHT</small><h2>共同片单</h2><form class="beSharedFilm"><input aria-label="片名" required maxlength="80" placeholder="想和对方看的电影"><textarea aria-label="留言" maxlength="240" placeholder="为什么想一起看（选填）"></textarea><button class="beSharedMain">加入片单</button></form>'+
     (films.length?films.slice().reverse().map(f=>'<article class="beSharedTicket"><small>'+name(f.actor)+' 添加 · '+esc(f.time?.slice(0,10))+'</small><h3>'+esc(f.title)+'</h3><p>'+esc(f.note)+'</p><button type="button" data-seen>'+ (f.seenAt?'已看过 · 改回待看':'标记看过')+'</button><button type="button" data-remove>移除</button></article>').join(''):'<p>还没有选好第一部电影。</p>');
    host.querySelector('form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;change({type:'film-add',title:f.querySelector('input').value,note:f.querySelector('textarea').value})};
    host.querySelectorAll('article').forEach((item,i)=>{
     const id=films[films.length-i-1].id;
     item.querySelector('[data-seen]').onclick=()=>change({type:'film-seen',id});
     item.querySelector('[data-remove]').onclick=()=>{if(confirm('从共同片单移除这部电影？'))change({type:'film-remove',id})};
    });
   }else{
    const openHome=()=>{onKitchen(c);close()};
    mountDiningLife(host,{route,roleName:c.name,maskName:owner.name,read:current,commit:fn=>commit(c,fn),mealEvidence:()=>mealEvidence(current()),uid,openHome,onChat:()=>{close();onChat(c)}});
    const home=host.querySelector('[data-dining-home]');if(home)home.textContent='回到家园继续料理';
    if(route==='recipes')host.addEventListener('be-dining-open-kitchen',()=>{route='kitchen';paint();host.scrollTop=0},{once:true});
   }
  }
  if(route==='films'||route==='plant'){
   window.addEventListener('be:couple-activity',event=>{
    if(!dlg.open||busy||event.detail?.roleId!==c.id||event.detail.maskId!==owner.id)return;
    if(route==='plant'&&event.detail.kind==='plant-water')paint();
    if(route==='films'&&event.detail.kind==='film-add'){
     const title=host.querySelector('input'),note=host.querySelector('textarea');
     if(title?.value||note?.value)status.textContent='对方更新了片单，保存后可查看';
     else paint();
    }
   },{signal:events.signal});
  }
  paint();
 }
}
