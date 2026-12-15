// A single instant, displayed in two independent time zones.
export function normalizeDualClock(input){
 return {roleId:typeof input?.roleId==='string'?input.roleId.slice(0,160):''};
}
const formatters=new Map();
function formatter(zone){
 if(typeof zone!=='string'||!zone)return null;
 if(formatters.has(zone))return formatters.get(zone);
 try{
  const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:zone,month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  if(formatters.size>=16)formatters.delete(formatters.keys().next().value);
  formatters.set(zone,fmt);
  return fmt;
 }catch{return null}
}
const weekdays={Mon:'一',Tue:'二',Wed:'三',Thu:'四',Fri:'五',Sat:'六',Sun:'日'};
function clockFields(fmt,now){
 const parts=Object.fromEntries(fmt.formatToParts(now).map(({type,value})=>[type,value]));
 return {time:parts.hour+':'+parts.minute,date:Number(parts.month)+'月'+Number(parts.day)+'日 周'+weekdays[parts.weekday]};
}
export function dualClockFields(input,{roles=[],activeRoleId='',deviceZone,now=new Date()}={}){
 const {roleId}=normalizeDualClock(input);
 const local=formatter(deviceZone??Intl.DateTimeFormat().resolvedOptions().timeZone)||formatter('UTC');
 const roleList=Array.isArray(roles)?roles.filter(Boolean):[];
 const role=roleId?roleList.find(r=>r.id===roleId):roleList.find(r=>r.id===activeRoleId)||roleList[0];
 const target=formatter(role?.timeZone);
 const own={name:'我的时间',...clockFields(local,now),zone:local.resolvedOptions().timeZone};
 const other=role?{name:role.name||'角色时间',...clockFields(target||local,now),zone:target?target.resolvedOptions().timeZone:'跟随本机时区'}:{name:roleId?'角色已删除':'角色时间',time:'--:--',date:'请选择角色',zone:''};
 if(role&&!target)other.date='跟随本机时区';
 return {own,other};
}
const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function dualClockMarkup(input,context={}){
 const fields=dualClockFields(input,context);
 const side=key=>'<div class="beDualClockSide" data-dual-clock-side="'+key+'" title="'+escapeHtml([fields[key].name,fields[key].zone].filter(Boolean).join(' · '))+'"><span class="beDualClockName" data-dual-clock-field="name">'+escapeHtml(fields[key].name)+'</span><span class="beDualClockDigits" data-dual-clock-field="time">'+fields[key].time+'</span><span class="beDualClockDate" data-dual-clock-field="date">'+fields[key].date+'</span></div>';
 return '<div class="beWidget beDualClockTile"'+(context.preview?'':' data-desktop-item="dualclock" tabindex="0" role="button" aria-label="黑白双城时钟，点击选择角色"')+'><div class="beDualClockSplit">'+side('own')+side('other')+'</div></div>';
}
export function paintDualClock(node,input,context){
 if(!node)return;
 const fields=dualClockFields(input,context);
 for(const key of ['own','other']){
  const side=node.querySelector('[data-dual-clock-side="'+key+'"]');
  if(!side)continue;
  side.title=[fields[key].name,fields[key].zone].filter(Boolean).join(' · ');
  for(const field of ['name','time','date']){
   const element=side.querySelector('[data-dual-clock-field="'+field+'"]');
   if(element&&element.textContent!==fields[key][field])element.textContent=fields[key][field];
  }
 }
}
