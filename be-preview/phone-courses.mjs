import {widgetFonts} from './phone-widget-fonts.mjs?v=1';
const dayMs=86400000;
const days=['日','一','二','三','四','五','六'];
const clockPattern=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const colorPattern=/^#[0-9a-f]{6}$/i;
const datePattern=/^\d{4}-\d{2}-\d{2}$/;
export const courseFonts={...widgetFonts};
export const courseDefaults=Object.freeze({
 tint:'#ffffff',opacity:14,blur:19,radius:22,ink:'#ffffff',autoInk:true,font:'system',
 fontSize:22,stack:84,peek:15,speed:300,status:true,teacher:true,location:true,image:'',
});
export const courseSliders=[
 ['opacity','玻璃不透明度',0,80,'%'],
 ['blur','背景模糊',0,32,'px'],
 ['radius','卡片圆角',0,38,'px'],
 ['fontSize','课程字号',16,32,'px'],
 ['stack','后方卡片宽度',70,98,'%'],
 ['peek','上下露出高度',6,24,'px'],
 ['speed','切换时长',130,520,'ms'],
];
export const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export function courseAppearance(value){
 const fields={...courseDefaults};
 for(const [key,,min,max] of courseSliders)if(Number.isFinite(value?.[key]))fields[key]=clamp(Math.round(value[key]),min,max);
 for(const key of ['tint','ink'])if(colorPattern.test(value?.[key]))fields[key]=value[key].toLowerCase();
 for(const key of ['autoInk','status','teacher','location'])fields[key]=value?.[key]!==false;
 if(Object.hasOwn(courseFonts,value?.font))fields.font=value.font;
 if(typeof value?.image==='string'&&value.image.length<=330000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value.image))fields.image=value.image;
 return fields;
}
function dayNumber(value){
 if(typeof value!=='string'||!datePattern.test(value))return NaN;
 const d=Date.parse(value+'T00:00:00Z');
 if(!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==value)return NaN;
 return d/dayMs;
}
function validDay(n){return Number.isInteger(n)}
const pad=value=>String(value).padStart(2,'0');
export const localISO=date=>date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate());
const minutes=text=>Number(text.slice(0,2))*60+Number(text.slice(3));
export function validateCourse(value){
 const name=typeof value?.name==='string'?value.name.trim():'';
 const date=value?.date,start=value?.start,end=value?.end;
 if(!name)throw new Error('请输入课程名称');
 if(!validDay(dayNumber(date)))throw new Error('请选择有效的上课日期');
 if(!clockPattern.test(start)||!clockPattern.test(end)||end<=start)throw new Error('下课时间须晚于上课时间');
 const weekly=value.weekly===true,until=weekly&&value.until?value.until:'';
 if(until&&(!validDay(dayNumber(until))||until<date))throw new Error('重复结束日期须在首次上课当天或之后');
 return {
  name:name.slice(0,80),date,start,end,weekly,until,
  location:typeof value.location==='string'?value.location.trim().slice(0,100):'',
  teacher:typeof value.teacher==='string'?value.teacher.trim().slice(0,60):'',
 };
}

export function readCourses(value){
 if(!Array.isArray(value))return [];
 const courses=[],ids=new Set();
 for(const item of value){
  if(typeof item?.id!=='string'||!item.id||ids.has(item.id))continue;
  try{courses.push({...validateCourse(item),id:item.id});ids.add(item.id)}catch{}
 }
 return courses;
}
function civilDate(day,time='00:00'){
 const utc=new Date(day*dayMs);
 const local=new Date(0);
 local.setFullYear(utc.getUTCFullYear(),utc.getUTCMonth(),utc.getUTCDate());
 local.setHours(Number(time.slice(0,2)),Number(time.slice(3)),0,0);
 return local;
}
function todayNumber(now){return dayNumber(localISO(now))}
function occurrence(course,day){
 return {kind:'course',key:course.id+':'+day,day,course,start:civilDate(day,course.start).getTime(),end:civilDate(day,course.end).getTime()};
}
function bounds(course){
 return [dayNumber(course.date),course.weekly?(course.until?dayNumber(course.until):Infinity):dayNumber(course.date)];
}
function occursOn(course,day){
 const [first,last]=bounds(course);
 return day>=first&&day<=last&&(day-first)%7===0;
}
function compare(a,b){
 return a.day-b.day||a.course.start.localeCompare(b.course.start)||a.course.end.localeCompare(b.course.end)||a.key.localeCompare(b.key);
}
export function currentCourse(courses,now=new Date()){
 const day=todayNumber(now),time=now.getTime();
 const today=courses.filter(c=>occursOn(c,day)).map(c=>occurrence(c,day)).sort(compare);
 return today.findLast(c=>c.start<=time&&time<c.end)??today.find(c=>c.start>time)??{
  kind:'empty',key:'empty:'+day,day,
  label:today.length?'今日课程已结束':'今日无课',
  boundary:today.length?day+1:day,
 };
}
export function adjacentCourse(courses,reference,direction){
 let best;
 for(const course of courses){
  const [first,last]=bounds(course),ref=reference.kind==='empty'?reference.boundary:reference.day;
  const preferred=direction>0?ref:ref-(reference.kind==='empty'?1:0);
  let day=first;
  if(course.weekly){
   const steps=direction>0?Math.ceil((preferred-first)/7):Math.floor((Math.min(preferred,last)-first)/7);
   day=first+7*(direction>0?Math.max(0,steps):steps);
  }
  if(day<first||day>last||direction*(day-preferred)<0)continue;
  let found=occurrence(course,day);
  if(reference.kind==='course'&&direction*compare(found,reference)<=0){
   day+=direction*7;
   if(!course.weekly||day<first||day>last)continue;
   found=occurrence(course,day);
  }
  if(!best||direction*compare(found,best)<0)best=found;
 }
 return best??null;
}
export function courseTimes(item,now=new Date()){
 const {course,day}=item;
 const base=course.start+'–'+course.end;
 if(day===todayNumber(now))return base;
 const date=new Date(day*dayMs);
 return (date.getUTCMonth()+1)+'月'+date.getUTCDate()+'日 周'+days[date.getUTCDay()]+' · '+base;
}
export function courseStatus(item,now=new Date()){
 const t=now.getTime();
 if(t>=item.end)return '已下课';
 if(t>=item.start)return '还有 '+Math.ceil((item.end-t)/60000)+' 分钟下课';
 const remaining=Math.ceil((item.start-t)/60000);
 return remaining<=60?'还有 '+remaining+' 分钟上课':'后续课程';
}
export function courseOrder(a,b){
 return (a.weekly===b.weekly?0:a.weekly?-1:1)||a.date.localeCompare(b.date)||minutes(a.start)-minutes(b.start)||a.name.localeCompare(b.name);
}
