export const taskLimit=120;
export const todoFonts={serif:'衬线',system:'系统字体',rounded:'圆体',mono:'等宽'};
export const todoSliders=[
 ['opacity','玻璃透明度',0,100,'%'],['blur','背景模糊',0,22,' px'],
 ['fadeRange','四周渐隐范围',4,62,'%'],['fadeStrength','四周渐隐强度',35,100,'%'],
 ['fontSize','任务字号',10,19,' px'],['checkSize','复选框大小',10,22,' px'],['gap','任务行间距',0,9,' px'],
];
const defaults={
 title:'',locale:'en',tint:'#ffffff',image:'',opacity:88,blur:11,fadeRange:34,fadeStrength:87,
 transparent:false,font:'serif',fontSize:13,ink:'#ffffff',check:'#ffffff',autoInk:true,autoCheck:true,checkSize:13,gap:3,
 showDate:true,showCount:true,completedLast:true,hideCompleted:false,
};
const color=(value,fallback)=>typeof value==='string'&&/^#[a-f\d]{6}$/i.test(value)?value:fallback;
export function todoAppearance(input){
 const result={...defaults};
 for(const [key,,min,max] of todoSliders)if(Number.isFinite(input?.[key]))result[key]=Math.max(min,Math.min(max,Math.round(input[key])));
 for(const key of ['tint','ink','check'])result[key]=color(input?.[key],defaults[key]);
 for(const key of ['transparent','autoInk','autoCheck','showDate','showCount','completedLast','hideCompleted']){
  if(typeof input?.[key]==='boolean')result[key]=input[key];
 }
 result.title=typeof input?.title==='string'?input.title.trim().slice(0,32):'';
 if(input?.locale==='zh')result.locale='zh';
 if(Object.hasOwn(todoFonts,input?.font))result.font=input.font;
 if(typeof input?.image==='string'&&input.image.length<=330000&&/^data:image\/jpeg;base64,[\w+/=]+$/.test(input.image))result.image=input.image;
 return result;
}
export function todoDay(date=new Date()){
 return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
}
const isDay=value=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const stamp=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===value;
};
export function readTodo(input,day=todoDay()){
 const list=[],seen=new Set();
 for(const item of Array.isArray(input)?input:[]){
  const text=typeof item?.text==='string'?item.text.trim().slice(0,100):'';
  const id=typeof item?.id==='string'?item.id.slice(0,100):'';
  if(!id||seen.has(id)||!text)continue;
  seen.add(id);
  const start=isDay(item.day)?item.day:day;
  const completed=isDay(item.completed)?item.completed:'';
  list.push({id,text,day:start,repeat:item.repeat===true,completed});
  if(list.length===taskLimit)break;
 }
 return list;
}
export function tasksForDay(tasks,day){
 return tasks.filter(task=>task.day<=day&&(task.repeat||!task.completed||task.completed===day));
}
export function updateTodo(tasks,action,day=todoDay()){
 const {id,type}=action;
 const index=tasks.findIndex(task=>task.id===id);
 if(type==='add'){
  const current=tasks.filter(task=>task.repeat||!task.completed||task.completed>=day);
  if(current.length>=taskLimit)throw new Error('待办已满，请先删除一些任务。');
  const text=action.text.trim().slice(0,100);
  if(!text)throw new Error('请输入待办内容。');
  return [...current,{id,text,day,repeat:action.repeat===true,completed:''}];
 }
 if(index<0)throw new Error('找不到这条待办。');
 const task=tasks[index];
 if(type==='remove')return tasks.filter(item=>item.id!==id);
 const next=[...tasks];
 if(type==='move'){
  const today=tasksForDay(tasks,day).filter(item=>!action.sameStatus||(task.completed===day)===(item.completed===day));
  const position=today.findIndex(item=>item.id===id);
  if(position<0||![-1,1].includes(action.direction))return tasks;
  const neighbor=today[position+action.direction];
  if(!neighbor)return tasks;
  const other=tasks.findIndex(item=>item.id===neighbor.id);
  [next[other],next[index]]=[task,neighbor];
 }else if(type==='toggle'){
  next[index]={...task,completed:task.completed===day?'':day};
 }else if(type==='edit'){
  const text=action.text.trim().slice(0,100);
  if(!text)throw new Error('请输入待办内容。');
  next[index]={...task,text,repeat:action.repeat===true,completed:task.completed===day?day:''};
 }
 return next;
}
