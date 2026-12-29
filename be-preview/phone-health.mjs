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
export function periodContext(account,mid,cid){
 try{
  if(!cid)return '';
  const {days,allow}=read(account,mid);
  if(!allow.includes(cid)||!days[today()])return '';
  return '对方已私下分享今天处于经期。无需刻意提起，不推测症状，不对外透露。';
 }catch{return ''}
}
export function mountHealth({shell,header,owner,roles,account,esc,save,uid,current}){
 let selected=owner,date=today(),month=date.slice(0,7),cycle=false,busy=false;
 function draw(){
  const items=Array.isArray(selected.healthRecords)?selected.healthRecords:[];
  shell.innerHTML=header('健康')+'<section class="beLifeApp" id="well"><style>'+
  '#well{color:#222;background:#fafafa;padding-bottom:100px;overflow:auto}#well button,#well select{font:inherit;font-size:14px;border:0;border-radius:12px;padding:11px;background:#eee;color:#222;min-width:0}#well .row{display:flex;align-items:center;gap:6px;margin:12px 0}#well .row>*{flex:1}#well .on,#well button[type=submit]{background:#222;color:white}#well .cal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center;font-size:12px}#well .cal button{padding:10px 0;background:white}#well .cal .marked{background:#333;color:white}#well .cal .picked{outline:1px solid #444;outline-offset:1px}#well small{display:block;line-height:1.65;color:#666}#well .share{display:flex;justify-content:space-between;padding:12px 0;border-bottom:1px solid #ddd}#well input[type=checkbox]{width:20px;height:20px;accent-color:#222}#well article{overflow-wrap:anywhere}</style>'+
  '<div class="row"><button class="'+(!cycle&&selected===owner?'on':'')+'">我 · 女</button><select aria-label="角色健康" class="'+(selected!==owner?'on':'')+'"><option value="">角色</option>'+roles.map((r,i)=>'<option value="'+i+'" '+(selected===r?'selected':'')+'>'+esc(r.name)+'</option>').join('')+'</select><button class="'+(cycle?'on':'')+'">我的经期</button></div><small>'+esc(selected.name)+(cycle?' · 仅保存在此设备，清除网站数据会丢失':' · 健康记录')+'</small><div id="wellBody"></div></section>';
  const root=shell.querySelector('#well'),body=root.querySelector('#wellBody'),nav=root.querySelector('.row').children;
  nav[0].onclick=()=>{selected=owner;cycle=false;draw()};
  nav[1].onchange=e=>{selected=roles[e.target.value]||owner;cycle=false;draw()};
  nav[2].onclick=()=>{selected=owner;cycle=true;draw()};
  if(cycle){
   try{calendar(body)}catch{body.textContent='无法读取本机经期记录，请检查网站存储。'}
   return;
  }
  body.innerHTML='<form class="beLifeForm"><label>日期<input type="date" name="date" required max="'+today()+'" value="'+today()+'"></label><label>类别<select name="category">'+['睡眠','心情','运动','身体感受','体重','体温','饮水','其他'].map(x=>'<option>'+x+'</option>').join('')+'</select></label><label>数据或感受<textarea required maxlength="2000" name="note" placeholder="例如睡了 7 小时，醒来精神很好"></textarea></label><button type="submit">保存记录</button></form><h2>历史记录 · '+items.length+'</h2><div class="beLifeRecords">'+
  (items.map((x,i)=>({x,i})).reverse().sort((a,b)=>String(b.x.date).localeCompare(String(a.x.date))).map(({x,i})=>'<article><time>'+esc(x.date)+'</time><strong>'+esc(x.category)+'</strong><p>'+esc(x.note)+'</p><button data-remove="'+i+'">删除</button></article>').join('')||'<p>暂无记录</p>')+'</div>';
  async function commit(next){
   if(busy||!current())return;
   busy=true;root.inert=true;
   try{await save(selected,'healthRecords',next);if(current())draw()}
   catch(e){alert(e.message)}finally{busy=false;root.inert=false}
  }
  body.querySelector('form').onsubmit=e=>{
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
  body.innerHTML='<div class="row"><button aria-label="上个月">‹</button><b>'+month+'</b><button '+(month>=now.slice(0,7)?'disabled':'')+' aria-label="下个月">›</button></div><div class="cal">'+grid+'</div><p>深色为经期 · 逐日记录</p><small>'+(last?'最近开始于 '+last+(interval?' · 两次开始相隔 '+interval+' 天':''):'尚无经期记录')+'</small>'+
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
