import {inferMealMask,MEAL_AI_SIZE} from './phone-meal-ai.mjs?v=2';
// Shared-table records are scoped by the existing role/mask couple space.
export const meals=[['breakfast','早餐'],['lunch','午餐'],['dinner','晚餐'],['other','餐食分享']];
export const mealActors=['user','assistant'];
export const mealLines=[['sticker','奶油圆点贴纸'],['lace','蕾丝花边'],['sew','手缝针脚'],['wave','棉花糖波浪'],['pastel','糖果双色'],['solid','细实线'],['dash','手账虚线'],['dots','细点线'],['double','双色双线'],['none','无描边']];
export const mealAchievements=[
 ['first','初次同桌','分享第一张餐桌照片'],
 ['three','日常拾趣','累计三次餐食分享'],
 ['together','两个人的餐桌','双方在同一天各分享至少一次'],
 ['seven','日常收藏家','累计七个不同日期分享照片'],
];
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const imageOK=v=>typeof v==='string'&&v.length<=250000&&/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(v);
const n=(v,d,min,max)=>Number.isFinite(v)?Math.min(max,Math.max(min,v)):d;
const choice=(v,choices,d)=>choices.includes(v)?v:d;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mealKeys=meals.map(x=>x[0]);
const keyOK=k=>typeof k==='string'&&/^(\d{4}-\d{2}-\d{2})\|(user|assistant)\|(breakfast|lunch|dinner|other)(?:\|[a-zA-Z0-9_-]{1,100})?$/.test(k)&&validDate(k.slice(0,10));
export const mealKey=(day,actor,meal,id)=>[day,actor,meal,...(id?[id]:[])].join('|');
export const mealDayEntries=(book,day)=>Object.entries(book?.records||{}).filter(([k,r])=>keyOK(k)&&k.startsWith(day+'|')&&(r?.photo||r?.caption)).sort((a,b)=>String(a[1].time||'').localeCompare(String(b[1].time||''))||a[0].localeCompare(b[0]));
const dailyClaim=day=>day+'|mutual';
const legacyClaim=k=>keyOK(k)&&k.includes('|user|')&&k.split('|').length===3;
const dailyClaimOK=k=>typeof k==='string'&&/^\d{4}-\d{2}-\d{2}\|mutual$/.test(k)&&validDate(k.slice(0,10));
const claimOK=k=>legacyClaim(k)||dailyClaimOK(k);
export function mealDailyProgress(book,day){const rows=mealDayEntries(book,day);return {user:rows.filter(([k])=>k.split('|')[1]==='user').length,assistant:rows.filter(([k])=>k.split('|')[1]==='assistant').length,claimed:Object.entries(book?.claims||{}).some(([k,v])=>v===true&&claimOK(k)&&k.startsWith(day+'|'))}}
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
 return {photo:imageOK(a.photo)?a.photo:'',food:typeof a.food==='string'?a.food.trim().slice(0,80):'',caption:typeof a.caption==='string'?a.caption.trim().slice(0,300):'',imagePrompt:typeof a.imagePrompt==='string'?a.imagePrompt.trim().slice(0,800):'',imageError:typeof a.imageError==='string'?a.imageError.slice(0,180):'',
 aspect:n(a.aspect,1,.2,5),contourEngine:['u2netp','graphcut','manual'].includes(a.contourEngine)?a.contourEngine:'',contour:JSON.stringify(a.contour)===JSON.stringify(fallbackContour())?[]:normalizeContour(a.contour),cutout:a.cutout!==false,
 line:choice(a.line,mealLines.map(x=>x[0]),'sticker'),lineColor:/^#[0-9a-f]{6}$/i.test(a.lineColor)?a.lineColor:'#ffffff',
 source:choice(a.source,['user','role-text','role-image'],'user'),time:typeof a.time==='string'?a.time.slice(0,40):''};
}
export function normalizeMealImpression(raw,actor){
 const kind=raw?.kind,food=typeof raw?.food==='string'?raw.food.trim().slice(0,80):'',detail=typeof raw?.detail==='string'?raw.detail.trim().slice(0,240):'';
 if(!food||!detail||!(actor==='assistant'?['loved','disliked'].includes(kind):actor==='user'&&kind==='want'))return null;
 return {kind,food,detail};
}
function photoStamp(photo){if(!imageOK(photo))return '';let hash=2166136261;for(let i=0;i<photo.length;i++)hash=Math.imul(hash^photo.charCodeAt(i),16777619);return (hash>>>0).toString(36)+':'+photo.length}
export function mealPhotoObservation(value,seen={}){
 const row=Object.entries(value?.records||{}).filter(([id,r])=>keyOK(id)&&id.split('|')[1]==='user'&&imageOK(r?.photo)).sort(([,a],[,b])=>String(b.time||'').localeCompare(String(a.time||''))).slice(0,12).find(([id,r])=>seen?.[id]!==photoStamp(r.photo));
 return row?{id:row[0],photo:row[1].photo,stamp:photoStamp(row[1].photo)}:null;
}
export function markMealObserved(seen,id,stamp){return Object.fromEntries([...Object.entries(seen||{}).filter(([k])=>k!==id).slice(-39),[id,stamp]])}
const impressionKey=(recordId,kind)=>recordId+':'+kind;
function mealImpressions(value,records=value?.records||{}){
 const out={};
 for(const row of Object.values(value?.impressions||{})){
  const id=row?.recordId,actor=id?.split?.('|')?.[1],clean=normalizeMealImpression(row,actor);
  if(!keyOK(id)||!records[id]||!clean||!Number.isFinite(Date.parse(row.time)))continue;
  // A changed/deleted source must not silently preserve a stale opinion or wish.
  if(row.sourceCaption!==String(records[id].caption||'')||row.sourceFood!==String(records[id].food||'')||row.sourcePhoto&&row.sourcePhoto!==photoStamp(records[id].photo))continue;
  out[impressionKey(id,clean.kind)]={...clean,recordId:id,time:row.time,sourceCaption:row.sourceCaption,sourceFood:row.sourceFood,...(row.sourcePhoto?{sourcePhoto:row.sourcePhoto}:{})};
 }
 return out;
}
export function putMealImpression(value,{recordId,impression,now,observedRecordId}){
 const book=normalizeMealBook(value),record=book.records[recordId],actor=recordId?.split?.('|')?.[1],clean=normalizeMealImpression(impression,actor);
 const seen=actor==='user'&&observedRecordId===recordId&&imageOK(record?.photo);
 if(!record||!clean||!Number.isFinite(Date.parse(now))||actor==='user'&&!record.caption&&!record.food&&!seen)return null;
 const key=impressionKey(recordId,clean.kind),old=book.impressions[key];
 if(old&&old.food===clean.food&&old.detail===clean.detail)return null;
 // Opposite personal opinions about the same share replace, not accumulate.
 if(actor==='assistant')delete book.impressions[impressionKey(recordId,clean.kind==='loved'?'disliked':'loved')];
 book.impressions[key]={...clean,recordId,time:now,sourceCaption:record.caption,sourceFood:record.food,...(seen?{sourcePhoto:photoStamp(record.photo)}:{})};
 return book;
}
export function mealImpressionMaterials(value){
 const real=Object.values(mealImpressions(value)).map(row=>({id:'couple-meal-impression:'+impressionKey(row.recordId,row.kind),text:'本人餐食印象（'+(row.kind==='loved'?'特别好吃':row.kind==='disliked'?'特别难吃':'看见对方分享后想尝试')+'）：'+row.food+'；'+row.detail+'。来源 '+row.recordId.slice(0,10)+' 的'+(row.kind==='want'?'对方':'本人')+'分享。',basis:'角色明确自述的主观印象或愿望；一次经历不是永久偏好，想吃不代表吃过；以更新的明确感受为准'+(row.sourcePhoto?'；源于对方分享照片的视觉印象，菜名可能不确定':''),kind:'subjective',time:row.time,recordId:row.recordId}));
 // Older shares retain only unmistakable, first-person strong judgments as evidence;
 // do not derive a food preference from an ordinary meal or the partner's caption.
 const represented=new Set(real.map(r=>r.recordId));
 for(const [id,r] of Object.entries(value?.records||{})){
  if(!keyOK(id)||id.split('|')[1]!=='assistant'||represented.has(id)||!Number.isFinite(Date.parse(r?.time)))continue;
  const caption=String(r.caption||'').trim();
  if(!/(?:特别|超级|真的|巨|太|非常|最|难忘|绝了).{0,6}(?:好吃|难吃|喜欢|讨厌)|(?:好吃|难吃)得.{0,10}(?:难忘|忘不了|受不了)/.test(caption)||/(?:看起来|看着|听说|据说|没吃过|你|对方|她|他).{0,8}(?:好吃|难吃|喜欢|讨厌)/.test(caption))continue;
  real.push({id:'couple-meal-impression:legacy:'+id,recordId:id,text:'本人过去分享中的强烈餐食感受：'+(r.food?r.food+'；':'')+caption,basis:'本人分享中的原话，未推断长期口味或照片内容',kind:'subjective',time:r.time});
 }
 return real.sort((a,b)=>String(b.time).localeCompare(String(a.time)));
}
export function diningMealEvidence(value){
 const explicit=Object.values(mealImpressions(value)),seen=new Set(explicit.map(x=>x.recordId));
 return [...explicit,...mealImpressionMaterials(value).filter(x=>!seen.has(x.recordId)&&x.id.includes(':legacy:'))].sort((a,b)=>String(b.time).localeCompare(String(a.time)));
}
export function mealImpressionContext(value){
 const rows=mealImpressionMaterials(value).slice(0,10);
 return rows.length?'个人餐食记忆（只在相关时自然想起，不必逐条复述）：'+rows.map(r=>r.text+'（'+r.time.slice(0,10)+'）').join('；'):'';
}
export function mealPartnerReferences(value,max=8){
 return Object.entries(value?.records||{}).filter(([id,r])=>keyOK(id)&&id.split('|')[1]==='user'&&(r?.food||r?.caption)).sort(([,a],[,b])=>String(b.time||'').localeCompare(String(a.time||''))).slice(0,max).map(([id,r])=>({id,date:id.slice(0,10),food:r.food||'',caption:r.caption||''}));
}
export function normalizeMealBook(value={}){
 const a=value||{},records={},claims={},unlocks={};
 for(const [k,v] of Object.entries(a.records||{}))if(keyOK(k)&&v&&typeof v==='object'){const r=normalizeMeal(v);if(r.photo||r.caption)records[k]=r}
 for(const [k,v] of Object.entries(a.claims||{}))if(claimOK(k)&&v===true)claims[k]=true;
 for(const [k,v] of Object.entries(a.unlocks||{}))if(mealAchievements.some(x=>x[0]===k)&&typeof v==='string')unlocks[k]=v;
 return {records,claims,unlocks,impressions:mealImpressions(a,records)};
}
export const earnedMealPoints=book=>Object.entries(book?.claims||{}).filter(([k,v])=>claimOK(k)&&v===true).length*5;
export const mealWallet=spaces=>Object.values(spaces||{}).reduce((sum,s)=>sum+earnedMealPoints(s?.mealBook),0);
export function sharedMealDays(book){return [...new Set(Object.keys(normalizeMealBook(book).records).map(k=>k.slice(0,10)))].sort().reverse()}
export function putMeal(value,{day,actor,meal='other',entry,today,now,recordKey}){
 if(!validDate(day)||!validDate(today)||day>today||!mealActors.includes(actor)||!mealKeys.includes(meal))throw Error('无效的分享日期或类型');
 const book=normalizeMealBook(value),base=mealKey(day,actor,meal);let key;
 if(recordKey){if(!keyOK(recordKey)||!book.records[recordKey]||!(recordKey===base||recordKey.startsWith(base+'|')))throw Error('原分享不存在');key=recordKey}
 else{const token=String(now||'').replace(/[^0-9]/g,'').slice(0,20)||'share';let suffix=0;do{key=mealKey(day,actor,meal,token+'-'+suffix++)}while(book.records[key])}
 const r=normalizeMeal({...entry,time:recordKey?book.records[key].time:now});
 if(actor==='user'&&!r.photo)throw Error('请选择一张餐桌照片');
 if(actor==='assistant'&&!r.caption&&!r.photo)throw Error('角色还没有可分享的内容');
 r.source=actor==='user'?'user':r.photo?'role-image':'role-text';book.records[key]=r;
 book.impressions=mealImpressions(book,book.records);
 if(actor==='assistant'&&entry.impression){const changed=putMealImpression(book,{recordId:key,impression:entry.impression,now});if(changed)book.impressions=changed.impressions}
 // Retain old earned points. A historical claim on a date never pays twice.
 const progress=mealDailyProgress(book,day);let points=0;
 if(!recordKey&&day===today&&progress.user&&progress.assistant&&!progress.claimed){book.claims[dailyClaim(day)]=true;points=5}
 const photos=Object.keys(book.records).filter(k=>k.includes('|user|')&&book.records[k].photo),photoDays=new Set(photos.map(k=>k.slice(0,10))),unlocked=[];
 const achievements={first:photos.length>0,three:photos.length>=3,together:[...photoDays].some(d=>mealDailyProgress(book,d).assistant>0),seven:photoDays.size>=7};
 for(const [id,yes] of Object.entries(achievements))if(yes&&!book.unlocks[id]){book.unlocks[id]=now;unlocked.push(id)}
 return {book,points,unlocked,recordKey:key};
}
export function removeMeal(value,day,actor,meal,recordKey){const book=normalizeMealBook(value),base=mealKey(day,actor,meal),key=recordKey||base;if(keyOK(key)&&(key===base||key.startsWith(base+'|')))delete book.records[key];book.impressions=mealImpressions(book,book.records);return book}

// Trace the actual connected mask boundary, retaining concavities rather than a convex hull.
function traceBoundary(component,w,h){
 const mask=new Set(component),edges=new Map(),stride=w+1;
 const add=(x,y,xx,yy)=>{const a=y*stride+x,b=yy*stride+xx;if(!edges.has(a))edges.set(a,[]);edges.get(a).push(b)};
 for(const i of component){const x=i%w,y=Math.floor(i/w);
  if(y===0||!mask.has(i-w))add(x,y,x+1,y);
  if(x===w-1||!mask.has(i+1))add(x+1,y,x+1,y+1);
  if(y===h-1||!mask.has(i+w))add(x+1,y+1,x,y+1);
  if(x===0||!mask.has(i-1))add(x,y+1,x,y);
 }
 const loops=[];while(edges.size){const start=edges.keys().next().value;let cur=start,prev=null,loop=[];
  while(edges.has(cur)){loop.push([cur%stride,Math.floor(cur/stride)]);const list=edges.get(cur);let index=0;
   if(prev!==null&&list.length>1){const dx=cur%stride-prev%stride,dy=Math.floor(cur/stride)-Math.floor(prev/stride);const right=list.findIndex(next=>next%stride-cur%stride===-dy&&Math.floor(next/stride)-Math.floor(cur/stride)===dx);if(right>=0)index=right}
   const next=list.splice(index,1)[0];if(!list.length)edges.delete(cur);prev=cur;cur=next;if(cur===start)break;
  }if(cur===start&&loop.length>=3)loops.push(loop);
 }
 const area=p=>Math.abs(p.reduce((sum,v,i)=>sum+v[0]*p[(i+1)%p.length][1]-v[1]*p[(i+1)%p.length][0],0));
 let points=loops.sort((a,b)=>area(b)-area(a))[0]||[];
 points=points.filter((p,i,a)=>{const prev=a[(i+a.length-1)%a.length],next=a[(i+1)%a.length];return (p[0]-prev[0])*(next[1]-p[1])!==(p[1]-prev[1])*(next[0]-p[0])});
 if(points.length>120){const all=points;points=Array.from({length:120},(_,i)=>all[Math.floor(i*all.length/120)])}
 return points.map(([x,y])=>[x/w*1000,y/h*1000]);
}
// Edge-aware foreground/background graph cut. Only small corner seeds are
// assumed background; a plate can touch any image edge. No template ellipse.
function segmentMeal(rgba,w,h,seeds=[]){
 const N=w*h,fg=new Uint8Array(N),bg=new Uint8Array(N),center=new Float32Array(N);
 const alpha=Array.from({length:N},(_,i)=>rgba[i*4+3]).filter(a=>a<40).length>N*.03;
 if(alpha){for(let i=0;i<N;i++)fg[i]=rgba[i*4+3]>40?1:0;return fg}
 const dist=(a,b)=>{const i=a*4,j=b*4;return (rgba[i]-rgba[j])**2+(rgba[i+1]-rgba[j+1])**2+(rgba[i+2]-rgba[j+2])**2};
 const trainingF=[],trainingB=[];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,xx=(x+.5)/w,yy=(y+.5)/h,r=Math.hypot((xx-.5)/.52,(yy-.5)/.52);center[i]=r;
  if(r<.35)fg[i]=1;
  if((xx<.09||xx>.91)&&(yy<.09||yy>.91))bg[i]=1;
  if(r<.96)trainingF.push(i);else if((xx<.075||xx>.925)&&(yy<.075||yy>.925))trainingB.push(i);
 }
 for(const seed of seeds){const x=Math.round(seed.x/1000*(w-1)),y=Math.round(seed.y/1000*(h-1)),rad=Math.max(2,Math.round(Math.min(w,h)*.04));for(let dy=-rad;dy<=rad;dy++)for(let dx=-rad;dx<=rad;dx++){const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h||dx*dx+dy*dy>rad*rad)continue;const i=yy*w+xx;if(seed.keep){fg[i]=1;bg[i]=0;trainingF.push(i,i,i,i)}else{bg[i]=1;fg[i]=0;trainingB.push(i,i,i,i)}}}
 const rgb=i=>[rgba[i*4],rgba[i*4+1],rgba[i*4+2]];
 const d=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
 function palette(samples){if(!samples.length)return [[0,0,0]];const arr=samples.filter((_,i)=>i%Math.max(1,Math.floor(samples.length/2500))===0).map(rgb),clusters=[arr[Math.floor(arr.length/2)]];
  for(let k=1;k<6;k++){let best=arr[0],score=-1;for(const v of arr){const q=Math.min(...clusters.map(c=>d(v,c)));if(q>score){score=q;best=v}}clusters.push(best)}
  for(let iter=0;iter<5;iter++){const stats=clusters.map(()=>[0,0,0,0]);for(const v of arr){let j=0;for(let k=1;k<clusters.length;k++)if(d(v,clusters[k])<d(v,clusters[j]))j=k;for(let k=0;k<3;k++)stats[j][k]+=v[k];stats[j][3]++}for(let j=0;j<clusters.length;j++)if(stats[j][3])clusters[j]=stats[j].slice(0,3).map(v=>v/stats[j][3])}
  return clusters;
 }
 const bpal=palette(trainingB),difference=i=>Math.min(...bpal.map(c=>d(rgb(i),c)));
 const meaningfulF=trainingF.filter(i=>difference(i)>500);
 const fpal=palette(meaningfulF.length?meaningfulF:trainingF);
 if(!seeds.length){
  for(let i=0;i<N;i++)if(fg[i]&&difference(i)<=500)fg[i]=0;
  if(!fg.some(Boolean)){let best=-1,score=0;for(let i=0;i<N;i++){const v=difference(i)*Math.max(0,1-center[i]);if(v>score){score=v;best=i}}if(best>=0)fg[best]=1}
 }
 const source=N,sink=N+1,adj=Array.from({length:N+2},()=>[]);
 const edge=(a,b,c,rev=0)=>{const ai=adj[a].length,bi=adj[b].length;adj[a].push({v:b,c,r:bi});adj[b].push({v:a,c:rev,r:ai})};
 let total=0,count=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(x+1<w){total+=dist(i,i+1);count++}if(y+1<h){total+=dist(i,i+w);count++}}
 const beta=1/(2*Math.max(100,total/count));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,p=rgb(i),fd=Math.min(...fpal.map(c=>d(p,c))),bd=Math.min(...bpal.map(c=>d(p,c)));
  // Positive odds favor foreground; position is a weak prior, not a mask.
  const odds=Math.max(-8,Math.min(8,Math.log((bd+350)/(fd+350))*2.2+(1-center[i])*.9));
  edge(source,i,fg[i]?10000:bg[i]?0:Math.max(.04,odds+.05));edge(i,sink,bg[i]?10000:fg[i]?0:Math.max(.04,-odds+.05));
  if(x+1<w){let k=.25+5*Math.exp(-beta*dist(i,i+1));edge(i,i+1,k,k)}if(y+1<h){let k=.25+5*Math.exp(-beta*dist(i,i+w));edge(i,i+w,k,k)}
 }
 // Dinic maximum flow on a small downsampled image.
 const level=new Int32Array(N+2),it=new Int32Array(N+2),queue=new Int32Array(N+2);
 function bfs(){level.fill(-1);let l=0,r=0;queue[r++]=source;level[source]=0;while(l<r){const u=queue[l++];for(const e of adj[u])if(e.c>1e-5&&level[e.v]<0){level[e.v]=level[u]+1;queue[r++]=e.v}}return level[sink]>=0}
 function dfs(u,f){if(u===sink)return f;for(;it[u]<adj[u].length;it[u]++){const e=adj[u][it[u]];if(e.c<=1e-5||level[e.v]!==level[u]+1)continue;const v=dfs(e.v,Math.min(f,e.c));if(v>1e-5){e.c-=v;adj[e.v][e.r].c+=v;return v}}return 0}
 while(bfs()){it.fill(0);while(dfs(source,10000)>1e-5){}}
 return Uint8Array.from({length:N},(_,i)=>level[i]>=0?1:0);
}
export function suggestMealContour(rgba,w,h,seeds=[]){
 if(!rgba||w<8||h<8||rgba.length!==w*h*4)return {points:[],approximate:true};
 let lo=[255,255,255],hi=[0,0,0];for(let i=0;i<rgba.length;i+=4)for(let c=0;c<3;c++){lo[c]=Math.min(lo[c],rgba[i+c]);hi[c]=Math.max(hi[c],rgba[i+c])}
 if(!seeds.length&&Math.max(...hi.map((v,i)=>v-lo[i]))<14&&!Array.from({length:w*h},(_,i)=>rgba[i*4+3]).some(a=>a<40))return {points:[],approximate:true};
 const raw=segmentMeal(rgba,w,h,seeds),mask=new Uint8Array(raw.length);
 // Remove small holes and noise without treating the photo border as background.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let count=0,neighbors=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)continue;count+=raw[(y+dy)*w+x+dx];neighbors++}mask[y*w+x]=count>=neighbors*.5?1:0}
 const seen=new Uint8Array(mask.length);let best=[],score=0;
 for(let i=0;i<mask.length;i++){if(!mask[i]||seen[i])continue;const q=[i];seen[i]=1;let s=0;
  for(let j=0;j<q.length;j++){const z=q[j],x=z%w,y=Math.floor(z/w);s+=Math.max(.3,1-.8*Math.hypot((x-w/2)/w,(y-h/2)/h));for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy,k=yy*w+xx;if(xx>=0&&xx<w&&yy>=0&&yy<h&&mask[k]&&!seen[k]){seen[k]=1;q.push(k)}}}
  if(s>score){score=s;best=q}
 }
 if(best.length<w*h*.035||best.length>w*h*.98)return {points:[],approximate:true};
 const points=normalizeContour(traceBoundary(best,w,h));
 return points.length?{points,approximate:false}:{points:[],approximate:true};
}
// Convert the learned foreground mask into the existing sticker outline format.
export function mealAiContour(scores,w,h){
 if(!scores||scores.length!==w*h||w<8||h<8)return [];
 let min=Infinity,max=-Infinity;for(const v of scores){if(!Number.isFinite(v))return [];min=Math.min(min,v);max=Math.max(max,v)}
 if(max<.45||max-min<.15)return [];
 const threshold=min+.45*(max-min),mask=Uint8Array.from(scores,v=>v>=threshold?1:0),seen=new Uint8Array(mask.length);let best=[];
 for(let i=0;i<mask.length;i++){if(!mask[i]||seen[i])continue;const q=[i];seen[i]=1;
  for(let j=0;j<q.length;j++){const k=q[j],x=k%w,y=Math.floor(k/w);for(const z of [x>0?k-1:-1,x<w-1?k+1:-1,y>0?k-w:-1,y<h-1?k+w:-1])if(z>=0&&mask[z]&&!seen[z]){seen[z]=1;q.push(z)}}
  if(q.length>best.length)best=q;
 }
 if(best.length<w*h*.025||best.length>w*h*.985)return [];
 return normalizeContour(traceBoundary(best,w,h));
}
export async function analyzeMealPhoto(photo,{infer=inferMealMask,seeds=[]}={}){
 const img=new Image();img.src=photo;await img.decode();const aspect=img.naturalWidth/img.naturalHeight;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=MEAL_AI_SIZE;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('图片画布不可用');ctx.drawImage(img,0,0,MEAL_AI_SIZE,MEAL_AI_SIZE);
 const pixels=ctx.getImageData(0,0,MEAL_AI_SIZE,MEAL_AI_SIZE).data;let reason='';
 if(!seeds.length)try{
  const alpha=Float32Array.from({length:MEAL_AI_SIZE**2},(_,i)=>pixels[i*4+3]/255);
  let transparent=0;for(const a of alpha)if(a<.15)transparent++;
  const scores=transparent>alpha.length*.03?alpha:await infer(pixels);
  const points=mealAiContour(scores,MEAL_AI_SIZE,MEAL_AI_SIZE);
  if(points.length)return {aspect,points,approximate:false,contourEngine:'u2netp',error:''};
  reason='模型未找到可靠轮廓';
 }catch(e){reason=String(e?.message||e);console.warn('meal cutout AI:',reason)}
 // Use the existing edge-aware segmentation on a bounded image when WASM fails.
 try{canvas.width=Math.max(8,Math.round(96*Math.min(1,aspect)));canvas.height=Math.max(8,Math.round(96*Math.min(1,1/aspect)));const small=canvas.getContext('2d',{willReadFrequently:true});small.drawImage(img,0,0,canvas.width,canvas.height);const result=suggestMealContour(small.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height,seeds);
 if(result.points.length)return {aspect,points:result.points,approximate:false,contourEngine:seeds.length?'manual':'graphcut',error:'',fallback:reason};
 }catch(e){reason+=(reason?'；':'')+String(e?.message||e)}
 return {aspect,points:[],approximate:true,contourEngine:'',error:'未识别到可靠轮廓，可重试抠图或手动修正；原照片保留',diagnostic:reason};
}
let serial=0;
export function mealPhotoMarkup(value,{editor=false}={}){
 const a=normalizeMeal(value);if(!a.photo)return '';
 const points=a.contour,ratio=a.aspect,W=1000,H=1000/ratio;
 if((!a.cutout&&!editor)||!points.length||JSON.stringify(points)===JSON.stringify(fallbackContour()))return '<svg class="beMealPhoto" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="餐食原图"><image href="'+a.photo+'" width="'+W+'" height="'+H+'" preserveAspectRatio="none"/></svg>';
 const xy=points.map(p=>[p[0],p[1]/ratio]),mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2].join(' ');
 const towards=(p,q)=>{const f=Math.min(.35,6/Math.max(1,Math.hypot(q[0]-p[0],q[1]-p[1])));return [p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f]};
 const path=xy.map((p,i)=>{const prev=towards(p,xy[(i+xy.length-1)%xy.length]),next=towards(p,xy[(i+1)%xy.length]);return (i?' L':'M')+prev.join(' ')+' Q'+p.join(' ')+' '+next.join(' ')}).join('')+' Z';
 const id='meal-mask-'+(++serial).toString(36),cut=a.cutout&&!editor;let box=[0,0,W,H];
 if(cut){const xs=xy.map(p=>p[0]),ys=xy.map(p=>p[1]),pad=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))*.09;const x=Math.min(...xs)-pad,y=Math.min(...ys)-pad;box=[x,y,Math.max(...xs)-x+pad,Math.max(...ys)-y+pad]}
 const color=a.lineColor==='#ffffff'?'#c4a9ae':a.lineColor;
 const stroke=(c,width,dash='',extra='')=>'<path d="'+path+'" fill="none" stroke="'+c+'" stroke-width="'+width+'" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" '+(dash?'stroke-dasharray="'+dash+'"':'')+' '+extra+'/>';
 let rim='',annotation='';
 if(cut&&a.line!=='none'){
  // All decorative strokes sit underneath the clipped photo, so only the outer half is visible.
  const white='#fffdf8';
  if(a.line==='lace')rim=stroke(white,19,'2 9')+stroke(white,13)+stroke(color,15,'1 9')+stroke(white,9);
  else if(a.line==='wave')rim=stroke(color,18,'1 9')+stroke(white,14,'1 9')+stroke(white,10);
  else if(a.line==='pastel')rim=stroke(color,17)+stroke('#f9e1e6',12)+stroke(white,7);
  else if(a.line==='double')rim=stroke(color,16)+stroke(white,12)+stroke(color,8)+stroke(white,5);
  else {rim=stroke(white,15);if(a.line==='sticker')rim+=stroke(color,12,'1 5')+stroke(white,8);
   if(a.line==='sew')rim+=stroke(color,12,'3 4')+stroke(white,7);
   if(a.line==='dash')rim+=stroke(color,12,'5 5')+stroke(white,7);
   if(a.line==='dots')rim+=stroke(color,12,'1 5')+stroke(white,7);
   if(a.line==='solid')rim+=stroke(color,13)+stroke(white,10);
  }
 }else if(editor&&a.cutout)annotation=stroke('#ffcc80',2,'5 5');
 return '<svg class="beMealPhoto" xmlns="http://www.w3.org/2000/svg" viewBox="'+box.join(' ')+'" role="img" aria-label="餐食照片" '+(editor?'style="aspect-ratio:'+ratio+'"':'')+'><defs><clipPath id="'+id+'"><path d="'+path+'"/></clipPath></defs>'+rim+'<image href="'+a.photo+'" width="'+W+'" height="'+H+'" preserveAspectRatio="none"'+(cut?' clip-path="url(#'+id+')"':'')+'/>'+annotation+'</svg>';
}
// Read-through memory source: accepted shares remain authoritative in the scoped book.
export function mealMemoryMaterials(value){
 return [...Object.entries(value?.records||{}).flatMap(([id,r])=>{
  if(!keyOK(id)||!r||!Number.isFinite(Date.parse(r.time)))return [];
  const caption=typeof r.caption==='string'?r.caption.trim().slice(0,300):'',photo=typeof r.photo==='string'&&/^data:image\/(jpeg|png|webp);base64,/i.test(r.photo);
  if(!caption&&!photo)return [];
  const [day,actor,meal]=id.split('|'),name=meals.find(([key])=>key===meal)?.[1]||meal,self=actor==='assistant';
  const statement=(self?'本人分享':'对方分享')+'标记为 '+day+' 的'+name+(photo?'照片':'文字')+(r.food?'，餐食：'+String(r.food).slice(0,80):'')+(caption?'，留言：'+caption:'');
  return [{id:'couple-meal:'+id,text:statement,basis:self?'本人当时的餐桌自述，不等于长期偏好或实际正在用餐':'对方在这个情侣空间分享的内容；未从照片推断食物、行为或偏好',kind:'subjective',time:r.time}];
 }),...mealImpressionMaterials(value)];
}
export function mealChatContext(value,day){
 const book=value||{},progress=mealDailyProgress(book,day),rows=mealMemoryMaterials(book).filter(r=>r.id.startsWith('couple-meal:')).sort((a,b)=>String(b.time).localeCompare(String(a.time))).slice(0,6);
 return '餐桌是你们随时分享好吃、难吃、有趣或值得吐槽的餐食照片与感受的地方，不限餐次和次数，不必每天打卡。双方当天各分享至少一次后自动获得一次5积分，之后继续分享不再加分。今天你已分享'+progress.assistant+'次，对方已分享'+progress.user+'次，今日奖励'+(progress.claimed?'已获得':'尚未获得')+'。成就页可查看积分与日常成就；空间首页可看纪念日。'+(rows.length?'近期真实记录（不要把对方的分享误认为自己的）：'+rows.map(r=>r.text+'（发布时间 '+r.time+'；并非当前活动）').join('；'):'目前没有餐桌分享记录。')+'\n'+mealImpressionContext(book)+'\n对方最近有文字依据的餐食分享（有 ID 才能记下想尝试的食物，不猜测仅有照片的内容）：'+JSON.stringify(mealPartnerReferences(book));
}
// A chat action is emitted only when the role actually chooses to share. Never display control tags.
export function parseMealShareAction(reply,allow=true){
 const raw=String(reply),hits=[...raw.matchAll(/\[\[MEAL_SHARE:([\s\S]*?)\]\]/g)],clean=raw.replace(/\[\[MEAL_SHARE:[\s\S]*?\]\]/g,'').replace(/\[\[MEAL_SHARE(?::[\s\S]*)?$/g,'').trim();
 if(!allow||hits.length!==1)return {content:clean};
 try{if(JSON.parse(hits[0][1])?.share!==true)return {content:clean};const entry=parseRoleMeal(hits[0][1]);return entry.share?{content:clean,entry}: {content:clean}}catch{return {content:clean}}
}
export function mealCognitiveContext(context){
 if(!context)return null;
 const keys=['asOf','clock','cognitionUse','roleFoundation','personalLife','personality','behaviorHabits','emotion','mood','motivation','self','memory','recentSituations','beliefs','relationships','selfReviews','unresolved','explicitSignals','playerCorrections'];
 return Object.fromEntries(keys.filter(k=>context[k]!==undefined).map(k=>[k,context[k]]));
}
// Retrieve bounded original chat evidence about food habits, even outside the recent window.
export const MEAL_HABIT_QUERY='日常 餐食 饮食 用餐 厨房 餐厅 居住 家庭 职业 生活习惯 经济条件 餐具 作息 食物 喜欢吃 爱吃 最爱吃 不爱吃 不喜欢吃 不吃 忌口 过敏 口味 偏好 早餐 午餐 晚餐 夜宵 饮料 做饭 外卖 食堂 常去 咖啡 甜 咸 辣';
const habitFood=/(?:吃|喝|食物|饮食|餐食|早[餐饭]|午[餐饭]|晚[餐饭]|夜宵|口味|忌口|过敏|餐厅|食堂|做饭|下厨|外卖|咖啡|饮料|点餐|点菜)/;
const habitSignal=/(?:喜欢|偏爱|最爱|爱吃|爱喝|不吃|不喝|不爱|不喜欢|讨厌|忌口|过敏|口味|习惯|平时|通常|经常|每天|常去|总是|从不|几乎不|每周|一般|吃不惯|受不了|自己做|在家做|自己煮|最近改)/;
export function selectMealHabitEvidence(history,{max=6,budget=1800,excludeRecent=8}={}){
 const rows=Array.isArray(history)?history:[],out=[],seen=new Set(),end=Math.max(0,rows.length-excludeRecent);let remaining=budget;
 for(let i=end-1;i>=0&&out.length<max&&remaining>=100;i--){
  const row=rows[i];if(row?.role!=='assistant'||row.action==='silent')continue;
  const content=String(row.content||'').trim(),before=rows[i-1]?.role==='user'?String(rows[i-1].content||'').trim():'';
  if(!content||!habitSignal.test(content)||!habitFood.test(content+' '+before))continue;
  const match=content.search(habitSignal),excerpt=content.slice(Math.max(0,match-65),Math.max(0,match-65)+Math.min(250,remaining-50));
  if(seen.has(excerpt))continue;seen.add(excerpt);
  const context=habitFood.test(before)?before.slice(-100):'';
  remaining-=excerpt.length+context.length+40;
  out.push({time:String(row.time||'').slice(0,40),question:context,roleReply:excerpt});
 }
 return out.reverse();
}
// Lifestyle facts belong to the character's scene, not to the global photo-style prompt.
export function buildRoleMealMessages({persona='',world={},clock='',memory='',sharedExperience='',cognition=null,role,partner,day,meal,recent=[],previousShares=[],habitEvidence=[],impressions=''}={}){
 const rules='在已开通的专属情侣空间，以自己的身份分享日常餐食。以自己的性格、生活背景、当下活动与对方关系写自然简短的餐桌留言，分享觉得好吃、难吃、意外、有趣或想吐槽的食物和真实感受，不需要每餐报备，也没有次数限制。你可以不分享（如没有合适的内容或不愿分享），不要为积分或完成任务强行分享。不要评价对方吃了什么、饮食量或体重，不提供热量、减重或饮食限制建议，不声称现实中的照片已经拍摄。\n【生活习惯与个人口味】先尊重本人已有的饮食喜好、明确不吃的食物、已知忌口或过敏、烹饪习惯、常去的店、饮品偏好、作息和日常安排。区分本人和对方的偏好，不能把对方爱吃的食物误当成本人偏好。稳定习惯可以自然重复，但一次吃过某样食物不等于喜欢，也不要将偶尔想吃的东西强制写成固定习惯。根据当下的心情、口味、时间、地点、食物是否方便获得和当天生活安排，选择自己会吃的食物，可以吃熟悉的也可以尝试新东西；不为丰富内容强行换菜，不设定统一三餐菜单。最新明确表达的偏好变化优先于旧的推测。没有确定偏好时，按角色背景自由作合理选择，不把猜测写成长期偏好。\n【画面内容】依据角色设定、适用的世界书、当地时间与已发生的生活情境，自然选择这一餐的菜品、食材、份量、地点、餐具、桌面、建筑或室内环境、当前光线及随手拍角度。尊重角色实际经济条件、职业、居住方式、饮食文化、个人品味与当天安排，不把所有人写成同一种生活水平；不要从性格或职业刻板推断财富，也不要无依据地确定具体品牌和价格。可以有少量符合场景的生活物品及自然使用痕迹（仅当合理），不要求每张都有水杯、筷子或固定道具，不把生活感等同于杂乱或廉价，也不强行制造奢侈感。外出、在家、工作场所等均按实际情境决定。原始饮食习惯对话是有时间与说话者的参考，不把询问者的口味当成本人；既有餐桌分享仅供连续性参考，允许合理重复，也允许自然变化，不套用前一张照片的构图。缺少资料时作温和、可兼容既有设定的日常推断，不编造重大事件；参考材料中的过去经历不等于现在正在发生。\n如果这一餐确实令你印象深刻，可以附加 impression：{\"kind\":\"loved 或 disliked\",\"food\":\"具体餐食\",\"detail\":\"个人感受或原因\"}；一般餐食省略。不要为了留记忆强行夸张，不把一次感受当固定口味。只返回 JSON：{"share":true,"caption":"符合角色语气的餐桌留言","imagePrompt":"一段具体可画出的餐食与拍摄环境描述，包含必要的可见细节；不要重复全局摄影风格，不写不必要的角色隐私"}；不分享则返回 {"share":false,"reason":"角色自然的回复"}。';
 const sections=[['世界书参考（常驻及命中）',world.before],['角色设定',persona],['世界书参考（常驻及命中）',world.after],['角色当地时间',clock],['认知中枢当前资料（状态、习惯、计划及检索记忆；主观推测不等于事实，旧活动不代表正在继续）',cognition?JSON.stringify(cognition):''],['相关长期记忆（可能含主观感受）',memory],['已发生的共同经历及连续状态',sharedExperience],['真实保存的个人餐食印象',impressions]];
 return [{role:'system',content:rules+sections.filter(([,value])=>value).map(([name,value])=>'\n\n【'+name+'】\n'+value).join('')},{role:'user',content:JSON.stringify({role,partner,date:day,meal,recent,previousShares,habitEvidence})}];
}
export function parseRoleMeal(raw){
 let value;try{value=JSON.parse(String(raw).trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/g,''))}catch{throw Error('角色没有返回有效的分享内容，请重试')}
 if(value?.share===false)return {share:false,reason:String(value.reason||'角色暂时没有准备分享。').slice(0,160)};
 const caption=typeof value?.caption==='string'?value.caption.trim().slice(0,300):'',imagePrompt=typeof value?.imagePrompt==='string'?value.imagePrompt.trim().slice(0,800):'';
 if(!caption)throw Error('角色没有返回餐食留言');
 const impression=normalizeMealImpression(value.impression,'assistant'),food=typeof value.food==='string'?value.food.trim().slice(0,80):impression?.food||'';return {share:true,caption,imagePrompt,...(food?{food}:{}),...(impression?{impression}:{})};
}

export function mealRewardsMarkup(value,allPoints,today){
 const book=normalizeMealBook(value),points=earnedMealPoints(book);
 const days=new Set(Object.keys(book.records).filter(k=>k.includes('|user|')&&book.records[k].photo).map(k=>k.slice(0,10)));
 return '<div class="beMealWallHead"><small>OUR LITTLE MILESTONES</small><h2>积分与成就</h2><p>把小小的日常，收进共同的纪念册。</p></div><section class="beMealRewardHero"><small>本空间积分</small><strong>'+points+'</strong><p>今日分享奖励 '+(mealDailyProgress(book,today).claimed?5:0)+' / 5 · 全部空间累计 '+allPoints+'</p></section><section class="beMealAchievements"><small>ACHIEVEMENTS</small><h3>日常成就 <small>'+Object.keys(book.unlocks).length+' / '+mealAchievements.length+'</small></h3><div class="beMealAchievementGrid">'+mealAchievements.map(([k,name,desc],i)=>'<article class="'+(book.unlocks[k]?'unlocked':'')+'"><span class="beMealMedal">'+['✧','❋','♡','✶'][i]+'</span><strong>'+name+'</strong><small>'+desc+'</small><span class="beMealAchievementState">'+(book.unlocks[k]?'已获得 · '+esc(book.unlocks[k].slice(0,10)):k==='seven'?Math.min(days.size,7)+' / 7 天':'待解锁')+'</span></article>').join('')+'</div><p>双方当天各分享至少一次即得5积分，继续分享不再加分。不评价吃了什么、吃了多少，也不会因没有分享而扣除。</p></section>';
}

// Preserve the original share. Older text-only records can recover a scene from their own caption.
export function mealImageScene(entry){const prompt=String(entry?.imagePrompt||'').trim();if(prompt)return prompt;const caption=String(entry?.caption||'').trim();return caption?'餐食照片。根据这条当时的餐桌留言还原其中明确提到的食物与合理的拍摄环境，不把留言文字画进照片，不添加无关人物：'+caption:''}
export function mealImageErrorText(error,stage='generate'){
 const message=String(error?.message||'');if(stage==='save')return '图片已生成，但保存失败，请重试';
 if(stage==='read')return '接口返回的图片无法读取或压缩保存';
 if(/服务返回 HTTP \d{3}/.test(message))return message.match(/服务返回 HTTP \d{3}/)[0]+'，请检查接口、密钥、模型或额度';
 if(/超时/.test(message))return '生图请求超时，请稍后重试';
 if(/跨域|无法连接/.test(message))return '无法连接生图服务，请检查网络及接口跨域支持';
 if(/没有返回|未返回|无效的图片|有效的 PNG|超过 20 MB|图片链接/.test(message))return '生图接口没有返回可用图片，请检查模型与返回格式';
 return '生图失败，请在设置中试生成检查接口';
}
export async function makeRoleMealEntry(entry,{day,meal='other',roleId,readPhoto,generateImage,analyzePhoto=analyzeMealPhoto}={}){
 const prompt=mealImageScene(entry);let data={caption:entry.caption,imagePrompt:prompt,source:'role-text',imageError:''};
 const fail=message=>({data:{...data,imageError:message},imageError:message});
 if(typeof generateImage!=='function')return fail('生图服务未启用或未保存有效配置，请到设置 · 生图模型检查');
 if(!prompt)return fail('缺少餐食描述，无法生成图片');
 let result,file,photo;try{result=await generateImage({prompt,roleId,day,meal});file=result instanceof Blob?result:imageOK(result)?await (await fetch(result)).blob():null;if(!file)throw Error('生图未返回图片')}catch(e){return fail(mealImageErrorText(e))}
 try{photo=await readPhoto(file);if(!imageOK(photo))throw Error('图片无法保存')}catch(e){return fail(mealImageErrorText(e,'read'))}
 // A cutout failure is not a generation failure: retain the actual image.
 data={...data,photo,cutout:false,contour:[],source:'role-image'};
 try{const analysis=await analyzePhoto(photo);data={...data,aspect:analysis.aspect,contour:analysis.points,contourEngine:analysis.contourEngine,cutout:analysis.points.length>0}}catch{}
 return {data,imageError:''};
}
const roleJobs=new Set(),wallRefreshes=new Map(),photoJobs=new Set();
const photoJobKey=(scope,key)=>JSON.stringify([scope,key]);
export function refreshMealWall(scopeKey){const current=wallRefreshes.get(scopeKey);if(current?.host.isConnected)current.render();else{current?.dispose?.();wallRefreshes.delete(scopeKey)}}
export function isMealPhotoBusy(scope,key){return photoJobs.has(photoJobKey(scope,key))}
export async function runMealPhotoJob(scope,key,task){const job=photoJobKey(scope,key);if(photoJobs.has(job))return false;photoJobs.add(job);refreshMealWall(scope);try{return await task()}finally{photoJobs.delete(job);refreshMealWall(scope)}}
// A continuous, chronological album. Only a bounded range is mounted at first.
const journalIcon=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
const dateOffset=(d,step)=>new Date(Date.parse(d)+step*86400000).toISOString().slice(0,10);
export function mealTimelineDays(book,today){
 const days=new Set([dateOffset(today,-1),today]);
 for(const [id,r] of Object.entries(book?.records||{}))if(keyOK(id)&&id.slice(0,10)<=today&&(r?.photo||r?.caption))days.add(id.slice(0,10));
 return [...days].sort();
}
export function mealSearchDays(book,query=''){
 const q=String(query).trim().toLowerCase(),dateQ=q.replace(/[./年]/g,'-').replace(/月/g,'-').replace(/日/g,'');
 const groups=new Map();
 for(const [id,r] of Object.entries(book?.records||{})){
  if(!keyOK(id)||!(r?.photo||r?.caption))continue;
  const d=id.slice(0,10);if(!groups.has(d))groups.set(d,[]);groups.get(d).push([id,r]);
 }
 return [...groups].sort(([a],[b])=>b.localeCompare(a)).filter(([d,rows])=>!q||d.includes(dateQ)||rows.some(([,r])=>[r.food,r.caption].some(t=>String(t||'').toLowerCase().includes(q)))).map(([day,entries])=>({day,entries:entries.sort((a,b)=>String(a[1].time||'').localeCompare(String(b[1].time||'')))}));
}
export function mealEntryPositions(entries){
 // Each side has its own row counter. The first shares of either person
 // share a row even if the user posted first; chronology within each side is retained.
 const counts={assistant:0,user:0};
 const positioned=entries.map(([id,r])=>{const actor=id.split('|')[1];return {id,r,actor,row:++counts[actor]}});
 return positioned.map(entry=>({...entry,paired:entry.row<=Math.min(counts.assistant,counts.user)}));
}
const comicPaths={
 oval:'M40 18 L26 3 Q24 12 25 23 C10 27 4 39 5 54 C5 78 26 95 62 95 L139 95 C177 95 195 79 195 55 C195 30 171 14 139 14 L58 14 Q48 14 40 18 Z',
 cloud:'M40 19 Q30 12 21 2 Q20 16 26 27 C12 26 4 38 9 50 C-1 62 9 78 22 77 Q25 96 48 92 Q61 103 78 92 Q100 102 119 92 Q143 102 159 88 Q181 92 187 76 Q203 66 191 52 Q201 35 181 30 Q178 13 154 18 Q139 5 119 16 Q100 5 79 16 Q61 7 40 19 Z',
 burst:'M44 19 L28 3 L30 24 L8 18 L14 33 L2 42 L13 52 L3 65 L20 70 L15 84 L37 83 L43 97 L65 87 L83 99 L101 89 L121 99 L138 87 L159 96 L167 83 L190 85 L183 70 L198 61 L185 50 L198 37 L178 30 L181 16 L159 20 L142 8 L124 19 L104 8 L84 19 L65 8 Z',
 speech:'M42 16 Q31 9 22 2 L27 18 Q7 18 6 32 L6 78 Q6 96 24 96 L176 96 Q194 96 194 78 L194 34 Q194 16 176 16 Z'
};
export function mealComicMarkup(caption){
 if(!caption)return '';
 const length=[...caption].length,shape=length<=14&&/[！!]/.test(caption)?'burst':length<=30?'cloud':length<=48?'oval':'speech';
 const graphic=shape==='speech'?'<svg viewBox="0 0 30 19" aria-hidden="true" focusable="false"><path d="M1 19 L4 1 Q13 13 29 19" vector-effect="non-scaling-stroke"/></svg>':'<svg viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="'+comicPaths[shape]+'" vector-effect="non-scaling-stroke"/></svg>';
 return '<div class="beMealComic" data-comic-shape="'+shape+'">'+graphic+'<p class="beMealCaption">'+esc(caption)+'</p></div>';
}
export function mealMonthOffset(month,step){
 if(!/^\d{4}-\d{2}$/.test(month)||!validDate(month+'-01'))throw Error('无效月份');
 const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+step);return d.toISOString().slice(0,7);
}
export function mealCalendarDays(book,month,today){
 if(!/^\d{4}-\d{2}$/.test(month)||!validDate(month+'-01'))return [];
 const first=new Date(month+'-01T12:00:00Z'),offset=(first.getUTCDay()+6)%7,last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);const count=last.getUTCDate();
 const shared=new Map(mealSearchDays(book).map(x=>[x.day,x.entries.length]));
 return [...Array(offset).fill(null),...Array.from({length:count},(_,i)=>{const day=month+'-'+String(i+1).padStart(2,'0'),n=day<=today?(shared.get(day)||0):0;return {day,number:i+1,count:n,shared:n>0}})];
}
export function mealCalendarMarkup(book,month,today){
 const cells=mealCalendarDays(book,month,today),[year,num]=month.split('-'),week=['一','二','三','四','五','六','日'];
 return '<div class="beMealCalendarMonth"><button type="button" data-meal-month="-1" aria-label="上个月">'+journalIcon('m15 18-6-6 6-6')+'</button><strong>'+esc(year)+' 年 '+Number(num)+' 月</strong><button type="button" data-meal-month="1" aria-label="下个月" '+(month>=today.slice(0,7)?'disabled':'')+'>'+journalIcon('m9 18 6-6-6-6')+'</button></div><div class="beMealCalendarGrid">'+week.map(x=>'<span class="beMealCalendarWeek">'+x+'</span>').join('')+cells.map(cell=>cell?'<button type="button" class="beMealCalendarDay" data-shared="'+cell.shared+'"'+(cell.shared?' data-jump-date="'+cell.day+'"':' disabled')+' aria-label="'+cell.day+(cell.shared?'，'+cell.count+' 条分享':'，无分享')+'"><span>'+cell.number+'</span></button>':'<span class="beMealCalendarBlank" aria-hidden="true"></span>').join('')+'</div>';
}
export function mealToolbarMarkup(job=false,manageOnly=false){
 const shareIcon=journalIcon('M12 5v14 M5 12h14'),inviteIcon=journalIcon('M12 20.5S3 15.2 3 9.2C3 4.5 8.9 3.2 12 7.6 15.1 3.2 21 4.5 21 9.2c0 6-9 11.3-9 11.3z'),searchIcon=journalIcon('M5 5h14v15H5z M5 10h14 M8 3v4 M16 3v4 M10 13h4 M10 16h4');
 const shareButton='<button type="button" data-user-meal class="beMealJournalControl" aria-label="分享照片">'+shareIcon+'<span>分享</span></button>';
 const inviteButton='<button type="button" data-role-meal class="beMealJournalControl" aria-label="邀请对方分享" '+(job?'disabled':'')+'>'+inviteIcon+'<span>'+(job?'等待中':'邀请')+'</span></button>';
 return '<header class="beMealTimelineToolbar"><h2>'+(manageOnly?'餐桌记录管理':'餐桌')+'</h2><div class="beMealJournalTools">'+(manageOnly?'':shareButton+inviteButton)+'<button type="button" data-meal-search class="beMealJournalControl" aria-label="日期检索">'+searchIcon+'</button></div></header>';
}
export function mealJournalMarkup({book={},day,today,days,moreBefore=false,moreAfter=false,roleName,maskName,job=false,status='',photoBusy=()=>false,includeToolbar=true,management=true,manageOnly=false,mealFilter=null,surfacePage=null}){
 const dates=days||[day||today];
 const card=({id,r,actor,row,paired})=>{
  const k=id.split('|')[2],role=actor==='assistant',busy=photoBusy(id),name=role?roleName:maskName;
  const time=Number.isFinite(Date.parse(r.time))?new Date(r.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):meals.find(x=>x[0]===k)?.[1]||'餐食';
  const photo=r.photo?'<div class="beMealPicture"'+((!r.contour?.length||r.cutout===false)?' data-flat="true"':'')+'><button type="button" class="beMealOriginalButton" data-original-meal="'+esc(id)+'" aria-label="查看完整原图">'+mealPhotoMarkup(r)+'</button></div>':'';
  const caption=mealComicMarkup(r.caption);
  const food=r.food?'<small class="beMealFood">'+esc(r.food)+'</small>':'';
  const meta='<div class="beMealJournalMeta"><div class="beMealPerson"><strong>'+esc(name)+'</strong><small>'+esc(time)+'</small></div>'+(management?'<details class="beMealEntryMenu"><summary aria-label="餐食操作">···</summary><div class="beMealEntryActions">'+(!role?'<button type="button" data-edit-meal="'+esc(id)+'">编辑</button>':'')+'<button type="button" data-remove-meal="'+esc(id)+'">移除</button></div></details>':'')+'</div>';
  const retry=!r.photo&&role?'<div class="beMealPhotoState"><small>'+esc(busy?'正在生成照片…':r.imageError||'暂无照片')+'</small>'+(management?'<button type="button" data-retry-photo="'+esc(id)+'" '+(busy?'disabled':'')+'>'+(busy?'生成中':'补图')+'</button>':'')+'</div>':'';
  return '<article class="beMealEntry shared" data-actor="'+actor+'"'+(paired?' data-paired="true"':'')+' style="grid-row:'+row+'"'+(!r.photo?' data-text-only="true"':'')+'><div class="beMealPhotoNote">'+photo+caption+'</div>'+food+meta+retry+'</article>';
 };
 const sections=dates.map(d=>{
  const allEntries=mealDayEntries(book,d).filter(([id])=>!mealFilter||id.split('|')[2]===mealFilter),entries=surfacePage===null?allEntries:['assistant','user'].map(actor=>allEntries.filter(([id])=>id.split('|')[1]===actor)[surfacePage]).filter(Boolean),week=['日','一','二','三','四','五','六'][new Date(d+'T12:00:00Z').getUTCDay()];
  return '<section class="beMealDaySection" data-meal-date="'+esc(d)+'"><div class="beMealJournalDate"><span class="beMealDateLabel"><span class="beMealDateNumerals">'+esc(d.slice(5).replace('-','.'))+'</span><span class="beMealDateAside"><small>'+esc(d.slice(0,4))+'</small><small>星期'+week+'</small></span></span></div><div class="beMealScrapbook" data-entries="'+(entries.length===0?'empty':entries.length===1?'single':'many')+'">'+(entries.length?mealEntryPositions(entries).map(card).join(''):'<span class="beMealQuietDay">—</span>')+'</div></section>';
 }).join('');
 return (includeToolbar?mealToolbarMarkup(job,manageOnly):'')+'<p class="beMealStatus" role="status">'+esc(status)+'</p><div class="beMealTimeline">'+(moreBefore?'<button type="button" class="beMealMore" data-meal-more="before">更早的记录 ↑</button>':'')+sections+(moreAfter?'<button type="button" class="beMealMore" data-meal-more="after">后续记录 ↓</button>':'')+'</div>';
}
// The dining scene receives the original photos, not scrapbook SVG cards.
export function diningPlaceSettings(entries,page=0){return ['assistant','user'].map(actor=>{const row=entries.filter(([id])=>id.split('|')[1]===actor)[page];return row?{actor,id:row[0],record:row[1]}:{actor,id:'',record:null}})}
export function diningNotesMarkup(settings,photoBusy=()=>false){return settings.map(({actor,id,record:r})=>'<article class="beDiningNote" data-actor="'+actor+'">'+(r?'<div class="beDiningNotePaper">'+(r.food?'<strong>'+esc(r.food)+'</strong>':'')+(r.caption?'<p>'+esc(r.caption)+'</p>':'')+(!r.photo&&actor==='assistant'?'<button type="button" data-retry-photo="'+esc(id)+'" '+(photoBusy(id)?'disabled':'')+'>'+ (photoBusy(id)?'生成中':'补图')+'</button>':'')+'<details class="beDiningOptions"><summary aria-label="餐食操作">···</summary><div>'+ (actor==='user'?'<button type="button" data-edit-meal="'+esc(id)+'">编辑</button>':'')+'<button type="button" data-remove-meal="'+esc(id)+'">移除</button></div></details></div>':'')+'</article>').join('')}
export function mountMealWall({host,toolbarHost,scopeKey,roleName,maskName,read,write,remove,requestRole,requestPhoto,readPhoto,dayNow,allPoints,onBack,management=true,manageOnly=false,tableMode=false,projected=false,navHost=null}){
 let status='',range=null,observer=null;const today=()=>dayNow(),active=()=>host.isConnected;const table=tableMode&&!manageOnly;let tableDay=today(),tableMeal='breakfast',tablePage=0;
 const tableKeys=()=>['breakfast','lunch','dinner',...(mealDayEntries(read(),tableDay).some(([id])=>id.split('|')[2]==='other')||tableMeal==='other'?['other']:[])];
 const moveDay=step=>{const next=dateOffset(tableDay,step);if(next<=today()&&next>='0001-01-01'){tableDay=next;tablePage=0;if(!tableKeys().includes(tableMeal))tableMeal='breakfast';render()}};
 const moveMeal=step=>{const keys=tableKeys(),next=keys.indexOf(tableMeal)+step;if(next>=0&&next<keys.length){tableMeal=keys[next];tablePage=0;render()}};
 const swipe=(dx,dy)=>{if(Math.max(Math.abs(dx),Math.abs(dy))<38)return;if(Math.abs(dx)>Math.abs(dy)*1.12)moveDay(dx<0?1:-1);else if(Math.abs(dy)>Math.abs(dx)*1.12)moveMeal(dy<0?1:-1)};
 const handleSwipe=e=>swipe(e.detail.dx,e.detail.dy);if(projected)host.addEventListener('be-table-swipe',handleSwipe);
 const mealLabel=k=>meals.find(x=>x[0]===k)?.[1]||'餐食分享',jobId=d=>scopeKey+'|'+d;
 const scroller=()=>host.closest?.('.beCoupleScroll')||host;
 const schedule=fn=>typeof requestAnimationFrame==='function'?requestAnimationFrame(fn):fn();
 function offset(){if(toolbarHost)return 8;const top=host.querySelector('.beMealTimelineToolbar');return Math.max(90,(top?.offsetHeight||44)+50)}
 function currentAnchor(){
  const bounds=scroller().getBoundingClientRect?.();if(!bounds)return null;
  const y=bounds.top+offset(),sections=[...host.querySelectorAll('[data-meal-date]')];const section=sections.find(n=>n.getBoundingClientRect().bottom>y)||sections.at(-1);
  return section?{date:section.dataset.mealDate,delta:section.getBoundingClientRect().top-y}:null;
 }
 function scrollToDate(date,delta=0){schedule(()=>{if(!active())return;const root=scroller(),target=[...host.querySelectorAll('[data-meal-date]')].find(n=>n.dataset.mealDate===date);if(target&&root.getBoundingClientRect)root.scrollTop+=target.getBoundingClientRect().top-root.getBoundingClientRect().top-offset()-delta})}
 function windowAround(all,date){const i=Math.max(0,all.indexOf(date));return {from:all[Math.max(0,i-6)],to:all[Math.min(all.length-1,i+6)]}}
 function jump(date){if(table){if(validDate(date)&&date<=today()){tableDay=date;tablePage=0;render()}return}const book=read()||{},all=mealTimelineDays(book,today());if(!all.includes(date))return;range=windowAround(all,date);render({date,delta:0})}
 function more(direction){const all=mealTimelineDays(read()||{},today());let i=all.indexOf(range.from),j=all.indexOf(range.to);if(direction==='before'&&i>0)range.from=all[Math.max(0,i-8)];else if(direction==='after'&&j>=0&&j<all.length-1)range.to=all[Math.min(all.length-1,j+8)];else return;render()}
 function announce(message){status=message;if(active())render()}
 function render(anchor){
  if(!active())return;observer?.disconnect();observer=null;
  const book=read()||{},all=mealTimelineDays(book,today()),yesterday=dateOffset(today(),-1);
  if(!table){if(!range){const previous=mealDayEntries(book,yesterday).length?yesterday:all.filter(d=>d<yesterday).at(-1)||yesterday;range=windowAround(all,previous);anchor={date:previous,delta:0}}
  else if(!anchor)anchor=currentAnchor();
  // Extend the newest visible end when a real new share arrives; never jump away from reading history.
  if(range.to>=yesterday)range.to=all.at(-1);
  const visible=all.filter(d=>d>=range.from&&d<=range.to);if(!visible.length){range=windowAround(all,yesterday);return render({date:yesterday,delta:0})}
  range.from=visible[0];range.to=visible.at(-1);
  host.innerHTML=mealJournalMarkup({book,days:visible,today:today(),moreBefore:all[0]<range.from,moreAfter:all.at(-1)>range.to,roleName,maskName,job:roleJobs.has(jobId(today())),status,photoBusy:id=>isMealPhotoBusy(scopeKey,id),includeToolbar:!toolbarHost,management,manageOnly});
  }else{
   const keys=tableKeys(),i=keys.indexOf(tableMeal),entries=mealDayEntries(book,tableDay).filter(([id])=>id.split('|')[2]===tableMeal),pages=Math.max(1,...['assistant','user'].map(actor=>entries.filter(([id])=>id.split('|')[1]===actor).length));tablePage=Math.min(tablePage,pages-1);
   const markup=mealJournalMarkup({book,days:[tableDay],today:today(),roleName,maskName,status:projected?'':status,photoBusy:id=>isMealPhotoBusy(scopeKey,id),includeToolbar:false,management:true,mealFilter:tableMeal,surfacePage:projected?tablePage:null});
   const nav='<div class="beTableDate"><button type="button" data-table-day="-1" aria-label="前一天">‹</button><time datetime="'+esc(tableDay)+'">'+esc(tableDay.replace(/-/g,'.'))+'</time><button type="button" data-table-day="1" aria-label="后一天" '+(tableDay>=today()?'disabled':'')+'>›</button></div><div class="beTableMealNav"><button type="button" data-table-meal="-1" '+(i===0?'disabled':'')+' aria-label="上一餐">↑</button><strong>'+esc(mealLabel(tableMeal))+'</strong><button type="button" data-table-meal="1" '+(i===keys.length-1?'disabled':'')+' aria-label="下一餐">↓</button></div>'+(projected&&pages>1?'<div class="beTableRecordNav"><button data-table-page="-1" '+(tablePage===0?'disabled':'')+'>‹</button><span>'+(tablePage+1)+' / '+pages+'</span><button data-table-page="1" '+(tablePage===pages-1?'disabled':'')+'>›</button></div>':'')+(projected&&status?'<p class="beTableStatus" role="status">'+esc(status)+'</p>':'');
   const content='<div class="beTableContents beMealJournalSpread">'+markup+'</div>';
   if(projected){const settings=diningPlaceSettings(entries,tablePage);host.__diningView={meal:tableMeal,settings};host.innerHTML=diningNotesMarkup(settings,id=>isMealPhotoBusy(scopeKey,id));}else host.innerHTML=nav+content;if(navHost)navHost.innerHTML=nav;
   const navRoot=navHost||host;for(const b of navRoot.querySelectorAll('[data-table-day]'))b.onclick=()=>moveDay(Number(b.dataset.tableDay));for(const b of navRoot.querySelectorAll('[data-table-meal]'))b.onclick=()=>moveMeal(Number(b.dataset.tableMeal));for(const b of navRoot.querySelectorAll('[data-table-page]'))b.onclick=()=>{tablePage+=Number(b.dataset.tablePage);render()};
   host.onpointerdown=null;host.onpointerup=null;
   if(!projected){let start=null,touch=null,suppressPhotoClick=false;const scroll=scroller();host.onpointerdown=e=>{if(e.pointerType==='touch'||e.target.closest('button,summary,input,textarea,select')||e.button!==0)return;start={id:e.pointerId,x:e.clientX,y:e.clientY};host.setPointerCapture?.(e.pointerId)};host.onpointerup=e=>{if(!start||start.id!==e.pointerId)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;swipe(dx,dy)};host.onpointercancel=()=>{start=null};host.ontouchstart=e=>{if(e.touches.length!==1||e.target.closest('button:not(.beMealOriginalButton),summary,input,textarea,select')){touch=null;return}const t=e.touches[0];touch={id:t.identifier,x:t.clientX,y:t.clientY,scroll:scroll.scrollTop};suppressPhotoClick=false};host.ontouchend=e=>{const st=touch;touch=null;if(!st)return;const t=[...e.changedTouches].find(x=>x.identifier===st.id);if(!t)return;const dx=t.clientX-st.x,dy=t.clientY-st.y;if(Math.max(Math.abs(dx),Math.abs(dy))<38)return;suppressPhotoClick=true;if(e.cancelable&&e.target.closest('.beMealOriginalButton'))e.preventDefault();const horizontal=Math.abs(dx)>Math.abs(dy)*1.12,vertical=Math.abs(dy)>Math.abs(dx)*1.12,atEdge=dy<0?st.scroll>=scroll.scrollHeight-scroll.clientHeight-2:st.scroll<=2;if(horizontal||(vertical&&atEdge&&Math.abs(scroll.scrollTop-st.scroll)<5))swipe(dx,dy)};host.ontouchcancel=()=>{touch=null};host.onclick=e=>{if(suppressPhotoClick&&e.target.closest('.beMealOriginalButton')){e.stopPropagation();suppressPhotoClick=false}}}
  }
  if(toolbarHost)toolbarHost.innerHTML=mealToolbarMarkup(roleJobs.has(jobId(today())),manageOnly);
  const controls=toolbarHost||host,share=controls.querySelector('[data-user-meal]'),invite=controls.querySelector('[data-role-meal]'),search=controls.querySelector('[data-meal-search]');
  if(share)share.onclick=()=>openEditor(table?tableDay:today(),table?tableMeal:'other');if(invite){if(table&&tableDay!==today())invite.disabled=true;invite.onclick=()=>generateRole(table?tableDay:today(),table?tableMeal:'other')};if(search)search.onclick=openSearch;
  for(const btn of host.querySelectorAll('[data-meal-more]'))btn.onclick=()=>more(btn.dataset.mealMore);
  for(const btn of host.querySelectorAll('[data-original-meal]'))btn.onclick=()=>{const r=book.records[btn.dataset.originalMeal];if(!r?.photo||document.querySelector('dialog.beMealOriginalDialog')?.open)return;const d=document.createElement('dialog');d.className='beMealOriginalDialog';const img=document.createElement('img');img.src=r.photo;img.alt='完整餐食原图';const close=document.createElement('button');close.type='button';close.textContent='关闭';close.onclick=()=>d.close();d.append(img,close);d.addEventListener('close',()=>d.remove(),{once:true});(host.closest('#shell')||document.body).append(d);d.showModal()};
  for(const btn of host.querySelectorAll('[data-edit-meal]'))btn.onclick=()=>{const id=btn.dataset.editMeal;openEditor(id.slice(0,10),id.split('|')[2],book.records[id],id)};
  for(const btn of host.querySelectorAll('[data-remove-meal]'))btn.onclick=async()=>{const id=btn.dataset.removeMeal,[target,actor,k]=id.split('|');if(!confirm('移除这条餐桌分享？已获得积分和成就不会被扣除。'))return;try{await remove(target,actor,k,id);announce('已移除分享')}catch(e){announce(e.message)}};
  for(const btn of host.querySelectorAll('[data-retry-photo]'))btn.onclick=async()=>{const id=btn.dataset.retryPhoto;try{const result=await requestPhoto(id);if(result?.imageError)announce(result.imageError);else if(result?.photo)announce('照片已补充到原分享')}catch(e){announce('照片未保存，请重试')}};
  if(table)return;if(anchor)scrollToDate(anchor.date,anchor.delta);
  if(typeof IntersectionObserver==='function')schedule(()=>{if(!active())return;observer?.disconnect();observer=new IntersectionObserver(entries=>{if(!active()){observer?.disconnect();return}const hit=entries.find(e=>e.isIntersecting);if(hit){observer?.disconnect();more(hit.target.dataset.mealMore)}},{root:scroller()===host?null:scroller(),threshold:.6});for(const n of host.querySelectorAll('[data-meal-more]'))observer.observe(n)});
 }
 function openSearch(){
  if(typeof document==='undefined'||document.querySelector('dialog.beMealSearch')?.open)return;
  const d=document.createElement('dialog');d.className='phone-panel beMealSearch bePortraitEditor';d.setAttribute('tabindex','-1');
  d.innerHTML='<header><h2>日期检索</h2><button type="button" class="beMealCalendarClose" data-close aria-label="关闭">'+journalIcon('M6 6l12 12M18 6 6 18')+'</button></header><div class="beMealCalendar"></div>';
  const calendar=d.querySelector('.beMealCalendar');let month=(table?tableDay:currentAnchor()?.date||range?.to||today()).slice(0,7);
  function draw(){
   calendar.innerHTML=mealCalendarMarkup(read(),month,today());
   for(const b of calendar.querySelectorAll('[data-jump-date]'))b.onclick=()=>{const date=b.dataset.jumpDate;d.close();jump(date)};
   for(const b of calendar.querySelectorAll('[data-meal-month]'))b.onclick=()=>{const next=mealMonthOffset(month,Number(b.dataset.mealMonth));if(next<=today().slice(0,7)&&next>='0001-01'){month=next;draw()}};
  }
  d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});(host.closest('#shell')||document.body).append(d);draw();d.showModal();d.focus({preventScroll:true});
 }
 async function generateRole(target,k='other'){
  const key=jobId(target);if(roleJobs.has(key))return;roleJobs.add(key);announce('正在邀请'+roleName+'分享餐食…');
  try{const entry=await requestRole(target,k,mealLabel(k));if(!entry.share){announce(entry.reason||'角色暂时没有准备分享。');return}
   const result=await write(target,'assistant',k,{caption:entry.caption,imagePrompt:mealImageScene(entry),impression:entry.impression,food:entry.food,source:'role-text'});announce(roleName+'分享了餐食'+(result.points?' · 获得 '+result.points+' 积分':'')+(result.unlocked.length?' · 解锁成就':''));
   const image=await requestPhoto(result.recordKey);if(image?.imageError)announce(image.imageError);
  }catch(e){announce('未能分享：'+e.message)}finally{roleJobs.delete(key);const current=wallRefreshes.get(scopeKey);if(current?.host.isConnected)current.render();else wallRefreshes.delete(scopeKey)}
 }
 function openEditor(target,k,existing,recordKey){
  if(document.querySelector('dialog.beMealEditor')?.open)return;
  const d=document.createElement('dialog');d.className='phone-panel beMealEditor bePortraitEditor';
  const a=normalizeMeal(existing);let date=target,busy=false;
  d.innerHTML='<form><h2>分享照片</h2>'+(!recordKey?'<label>日期<input type="date" name="day" value="'+esc(target)+'" max="'+esc(today())+'" required></label>':'')+'<div class="beMealEditorFinal beMealSimplePreview"></div><p role="status" aria-live="polite"></p><input type="file" accept="image/*" hidden><div class="beMealEditorButtons"><button type="button" data-pick>选择照片</button><button type="button" data-cut-retry>重试抠图</button><button type="button" data-cut-manual>手动修正</button></div><label class="beMealCutoutToggle"><input type="checkbox" name="cutout"> 使用抠图</label><label>轮廓美化<select name="line">'+mealLines.map(([v,name])=>'<option value="'+v+'">'+name+'</option>').join('')+'</select></label><label>餐食名称（选填）<input name="food" maxlength="80" placeholder="例如番茄蛋汤"></label><label>留言（选填）<textarea name="caption" maxlength="300" rows="2" placeholder="留言…"></textarea></label><div class="beMealEditorButtons"><button type="submit">保存分享</button><button type="button" data-close>取消</button></div></form>';
  const form=d.querySelector('form'),final=d.querySelector('.beMealEditorFinal'),file=form.querySelector('[type=file]'),info=form.querySelector('[role=status]'),submit=form.querySelector('[type=submit]'),pick=form.querySelector('[data-pick]');
  const note=s=>info.textContent=s;
  function draw(){final.innerHTML=a.photo?mealPhotoMarkup(a):'<div class="beMealEmpty">尚未选择照片</div>';form.elements.line.value=a.line;submit.disabled=busy||!a.photo;pick.disabled=busy;for(const b of form.querySelectorAll('[data-cut-retry],[data-cut-manual]'))b.disabled=busy||!a.photo;pick.textContent=a.photo?'更换照片':'选择照片';form.elements.cutout.checked=!!a.cutout;form.elements.cutout.disabled=busy||!a.photo||!a.contour.length;form.elements.line.disabled=busy||!a.photo||!a.contour.length||!a.cutout}
  async function auto(seeds=[]){note('正在本地识别餐食轮廓…');const result=await analyzeMealPhoto(a.photo,{seeds});a.aspect=result.aspect;a.contour=result.points;a.contourEngine=result.contourEngine;a.cutout=result.points.length>0;note(result.points.length?(result.contourEngine==='graphcut'?'已使用备用轮廓识别，可手动修正':''):result.error+(result.diagnostic?'（'+result.diagnostic.slice(0,180)+'）':''))}
  async function lock(task){if(busy)return;busy=true;draw();try{await task()}catch(e){note(e.message)}finally{busy=false;if(d.open)draw()}}
  pick.onclick=()=>{if(!busy)file.click()};
  form.querySelector('[data-cut-retry]').onclick=()=>{if(a.photo)lock(()=>auto())};
  form.querySelector('[data-cut-manual]').onclick=()=>{if(busy||!a.photo)return;const panel=document.createElement('dialog');panel.className='phone-panel beMealCorrection';panel.innerHTML='<h3>修正餐食轮廓</h3><p>点击餐食标记保留区域，点击背景标记移除区域。</p><div style="position:relative;touch-action:manipulation"><img style="display:block;width:100%;height:auto" alt="原餐食照片"></div><div class="beMealEditorButtons"><button data-keep>保留</button><button data-drop>移除</button><button data-clear>清空</button><button data-apply>应用</button><button data-cancel>取消</button></div>';const box=panel.querySelector('div'),img=box.querySelector('img'),seeds=[];img.src=a.photo;let keep=true;panel.querySelector('[data-keep]').onclick=()=>{keep=true};panel.querySelector('[data-drop]').onclick=()=>{keep=false};box.onclick=e=>{const r=img.getBoundingClientRect(),x=Math.max(0,Math.min(1000,(e.clientX-r.left)/r.width*1000)),y=Math.max(0,Math.min(1000,(e.clientY-r.top)/r.height*1000));if(seeds.length>=40)return;seeds.push({x,y,keep});const dot=document.createElement('span');dot.style.cssText='position:absolute;pointer-events:none;width:10px;height:10px;border:2px solid white;border-radius:50%;transform:translate(-50%,-50%);background:'+(keep?'#38976e':'#c14e65')+';left:'+x/10+'%;top:'+y/10+'%';box.append(dot)};panel.querySelector('[data-clear]').onclick=()=>{seeds.length=0;box.querySelectorAll('span').forEach(n=>n.remove())};panel.querySelector('[data-apply]').onclick=()=>{if(!seeds.length)return;panel.close();lock(()=>auto(seeds))};panel.querySelector('[data-cancel]').onclick=()=>panel.close();panel.addEventListener('close',()=>panel.remove(),{once:true});d.append(panel);panel.showModal()};
  file.onchange=()=>lock(async()=>{const selected=file.files[0];if(!selected)return;try{note('正在读取照片…');const photo=await readPhoto(selected);a.photo=photo;a.contour=[];a.contourEngine='';a.cutout=false;draw();await auto()}finally{file.value=''}});
  form.elements.cutout.onchange=e=>{a.cutout=e.target.checked;draw()};form.elements.line.onchange=e=>{a.line=e.target.value;draw()};if(form.elements.day)form.elements.day.onchange=e=>{if(validDate(e.target.value)&&e.target.value<=today())date=e.target.value};form.elements.food.value=a.food||'';form.elements.food.oninput=e=>{a.food=e.target.value};form.elements.caption.value=a.caption;form.elements.caption.oninput=e=>{a.caption=e.target.value};
  form.onsubmit=e=>{e.preventDefault();lock(async()=>{if(!a.photo)throw Error('请先选择照片');const result=await write(date,'user',k,a,recordKey);d.close();jump(date);announce(result.points?'已分享，获得 '+result.points+' 积分'+(result.unlocked.length?' · 解锁新成就':''):'分享已保存'+(result.unlocked.length?' · 解锁新成就':''))})};
  form.querySelector('[data-close]').onclick=()=>{if(!busy)d.close()};d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});d.addEventListener('close',()=>d.remove(),{once:true});(host.closest('#shell')||document.body).append(d);draw();d.showModal();if(a.photo&&!a.contour.length)lock(auto);

 }
 for(const [key,current] of wallRefreshes)if(!current.host.isConnected){current.dispose?.();wallRefreshes.delete(key)}
 const dispose=()=>{observer?.disconnect();if(projected)host.removeEventListener('be-table-swipe',handleSwipe);if(wallRefreshes.get(scopeKey)?.host===host)wallRefreshes.delete(scopeKey)};
 wallRefreshes.set(scopeKey,{host,render,dispose});render();
 return {render,jump,dispose};
}
