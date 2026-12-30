// Capture a detached copy of the current theme. Never serialize the composer or hidden rounds.
function selectedPage(page,width){
 const copy=page.cloneNode(true),messages=copy.querySelector('#messages'),rows=messages.querySelector('#chatRows');
 copy.removeAttribute('data-selecting');
 copy.replaceChildren(messages);messages.replaceChildren(rows);
 for(const row of [...rows.children]){
  if(!row.matches('.chatcluster')){
   if(!row.nextElementSibling?.querySelector('[data-chat-message][aria-checked=true]')||row.matches('.beChatEarlier'))row.remove();
   continue;
  }
  if(!row.querySelector('[data-chat-message][aria-checked=true]')){row.remove();continue}
  for(const bubble of row.querySelectorAll('[data-chat-message]')){
   if(bubble.getAttribute('aria-checked')!=='true'){
    if(bubble.previousElementSibling?.matches('.beMonoQuote'))bubble.previousElementSibling.remove();
    let sib=bubble.nextElementSibling;
    while(sib&&!sib.matches('[data-chat-message],.beMonoQuote')){const next=sib.nextElementSibling;sib.remove();sib=next}
    bubble.remove();
   }else{bubble.removeAttribute('aria-checked');bubble.setAttribute('role','button')}
  }
 }
 if(!rows.querySelector('[data-chat-message]'))throw Error('请先选择消息');
 for(const el of [copy,messages,rows]){
  el.style.cssText+=';height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;position:relative!important;inset:auto!important;transform:none!important;flex:none!important;content-visibility:visible!important';
 }
 copy.style.cssText+=';position:fixed!important;top:0!important;left:-100000px!important;width:'+width+'px!important;display:block!important;pointer-events:none!important';
 messages.style.cssText+=';padding-block:16px!important;display:block!important';
 copy.setAttribute('aria-hidden','true');
 return copy;
}
async function inlineImage(url){
 if(url.startsWith('data:image/'))return url;
 const res=await fetch(url,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw Error('图片加载失败');
 const blob=await res.blob();
 if(!blob.type.startsWith('image/'))throw Error('图片格式无效');
 return new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=fail;r.readAsDataURL(blob)});
}
async function freeze(root){
 const cache=new Map(),get=url=>{if(!cache.has(url))cache.set(url,inlineImage(url));return cache.get(url)};
 await Promise.all([...root.querySelectorAll('img')].map(async img=>{
  img.loading='eager';img.removeAttribute('srcset');img.src=await get(img.src);await img.decode();
 }));
 await document.fonts.ready;
 const height=Math.ceil(root.getBoundingClientRect().height);
 const cuts=[...root.querySelectorAll('.chatcluster')].map(el=>Math.floor(el.getBoundingClientRect().top-root.getBoundingClientRect().top));
 const clone=root.cloneNode(true),nodes=[root,...root.querySelectorAll('*')],targets=[clone,...clone.querySelectorAll('*')];
 const styles=new Map();
 const props=/^(background|border|padding|margin|font|text-|flex|grid|align-|justify-|column-|row-|gap|display|width|height|min-|max-|box-|white-space|word-|overflow|line-height|letter-spacing|color$|opacity|position|top$|left$|right$|bottom$|transform|object-|vertical-align|filter|backdrop-filter|direction|visibility|z-index|fill|stroke|list-style|writing-mode|float|clear|aspect-ratio|order$)/;
 for(let i=0;i<nodes.length;i++){
  const target=targets[i],style=getComputedStyle(nodes[i]);
  for(const attr of [...target.attributes])if(/^on|^data-|^style$|^id$|^class$|^href$/i.test(attr.name))target.removeAttribute(attr.name);
  for(const key of style){
   if(!props.test(key))continue;
   let value=style.getPropertyValue(key);
   for(const match of value.matchAll(/url\("([^"]+)"\)/g))value=value.replace(match[1],await get(match[1]));
   target.style.setProperty(key,value);
  }
  if(i){
   const rule=target.style.cssText;
   if(!styles.has(rule))styles.set(rule,'s'+styles.size);
   target.removeAttribute('style');target.setAttribute('class',styles.get(rule));
  }
 }
 const sheet=document.createElement('style');
 sheet.textContent=[...styles].map(([rule,name])=>'.'+name+'{'+rule+'}').join('');
 clone.prepend(sheet);
 Object.assign(clone.style,{position:'relative',left:'0px',top:'0px',margin:'0px'});
 return {height,cuts,clone};
}
async function draw(clone,w,h,y,scale){
 const xml=new XMLSerializer().serializeToString(clone);
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+Math.ceil(w*scale)+'" height="'+Math.ceil(h*scale)+'" viewBox="0 '+y+' '+w+' '+h+'" preserveAspectRatio="none"><foreignObject width="'+w+'" height="'+clone.style.height.replace('px','')+'">'+xml+'</foreignObject></svg>';
 const img=new Image(),canvas=document.createElement('canvas');
 try{
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  await img.decode();
  canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0);
  const blob=await new Promise(ok=>canvas.toBlob(ok,'image/png'));
  if(!blob)throw Error('画布空间不足');
  return blob;
 }finally{canvas.width=canvas.height=1;img.src=''}
}
export function pageEnd(height,y,limit,cuts){
 return height-y<=limit?height:cuts.filter(v=>v>y+limit*.5&&v<=y+limit).at(-1)||y+limit;
}
export async function openShot(page,wall,done){
 const dialog=document.createElement('dialog'),files=[],urls=[];
 dialog.id='beShot';
 dialog.style.cssText='padding:14px;border:0;border-radius:20px;width:min(94vw,520px);height:88dvh;background:white;color:#222;display:flex;flex-direction:column;gap:12px';
 dialog.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><button>返回多选</button><strong>生成中…</strong><button disabled>分享</button><button>完成</button></div><section style="overflow:auto;flex:1;touch-action:pan-y;-webkit-touch-callout:default"></section>';
 const [back,share,close]=dialog.querySelectorAll('button'),status=dialog.querySelector('strong'),preview=dialog.querySelector('section');
 dialog.onclose=()=>{dialog.remove();urls.forEach(url=>URL.revokeObjectURL(url))};
 back.onclick=()=>dialog.close();close.onclick=()=>{dialog.close();done()};
 share.onclick=async()=>{try{await navigator.share({files})}catch(e){if(e.name!=='AbortError')alert('请长按图片保存后分享')}};
 const width=page.offsetWidth,root=selectedPage(page,width);
 if(wall)Object.assign(root.style,{backgroundImage:'url("'+wall+'")',backgroundSize:'cover',backgroundPosition:'center'});
 page.after(root);document.body.append(dialog);
 try{
  dialog.showModal();
  const {height,cuts,clone}=await freeze(root);
  root.remove();
  if(!height)throw Error('没有可导出的消息');
  let y=0,limit=Math.min(30000,Math.floor(12000000/width));
  while(y<height&&dialog.open){
   const end=pageEnd(height,y,limit,cuts);
   const h=end-y,scale=Math.min(2,30000/h,Math.sqrt(12000000/(width*h)));
   let blob;
   try{blob=await draw(clone,width,h,y,scale)}
   catch(e){if(limit<=3000)throw e;limit=Math.floor(limit/2);continue}
   if(!dialog.open)return;
   const url=URL.createObjectURL(blob),name='chat-'+(files.length+1)+'.png';
   urls.push(url);files.push(new File([blob],name,{type:'image/png'}));
   const link=document.createElement('a'),img=new Image();
   link.download=name;link.href=img.src=url;img.style.cssText='display:block;width:100%;height:auto;-webkit-touch-callout:default;user-select:auto';
   link.append(img);preview.append(link);y=end;
  }
  share.disabled=!navigator.canShare?.({files});
  status.textContent=files.length+' 张 · 点击或长按保存';
 }catch(e){dialog.close();throw e}finally{root.remove()}
}
