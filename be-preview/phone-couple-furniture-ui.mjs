import {PAGE_W,PAGE_H,STICKERS,normalizeAlbumLayout,normalizeAlbumItem,pageCount,pageItems,hitItem,paintAlbum} from './phone-couple-album-layout.mjs?v=2';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const button=(text,fn,label)=>{const b=el('button','',text);b.type='button';if(label)b.setAttribute('aria-label',label);b.onclick=fn;return b};
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
export function mountPhotoAlbum(plane,tools,{read,readLayout=()=>({}),writeLayout=async()=>{},readPhoto,annotate,save,roleName,maskName}){
 let page=0,closed=false,shut=true,busy=false,dialog=null,editorPaint=null,pending=false,view=null;
 const images=new Map();
 function refreshSoon(){if(closed||pending)return;pending=true;requestAnimationFrame(()=>{pending=false;if(closed)return;if(busy)return;refresh();editorPaint?.()})}
 function getImage(src){if(typeof src!=='string'||!/^data:image\/(?:jpeg|png|webp);base64,/.test(src))return null;let im=images.get(src);if(!im){im=new Image();images.set(src,im);im.onload=refreshSoon;im.src=src}return im.complete&&im.naturalWidth?im:null}
 const state=()=>normalizeAlbumLayout(readLayout()),posts=()=>read().slice();
 function sheet(key,layout,rows){const c=document.createElement('canvas');c.width=PAGE_W;c.height=PAGE_H;paintAlbum(c.getContext('2d'),pageItems(layout,rows,key).items,rows,getImage);return c}
 function spread(i){const layout=state(),rows=posts();return {left:sheet('p'+i*2,layout,rows),right:sheet('p'+(i*2+1),layout,rows),front:sheet('front',layout,rows),back:sheet('back',layout,rows)}}
 function turn(direction){if(closed||busy||shut)return;const next=page+direction;if(next<0||next>=pageCount(state(),posts()))return;const upcoming=spread(next);const commit=()=>{if(closed)return;page=next;busy=false;refresh()};busy=true;const accepted=!plane.dispatchEvent(new CustomEvent('be-album-turn',{bubbles:true,cancelable:true,detail:{direction,next:upcoming,commit}}));if(!accepted)busy=false;else renderTools()}
 function toggle(){if(busy)return;busy=true;const value=!shut,commit=()=>{if(closed)return;shut=value;busy=false;refresh()};const accepted=!plane.dispatchEvent(new CustomEvent('be-album-close',{bubbles:true,cancelable:true,detail:{closed:value,commit}}));if(!accepted)busy=false;renderTools()}
 function dismiss(){editorPaint=null;if(dialog?.open)dialog.close();dialog?.remove();dialog=null}
 function renderTools(){tools.replaceChildren();const bar=el('div','beAlbumQuietTools');
 const editButton=button('✎',()=>edit(shut?'front':'p'+page*2),'编辑手账');editButton.disabled=busy;
 const prev=button('‹',()=>turn(-1),'上一页'),next=button('›',()=>turn(1),'下一页');prev.disabled=busy||shut||page===0;next.disabled=busy||shut||page>=pageCount(state(),posts())-1;
 const fold=button(shut?'▱':'▰',toggle,shut?'打开相册':'合上相册');fold.disabled=busy;
 const add=button('＋',async()=>{if(busy)return;busy=true;try{const n=pageCount(state(),posts());await writeLayout('p'+(n*2),{items:[],known:[]});page=n}catch(e){alert(e.message)}finally{busy=false;refresh()}},'新增跨页');add.disabled=busy||shut;
 const reset=button('↺',()=>plane.dispatchEvent(new CustomEvent('be-album-reset',{bubbles:true})),'复位视角');
 bar.append(prev,editButton,fold,add,reset,next);tools.append(bar);tools.dataset.albumPage=String(page+1);
 }
 function refresh(){if(closed||!plane.isConnected||busy)return;page=Math.min(page,pageCount(state(),posts())-1);view=spread(page);plane.__albumView=view;renderTools()}
 function edit(initial){if(busy)return;dismiss();const d=el('dialog','beFurnitureDialog beScrapbookEditor phone-panel');dialog=d;const header=el('div','beScrapbookBar'),title=el('strong','','自由排版'),pick=el('select');pick.setAttribute('aria-label','编辑页');for(const [k,t] of [['p'+page*2,'左页'],['p'+(page*2+1),'右页'],['front','正封面'],['back','背封面']]){const o=el('option','',t);o.value=k;pick.append(o)}pick.value=initial;header.append(title,pick);d.append(header);
  let key=initial,draft=pageItems(state(),posts(),key),selected=null,drag=null,saving=false,changed=false;const canvas=el('canvas','beScrapbookCanvas');canvas.width=PAGE_W;canvas.height=PAGE_H;const ctx=canvas.getContext('2d');const toolbar=el('div','beScrapbookBar'),stickers=el('div','beScrapbookBar'),adjust=el('div','beScrapbookBar'),status=el('small','beScrapbookStatus','');const input=el('input');input.type='text';input.maxLength=500;input.placeholder='文字 / 便签';const file=el('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.multiple=true;file.hidden=true;let fileKind='photo';
  function selectedItem(){return draft.items.find(o=>o.id===selected)}
  function paint(){paintAlbum(ctx,draft.items,posts(),getImage,selected);const o=selectedItem();for(const n of controls)n.disabled=!o||saving;if(o){size.value=o.scale;angle.value=o.angle;ink.value=o.color}}
  function mark(){changed=true;paint()}
  function addItem(o){if(draft.items.length>=100){status.textContent='本页已达到100个素材';return}const x=normalizeAlbumItem({id:uid(),x:210,y:340,scale:1,angle:0,color:'#a77b8c',...o});if(!x)return;draft.items.push(x);selected=x.id;mark()}
  toolbar.append(button('＋ 照片',()=>{fileKind='photo';file.click()}),button('＋ 自定义贴纸',()=>{fileKind='image';file.click()}),file,input,button('＋ 文字',()=>{if(input.value.trim()){addItem({kind:'text',text:input.value.trim()});input.value=''}}),button('日期',()=>addItem({kind:'text',text:new Date().toLocaleDateString('zh-CN'),scale:.75})));
  for(const [i,shape] of STICKERS.entries())stickers.append(button(['♡','✦','✿','▧','୨୧','▤'][i],()=>addItem({kind:'sticker',shape}),shape));
  function range(name,min,max,step){const label=el('label','',name),i=el('input');i.type='range';i.min=min;i.max=max;i.step=step;label.append(i);adjust.append(label);return i}
  const size=range('大小',.2,4,.01),angle=range('旋转',-180,180,1),ink=el('input');ink.type='color';ink.setAttribute('aria-label','颜色');adjust.append(ink);
  const up=button('置顶',()=>{const o=selectedItem();if(o){draft.items=draft.items.filter(x=>x!==o).concat(o);mark()}}),down=button('置底',()=>{const o=selectedItem();if(o){draft.items=[o,...draft.items.filter(x=>x!==o)];mark()}}),copy=button('复制',()=>{const o=selectedItem();if(o)addItem({...o,id:uid(),x:o.x+12,y:o.y+12})}),remove=button('移除素材',()=>{draft.items=draft.items.filter(x=>x.id!==selected);selected=null;mark()});adjust.append(up,down,copy,remove);
  const controls=[size,angle,ink,up,down,copy,remove];for(const [n,k,convert] of [[size,'scale',Number],[angle,'angle',Number],[ink,'color',String]])n.oninput=()=>{const o=selectedItem();if(o){o[k]=convert(n.value);mark()}};
  file.onchange=async()=>{if(saving)return;const target=key;const kind=fileKind;const fs=[...file.files];file.value='';saving=true;status.textContent='正在读取图片…';try{for(const f of fs){let src;if(kind==='photo')src=await readPhoto(f);else{const url=URL.createObjectURL(f);try{const im=new Image();im.src=url;await im.decode();const ratio=Math.min(1,420/Math.max(im.naturalWidth,im.naturalHeight)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.naturalWidth*ratio));cv.height=Math.max(1,Math.round(im.naturalHeight*ratio));cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);src=cv.toDataURL('image/webp',.82)}finally{URL.revokeObjectURL(url)}}if(closed||!d.isConnected||key!==target)return;const im=new Image();im.src=src;await im.decode();const r=Math.min(235/im.naturalWidth,220/im.naturalHeight);addItem({kind,src,w:im.naturalWidth*r,h:im.naturalHeight*r})}status.textContent=''}catch(e){status.textContent=e.message||'图片读取失败'}finally{saving=false;paint()}};
  function point(e){const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*PAGE_W/b.width,(e.clientY-b.top)*PAGE_H/b.height]}
  canvas.onpointerdown=e=>{if(saving)return;const [x,y]=point(e),o=hitItem(draft.items,x,y);selected=o?.id||null;if(o){drag={id:e.pointerId,x:x-o.x,y:y-o.y};canvas.setPointerCapture(e.pointerId)}paint()};
  canvas.onpointermove=e=>{if(drag?.id!==e.pointerId)return;const o=selectedItem(),[x,y]=point(e);if(o){o.x=Math.max(0,Math.min(PAGE_W,x-drag.x));o.y=Math.max(0,Math.min(PAGE_H,y-drag.y));mark()}};canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null};
  async function persist(){if(!changed)return true;try{await writeLayout(key,draft);changed=false;return true}catch(e){status.textContent=e.message||'保存失败';return false}}
  pick.onchange=async()=>{if(saving){pick.value=key;return}saving=true;if(await persist()){key=pick.value;draft=pageItems(state(),posts(),key);selected=null}else pick.value=key;saving=false;paint()};
  const done=button('保存并返回',async()=>{if(saving)return;saving=true;done.disabled=true;if(await persist()){dismiss();refresh()}else{saving=false;done.disabled=false;paint()}});
  const cancel=button('取消',()=>{if(!saving&&(!changed||confirm('放弃本页未保存的修改？'))){dismiss();refresh()}});
  d.addEventListener('cancel',e=>{e.preventDefault();cancel.click()});d.append(toolbar,stickers,canvas,adjust,status,el('p','beAlbumHint','拖动素材自由排版，选择后调整大小、角度及图层。'),done,cancel);(plane.closest('#shell')||document.body).append(d);editorPaint=paint;paint();d.showModal();
 }
 const swipe=e=>turn(e.detail.direction);plane.addEventListener('be-album-swipe',swipe);plane.addEventListener('be-album-toggle',toggle);
 // Page-edge gestures are dispatched by the stage; the body of the book always rotates.
 refresh();return {refresh,dispose(){closed=true;plane.removeEventListener('be-album-swipe',swipe);plane.removeEventListener('be-album-toggle',toggle);delete plane.__albumView;images.clear();dismiss()}};
}
