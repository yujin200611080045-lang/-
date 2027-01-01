const day=86400000;
const iso=t=>new Date(t).toISOString().slice(0,10);
function today(){
 const d=new Date();
 return iso(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));
}
const key=(account,mid)=>'be-period-v1:'+JSON.stringify([account,mid]);
function read(account,mid){
 if(!account||!mid)throw Error('无法识别账号或面具');
 const data=JSON.parse(localStorage.getItem(key(account,mid))||'{"days":{},"allow":[]}');
 if(!data.days||!Array.isArray(data.allow))throw Error('经期记录无法读取');
 return data;
}
export function starts(days){
 return Object.keys(days).sort().filter(d=>!days[iso(Date.parse(d)-day)]);
}
export function periodContext(account,mid,cid,n3=false){
 try{
  if(!cid)return '';
  const {days,allow}=read(account,mid);
  if(!allow.includes(cid)||!days[today()])return '';
  if(n3)return 'Privately shared: menstruating today. Do not assume symptoms, bring it up unnecessarily or disclose it.';
  return '对方已私下分享今天处于经期。无需刻意提起，不推测症状，不对外透露。';
 }catch{return ''}
}
export function mountHealth({shell,back,owner,roles,account,esc,save,uid,current}){
 let selected=owner,date=today(),month=date.slice(0,7),cycle=false,busy=false;
 const host=document.createElement('div');
 shell.replaceChildren(host);
 const shadow=host.attachShadow({mode:'open'});
 const categories=['睡眠','心情','运动','身体感受','体重','体温','饮水','其他'];
 const icons=['M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 14q4 5 8 0M9 9v1m6-1v1','M2 12h5l3-8 4 16 3-8h5','M12 20 4 12C-2 5 7 0 12 7c5-7 14-2 8 5Z'];
 const icon=i=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[i]+'"/></svg>';
 let edit='',historyOpen=false;
 function draw(){
  const items=Array.isArray(selected.healthRecords)?selected.healthRecords:[];
  const rows=items.map((x,i)=>({x,i})).reverse().sort((a,b)=>String(b.x.date).localeCompare(String(a.x.date)));
  const now=today(),daily=rows.filter(({x})=>x.date===now);
  shadow.innerHTML=`<style>
 :host{position:fixed!important;inset:0!important;z-index:10;background:#101011;color:#f6f6f7;color-scheme:dark;font:15px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;text-align:left;letter-spacing:normal}
 *{box-sizing:border-box;min-width:0}
 main{height:100%;overflow:auto;overscroll-behavior:contain;padding:env(safe-area-inset-top) 20px calc(42px + env(safe-area-inset-bottom));max-width:580px;margin:auto}
 button,select,input,textarea{font:inherit;color:inherit;border:0;background:none;border-radius:0;padding:0;max-width:100%;cursor:pointer}
 button,select{min-height:42px}button:active{opacity:.65}button:disabled{opacity:.25}
 header,.row,.share,article div,nav{display:flex;align-items:center;justify-content:space-between;gap:10px}
 header{height:58px;font-weight:600}header button{width:44px;font-size:25px}header button:first-child{text-align:left}header button:last-child{text-align:right}
 nav{justify-content:flex-start;overflow:auto;scrollbar-width:none;margin:14px 0 24px;gap:8px}
 nav button{flex:none;border-radius:24px;padding:0 18px;background:#202023;color:#bbb;max-width:65%;text-overflow:ellipsis;white-space:nowrap;overflow:hidden}
 .on,button.primary{background:#f4f4f5;color:#171719}
 small,time{color:#aaaab2;font-size:13px;display:block}
 h1{overflow-wrap:anywhere;font-size:26px;letter-spacing:-.6px;margin:3px 0 18px}h2{font-size:16px;margin:24px 0 12px}
 .tiles,.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 .tiles button,.period,.panel{background:#1e1e21;border-radius:19px;text-align:left;padding:16px}
 .tiles button{display:flex;flex-direction:column;gap:15px}
 .tiles span{display:flex;align-items:center;gap:8px;color:#d0d0d5;font-size:14px}
 .tiles b{display:block;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:17px}
 .period{width:100%;margin-top:12px;display:flex;align-items:center;gap:14px}
 .ring{border:3px solid #aaa;border-right-color:#48484d;border-radius:50%;width:36px;height:36px;flex:none;transform:rotate(-35deg)}
 .period em{margin-left:auto;font:22px sans-serif}
 article,.share{border-bottom:1px solid #303034;padding:12px 0}article p{margin:4px 0;white-space:pre-wrap;overflow-wrap:anywhere}
 article button,.more{font-size:13px;color:#bfbfc6}
 form label{display:block;margin-bottom:20px;color:#ccc}
 input,textarea,select{display:block;width:100%;background:#252529;color:white;font-size:16px;padding:12px;border-radius:12px;margin-top:8px;min-height:48px}
 input[type=date]{appearance:none;-webkit-appearance:none;text-align:left}textarea{height:132px;resize:vertical}
 .primary,.row button{padding:0 15px;border-radius:14px}.primary{width:100%;height:48px}
 .row{margin:18px 0}.row select{flex:1;margin:0;padding:8px 3px}.row button{background:#242428}.row .on{background:white;color:black}
 .cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;text-align:center;font-size:14px}
 .cal span{color:#aaa;padding-bottom:8px}.cal button{border-radius:12px}.marked{background:#eee;color:#111}.picked{outline:1px solid #aaa;outline-offset:-2px}
 input[type=checkbox]{width:22px;min-height:22px;margin:0;accent-color:white}
 </style><main><header><button aria-label="返回">‹</button><span>${cycle?'我的经期':edit?'添加记录':historyOpen?'全部记录':'健康'}</span><button aria-label="添加记录" ${cycle||edit?'hidden':''}>＋</button>${cycle||edit?'<i style="width:44px"></i>':''}</header><section></section></main>`;
  const root=shadow.querySelector('main'),body=root.querySelector('section');
  root.querySelector('header button').onclick=()=>{
   if(edit||cycle||historyOpen){edit='';cycle=false;historyOpen=false;draw()}
   else back();
  };
  function add(category){edit=category;historyOpen=false;draw()}
  root.querySelector('header button:last-of-type').onclick=()=>add('睡眠');
  if(cycle){
   try{calendar(body)}catch{body.textContent='无法读取本机经期记录，请检查网站存储。'}
   return;
  }
  if(edit){
   body.innerHTML='<h1>'+esc(selected.name)+'</h1><form><label>日期<input type="date" name="date" required max="'+now+'" value="'+now+'"></label><label>类别<select name="category">'+categories.map(x=>'<option '+(x===edit?'selected':'')+'>'+x+'</option>').join('')+'</select></label><label>数据或感受<textarea required maxlength="2000" name="note" placeholder="写下这次的记录"></textarea></label><button class="primary" type="submit">保存记录</button></form>';
  }else{
   const people=[owner,...roles];
   if(!historyOpen){
    body.innerHTML='<nav>'+people.map((r,i)=>'<button class="'+(selected===r?'on':'')+'">'+(i?esc(r.name):'我')+'</button>').join('')+'</nav><small>'+now.slice(5).replace('-',' 月 ')+' 日 · 已记录 '+daily.length+' 条</small><h1>今日概览</h1><div class="tiles">'+categories.slice(0,4).map((cat,i)=>{
     const entry=daily.find(({x})=>x.category===cat);
     return '<button><span>'+icon(i)+cat+'</span>'+(entry?'<b>'+esc(entry.x.note)+'</b>':'<small>＋ 添加记录</small>')+'</button>';
    }).join('')+'</div>';
    body.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{selected=people[i];draw();shadow.querySelector('nav .on').scrollIntoView({inline:'nearest',block:'nearest'})});
    body.querySelectorAll('.tiles button').forEach((b,i)=>b.onclick=()=>add(categories[i]));
    if(selected===owner){
     let sub='日历与分享设置';
     try{const days=read(account,owner.id).days,last=starts(days).at(-1);if(last)sub=days[now]?'今天已记录':'最近开始于 '+last}catch{}
     body.insertAdjacentHTML('beforeend','<button class="period"><i class="ring"></i><span>经期日历<small>'+sub+'</small></span><em>›</em></button>');
     body.querySelector('.period').onclick=()=>{cycle=true;draw()};
    }
   }
   body.insertAdjacentHTML('beforeend',(historyOpen?'<h1>'+esc(selected.name)+'</h1>':'<div class="row"><strong>最近记录</strong>'+(rows.length>3?'<button class="more">全部 ›</button>':'')+'</div>')+
   ((historyOpen?rows:rows.slice(0,3)).map(({x,i})=>'<article><div><strong>'+esc(x.category)+'</strong><time>'+esc(x.date)+'</time><button data-remove="'+i+'">删除</button></div><p>'+esc(x.note)+'</p></article>').join('')||'<small>还没有记录，点右上角 ＋ 添加</small>'));
   if(body.querySelector('.more'))body.querySelector('.more').onclick=()=>{historyOpen=true;draw()};
  }
  async function commit(next){
   if(busy||!current())return;
   busy=true;root.inert=true;
   try{await save(selected,'healthRecords',next);if(current()){edit="";draw()}}
   catch(e){alert(e.message)}finally{busy=false;root.inert=false}
  }
  if(edit)body.querySelector('form').onsubmit=e=>{
   e.preventDefault();
   const row=Object.fromEntries(new FormData(e.target));
   if(!row.note.trim())return alert('请填写记录内容');
   commit([...items,{...row,id:uid(),createdAt:new Date().toISOString()}]);
  };
  body.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{if(confirm('删除此条健康记录？'))commit(items.filter((_,i)=>i!==Number(b.dataset.remove)))});
 }
 function calendar(body){
  const {days,allow}=read(account,owner.id),first=Date.parse(month+'-01'),now=today();
  const history=starts(days),last=history.at(-1),interval=history.length>1?(Date.parse(last)-Date.parse(history.at(-2)))/day:null;
  let grid='日一二三四五六'.split('').map(x=>'<span>'+x+'</span>').join('');
  grid+='<span></span>'.repeat(new Date(first).getUTCDay());
  for(let t=first;iso(t).startsWith(month);t+=day){
   const d=iso(t);
   grid+='<button data-day="'+d+'" class="'+(days[d]?'marked ':'')+(date===d?'picked':'')+'" '+(d>now?'disabled':'')+'>'+Number(d.slice(-2))+'</button>';
  }
  body.innerHTML='<small>仅保存在本机，清除网站数据会丢失</small><div class="row"><button aria-label="上个月">‹</button><b>'+month+'</b><button '+(month>=now.slice(0,7)?'disabled':'')+' aria-label="下个月">›</button></div><div class="cal">'+grid+'</div><p>浅色为经期 · 逐日记录</p><small>'+(last?'最近开始于 '+last+(interval?' · 两次开始相隔 '+interval+' 天':''):'尚无经期记录')+'</small>'+
  '<div class="row"><b>'+date+'</b><select aria-label="经量">'+['未记录','少','中','多'].map((x,i)=>'<option value="'+i+'" '+((days[date]||0)===i?'selected':'')+'>'+x+'</option>').join('')+'</select><button class="on">保存</button></div><small>连续标记的日期算一次经期。选“未记录”保存可删除当天。</small><h2>谁可以知道</h2><small>勾选后，仅在与该角色私聊时向模型提供今天已标记的经期状态。经量和历史不共享。关闭后停止新增分享，已有对话和记忆仍保留。</small>'+
  (roles.map((r,i)=>'<label class="share">'+esc(r.name)+'<input type="checkbox" data-role="'+i+'" '+(allow.includes(r.id)?'checked':'')+'></label>').join('')||'<p>当前面具暂无绑定角色</p>');
  const nav=body.querySelector('.row').children;
  function move(t){month=iso(t).slice(0,7);date=month+'-01';calendar(body)}
  nav[0].onclick=()=>move(first-day);nav[2].onclick=()=>move(first+31*day);
  body.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{date=b.dataset.day;calendar(body)});
  function change(edit){
   if(!current())return;
   try{
    const data=read(account,owner.id);edit(data);
    localStorage.setItem(key(account,owner.id),JSON.stringify(data));
   }catch{alert('本机保存失败，请检查存储空间')}
   calendar(body);
  }
  body.querySelector('.on').onclick=()=>change(data=>{
   const flow=Number(body.querySelector('select').value);
   if(flow)data.days[date]=flow;else delete data.days[date];
  });
  body.querySelectorAll('[data-role]').forEach(b=>b.onchange=()=>change(data=>{
   const id=roles[b.dataset.role].id;
   data.allow=data.allow.filter(x=>x!==id);
   if(b.checked)data.allow.push(id);
  }));
 }
 draw();
}
