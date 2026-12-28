import {titles,records,available,badges,memories} from './phone-room-life.mjs?v=1';
import {pets,stage,jobs} from './phone-couple-pets.mjs?v=4';
const esc=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const stamp=t=>new Date(t).toLocaleString('zh-CN',{hour12:false});
export function openRoomLife({shell,route:k,read,save,c,m,books,works,play,day,go,focus}){
 if(!read()||shell.querySelector('.beSharedPanel[open]'))return;
 const d=document.createElement('dialog');d.className='beSharedPanel';d.dataset.roomLife=k;d.setAttribute('aria-label',titles[k]);
 d.innerHTML='<div class="beSharedTop"><strong>'+titles[k]+' · '+esc(c.name)+'</strong><button aria-label="关闭">×</button></div><div class="beSharedScroll"></div><p role="status"></p>';
 const host=d.querySelector('.beSharedScroll'),status=d.querySelector('[role=status]');
 let petId,reply,book,writing=false,game=false,busy=false,actions=[];
 const button=(label,fn,main=false)=>'<button type="button" data-op="'+(actions.push(fn)-1)+'" class="'+(main?'beSharedMain':'')+'">'+esc(label)+'</button>';
 const card=html=>'<article class="beSharedTicket">'+html+'</article>';
 const exit=fn=>{d.close();fn()};
 d.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();
 async function run(fn){
  if(busy||!read())return;
  busy=true;status.textContent='';
  try{await fn()}catch(e){status.textContent=e.message}finally{busy=false}
 }
 host.onclick=e=>{const b=e.target.closest('button[data-op]');if(b)run(actions[b.dataset.op])};
 const update=async a=>{await save(a);writing=false;reply=null;draw()};
 function quiz(){
  const pool=memories(read(),day());
  if(!pool.length)throw Error('先在纪念册或旅行墙添加一段有日期的经历。');
  const q=pool[Math.floor(Math.random()*pool.length)],choices=new Set([q.date]);
  const dates=pool.map(x=>x.date).filter(x=>x!==q.date);
  while(dates.length&&choices.size<3)choices.add(dates.splice(Math.floor(Math.random()*dates.length),1)[0]);
  for(const n of [7,14,21])if(choices.size<3)choices.add(new Date(Date.parse(q.date)-n*86400000).toISOString().slice(0,10));
  const options=[...choices];
  for(let i=options.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[options[i],options[j]]=[options[j],options[i]]}
  host.innerHTML='<small>回忆猜猜看 · 这一天是哪天？</small><h3>'+esc(q.title)+'</h3>'+options.map(answer=>button(answer,async()=>{
   await save({type:'quiz',title:q.title,answer});
   host.innerHTML='<h3>'+(answer===q.date?'答对了':'再回想一下')+'</h3><p>'+esc(q.title)+' · '+esc(q.date)+'</p>'+button('再来一题',quiz,true)+button('查看战绩',draw);
  })).join('')+button('返回游戏机',draw);
 }
 function form(){
  const dated=['letters','plans','travel','album','growth'].includes(k);
  return '<form class="beSharedFilm">'+(reply?'<small>回复 · '+esc(reply.title||reply.content.slice(0,28))+'</small>':'')+
   (k==='books'?'':'<input name="title" maxlength="80" placeholder="'+(k==='travel'?'城市或地点':k==='album'?'票根、物品或第一次经历':'标题（选填）')+'" '+(k==='travel'?'required':'')+'>')+
   '<textarea name="content" required rows="5" maxlength="2400" placeholder="'+({letters:'写给对方的信…',plans:'想一起做什么？',capsules:'愿意为对方兑现的一件事',growth:'今天有什么新发现？',works:'写给对方的作品…',books:'给这一段留张纸条…'}[k]||'记下这段经历…')+'"></textarea>'+
   (k==='books'?'<label><input type=checkbox name=share style="width:auto"> 将当前段落一起分享给对方</label>':'')+(dated?'<label>'+({letters:'投递日（留空立即寄出）',plans:'计划日期'}[k]||'发生日期')+'<input name="date" type="date" '+(k==='letters'?'min="'+day()+'"':k==='plans'?'':'max="'+day()+'" value="'+day()+'"')+'></label>':'')+
   '<div><button class="beSharedMain">'+(k==='letters'?'寄出':'保存')+'</button>'+button('取消',()=>{writing=false;reply=null;draw()})+'</div></form>';
 }
 host.onsubmit=e=>{
  e.preventDefault();const fields=Object.fromEntries(new FormData(e.target));
  if(fields.share&&book){
   const b=books().find(x=>x.id===book.bookId),i=((book.page||1)-1)*450;
   fields.excerpt=b?.content.slice(i,i+450);
  }
  run(()=>update({type:'room-note',room:k,...fields,ref:reply?.id||book?.id||petId||'',page:book?.page||1}));
 };
 function row(r){
  const from=r.actor==='assistant'?c.name:m.name||'我';
  const parent=k==='letters'&&r.ref&&records(read(),k).find(x=>x.id===r.ref);
  let html='<small>'+esc(from)+' · '+esc(r.date||stamp(r.time))+'</small>';
  if(!available(r,day()))html+='<p>已封存，等待投递</p>';
  else{
   if(parent&&available(parent,day()))html+='<p>回复「'+esc(parent.title||parent.content.slice(0,36))+'」</p>';
   if(r.title)html+='<h3>'+esc(r.title)+'</h3>';
   if(r.excerpt)html+='<details><summary>已分享段落</summary><p>'+esc(r.excerpt)+'</p></details>';
   if(r.content)html+='<p>'+esc(r.content)+'</p>';
   if(k==='letters')html+=button('回信',()=>{reply=r;writing=true;draw()});
   if(k==='plans'||k==='capsules')html+=button(r.done?'已完成 · 撤销':k==='plans'?'标记完成':'确认兑现',()=>update({type:'toggle',id:r.id}),!r.done);
   if(r.bookId&&k==='books'){const other=records(read(),k).filter(x=>x.ref===r.id&&x.actor==='assistant').at(-1);if(other)html+='<p>对方最近批注 · 第 '+other.page+' 段</p>'}
   if(r.bookId)html+=button(k==='books'?'继续共读':'打开作品',()=>{if(k==='books'){book=r;draw()}else return play(r.bookId)});
  }
  if(r.actor==='user'&&k!=='games')html+=button(r.bookId?'移出':'删除',()=>{if(confirm(r.bookId?'移出共享记录及关联批注？原文件保留。':'删除这条记录？'))return update({type:'remove',id:r.id})});
  return '<article data-note="'+esc(r.id)+'" class="beSharedTicket">'+html+'</article>';
 }
 function draw(){
  const s=read();if(!s)return d.close();
  actions=[];let rows=records(s,k).reverse(),html='';
  const set=val=>{host.innerHTML=val;host.scrollTop=0};
  if(['growth','explore','shop'].includes(k)){
   const ps=pets(s),p=ps.find(x=>x.id===petId)||ps[0];
   if(!p)return set('<p>先一起领养一只宠物。</p>'+button('去领养',()=>exit(()=>go('pets')),true));
   petId=p.id;
   html+=ps.map(x=>button((x.badge||'')+x.name,()=>{petId=x.id;writing=false;draw()},x===p)).join('')+'<p>'+['幼崽','少年','成年'][stage(p)]+' · '+p.coins+' 金币</p>';
   if(k==='shop')return set(html+'<small>使用这只宠物赚取的金币，装扮成长档案。</small>'+badges.map(([icon,name,cost],index)=>card(icon+' '+name+'　'+button(p.badge===icon?'摘下':p.badges?.includes(icon)?'佩戴':cost+' 金币',()=>{if(!p.badges?.includes(icon)){if(p.coins<cost)throw Error('金币不足');if(!confirm('花 '+cost+' 金币购买'+name+'？'))return}return update({type:'wear',index,ref:p.id})}))).join(''));
   if(k==='explore')return set(html+(p.job?card(esc(p.job.label)+'<p>'+stamp(p.job.endsAt)+' 返回</p>'+button('领取收益',()=>{if(Date.now()<p.job.endsAt)throw Error('尚未返回');return update({type:'claim',ref:p.id})},true)):stage(p)<2?'<p>成年后可出门探索。双方各喂养六次后成年。</p>'+button('去照顾',()=>exit(()=>go('pets'))):jobs.map(j=>card(esc(j.label)+'<p>'+j.hours+' 小时 · '+j.coins+' 金币</p>'+button('出发',()=>update({type:'go',job:j.id,ref:p.id}),true))).join('')));
   rows=rows.filter(r=>r.ref===p.id);
   html+='<p>'+stamp(p.adoptedAt)+' 领养 · 我喂养 '+p.feeds.user.count+' 次 · 对方 '+p.feeds.assistant.count+' 次</p>'+
    Object.values(p.photos||{}).filter(src=>/^data:image\/(png|webp|jpeg);base64,/.test(src)).map(src=>'<img loading="lazy" alt="成长照片" style="width:31%;border-radius:12px" src="'+esc(src)+'">').join('')+
    '<details><summary>照顾和探索记录</summary>'+p.log.slice().reverse().map(l=>'<p>'+stamp(l.at)+' · '+esc(l.kind==='feed'?(l.actor==='user'?'我':c.name)+'喂养':l.label+' +'+l.coins+'金币')+'</p>').join('')+'</details>';
  }
  if(k==='games'){
   const chess=(m.gomokuGames||[]).filter(x=>x.cid===c.id).map(x=>({time:x.time,title:'五子棋',content:(x.result==='user'?'我赢了':x.result==='role'?c.name+'赢了':'平局')+' · '+x.moves+' 手'}));
   if(game)return pairs(host,c.name,async hits=>{await save({type:'score',hits});game=false;draw()},()=>{game=false;draw()},status);
   const list=[...rows,...chess].sort((a,b)=>Date.parse(b.time)-Date.parse(a.time));
   return set(button('五子棋',()=>exit(()=>go('gomoku')),true)+button('翻牌配对',()=>{game=true;draw()})+button('回忆猜猜看',quiz)+'<h3>双人战绩 · '+list.length+' 局</h3>'+list.map(r=>card('<small>'+stamp(r.time)+'</small><p>'+esc(r.title+' · '+r.content)+'</p>')).join(''));
  }
  if(k==='books'&&book){
   book=rows.find(x=>x.id===book.id);
   const source=book&&books().find(b=>b.id===book.bookId);
   html+=button('返回书架',()=>{book=null;writing=false;draw()});
   if(!source)return set(html+'<p>阅读库里已找不到这本书。</p>');
   const page=book.page||1,total=Math.ceil(source.content.length/450)||1;
   const turn=n=>async()=>{await save({type:'page',id:book.id,page:n});draw()};
   html+='<h3>'+esc(source.title)+'</h3><small>我读到第 '+page+' / '+total+' 段</small><p>'+esc(source.content.slice((page-1)*450,page*450))+'</p>'+
    (page>1?button('上一段',turn(page-1)):'')+(page<total?button('下一段',turn(page+1)):'');
   rows=rows.filter(x=>x.ref===book.id&&x.page===page);
  }else if(k==='books'||k==='works'){
   rows=rows.filter(x=>!x.ref);
   const options=(k==='books'?books():works()).filter(x=>!rows.some(r=>r.bookId===x.id));
   html+='<details><summary>'+(k==='books'?'从阅读库选一本':'从造物选入专属作品')+'</summary>'+(options.map(x=>button(x.title,()=>update({type:'link',room:k,ref:x.id,title:x.title}))).join('')||'<p>暂无可选内容</p>')+'</details>';
   if(k==='books')return set(html+rows.map(row).join(''));
  }
  if(k==='capsules'){
   const n=rows.filter(r=>!r.drawn).length;
   html+='<p>双方放入的惊喜券 · 待抽 '+n+' 张</p>'+(n?button('抽一张',()=>update({type:'draw'}),true):'<p>先放入一张券，或在聊天里请对方准备惊喜。</p>');
   rows=rows.filter(r=>r.drawn).sort((a,b)=>b.drawn.localeCompare(a.drawn));
  }
  if(k==='travel')html+='<div style="display:flex;flex-wrap:wrap;gap:6px">'+[...new Set(rows.map(r=>r.title).filter(Boolean))].map(city=>button('✦ '+city,()=>{const i=rows.find(r=>r.title===city);Array.from(host.querySelectorAll('[data-note]')).find(el=>el.dataset.note===i.id)?.scrollIntoView({block:'nearest'})})).join('')+'</div>';
  if(k==='travel')html+='<h2>'+new Set(rows.map(r=>r.title).filter(Boolean)).size+' 个地点</h2>';
  if(k==='plans')rows.sort((a,b)=>Number(!!a.done)-Number(!!b.done)||(a.date||'9999').localeCompare(b.date||'9999'));
  html+=writing?form():button(({letters:'写信',books:'留纸条',plans:'一起做件事',growth:'写成长日记',capsules:'放入惊喜券',works:'为你创作',travel:'添加旅行足迹',album:'记录一段回忆'})[k],()=>{writing=true;draw()},true);
  set(html+rows.map(row).join(''));
 }
 shell.append(d);d.showModal();draw();
 if(focus)Array.from(host.querySelectorAll('[data-note]')).find(x=>x.dataset.note===focus)?.scrollIntoView({block:'nearest'});
}

// The local opponent remembers only cards exposed on previous turns.
function pairs(host,name,finish,back,status){
 const deck=Array.from('◆★☀♥♣☂◆★☀♥♣☂');
 for(let i=11;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
 host.innerHTML='<button type="button">返回游戏机</button><h3></h3><small>轮流翻两张，配对成功得一分。对手由本地程序代玩。</small><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:14px"></div>';
 host.querySelector('button').onclick=back;
 const grid=host.querySelector('div'),heading=host.querySelector('h3'),seen=new Map(),won=new Set();
 let mine=0,first=null,locked=false;
 const score=()=>heading.textContent='我 '+mine+' ∶ '+(won.size/2-mine)+' '+name;
 const reveal=i=>{seen.set(i,deck[i]);grid.children[i].textContent=deck[i];grid.children[i].disabled=true};
 const pick=options=>options[Math.floor(Math.random()*options.length)];
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 async function resolve(i,j,bot){
  await wait(680);if(!grid.isConnected||!host.closest('dialog')?.open)return;
  if(deck[i]===deck[j]){won.add(i);won.add(j);if(!bot)mine++}
  else for(const n of [i,j]){grid.children[n].disabled=false;grid.children[n].textContent='？'}
  score();
  if(won.size===12){
   heading.textContent+=' · '+(mine===3?'平局':mine>3?'你赢了':'对方赢了');
   const done=document.createElement('button');done.textContent='查看战绩';
   const submit=async()=>{done.disabled=true;try{await finish(mine)}catch(e){status.textContent=e.message;done.disabled=false;done.textContent='重试保存'}};
   grid.after(done);done.onclick=()=>done.disabled?null:submit();await submit();return;
  }
  if(bot){locked=false;return}
  const left=deck.map((_,n)=>n).filter(n=>!won.has(n));
  const match=a=>left.find(b=>b!==a&&seen.has(a)&&seen.get(a)===seen.get(b));
  const a=left.find(n=>match(n)!=null)??pick(left.filter(n=>!seen.has(n)))??pick(left);
  reveal(a);await wait(440);if(!grid.isConnected)return;
  const b=match(a)??pick(left.filter(n=>n!==a&&!seen.has(n)))??pick(left.filter(n=>n!==a));
  reveal(b);await resolve(a,b,true);
 }
 for(let i=0;i<12;i++){
  const tile=document.createElement('button');tile.textContent='？';tile.style.cssText='min-height:52px;font-size:21px;margin:0';
  tile.onclick=()=>{if(locked||tile.disabled)return;reveal(i);if(first===null){first=i;return}locked=true;const a=first;first=null;void resolve(a,i,false)};
  grid.append(tile);
 }
 score();
}
