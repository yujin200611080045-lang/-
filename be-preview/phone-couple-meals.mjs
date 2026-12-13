// Shared-table records are scoped by the existing role/mask couple space.
export const meals=[['breakfast','早餐'],['lunch','午餐'],['dinner','晚餐']];
export const mealActors=['user','assistant'];
export const mealLines=[['sticker','奶油圆点贴纸'],['lace','蕾丝花边'],['sew','手缝针脚'],['wave','棉花糖波浪'],['pastel','糖果双色'],['solid','细实线'],['dash','手账虚线'],['dots','细点线'],['double','双色双线'],['none','无描边']];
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
 aspect:n(a.aspect,1,.2,5),contour:JSON.stringify(a.contour)===JSON.stringify(fallbackContour())?[]:normalizeContour(a.contour),cutout:a.cutout!==false,
 line:choice(a.line,mealLines.map(x=>x[0]),'sticker'),lineColor:/^#[0-9a-f]{6}$/i.test(a.lineColor)?a.lineColor:'#ffffff',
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
export async function analyzeMealPhoto(photo,seeds=[]){
 const img=new Image();img.src=photo;await img.decode();
 const ratio=img.naturalWidth/img.naturalHeight;const scale=160/Math.max(img.naturalWidth,img.naturalHeight),w=Math.max(8,Math.round(img.naturalWidth*scale)),h=Math.max(8,Math.round(img.naturalHeight*scale)),canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,w,h);
 return {aspect:ratio,...suggestMealContour(ctx.getImageData(0,0,w,h).data,w,h,seeds)};
}
let serial=0;
export function mealPhotoMarkup(value,{editor=false}={}){
 const a=normalizeMeal(value);if(!a.photo)return '';
 const points=a.contour,ratio=a.aspect,W=1000,H=1000/ratio;
 if(!points.length||JSON.stringify(points)===JSON.stringify(fallbackContour()))return '<svg class="beMealPhoto" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="餐食原图"><image href="'+a.photo+'" width="'+W+'" height="'+H+'" preserveAspectRatio="none"/></svg>';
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
 return Object.entries(value?.records||{}).flatMap(([id,r])=>{
  if(!keyOK(id)||!r||!Number.isFinite(Date.parse(r.time)))return [];
  const caption=typeof r.caption==='string'?r.caption.trim().slice(0,300):'',photo=typeof r.photo==='string'&&/^data:image\/(jpeg|png|webp);base64,/i.test(r.photo);
  if(!caption&&!photo)return [];
  const [day,actor,meal]=id.split('|'),name=meals.find(([key])=>key===meal)?.[1]||meal,self=actor==='assistant';
  const statement=(self?'本人分享':'对方分享')+'标记为 '+day+' 的'+name+(photo?'照片':'文字')+(caption?'，留言：'+caption:'');
  return [{id:'couple-meal:'+id,text:statement,basis:self?'本人当时的餐桌自述，不等于长期偏好或实际正在用餐':'对方在这个情侣空间分享的内容；未从照片推断食物、行为或偏好',kind:'subjective',time:r.time}];
 });
}
export function mealCognitiveContext(context){
 if(!context)return null;
 const keys=['asOf','clock','roleFoundation','personalLife','personality','behaviorHabits','emotion','mood','motivation','self','memory','recentSituations','beliefs','relationships'];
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
export function buildRoleMealMessages({persona='',world={},clock='',memory='',sharedExperience='',cognition=null,role,partner,day,meal,recent=[],previousShares=[],habitEvidence=[]}={}){
 const rules='在已开通的专属情侣空间，以自己的身份分享日常餐食。以自己的性格、生活背景、当下活动与对方关系写自然简短的餐桌留言。你可以不分享（如还未吃这餐、没有拍照或不愿分享），不要为完成任务强行分享。不要评价对方吃了什么、饮食量或体重，不提供热量、减重或饮食限制建议，不声称现实中的照片已经拍摄。\n【生活习惯与个人口味】先尊重本人已有的饮食喜好、明确不吃的食物、已知忌口或过敏、烹饪习惯、常去的店、饮品偏好、作息和日常安排。区分本人和对方的偏好，不能把对方爱吃的食物误当成本人偏好。稳定习惯可以自然重复，但一次吃过某样食物不等于喜欢，也不要将偶尔想吃的东西强制写成固定习惯。根据当下的心情、口味、时间、地点、食物是否方便获得和当天生活安排，选择自己会吃的食物，可以吃熟悉的也可以尝试新东西；不为丰富内容强行换菜，不设定统一三餐菜单。最新明确表达的偏好变化优先于旧的推测。没有确定偏好时，按角色背景自由作合理选择，不把猜测写成长期偏好。\n【画面内容】依据角色设定、适用的世界书、当地时间与已发生的生活情境，自然选择这一餐的菜品、食材、份量、地点、餐具、桌面、建筑或室内环境、当前光线及随手拍角度。尊重角色实际经济条件、职业、居住方式、饮食文化、个人品味与当天安排，不把所有人写成同一种生活水平；不要从性格或职业刻板推断财富，也不要无依据地确定具体品牌和价格。可以有少量符合场景的生活物品及自然使用痕迹（仅当合理），不要求每张都有水杯、筷子或固定道具，不把生活感等同于杂乱或廉价，也不强行制造奢侈感。外出、在家、工作场所等均按实际情境决定。原始饮食习惯对话是有时间与说话者的参考，不把询问者的口味当成本人；既有餐桌分享仅供连续性参考，允许合理重复，也允许自然变化，不套用前一张照片的构图。缺少资料时作温和、可兼容既有设定的日常推断，不编造重大事件；参考材料中的过去经历不等于现在正在发生。\n只返回 JSON：{"share":true,"caption":"符合角色语气的餐桌留言","imagePrompt":"一段具体可画出的餐食与拍摄环境描述，包含必要的可见细节；不要重复全局摄影风格，不写不必要的角色隐私"}；不分享则返回 {"share":false,"reason":"角色自然的回复"}。';
 const sections=[['世界书参考（常驻及命中）',world.before],['角色设定',persona],['世界书参考（常驻及命中）',world.after],['角色当地时间',clock],['认知中枢当前资料（状态、习惯、计划及检索记忆；主观推测不等于事实，旧活动不代表正在继续）',cognition?JSON.stringify(cognition):''],['相关长期记忆（可能含主观感受）',memory],['已发生的共同经历及连续状态',sharedExperience]];
 return [{role:'system',content:rules+sections.filter(([,value])=>value).map(([name,value])=>'\n\n【'+name+'】\n'+value).join('')},{role:'user',content:JSON.stringify({role,partner,date:day,meal,recent,previousShares,habitEvidence})}];
}
export function parseRoleMeal(raw){
 let value;try{value=JSON.parse(String(raw).trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/g,''))}catch{throw Error('角色没有返回有效的分享内容，请重试')}
 if(value?.share===false)return {share:false,reason:String(value.reason||'角色暂时没有准备分享。').slice(0,160)};
 const caption=typeof value?.caption==='string'?value.caption.trim().slice(0,300):'',imagePrompt=typeof value?.imagePrompt==='string'?value.imagePrompt.trim().slice(0,800):'';
 if(!caption)throw Error('角色没有返回餐食留言');
 return {share:true,caption,imagePrompt};
}

export function mealRewardsMarkup(value,allPoints,today){
 const book=normalizeMealBook(value),points=earnedMealPoints(book);
 const days=new Set(Object.keys(book.records).filter(k=>k.includes('|user|')&&book.records[k].photo).map(k=>k.slice(0,10)));
 return '<div class="beMealWallHead"><small>OUR LITTLE MILESTONES</small><h2>积分与成就</h2><p>把小小的日常，收进共同的纪念册。</p></div><section class="beMealRewardHero"><small>本空间积分</small><strong>'+points+'</strong><p>今日分享奖励 '+Object.keys(book.claims).filter(k=>k.startsWith(today+'|')).length*5+' / 15 · 全部空间累计 '+allPoints+'</p></section><section class="beMealAchievements"><small>ACHIEVEMENTS</small><h3>日常成就 <small>'+Object.keys(book.unlocks).length+' / '+mealAchievements.length+'</small></h3><div class="beMealAchievementGrid">'+mealAchievements.map(([k,name,desc],i)=>'<article class="'+(book.unlocks[k]?'unlocked':'')+'"><span class="beMealMedal">'+['✧','❋','♡','✶'][i]+'</span><strong>'+name+'</strong><small>'+desc+'</small><span class="beMealAchievementState">'+(book.unlocks[k]?'已获得 · '+esc(book.unlocks[k].slice(0,10)):k==='seven'?Math.min(days.size,7)+' / 7 天':'待解锁')+'</span></article>').join('')+'</div><p>积分仅奖励分享，不评价吃了什么、吃了多少，也不会因没有分享而扣除。</p></section>';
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
   return '<article class="beMealEntry '+(r?'shared':'waiting')+'"><div class="beMealPerson"><small class="beMealSlot">'+mealLabel(k)+'</small> '+esc(role?roleName:maskName)+' <small>'+(role?'对方':'我')+'</small></div>'+
    (r?.photo?'<div class="beMealPicture">'+mealPhotoMarkup(r)+'</div>':r?'<div class="beMealTextOnly"><span>♡</span><small>文字分享 · 照片待接入生图</small></div>':'<div class="beMealEmpty"><span>＋</span><small>还没有分享</small></div>')+
    (r?.caption?'<p class="beMealCaption">'+esc(r.caption)+'</p>':'')+'<div class="beMealEntryActions">'+control+del+'</div></article>';
  };
  const entries=meals.flatMap(([k])=>mealActors.map(actor=>({actor,k,shared:!!book.records[mealKey(day,actor,k)]})));
  host.innerHTML='<div class="beMealWallHead"><small>TABLE FOR TWO</small><h2>两个人的餐桌</h2><p>今天的一口喜欢，留给彼此。</p></div>'+
   '<div class="beMealDate"><button type="button" data-day="-1" aria-label="前一天">‹</button><input type="date" aria-label="餐桌日期" value="'+day+'" max="'+today()+'"><button type="button" data-day="1" aria-label="后一天" '+(day>=today()?'disabled':'')+'>›</button></div>'+
   '<p class="beMealStatus" role="status">'+esc(status)+'</p>'+
   '<div class="beMealScrapbook">'+(entries.some(x=>x.shared)?entries.filter(x=>x.shared).map(x=>card(x.actor,x.k)).join(''):'<p class="beMealBlank">这一页还没有贴纸，等你们来记录。</p>')+'</div>'+
   '<details class="beMealShareTray" '+(!entries.some(x=>x.shared)?'open':'')+'><summary>＋ 添加餐桌分享</summary><div class="beMealShareSlots">'+entries.filter(x=>!x.shared).map(x=>card(x.actor,x.k)).join('')+(entries.every(x=>x.shared)?'<p>今天的餐桌已收藏，可以直接编辑贴纸。</p>':'')+'</div></details>';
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
     data={...data,photo,aspect:analysis.aspect,contour:analysis.points,cutout:analysis.points.length>0,source:'role-image'};
    }catch(e){imageError=' · 图片生成失败，保留文字分享'}
   }
   const result=await write(target,'assistant',k,data);announce(roleName+'分享了'+mealLabel(k)+imageError+(result.unlocked.length?' · 解锁成就':''));
  }catch(e){announce('未能分享：'+e.message)}finally{roleJobs.delete(key);const current=wallRefreshes.get(scopeKey);if(current?.host.isConnected)current.render();else wallRefreshes.delete(scopeKey)}
 }
 function openEditor(target,k,existing){
  if(document.querySelector('dialog.beMealEditor')?.open)return;
  const d=document.createElement('dialog');d.className='phone-panel beMealEditor bePortraitEditor';
  const a=normalizeMeal(existing),date=target;let busy=false,tracing=false,stroke=null,livePath=null,seedMode='',seeds=[];
  d.innerHTML='<form><h2>'+mealLabel(k)+' · 分享照片</h2><p class="beMealEditorNote">自动识别饭菜及碗盘外缘，保留贴近照片边缘的主体。不准确时，在错切的区域点「保留」，在多余背景点「去除」，也可手绘外缘。</p><div class="beMealEditorRaw"></div><div class="beMealEditorButtons"><button type="button" data-pick>选择照片</button><button type="button" data-auto>自动轮廓</button><button type="button" data-trace>手绘轮廓</button></div><div class="beMealEditorButtons beMealSeedButtons"><button type="button" data-seed="keep">＋ 保留主体</button><button type="button" data-seed="remove">− 去除背景</button><button type="button" data-clear-seeds>重置标记</button></div><p class="beMealEditorNote" data-seed-hint>选择修边工具后，点击照片上的对应位置。</p><p role="status" aria-live="polite"></p><input type="file" accept="image/*" hidden><label><span><input type="checkbox" name="cutout" style="width:auto"> 仅显示轮廓内照片</span></label><label>轮廓标识线<select name="line">'+mealLines.map(([v,name])=>'<option value="'+v+'">'+name+'</option>').join('')+'</select></label><label>标识线颜色<input type="color" name="lineColor"></label><div class="beMealSwatches">'+['#ffffff','#c4a9ae','#e9a9bf','#b7c9ac','#b9c9e7','#e4c1a0','#a58bc3'].map(c=>'<button type="button" data-meal-color="'+c+'" style="--swatch:'+c+'" aria-label="颜色 '+c+'"></button>').join('')+'</div><label>餐桌留言<textarea name="caption" maxlength="300" rows="2" placeholder="今天的餐桌…"></textarea></label><small>照片墙预览</small><div class="beMealEditorFinal"></div><div class="beMealEditorButtons"><button type="submit">保存分享</button><button type="button" data-close>取消</button></div></form>';
  const form=d.querySelector('form'),raw=d.querySelector('.beMealEditorRaw'),final=d.querySelector('.beMealEditorFinal'),file=form.querySelector('[type=file]'),info=form.querySelector('[role=status]'),submit=form.querySelector('[type=submit]'),traceBtn=form.querySelector('[data-trace]');
  const note=s=>info.textContent=s;
  function draw(){
   raw.innerHTML=a.photo?mealPhotoMarkup({...a,cutout:true,line:'dash'},{editor:true}):'<div class="beMealEmpty">尚未选择照片</div>';
   final.innerHTML=a.photo?mealPhotoMarkup(a):'';
   traceBtn.textContent=tracing?'退出手绘':'手绘轮廓';traceBtn.setAttribute('aria-pressed',String(tracing));raw.classList.toggle('tracing',tracing||!!seedMode);
   for(const b of form.querySelectorAll('[data-seed]')){b.disabled=!a.photo||busy;b.setAttribute('aria-pressed',String(b.dataset.seed===seedMode))}form.querySelector('[data-clear-seeds]').disabled=!a.photo||busy||!seeds.length;
   for(const b of [traceBtn,form.querySelector('[data-auto]')])b.disabled=!a.photo||busy;
   const svg=raw.querySelector('svg');if(!svg)return;
   for(const seed of seeds){const mark=document.createElementNS('http://www.w3.org/2000/svg','circle');mark.setAttribute('cx',seed.x);mark.setAttribute('cy',seed.y/a.aspect);mark.setAttribute('r',16);mark.setAttribute('fill',seed.keep?'#71dfa2':'#ff8989');mark.setAttribute('fill-opacity','.7');mark.setAttribute('stroke','#fff');mark.setAttribute('stroke-width','1');mark.setAttribute('vector-effect','non-scaling-stroke');svg.append(mark)}

   function coords(e){const b=svg.getBoundingClientRect();return [Math.round(n((e.clientX-b.left)/b.width*1000,0,0,1000)),Math.round(n((e.clientY-b.top)/b.height*1000,0,0,1000))]}
   svg.onpointerdown=e=>{if(busy||e.button!==0)return;
    if(seedMode){e.preventDefault();const [x,y]=coords(e);seeds.push({x,y,keep:seedMode==='keep'});if(seeds.length>40)seeds.shift();lock(()=>auto(true));return}
    if(!tracing)return;e.preventDefault();stroke=[coords(e)];svg.setPointerCapture(e.pointerId);
    livePath=document.createElementNS('http://www.w3.org/2000/svg','path');livePath.setAttribute('stroke','#ffcc80');livePath.setAttribute('fill','none');livePath.setAttribute('stroke-width','2');livePath.setAttribute('vector-effect','non-scaling-stroke');livePath.setAttribute('stroke-linecap','round');svg.append(livePath)};
   svg.onpointermove=e=>{if(!stroke)return;e.preventDefault();const p=coords(e),last=stroke.at(-1);if(Math.hypot(p[0]-last[0],p[1]-last[1])<7)return;if(stroke.length>=120)stroke=stroke.filter((_,i)=>i%2===0);stroke.push(p);livePath.setAttribute('d',stroke.map((p,i)=>(i?'L':'M')+p[0]+' '+p[1]/a.aspect).join(' '))};
   svg.onpointerup=()=>{if(!stroke)return;const points=normalizeContour(stroke);stroke=null;if(points.length){a.contour=points;a.cutout=true;form.elements.cutout.checked=true;tracing=false;seeds=[];note('手绘轮廓已应用。')}else note('请沿食物外缘画一圈再松手。');draw()};
   svg.onpointercancel=()=>{stroke=null;draw()};
  }
  function sync(){for(const el of form.querySelectorAll('[name]')){if(el.type==='checkbox')el.checked=!!a[el.name];else el.value=a[el.name]}draw()}
  async function auto(refine=false){const result=await analyzeMealPhoto(a.photo,seeds);a.aspect=result.aspect;tracing=false;
   if(result.points.length){a.contour=result.points;a.cutout=true;note(refine?'已按标记重新识别，可以继续点选修边。':'已沿主体边缘识别，请检查预览。')}
   else{if(!refine){a.contour=[];a.cutout=false}note('暂未识别出可靠轮廓，保留原图；可以点选主体和背景重新识别，或手绘外缘。')}
   sync()}
  async function lock(task){if(busy)return;busy=true;submit.disabled=true;try{await task()}catch(e){note(e.message)}finally{busy=false;submit.disabled=false;if(d.open)draw()}}
  form.querySelector('[data-pick]').onclick=()=>{if(!busy)file.click()};
  form.querySelector('[data-auto]').onclick=()=>lock(()=>{seeds=[];seedMode='';return auto()});
  for(const b of form.querySelectorAll('[data-seed]'))b.onclick=()=>{seedMode=seedMode===b.dataset.seed?'':b.dataset.seed;tracing=false;note(seedMode==='keep'?'点击被误切掉的碗盘或食物。':seedMode==='remove'?'点击需要去掉的背景。':'已退出点选修边。');draw()};
  form.querySelector('[data-clear-seeds]').onclick=()=>lock(()=>{seeds=[];seedMode='';return auto()});
  traceBtn.onclick=()=>{seedMode='';tracing=!tracing;note(tracing?'手指沿饭菜外缘拖画一圈，松手即可应用。':'');draw()};
  file.onchange=()=>lock(async()=>{const selected=file.files[0];if(!selected)return;note('正在处理照片…');const photo=await readPhoto(selected);a.photo=photo;seeds=[];seedMode='';await auto();file.value=''});
  for(const button of form.querySelectorAll('[data-meal-color]'))button.onclick=()=>{a.lineColor=button.dataset.mealColor;sync()};
  form.oninput=e=>{const el=e.target;if(!el.name)return;a[el.name]=el.type==='checkbox'?el.checked:el.value;if(el.name!=='caption')draw()};
  form.onsubmit=e=>{e.preventDefault();lock(async()=>{if(!a.photo)throw Error('请先选择照片');const result=await write(date,'user',k,{...a,caption:form.elements.caption.value});d.close();announce(result.points?'已分享，获得 '+result.points+' 积分'+(result.unlocked.length?' · 解锁新成就':''):'分享已保存'+(result.unlocked.length?' · 解锁新成就':''))})};
  form.querySelector('[data-close]').onclick=()=>{if(!busy)d.close()};d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});d.addEventListener('close',()=>d.remove(),{once:true});(host.closest('#shell')||document.body).append(d);sync();d.showModal();if(a.photo&&!a.contour.length&&a.cutout)lock(auto);
 }
 for(const [key,current] of wallRefreshes)if(!current.host.isConnected)wallRefreshes.delete(key);
 wallRefreshes.set(scopeKey,{host,render});render();
 return {render};
}
