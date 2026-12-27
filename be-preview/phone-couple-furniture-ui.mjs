// Photo cards are interactive HTML projected onto the original WebGL wall.
// They contain no wall background, border, or substitute geometry.
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const validPhoto=x=>typeof x==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(x);
const pad=n=>String(n).padStart(2,'0');
const stamp=value=>{const d=new Date(value||Date.now());if(!Number.isFinite(d.getTime()))return {date:'',time:''};return {date:d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),time:pad(d.getHours())+':'+pad(d.getMinutes())}};
const button=(text,fn,label)=>{const b=el('button','',text);b.type='button';if(label)b.setAttribute('aria-label',label);b.onclick=fn;return b};
export function mountPhotoWall(plane,tools,{read,save,annotate,readPhoto,roleName,maskName}){
 let page=0,closed=false,dialog=null;const size=4;
 function dismiss(){if(dialog?.open)dialog.close();dialog?.remove();dialog=null}
 function openDialog(title){dismiss();dialog=el('dialog','beFurnitureDialog phone-panel');dialog.append(el('h2','',title));(plane.closest('#shell')||document.body).append(dialog);const d=dialog;d.addEventListener('close',()=>{d.remove();if(dialog===d)dialog=null},{once:true});return d}
 function field(form,label,type,name,value,max){const l=el('label','',label),n=el(type==='textarea'?'textarea':'input');if(type!=='textarea')n.type=type;n.name=name;if(value!==undefined)n.value=value;if(max)n.maxLength=max;l.append(n);form.append(l);return n}
 function edit(row=null){const d=openDialog(row?'照片标注':'贴照片或便签'),form=el('form'),base=stamp(row?.time),when=stamp(Date.now());d.append(form);let caption,file;
  if(!row){caption=field(form,'文字 / 便签','textarea','caption','',1200);file=field(form,'照片（选填）','file','photo');file.accept='image/png,image/jpeg,image/webp'}
  const date=field(form,'标注日期','date','date',row?(row.wallDate??base.date):when.date),time=field(form,'标注时间','time','time',row?(row.wallTime??base.time):when.time);
  const note=field(form,'额外文字标注','textarea','note',row?.wallNote||'',500),error=el('p','beFurnitureError','');error.setAttribute('role','status');
  const submit=el('button','','保存');submit.type='submit';form.append(error,submit,button('取消',dismiss));
  form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{const meta={wallDate:date.value,wallTime:time.value,wallNote:note.value};if(row)await annotate(row.id,meta);else{const photo=file.files[0]?await readPhoto(file.files[0]):'';await save({caption:caption.value.trim()||(!photo?note.value.trim():''),photo,...meta});page=0}dismiss();refresh()}catch(err){error.textContent=err.message||'保存失败';submit.disabled=false}};
  d.showModal();
 }
 function inspect(row){const d=openDialog('照片与标注');if(validPhoto(row.photo)){const img=el('img');img.src=row.photo;img.alt='墙上照片';d.append(img)}const base=stamp(row.time);d.append(el('p','', (row.actor==='assistant'?roleName:maskName)+' · '+(row.wallDate??base.date)+' '+(row.wallTime??base.time)),el('p','',row.caption||''));if(row.wallNote)d.append(el('p','',row.wallNote));d.append(button('编辑日期与文字标注',()=>edit(row)),button('关闭',dismiss));d.showModal()}
 function refresh(){if(closed||!plane.isConnected)return;const rows=read().slice().reverse(),pages=Math.max(1,Math.ceil(rows.length/size));page=Math.min(page,pages-1);plane.replaceChildren();tools.replaceChildren();
  const bar=el('div','beFurnitureWallToolbar');bar.append(el('strong','','照片墙'),button('＋ 贴照片 / 便签',()=>edit()));tools.append(bar);
  if(pages>1){const pager=el('div','beFurniturePager');const prev=button('‹',()=>{page--;refresh()},'上一组照片'),next=button('›',()=>{page++;refresh()},'下一组照片');prev.disabled=page===0;next.disabled=page===pages-1;pager.append(prev,el('span','',(page+1)+' / '+pages),next);tools.append(pager)}
  const grid=el('div','beWallCards');plane.append(grid);
  for(const row of rows.slice(page*size,(page+1)*size)){const card=button('',()=>inspect(row),'查看照片与文字标注');card.className='beWallCard';card.dataset.owner=row.actor;const base=stamp(row.time),date=row.wallDate??base.date,time=row.wallTime??base.time;
   if(validPhoto(row.photo)){const img=el('img');img.src=row.photo;img.alt='';img.draggable=false;card.append(img)}
   else if(row.imagePrompt&&!row.caption)card.append(el('span','beWallText','照片准备中'));
   const desc=el('span','beWallText',row.caption||row.wallNote||'');if(desc.textContent)card.append(desc);
   if(row.wallNote&&row.wallNote!==row.caption)card.append(el('span','beWallAnnotation',row.wallNote));
   card.append(el('small','beWallStamp',[date,time].filter(Boolean).join(' · ')));grid.append(card);
  }
 }
 refresh();return {refresh,dispose(){closed=true;dismiss()}};
}
