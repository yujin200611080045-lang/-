import {courseOrder,localISO,readCourses,validateCourse} from './phone-courses.mjs?v=1';

export function mountSchedule(root,{courses,save,createId}){
 root.innerHTML='<ul class="beCourseList" data-course-list></ul>'+
  '<button type="button" data-course-add>新增课程</button>'+
  '<form data-course-form hidden><label>课程名称<input name="name" required maxlength="80"></label>'+
  '<label>首次上课日期<input name="date" type="date" required></label><div class="beCourseEditorPair">'+
  '<label>上课时间<input name="start" type="time" required></label><label>下课时间<input name="end" type="time" required></label></div>'+
  '<label>地点与教室<input name="location" maxlength="100"></label><label>授课老师<input name="teacher" maxlength="60"></label>'+
  '<label class="beCourseCheck"><input name="weekly" type="checkbox">每周重复</label>'+
  '<label data-course-until hidden>重复结束日期（可选）<input name="until" type="date"></label>'+
  '<div class="beCourseEditorActions"><button type="submit">保存课程</button><button type="button" data-course-cancel>取消</button></div></form>'+
  '<p class="beCourseEditorStatus" role="status"></p>';
 const form=root.querySelector('form'),fields=form.elements;
 const list=root.querySelector('[data-course-list]'),add=root.querySelector('[data-course-add]');
 const until=form.querySelector('[data-course-until]'),status=root.querySelector('[role=status]');
 let data=readCourses(courses),saving=false,editing=null,removeId=null;
 function text(tag,value){
  const node=document.createElement(tag);
  node.textContent=value;
  return node;
 }
 function button(label,attr,value){
  const node=text('button',label);node.type='button';node.setAttribute(attr,value);return node;
 }
 function render(){
  list.replaceChildren();
  if(!data.length){list.append(text('li','还没有课程'));return}
  for(const course of data.slice().sort(courseOrder)){
   const li=document.createElement('li'),body=document.createElement('div'),actions=document.createElement('div');
   const summary=[course.location,course.teacher].filter(Boolean).join(' · ');
   body.append(text('strong',course.name),text('small',course.date+' · '+course.start+'–'+course.end+(course.weekly?' · 每周':'')));
   if(summary)body.append(text('small',summary));
   actions.className='beCourseEditorActions';
   actions.append(button('编辑','data-course-edit',course.id),button(removeId===course.id?'确认删除':'删除','data-course-remove',course.id));
   li.append(body,actions);list.append(li);
  }
 }
 function setPeriod(){
  until.hidden=!fields.weekly.checked;
  fields.until.min=fields.date.value;
 }
 function edit(course){
  editing=course?.id??null;removeId=null;render();
  for(const key of ['name','start','end','location','teacher','until'])fields[key].value=course?.[key]??'';
  fields.date.value=course?.date??localISO(new Date());
  fields.weekly.checked=course?.weekly??false;
  setPeriod();
  add.hidden=true;form.hidden=false;status.textContent='';
  form.scrollIntoView({block:'nearest'});
  fields.name.focus({preventScroll:true});
 }
 function closeForm(){form.hidden=true;add.hidden=false;editing=null}
 async function saveChanges(next,message){
  if(saving)return;
  saving=true;
  const controls=[...root.querySelectorAll('input,button')];
  controls.forEach(control=>{control.disabled=true});
  status.textContent='正在保存…';
  try{
   await save(next);
   data=next;removeId=null;
   if(root.isConnected){closeForm();render();status.textContent=message}
  }catch(error){if(root.isConnected)status.textContent='保存失败：'+error.message}
  finally{saving=false;controls.forEach(control=>{control.disabled=false})}
 }
 root.addEventListener('click',event=>{
  const btn=event.target.closest('button');
  if(!btn||saving)return;
  const {courseEdit,courseRemove}=btn.dataset;
  if(courseEdit){edit(data.find(c=>c.id===courseEdit));return}
  if(courseRemove){
   if(removeId!==courseRemove){removeId=courseRemove;render();return}
   void saveChanges(data.filter(c=>c.id!==courseRemove),'课程已删除');return;
  }
  if(btn.hasAttribute('data-course-add'))edit();
  else if(btn.hasAttribute('data-course-cancel'))closeForm();
 });
 form.addEventListener('change',setPeriod);
 form.addEventListener('submit',event=>{
  event.preventDefault();
  if(saving)return;
  let course;
  try{course=validateCourse({...Object.fromEntries(new FormData(form)),weekly:fields.weekly.checked})}
  catch(error){status.textContent=error.message;return}
  const id=editing??createId();
  void saveChanges([...data.filter(row=>row.id!==id),{...course,id}],'课程已保存');
 });
 render();
}
