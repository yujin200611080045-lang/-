import {readTodo,tasksForDay,todoDay} from './phone-todo-state.mjs?v=3';
const months=['JAN.','FEB.','MAR.','APR.','MAY','JUN.','JUL.','AUG.','SEP.','OCT.','NOV.','DEC.'];
const weekdays=['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'];
const days=['日','一','二','三','四','五','六'];
export function pageCalendarFields(now=new Date(),tasks){
 const day=todoDay(now),today=tasksForDay(readTodo(tasks,day),day);
 const remaining=today.filter(task=>task.completed!==day).length;
 return {
  month:now.getFullYear()+' '+months[now.getMonth()],
  day:String(now.getDate()).padStart(2,'0'),
  weekday:weekdays[now.getDay()]+' / 星期'+days[now.getDay()],
  summary:remaining?'今天还有 '+remaining+' 项待办':today.length?'今日待办已完成':'今天没有待办',
 };
}
export function pageCalendarMarkup(tasks,{now=new Date(),preview=false}={}){
 const fields=pageCalendarFields(now,tasks);
 const field=(key,cls)=>'<span class="'+cls+'" data-page-calendar-field="'+key+'">'+fields[key]+'</span>';
 return '<div class="beWidget bePageCalendarTile"'+(preview?'':' data-desktop-item="pagecalendar" tabindex="0" role="button" aria-label="切页日历，打开今日待办"')+'><div class="bePageCalendarFrame"><div class="bePageCalendarDate">'+field('month','bePageCalendarMonth')+field('day','bePageCalendarDay')+'</div><div class="bePageCalendarInfo">'+field('weekday','bePageCalendarWeekday')+field('summary','bePageCalendarSummary')+'</div></div></div>';
}
export function paintPageCalendar(node,tasks,now=new Date()){
 if(!node)return;
 for(const [key,value] of Object.entries(pageCalendarFields(now,tasks))){
  const el=node.querySelector('[data-page-calendar-field="'+key+'"]');
  if(el&&el.textContent!==value)el.textContent=value;
 }
}
