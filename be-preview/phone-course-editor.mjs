import {courseAppearance,courseDefaults,courseFonts,courseSliders} from './phone-courses.mjs?v=1';
import {courseTileMarkup,mountCourseWidget} from './phone-course-widget.mjs?v=1';

export function openCourseEditor({courses,appearance,wallpaper,saveAppearance,readImage}){
 if(document.querySelector('.beCourseEditor'))return;
 const controller=new AbortController(),{signal}=controller;
 const dialog=document.createElement('dialog');
 dialog.className='phone-panel beCourseEditor';
 dialog.setAttribute('aria-label','课程卡片设置');
 dialog.innerHTML='<div class="beCourseEditorTop"><strong>卡片外观</strong><button type="button" data-close aria-label="关闭设置">关闭</button></div>'+
  '<form data-course-appearance><div class="beCourseEditorPreview" aria-hidden="true">'+courseTileMarkup(true)+'</div>'+
  '<div class="beCourseEditorPair"><label>卡片底色<input name="tint" type="color"></label>'+
  '<label>文字颜色<input name="ink" type="color"></label></div><label class="beCourseCheck"><input name="autoInk" type="checkbox">根据背景自动调整文字颜色</label>'+
  '<label>字体<select name="font" aria-label="字体">'+Object.entries(courseFonts).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')+'</select></label>'+
  '<div class="beCourseEditorActions"><button type="button" data-image-pick>选择背景图片</button><button type="button" data-image-remove>移除图片</button></div>'+
  '<input type="file" accept="image/*" data-course-image hidden>'+
  courseSliders.map(([key,label,min,max])=>'<label class="beCourseRange"><span>'+label+' <output></output></span><input type="range" name="'+key+'" min="'+min+'" max="'+max+'"></label>').join('')+
  [['status','显示课程状态'],['teacher','显示授课老师'],['location','显示上课地点']].map(([key,label])=>'<label class="beCourseCheck"><input name="'+key+'" type="checkbox">'+label+'</label>').join('')+
  '<div class="beCourseEditorActions"><button type="submit">保存外观</button><button type="button" data-appearance-reset>恢复默认</button></div></form>'+
  '<p class="beCourseEditorStatus" role="status"></p>';
 const appearanceForm=dialog.querySelector('[data-course-appearance]');
 const appearanceFields=appearanceForm.elements;
 const status=dialog.querySelector('[role=status]'),pick=dialog.querySelector('[data-image-pick]');
 const removeImage=dialog.querySelector('[data-image-remove]'),image=dialog.querySelector('[data-course-image]');
 const previewRoot=dialog.querySelector('.beCourseWidget');
 let draft=courseAppearance(appearance),saving=false;
 function listen(target,type,fn){target.addEventListener(type,fn,{signal})}
 function setDraft(next){
  draft=courseAppearance(next);
  for(const key of ['tint','ink','font'])appearanceFields[key].value=draft[key];
  for(const key of ['autoInk','status','teacher','location'])appearanceFields[key].checked=draft[key];
  for(const [key,,,,unit] of courseSliders){
   const field=appearanceFields[key];field.value=draft[key];field.parentElement.querySelector('output').value=draft[key]+unit;
  }
  appearanceFields.ink.disabled=draft.autoInk;
  removeImage.disabled=!draft.image;
  preview?.setAppearance(draft);
 }
 function readDraft(){
  const next={...draft};
  for(const key of ['tint','ink','font'])next[key]=appearanceFields[key].value;
  for(const key of ['autoInk','status','teacher','location'])next[key]=appearanceFields[key].checked;
  for(const [key,,,,unit] of courseSliders){
   const field=appearanceFields[key];next[key]=field.valueAsNumber;field.parentElement.querySelector('output').value=next[key]+unit;
  }
  draft=courseAppearance(next);
  appearanceFields.ink.disabled=draft.autoInk;
  preview?.setAppearance(draft);
 }
 async function run(save,after,message){
  if(saving)return;
  saving=true;
  const controls=[...dialog.querySelectorAll('input,button,select')];
  const disabled=controls.map(control=>control.disabled);
  controls.forEach(control=>{control.disabled=true});
  status.textContent='正在保存…';
  try{await save();after();status.textContent=message}
  catch(error){status.textContent='保存失败：'+error.message}
  finally{saving=false;controls.forEach((control,i)=>{control.disabled=disabled[i]})}
 }
 listen(dialog,'click',event=>{
  const btn=event.target.closest('button');
  if(!btn||saving)return;
  if(btn.hasAttribute('data-close'))dialog.close();
  else if(btn.hasAttribute('data-image-pick'))image.click();
  else if(btn.hasAttribute('data-image-remove'))setDraft({...draft,image:''});
  else if(btn.hasAttribute('data-appearance-reset'))setDraft(courseDefaults);
 });
 listen(appearanceForm,'input',readDraft);
 listen(appearanceForm,'submit',event=>{
  event.preventDefault();if(saving)return;
  readDraft();
  void run(()=>saveAppearance(draft),()=>{},'外观已保存');
 });
 listen(image,'change',async()=>{
  const file=image.files[0];
  image.value='';
  if(!file||saving)return;
  pick.disabled=true;status.textContent='正在读取图片…';
  try{
   const source=await readImage(file);
   if(!signal.aborted){setDraft({...draft,image:source});status.textContent='图片已加入预览'}
  }catch(error){if(!signal.aborted)status.textContent='图片读取失败：'+error.message}
  finally{pick.disabled=false}
 });
 listen(dialog,'cancel',event=>{if(saving)event.preventDefault()});
 listen(dialog,'close',()=>{controller.abort();preview?.dispose();dialog.remove()});
 document.querySelector('#shell').append(dialog);
 dialog.showModal();
 const preview=mountCourseWidget(previewRoot,{courses,appearance:draft,wallpaper,preview:true});
 setDraft(draft);
}
