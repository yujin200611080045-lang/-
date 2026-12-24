import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {pageCalendarFields,pageCalendarMarkup,paintPageCalendar,widgets,desktopSpan,normalizeDesktop,editDesktopPreset,restoreDesktopPreset,gridFirst} from './phone-desktop.mjs';
const now=new Date(2026,11,15,12);
const make=(id,day,completed='',repeat=false)=>({id,day,completed,repeat,text:id});
test('uses device-local year, date and weekday without invented events',()=>{
 assert.deepEqual(pageCalendarFields(now),{month:'2026 DEC.',day:'15',weekday:'TUESDAY / 星期二',summary:'今天没有待办'});
 assert.equal(pageCalendarFields(new Date(2027,0,1)).day,'01');
 assert.equal(pageCalendarFields(new Date(2027,0,1)).month,'2027 JAN.');
 assert.equal(pageCalendarFields(new Date(2027,0,1)).weekday,'FRIDAY / 星期五');
});
test('counts only unfinished tasks available today, with existing rollover and repeat behavior',()=>{
 const tasks=[
  make('current','2026-12-15'),make('overdue','2026-12-14'),
  make('future','2026-12-16'),make('finished-today','2026-12-15','2026-12-15'),
  make('finished-before','2026-12-14','2026-12-14'),make('repeat','2026-12-13','2026-12-14',true),
  make('repeat-done','2026-12-13','2026-12-15',true),make('current','2026-12-15'),
 ];
 assert.equal(pageCalendarFields(now,tasks).summary,'今天还有 3 项待办');
 assert.equal(pageCalendarFields(now,[tasks[3],tasks[6]]).summary,'今日待办已完成');
 assert.equal(pageCalendarFields(now,[tasks[2],tasks[4]]).summary,'今天没有待办');
});
test('rolls to next date and renews a completed daily task',()=>{
 const task=make('repeat','2026-12-15','2026-12-15',true);
 assert.equal(pageCalendarFields(now,[task]).summary,'今日待办已完成');
 const result=pageCalendarFields(new Date(2026,11,16,0,0),[task]);
 assert.equal(result.day,'16');
 assert.equal(result.weekday,'WEDNESDAY / 星期三');
 assert.equal(result.summary,'今天还有 1 项待办');
});
test('uses actual data for both desktop and preview and repaints without replacing DOM',()=>{
 const task=make('a','2026-12-15');
 const html=pageCalendarMarkup([task],{now});
 assert.match(html,/data-desktop-item="pagecalendar"/);
 assert.match(html,/今天还有 1 项待办/);
 assert.doesNotMatch(pageCalendarMarkup([task],{now,preview:true}),/data-desktop-item|tabindex/);
 const fields=Object.fromEntries(['month','day','weekday','summary'].map(k=>[k,{textContent:''}]));
 const node={querySelector:sel=>fields[sel.match(/"(.*?)"/)[1]]};
 paintPageCalendar(node,[task],now);
 assert.equal(fields.summary.textContent,'今天还有 1 项待办');
 paintPageCalendar(node,[{...task,completed:'2026-12-15'}],now);
 assert.equal(fields.summary.textContent,'今日待办已完成');
});
test('fits a real 4×1 desktop slot and can be stored in an appearance preset without changing old widgets',()=>{
 assert.ok(widgets.some(w=>w.id==='pagecalendar'));
 assert.deepEqual(desktopSpan('pagecalendar'),[4,1]);
 assert.deepEqual(desktopSpan('dualclock'),[4,2]);
 assert.deepEqual(gridFirst([],'pagecalendar',1),{id:'pagecalendar',row:0,col:0,cols:4,rows:1});
 assert.ok(!normalizeDesktop({}).pages.flat().includes('pagecalendar'));
 const desktop=normalizeDesktop({pages:[['pagecalendar','dualclock']],grid:[{id:'pagecalendar',page:0,row:0,col:0,cols:4,rows:1}]});
 const state=editDesktopPreset(undefined,'create',{id:'cal',name:'切页',desktop,wallpaper:''});
 const restored=restoreDesktopPreset(state,'cal',normalizeDesktop({}));
 assert.ok(restored.desktop.pages[0].includes('pagecalendar'));
 assert.equal(restored.desktop.grid.find(p=>p.id==='pagecalendar').rows,1);
});
test('production opens real todo list, updates before clock early return and immediately after successful save',async()=>{
 const html=readPhoneSource();
 const tick=html.slice(html.indexOf('function beHomeClock()'),html.indexOf('function beScheduleHomeClock()'));
 assert.ok(tick.indexOf('beRefreshPageCalendar(now)')>=0&&tick.indexOf('beRefreshPageCalendar(now)')<tick.indexOf('if(!t||!d)return'));
 assert.match(html,/pagecalendar:window\.__beDesktop\.pageCalendarMarkup\(db.todoTasks/);
 assert.match(html,/w.id==='pagecalendar'\?'4 × 1'/);
 assert.match(html,/openApp\('schedule'\);beRoleScheduleSelection='@self';beSchedulePersonalTab='todos';beSchedulePage\(\)/);
 const source=html.slice(html.indexOf('async function beSaveTodoTasks('),html.indexOf('let beTodoWidget;'));
 let refresh=0,fail=false;
 const db={todoTasks:[]};
 const context=vm.createContext({db,window:{__beSavePending:()=>false},beSaveUserValue:async(owner,key,value)=>{if(fail)throw Error('save error');owner[key]=value;return true},beRefreshPageCalendar:()=>refresh++});
 vm.runInContext(source,context);
 const task=make('a','2026-12-15');
 await context.beSaveTodoTasks([task]);
 assert.equal(refresh,1);assert.deepEqual(db.todoTasks,[task]);
 fail=true;await assert.rejects(context.beSaveTodoTasks([]));assert.equal(refresh,1);assert.deepEqual(db.todoTasks,[task]);
});
