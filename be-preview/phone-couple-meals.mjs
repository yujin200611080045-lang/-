// Shared-table records are scoped by the existing role/mask couple space.
export const meals=[['breakfast','早餐'],['lunch','午餐'],['dinner','晚餐']];
export const mealActors=['user','assistant'];
export const mealLines=[['solid','细实线'],['dash','手账虚线'],['dots','细点线'],['double','双色双线'],['none','无描边']];
export const mealAchievements=[
 ['first','初次同桌','分享第一张餐桌照片'],
 ['three','一日烟火','在同一天分享早餐、午餐、晚餐'],
 ['together','两个人的餐桌','双方在同一天各分享至少一餐'],
 ['seven','日常收藏家','累计七个不同日期分享照片'],
];
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const imageOK=v=>typeof v==='string'&&v.length<=250000&&/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(v);
const n=(v,d,min,max)=>Number.isFinite(v)?Math.min(max,Math.max(min,v)):d;
const choice=(v,choices,d)=>choices.includes(v)?v:d;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mealKeys=meals.map(x=>x[0]);
const keyOK=k=>typeof k==='string'&&/^(\d{4}-\d{2}-\d{2})\|(user|assistant)\|(breakfast|lunch|dinner)$/.test(k)&&validDate(k.slice(0,10));
export const mealKey=(day,actor,meal)=>day+'|'+actor+'|'+meal;
export function fallbackContour(){
 return Array.from({length:24},(_,i)=>{const a=i*Math.PI/12;return [Math.round(500+430*Math.cos(a)),Math.round(500+390*Math.sin(a))]});
}
export function normalizeContour(points){
 if(!Array.isArray(points))return [];
 const clean=points.slice(0,120).filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])).map(p=>[Math.round(n(p[0],0,0,1000)),Math.round(n(p[1],0,0,1000))]);
 return clean.length>=3&&Math.abs(clean.reduce((sum,p,i)=>sum+p[0]*clean[(i+1)%clean.length][1]-p[1]*clean[(i+1)%clean.length][0],0))>5000?clean:[];
}
export function normalizeMeal(value={}){
 const a=value||{};
 return {photo:imageOK(a.photo)?a.photo:'',caption:typeof a.caption==='string'?a.caption.trim().slice(0,300):'',imagePrompt:typeof a.imagePrompt==='string'?a.imagePrompt.trim().slice(0,800):'',
 aspect:n(a.aspect,1,.2,5),contour:normalizeContour(a.contour),cutout:a.cutout!==false,
 line:choice(a.line,mealLines.map(x=>x[0]),'dash'),lineColor:/^#[0-9a-f]{6}$/i.test(a.lineColor)?a.lineColor:'#ffffff',
 source:choice(a.source,['user','role-text','role-image'],'user'),time:typeof a.time==='string'?a.time.slice(0,40):''};
}
export function normalizeMealBook(value={}){
 const a=value||{},records={},claims={},unlocks={};
 for(const [k,v] of Object.entries(a.records||{}))if(keyOK(k)&&v&&typeof v==='object'){const r=normalizeMeal(v);if(r.photo||r.caption)records[k]=r}
 for(const [k,v] of Object.entries(a.claims||{}))if(keyOK(k)&&k.includes('|user|')&&v===true)claims[k]=true;
 for(const [k,v] of Object.entries(a.unlocks||{}))if(mealAchievements.some(x=>x[0]===k)&&typeof v==='string')unlocks[k]=v;
 return {records,claims,unlocks};
}
export const earnedMealPoints=book=>Object.entries(book?.claims||{}).filter(([k,v])=>keyOK(k)&&k.includes('|user|')&&v===true).length*5;
export const mealWallet=spaces=>Object.values(spaces||{}).reduce((sum,s)=>sum+earnedMealPoints(s?.mealBook),0);
export function sharedMealDays(book){return [...new Set(Object.keys(normalizeMealBook(book).records).map(k=>k.slice(0,10)))].sort().reverse()}
export function putMeal(value,{day,actor,meal,entry,today,now}){
 if(!validDate(day)||!validDate(today)||day>today||!mealActors.includes(actor)||!mealKeys.includes(meal))throw Error('无效的分享日期或餐次');
 const book=normalizeMealBook(value),r=normalizeMeal({...entry,time:now}),key=mealKey(day,actor,meal);
 if(actor==='user'&&!r.photo)throw Error('请选择一张餐桌照片');
 if(actor==='assistant'&&!r.caption&&!r.photo)throw Error('角色还没有可分享的内容');
 if(actor==='user')r.source='user';else r.source=r.photo?'role-image':'role-text';
 book.records[key]=r;
 // Reward sharing, not food type, quantity, timing or nutrition. Edits and
 // deletion never reset the claim; old-day additions do not give retroactive points.
 let points=0;if(actor==='user'&&day===today&&!book.claims[key]){book.claims[key]=true;points=5}
 const photos=Object.keys(book.records).filter(k=>k.includes('|user|')&&book.records[k].photo);
 const photoDays=new Set(photos.map(k=>k.slice(0,10))),unlocked=[];
 const achievements={first:photos.length>0,three:[...photoDays].some(d=>mealKeys.every(k=>photos.includes(mealKey(d,'user',k)))),together:[...photoDays].some(d=>mealKeys.some(k=>book.records[mealKey(d,'assistant',k)])),seven:photoDays.size>=7};
 for(const [id,yes] of Object.entries(achievements))if(yes&&!book.unlocks[id]){book.unlocks[id]=now;unlocked.push(id)}
 return {book,points,unlocked};
}
export function removeMeal(value,day,actor,meal){const book=normalizeMealBook(value);delete book.records[mealKey(day,actor,meal)];return book}

// Lightweight, intentionally approximate foreground extraction. Estimate border
// colors, find central connected foreground, then form a smoothed outer hull.
// Ambiguous images use a clearly labelled manually editable suggested contour.
function hull(points){
 const sorted=points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(sorted.length<3)return [];
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const half=arr=>{const h=[];for(const p of arr){while(h.length>=2&&cross(h.at(-2),h.at(-1),p)<=0)h.pop();h.push(p)}h.pop();return h};
 return [...half(sorted),...half([...sorted].reverse())];
}
export function suggestMealContour(rgba,w,h){
 if(!rgba||w<8||h<8||rgba.length!==w*h*4)return {points:fallbackContour(),approximate:true};
 const colors=[],step=Math.max(1,Math.floor(Math.min(w,h)/14));const rgb=(x,y)=>{let j=(y*w+x)*4;return [rgba[j],rgba[j+1],rgba[j+2]]};
 for(let x=0;x<w;x+=step)colors.push(rgb(x,0),rgb(x,h-1));for(let y=0;y<h;y+=step)colors.push(rgb(0,y),rgb(w-1,y));
 const distance=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
 const raw=new Uint8Array(w*h);
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const p=rgb(x,y),d=Math.min(...colors.map(c=>distance(p,c)));
  if(d>34*34)raw[y*w+x]=1;
 }
 const mask=new Uint8Array(raw.length);
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){let count=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)count+=raw[(y+dy)*w+x+dx];if(count>=5)mask[y*w+x]=1}
 const seen=new Uint8Array(mask.length);let best=[],score=0;
 for(let i=0;i<mask.length;i++){if(!mask[i]||seen[i])continue;const q=[i];seen[i]=1;let s=0;
  for(let j=0;j<q.length;j++){const z=q[j],x=z%w,y=Math.floor(z/w);s+=Math.max(.3,1-.8*Math.hypot((x-w/2)/w,(y-h/2)/h));for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy,k=yy*w+xx;if(xx>=0&&xx<w&&yy>=0&&yy<h&&mask[k]&&!seen[k]){seen[k]=1;q.push(k)}}}
  if(s>score){score=s;best=q}
 }
 if(best.length<w*h*.035||best.length>w*h*.82)return {points:fallbackContour(),approximate:true};
 let points=hull(best.map(i=>[Math.round((i%w+.5)/w*1000),Math.round((Math.floor(i/w)+.5)/h*1000)]));
 if(points.length<3)return {points:fallbackContour(),approximate:true};
 // Slight expansion keeps food edges from being cut off by the coarse mask.
 const center=points.reduce((t,p)=>[t[0]+p[0]/points.length,t[1]+p[1]/points.length],[0,0]);
 points=normalizeContour(points.map(p=>[center[0]+(p[0]-center[0])*1.04,center[1]+(p[1]-center[1])*1.04]));
 return points.length?{points,approximate:false}:{points:fallbackContour(),approximate:true};
}
export async function analyzeMealPhoto(photo){
 const img=new Image();img.src=photo;await img.decode();
 const ratio=img.naturalWidth/img.naturalHeight;const scale=96/Math.max(img.naturalWidth,img.naturalHeight),w=Math.max(8,Math.round(img.naturalWidth*scale)),h=Math.max(8,Math.round(img.naturalHeight*scale)),canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,w,h);
 return {aspect:ratio,...suggestMealContour(ctx.getImageData(0,0,w,h).data,w,h)};
}
let serial=0;
export function mealPhotoMarkup(value,{editor=false}={}){
 const a=normalizeMeal(value);if(!a.photo)return '';
 const points=a.contour.length?a.contour:fallbackContour(),ratio=a.aspect,W=1000,H=1000/ratio;
 const path=points.map((p,i)=>(i?'L':'M')+p[0]+' '+(p[1]/ratio).toFixed(2)).join(' ')+'Z';
 const id='meal-mask-'+(++serial).toString(36);
 const cut=a.cutout&&!editor;let box=[0,0,W,H];
 if(cut){let xs=points.map(p=>p[0]),ys=points.map(p=>p[1]/ratio),x=Math.min(...xs)-28,y=Math.min(...ys)-28;box=[x,y,Math.max(...xs)-x+28,Math.max(...ys)-y+28]}
 const annotation=a.line==='none'||!a.cutout?'':'<path d="'+path+'" fill="none" stroke="'+a.lineColor+'" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" '+(a.line==='dash'?'stroke-dasharray="5 5"':a.line==='dots'?'stroke-dasharray="1 5"':'')+'/>'+(a.line==='double'?'<path d="'+path+'" fill="none" stroke="#111111" stroke-opacity=".55" stroke-width=".8" vector-effect="non-scaling-stroke" stroke-dasharray="4 4"/>':'');
 return '<svg class="beMealPhoto" xmlns="http://www.w3.org/2000/svg" viewBox="'+box.join(' ')+'" role="img" aria-label="餐食照片" '+(editor?'style="aspect-ratio:'+ratio+'"':'')+'><defs><clipPath id="'+id+'"><path d="'+path+'"/></clipPath></defs><image href="'+a.photo+'" width="'+W+'" height="'+H+'" preserveAspectRatio="none"'+(cut?' clip-path="url(#'+id+')"':'')+'/>'+annotation+'</svg>';
}
export function parseRoleMeal(raw){
 let value;try{value=JSON.parse(String(raw).trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/g,''))}catch{throw Error('角色没有返回有效的分享内容，请重试')}
 if(value?.share===false)return {share:false,reason:String(value.reason||'角色暂时没有准备分享。').slice(0,160)};
 const caption=typeof value?.caption==='string'?value.caption.trim().slice(0,300):'',imagePrompt=typeof value?.imagePrompt==='string'?value.imagePrompt.trim().slice(0,800):'';
 if(!caption)throw Error('角色没有返回餐食留言');
 return {share:true,caption,imagePrompt};
}

const roleJobs=new Set(),wallRefreshes=new Map();
export function mountMealWall({host,scopeKey,roleName,maskName,read,write,remove,requestRole,readPhoto,dayNow,allPoints,onBack}){
 let day=dayNow(),status='';
 const today=()=>dayNow(),active=()=>host.isConnected;
 const mealLabel=k=>meals.find(x=>x[0]===k)?.[1]||'';
 const dateOffset=(d,step)=>new Date(Date.parse(d)+step*86400000).toISOString().slice(0,10);
 const jobId=(d,k)=>scopeKey+'|'+d+'|'+k;
 function announce(message){status=message;if(active())render()}
 function render(){
  if(!active())return;
  const stored=read()||{},book=normalizeMealBook({claims:stored.claims,unlocks:stored.unlocks}),points=earnedMealPoints(book);
  for(const actor of mealActors)for(const [k] of meals){const id=mealKey(day,actor,k),r=normalizeMeal(stored.records?.[id]);if(r.photo||r.caption)book.records[id]=r}
  const card=(actor,k)=>{
   const r=book.records[mealKey(day,actor,k)],role=actor==='assistant',job=roleJobs.has(jobId(day,k));
   const control=role?(day===today()&&!r?'<button type="button" data-role-meal="'+k+'" '+(job?'disabled':'')+'>'+(job?'等待分享…':'邀请分享')+'</button>':r&&day===today()?'<button type="button" data-role-meal="'+k+'" '+(job?'disabled':'')+'>'+(job?'等待分享…':'请角色更新')+'</button>':''):'<button type="button" data-user-meal="'+k+'">'+(r?'编辑照片':'分享照片')+'</button>';
   const del=r?'<button type="button" data-remove-meal="'+actor+'|'+k+'" aria-label="删除这条分享">移除</button>':'';
   return '<article class="beMealEntry"><div class="beMealPerson">'+esc(role?roleName:maskName)+' <small>'+(role?'对方':'我')+'</small></div>'+
    (r?.photo?'<div class="beMealPicture">'+mealPhotoMarkup(r)+'</div>':r?'<div class="beMealTextOnly"><span>♡</span><small>文字分享 · 照片待接入生图</small></div>':'<div class="beMealEmpty"><span>＋</span><small>还没有分享</small></div>')+
    (r?.caption?'<p class="beMealCaption">'+esc(r.caption)+'</p>':'')+'<div class="beMealEntryActions">'+control+del+'</div></article>';
  };
  host.innerHTML='<div class="beMealWallHead"><button type="button" data-meal-back>‹ 返回空间</button><small>TABLE FOR TWO</small><h2>两个人的餐桌</h2><p>把一日三餐的照片，留在属于我们的日常里。</p></div>'+
   '<div class="beMealRewards"><div><small>本空间积分</small><strong>'+points+'</strong></div><div><small>累计分享积分</small><strong>'+allPoints()+'</strong></div><div><small>今日分享奖励</small><strong>'+Object.keys(book.claims).filter(k=>k.startsWith(today()+'|')).length*5+' / 15</strong></div></div>'+
   '<div class="beMealDate"><button type="button" data-day="-1" aria-label="前一天">‹</button><input type="date" aria-label="餐桌日期" value="'+day+'" max="'+today()+'"><button type="button" data-day="1" aria-label="后一天" '+(day>=today()?'disabled':'')+'>›</button></div>'+
   '<p class="beMealStatus" role="status">'+esc(status)+'</p>'+
   meals.map(([k,name],i)=>'<section class="beMealRow"><div class="beMealRowTitle"><small>0'+(i+1)+' / '+['MORNING','NOON','EVENING'][i]+'</small><h3>'+name+'</h3></div><div class="beMealPair">'+card('user',k)+card('assistant',k)+'</div></section>').join('')+
   '<section class="beMealAchievements"><small>OUR LITTLE MILESTONES</small><h3>餐桌成就</h3><div class="beMealAchievementGrid">'+mealAchievements.map(([k,name,desc],i)=>'<article class="'+(book.unlocks[k]?'unlocked':'')+'"><span class="beMealMedal">'+['✧','❋','♡','✶'][i]+'</span><strong>'+name+'</strong><small>'+desc+'</small><span class="beMealAchievementState">'+(book.unlocks[k]?'已获得':'未获得')+'</span></article>').join('')+'</div><p>积分奖励只与分享有关，不评判食物种类、数量或是否按时吃饭。没有分享也不会扣除积分。</p></section>';
  host.querySelector('[data-meal-back]').onclick=onBack;
  host.querySelector('input[type=date]').onchange=e=>{if(validDate(e.target.value)&&e.target.value<=today()){day=e.target.value;status='';render()}};
  for(const btn of host.querySelectorAll('[data-day]'))btn.onclick=()=>{const next=dateOffset(day,Number(btn.dataset.day));if(validDate(next)&&next<=today()){day=next;status='';render()}};
  for(const btn of host.querySelectorAll('[data-user-meal]'))btn.onclick=()=>openEditor(day,btn.dataset.userMeal,book.records[mealKey(day,'user',btn.dataset.userMeal)]);
  for(const btn of host.querySelectorAll('[data-remove-meal]'))btn.onclick=async()=>{const [actor,k]=btn.dataset.removeMeal.split('|'),target=day;if(!confirm('移除这条餐桌分享？已获得积分和成就不会被扣除。'))return;try{await remove(target,actor,k);announce('已移除分享')}catch(e){announce(e.message)}};
  for(const btn of host.querySelectorAll('[data-role-meal]'))btn.onclick=()=>generateRole(day,btn.dataset.roleMeal);
 }
 async function generateRole(target,k){
  const key=jobId(target,k);if(roleJobs.has(key))return;roleJobs.add(key);announce('正在邀请'+roleName+'分享'+mealLabel(k)+'…');
  try{
   const entry=await requestRole(target,k,mealLabel(k));
   if(!entry.share){announce(entry.reason||'角色暂时没有准备分享。');return}
   let data={caption:entry.caption,imagePrompt:entry.imagePrompt,source:'role-text'},imageError='';
   // A future image API can be configured by the model provider module. It
   // must return a Blob or local image data URL, never a made-up placeholder.
   if(typeof window.__beGenerateMealImage==='function'&&entry.imagePrompt){
    try{
     const result=await window.__beGenerateMealImage({prompt:entry.imagePrompt,roleId:entry.roleId,day:target,meal:k});
     const file=result instanceof Blob?result:imageOK(result)?await (await fetch(result)).blob():null;
     if(!file)throw Error('生图未返回图片');
     const photo=await readPhoto(file),analysis=await analyzeMealPhoto(photo);
     data={...data,photo,aspect:analysis.aspect,contour:analysis.points,source:'role-image'};
    }catch(e){imageError=' · 图片生成失败，保留文字分享'}
   }
   const result=await write(target,'assistant',k,data);announce(roleName+'分享了'+mealLabel(k)+imageError+(result.unlocked.length?' · 解锁成就':''));
  }catch(e){announce('未能分享：'+e.message)}finally{roleJobs.delete(key);const current=wallRefreshes.get(scopeKey);if(current?.host.isConnected)current.render();else wallRefreshes.delete(scopeKey)}
 }
 function openEditor(target,k,existing){
  if(document.querySelector('dialog.beMealEditor')?.open)return;
  const d=document.createElement('dialog');d.className='phone-panel beMealEditor bePortraitEditor';
  const a=normalizeMeal(existing),date=target;let busy=false,tracing=false,stroke=null,livePath=null;
  d.innerHTML='<form><h2>'+mealLabel(k)+' · 分享照片</h2><p class="beMealEditorNote">只裁出饭菜的大致轮廓，背景区域保持透明。自动裁切是本地近似识别，复杂背景可以手绘修正。</p><div class="beMealEditorRaw"></div><div class="beMealEditorButtons"><button type="button" data-pick>选择照片</button><button type="button" data-auto>自动轮廓</button><button type="button" data-trace>手绘轮廓</button></div><input type="file" accept="image/*" hidden><label><span><input type="checkbox" name="cutout" style="width:auto"> 仅显示轮廓内照片</span></label><label>轮廓标识线<select name="line">'+mealLines.map(([v,name])=>'<option value="'+v+'">'+name+'</option>').join('')+'</select></label><label>标识线颜色<input type="color" name="lineColor"></label><label>餐桌留言<textarea name="caption" maxlength="300" rows="2" placeholder="今天的餐桌…"></textarea></label><small>照片墙预览</small><div class="beMealEditorFinal"></div><p role="status"></p><div class="beMealEditorButtons"><button type="submit">保存分享</button><button type="button" data-close>取消</button></div></form>';
  const form=d.querySelector('form'),raw=d.querySelector('.beMealEditorRaw'),final=d.querySelector('.beMealEditorFinal'),file=form.querySelector('[type=file]'),info=form.querySelector('[role=status]'),submit=form.querySelector('[type=submit]'),traceBtn=form.querySelector('[data-trace]');
  const note=s=>info.textContent=s;
  function draw(){
   raw.innerHTML=a.photo?mealPhotoMarkup({...a,cutout:true,line:'dash'},{editor:true}):'<div class="beMealEmpty">尚未选择照片</div>';
   final.innerHTML=a.photo?mealPhotoMarkup(a):'';
   traceBtn.textContent=tracing?'退出手绘':'手绘轮廓';traceBtn.setAttribute('aria-pressed',String(tracing));raw.classList.toggle('tracing',tracing);
   for(const b of [traceBtn,form.querySelector('[data-auto]')])b.disabled=!a.photo||busy;
   const svg=raw.querySelector('svg');if(!svg)return;
   function coords(e){const b=svg.getBoundingClientRect();return [Math.round(n((e.clientX-b.left)/b.width*1000,0,0,1000)),Math.round(n((e.clientY-b.top)/b.height*1000,0,0,1000))]}
   svg.onpointerdown=e=>{if(!tracing||busy||e.button!==0)return;e.preventDefault();stroke=[coords(e)];svg.setPointerCapture(e.pointerId);
    livePath=document.createElementNS('http://www.w3.org/2000/svg','path');livePath.setAttribute('stroke','#ffcc80');livePath.setAttribute('fill','none');livePath.setAttribute('stroke-width','2');livePath.setAttribute('vector-effect','non-scaling-stroke');livePath.setAttribute('stroke-linecap','round');svg.append(livePath)};
   svg.onpointermove=e=>{if(!stroke)return;e.preventDefault();const p=coords(e),last=stroke.at(-1);if(Math.hypot(p[0]-last[0],p[1]-last[1])<7)return;if(stroke.length>=120)stroke=stroke.filter((_,i)=>i%2===0);stroke.push(p);livePath.setAttribute('d',stroke.map((p,i)=>(i?'L':'M')+p[0]+' '+p[1]/a.aspect).join(' '))};
   svg.onpointerup=()=>{if(!stroke)return;const points=normalizeContour(stroke);stroke=null;if(points.length){a.contour=points;a.cutout=true;form.elements.cutout.checked=true;tracing=false;note('手绘轮廓已应用。')}else note('请沿食物外缘画一圈再松手。');draw()};
   svg.onpointercancel=()=>{stroke=null;draw()};
  }
  function sync(){for(const el of form.querySelectorAll('[name]')){if(el.type==='checkbox')el.checked=!!a[el.name];else el.value=a[el.name]}draw()}
  async function auto(){const result=await analyzeMealPhoto(a.photo);a.aspect=result.aspect;a.contour=result.points;a.cutout=true;tracing=false;note(result.approximate?'背景轮廓不明显，已提供参考轮廓；可手绘修正。':'已生成大致轮廓，可手绘修正。');sync()}
  async function lock(task){if(busy)return;busy=true;submit.disabled=true;try{await task()}catch(e){note(e.message)}finally{busy=false;submit.disabled=false;if(d.open)draw()}}
  form.querySelector('[data-pick]').onclick=()=>{if(!busy)file.click()};
  form.querySelector('[data-auto]').onclick=()=>lock(auto);
  traceBtn.onclick=()=>{tracing=!tracing;note(tracing?'手指沿饭菜外缘拖画一圈，松手即可应用。':'');draw()};
  file.onchange=()=>lock(async()=>{const selected=file.files[0];if(!selected)return;note('正在处理照片…');const photo=await readPhoto(selected);a.photo=photo;await auto();file.value=''});
  form.oninput=e=>{const el=e.target;if(!el.name)return;a[el.name]=el.type==='checkbox'?el.checked:el.value;if(el.name!=='caption')draw()};
  form.onsubmit=e=>{e.preventDefault();lock(async()=>{if(!a.photo)throw Error('请先选择照片');const result=await write(date,'user',k,{...a,caption:form.elements.caption.value});d.close();announce(result.points?'已分享，获得 '+result.points+' 积分'+(result.unlocked.length?' · 解锁新成就':''):'分享已保存'+(result.unlocked.length?' · 解锁新成就':''))})};
  form.querySelector('[data-close]').onclick=()=>{if(!busy)d.close()};d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});d.addEventListener('close',()=>d.remove(),{once:true});(host.closest('#shell')||document.body).append(d);sync();d.showModal();
 }
 for(const [key,current] of wallRefreshes)if(!current.host.isConnected)wallRefreshes.delete(key);
 wallRefreshes.set(scopeKey,{host,render});render();
 return {render};
}
