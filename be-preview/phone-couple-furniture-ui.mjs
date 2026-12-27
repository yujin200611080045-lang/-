// Album content is projected onto the actual bound book and hinged page meshes.
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const validPhoto=x=>typeof x==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(x);
const pad=n=>String(n).padStart(2,'0');
const stamp=value=>{const d=new Date(value||Date.now());if(!Number.isFinite(d.getTime()))return {date:'',time:''};return {date:d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),time:pad(d.getHours())+':'+pad(d.getMinutes())}};
const button=(text,fn,label)=>{const b=el('button','',text);b.type='button';if(label)b.setAttribute('aria-label',label);b.onclick=fn;return b};
export function mountPhotoAlbum(plane,tools,{read,save,annotate,readPhoto,roleName,maskName}){
 let page=0,closed=false,dialog=null;const size=2;
 function dismiss(){if(dialog?.open)dialog.close();dialog?.remove();dialog=null}
 function openDialog(title){dismiss();dialog=el('dialog','beFurnitureDialog phone-panel');dialog.append(el('h2','',title));(plane.closest('#shell')||document.body).append(dialog);const d=dialog;d.addEventListener('close',()=>{d.remove();if(dialog===d)dialog=null},{once:true});return d}
 function field(form,label,type,name,value,max){const l=el('label','',label),n=el(type==='textarea'?'textarea':'input');if(type!=='textarea')n.type=type;n.name=name;if(value!==undefined)n.value=value;if(max)n.maxLength=max;l.append(n);form.append(l);return n}
 function edit(row=null){const d=openDialog(row?'照片标注':'添加照片或便签'),form=el('form'),base=stamp(row?.time),when=stamp(Date.now());d.append(form);let caption,file;
  if(!row){caption=field(form,'文字 / 便签','textarea','caption','',1200);file=field(form,'照片（选填）','file','photo');file.accept='image/png,image/jpeg,image/webp'}
  const date=field(form,'标注日期','date','date',row?(row.wallDate??base.date):when.date),time=field(form,'标注时间','time','time',row?(row.wallTime??base.time):when.time);
  const note=field(form,'额外文字标注','textarea','note',row?.wallNote||'',500),error=el('p','beFurnitureError','');error.setAttribute('role','status');
  const submit=el('button','','保存');submit.type='submit';form.append(error,submit,button('取消',dismiss));
  form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{const meta={wallDate:date.value,wallTime:time.value,wallNote:note.value};if(row)await annotate(row.id,meta);else{const photo=file.files[0]?await readPhoto(file.files[0]):'';await save({caption:caption.value.trim()||(!photo?note.value.trim():''),photo,...meta});page=0}dismiss();refresh()}catch(err){error.textContent=err.message||'保存失败';submit.disabled=false}};
  d.showModal();
 }
 function inspect(row){const d=openDialog('照片与标注');if(validPhoto(row.photo)){const img=el('img');img.src=row.photo;img.alt='照片册照片';d.append(img)}const base=stamp(row.time);d.append(el('p','', (row.actor==='assistant'?roleName:maskName)+' · '+(row.wallDate??base.date)+' '+(row.wallTime??base.time)),el('p','',row.caption||''));if(row.wallNote)d.append(el('p','',row.wallNote));d.append(button('编辑日期与文字标注',()=>edit(row)),button('关闭',dismiss));d.showModal()}
 function turn(direction){if(closed)return;const pages=Math.max(1,Math.ceil(read().length/size)),next=page+direction;if(next<0||next>=pages)return;const commit=()=>{if(closed)return;page=next;refresh()};const event=new CustomEvent('be-album-turn',{bubbles:true,cancelable:true,detail:{direction,commit}});plane.dispatchEvent(event)}
 const swipe=e=>turn(e.detail.direction);plane.addEventListener('be-album-swipe',swipe);let start=null,suppressClick=false;
 const down=e=>{if(e.target.closest?.('.beAlbumRecord')&&e.button===0){start={id:e.pointerId,x:e.clientX,y:e.clientY};suppressClick=false}};
 const up=e=>{if(!start||start.id!==e.pointerId)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.15){suppressClick=true;turn(dx<0?1:-1)}};
 const cancel=()=>{start=null};const click=e=>{if(suppressClick){e.preventDefault();e.stopImmediatePropagation();suppressClick=false}};
 plane.addEventListener('pointerdown',down,true);plane.addEventListener('pointerup',up,true);plane.addEventListener('pointercancel',cancel,true);plane.addEventListener('click',click,true);
 function refresh(){if(closed||!plane.isConnected)return;const rows=read().slice().reverse(),pages=Math.max(1,Math.ceil(rows.length/size));page=Math.min(page,pages-1);plane.replaceChildren();tools.replaceChildren();
  const bar=el('div','beFurnitureWallToolbar');bar.append(el('strong','','照片册'),button('＋ 添加照片 / 便签',()=>edit()));tools.append(bar);
  const pager=el('div','beFurniturePager');const prev=button('‹',()=>turn(-1),'上一页'),next=button('›',()=>turn(1),'下一页');prev.disabled=page===0;next.disabled=page===pages-1;pager.append(prev,el('span','',(page+1)+' / '+pages),next);tools.append(pager);
  for(const [index,side] of ['left','right'].entries()){const leaf=el('div','beAlbumPage');leaf.dataset.albumPage=side;plane.append(leaf);const row=rows[page*size+index];
   if(!row){if(rows.length===0&&side==='right')leaf.append(el('span','beAlbumEmpty','第一张照片'));else leaf.append(el('span','beAlbumEmpty',''));continue}
   const card=button('',()=>inspect(row),'查看照片与文字标注');card.className='beAlbumRecord';card.dataset.owner=row.actor;const base=stamp(row.time),date=row.wallDate??base.date,time=row.wallTime??base.time;
   if(validPhoto(row.photo)){const img=el('img');img.src=row.photo;img.alt='';img.draggable=false;card.append(img)}
   else if(row.imagePrompt&&!row.caption)card.append(el('span','beAlbumText','照片准备中'));
   const desc=el('span','beAlbumText',row.caption||row.wallNote||'');if(desc.textContent)card.append(desc);
   if(row.wallNote&&row.wallNote!==row.caption)card.append(el('span','beAlbumAnnotation',row.wallNote));
   card.append(el('small','beAlbumStamp',[date,time].filter(Boolean).join(' · ')));leaf.append(card);
   leaf.append(el('small','beAlbumNumber',String(page*size+index+1).padStart(2,'0')));
  }
 }
 refresh();return {refresh,dispose(){closed=true;plane.removeEventListener('be-album-swipe',swipe);plane.removeEventListener('pointerdown',down,true);plane.removeEventListener('pointerup',up,true);plane.removeEventListener('pointercancel',cancel,true);plane.removeEventListener('click',click,true);dismiss()}};
}
