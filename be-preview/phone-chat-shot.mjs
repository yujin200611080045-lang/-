const key='be.chatShot.1'
const sides=['双方','仅角色','仅自己','隐藏']
const styles=['聊天','极简','书信','杂志','对白']
const fields={
 style:['排版',styles],bg:['背景',['随排版','聊天壁纸','纯白','纯黑','自定义图片']],
 avatar:['头像',sides],name:['昵称',sides],lang:['译文',['原文','中文优先','双语']],
 time:['时间'],title:['角色标题'],voice:['心声'],system:['系统消息']
}
function picture(src){
 if(!src)return Promise.resolve(null)
 return new Promise(resolve=>{
  const img=new Image()
  img.crossOrigin='anonymous'
  img.referrerPolicy='no-referrer'
  const done=value=>{clearTimeout(timer);resolve(value)}
  const timer=setTimeout(()=>done(null),6000)
  img.onload=()=>done(img)
  img.onerror=()=>done(null)
  img.src=src
 })
}
function cover(ctx,img,x,y,w,h){
 const scale=Math.max(w/img.width,h/img.height)
 ctx.drawImage(img,(img.width-w/scale)/2,(img.height-h/scale)/2,w/scale,h/scale,x,y,w,h)
}
function lines(ctx,text,width){
 const out=[]
 for(const paragraph of String(text).split('\n')){
  let line='',size=0
  for(const char of paragraph){
   const w=ctx.measureText(char).width
   if(size+w>width){out.push(line);line='';size=0}
   line+=char
   size+=w
  }
  out.push(line)
 }
 return out
}
export async function renderPages(rows,people,o,wall,emit,stale){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 const dark=o.bg===3,ink=dark?'#fff':'#222',paper=dark?'#111':o.bg===0&&o.style===2?'#f8f5ed':'#fff'
 const font='16px '+(o.style===2?'serif':'system-ui')
 const show=(value,i)=>!value||value===i+1
 const bg=await picture(wall)
 const portraits=await Promise.all(people.map((p,i)=>picture(show(o.avatar,i)&&p.avatar)))
 let y,draw=[]
 async function flush(){
  if(!draw.length||stale())return
  const h=y+14
  canvas.width=780
  canvas.height=h*2
  ctx.scale(2,2)
  ctx.fillStyle=paper
  ctx.fillRect(0,0,390,h)
  if(bg){
   ctx.globalAlpha=o.style===0 ? .55 : .26
   for(let t=0;t<h;t+=780)cover(ctx,bg,0,t,390,780)
   ctx.globalAlpha=1
  }
  if(o.mark){ctx.font='11px system-ui';ctx.fillStyle=ink;ctx.fillText(o.mark,18,h-7,350)}
  if(o.title){
   ctx.fillStyle=ink
   ctx.font='bold 17px system-ui'
   ctx.textAlign='center'
   ctx.fillText(people[0].name,195,32,340)
   ctx.textAlign='left'
  }
  for(const paint of draw)paint()
  const blob=await new Promise(resolve=>canvas.toBlob(resolve))
  canvas.width=canvas.height=1
  if(!blob)throw Error('图片生成失败，请缩小范围')
  if(!stale())emit(blob)
  draw=[]
 }
 const start=()=>o.title?52:16
 y=start()
 for(const row of rows){
  if(stale())return
  if(row.system&&!o.system)continue
  const i=+row.self,p=people[i],avatar=!row.system&&show(o.avatar,i)
  const label=[!row.system&&show(o.name,i)&&p.name,o.time&&row.date?.toLocaleString('zh-CN',{hour12:false})].filter(Boolean).join('   ')
  const translated=(a,b)=>o.lang&&b?(o.lang===2?a+'\n'+b:b):a
  const img=await picture(!row.mask&&row.src)
  const body=row.mask?'［已遮挡］':translated(row.text,row.zh)+(o.voice&&row.voice?'\n♡ '+translated(row.voice,row.voiceZh):'')
  ctx.font=font
  const all=lines(ctx,body||'［消息］',264)
  for(let k=0;k<all.length;k+=110){
   const chunk=all.slice(k,k+110),photo=!k&&img
   const ph=photo?Math.min(300,200*img.height/img.width):0
   const w=Math.max(photo?200:12,...chunk.map(v=>ctx.measureText(v).width))+24
   const h=chunk.length*24+16+ph
   if(y+h+48>3100){await flush();y=start();ctx.font=font}
   const edge=avatar?62:18,right=i&&o.style!==4
   const x=row.system?(390-w)/2:right?390-edge-w:edge
   const top=y+(label?21:0),aY=y
   draw.push(()=>{
    if(avatar){
     const ax=right?354:36
     ctx.save()
     ctx.beginPath()
     ctx.arc(ax,aY+17,17,0,Math.PI*2)
     ctx.clip()
     ctx.fillStyle='#ddd'
     ctx.fill()
     if(portraits[i])cover(ctx,portraits[i],ax-17,aY,34,34)
     else{
      ctx.fillStyle='#333'
      ctx.font=font
      ctx.fillText(show(o.name,i)?Array.from(p.name)[0]||'•':'•',ax-7,aY+23)
     }
     ctx.restore()
    }
    if(label){
     ctx.font='12px system-ui'
     ctx.fillStyle=ink
     ctx.textAlign=right?'right':'left'
     ctx.fillText(label,right?x+w:x,top-7,280)
     ctx.textAlign='left'
    }
    const solid=o.style===0&&i&&!row.system
    ctx.fillStyle=solid?(dark?'#eee':'#272727'):dark?'#303030':'#f2f2f2'
    if(o.style===0||o.style===1||o.style===3){
     ctx.beginPath()
     ctx.roundRect(x,top,w,h,[13,8,0,1][o.style])
     ctx.fill()
    }
    ctx.fillStyle=solid?paper:ink
    if(o.style===3||o.style===4)ctx.fillRect(x,top,i?4:1,h)
    if(photo){
     const pw=ph*img.width/img.height
     ctx.drawImage(img,x+12,top+8,pw,ph)
    }
    ctx.font=font
    chunk.forEach((v,j)=>ctx.fillText(v,x+12,top+26+ph+j*24,264))
   })
   y=top+h+14
  }
 }
 await flush()
}

export function openShot(rows,people,wall,initial){
 const d=document.createElement('dialog')
 const opts={style:0,bg:0,avatar:0,name:3,lang:0,system:true}
 try{Object.assign(opts,JSON.parse(localStorage.getItem(key)))}catch{}
 if(opts.bg===4)opts.bg=0
 d.innerHTML=`<style>
 #beShot{margin:auto;padding:0;border:none;background:white;color:#222;width:min(100%,520px);height:100dvh;max-height:100%;max-width:100%;font:14px system-ui;box-sizing:border-box;padding-block:env(safe-area-inset-top) env(safe-area-inset-bottom)}
 #beShot[open]{display:flex;flex-direction:column}
 #beShot :is(button,input,select){font:inherit;color:inherit;border:0;background:#f4f4f4;border-radius:8px;padding:8px;min-width:0;max-width:100%}
 #beShot nav,#beShot label{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 12px}
 #beShot button:last-child{background:#222;color:white}
 #beShot button:disabled{opacity:.4}
 #beShot .shotPreview,#beShot section{overflow:auto;overscroll-behavior:contain;touch-action:pan-y}
 #beShot .shotPreview{flex:1;background:#eee;padding:12px;display:block;position:static}
 #beShot section{max-height:36dvh;flex-shrink:0}
 #beShot img{display:block;width:100%;margin-bottom:10px;-webkit-touch-callout:default;user-select:auto}
 #beShot article{display:flex;align-items:center;gap:6px;padding:8px;background:white;border-bottom:1px solid #eee}
 #beShot article span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 #beShot small{display:block;text-align:center;padding:5px}
 #beShot input[type=file]{width:55%}
 </style><nav><button>返回</button><b>聊天长截图</b><button disabled>保存 / 分享</button></nav>
 <div class="shotPreview"></div><small></small><nav><button>选消息</button><button>样式</button><button>隐私</button></nav>
 <section></section><section hidden></section>`
 d.id='beShot'
 document.body.append(d)
 const [close,save,choose,style,privacy]=d.querySelectorAll('button')
 const [settings,privatePanel]=d.querySelectorAll('section')
 const preview=d.querySelector('.shotPreview'),status=d.querySelector('small')
 let selected=initial||rows.slice(-50),generation=0,timer,custom='',files=[],urls=[],anchor=null
 const uploads=new Set(),aliases=['',''],avatars=['','']
 function clear(){
  urls.forEach(url=>URL.revokeObjectURL(url))
  urls=[]
  files=[]
  preview.replaceChildren()
 }
 function stop(){generation++;clearTimeout(timer);clear();save.disabled=true}
 close.onclick=()=>d.close()
 d.onclose=()=>{stop();uploads.forEach(url=>URL.revokeObjectURL(url));d.remove()}
 function refresh(){
  stop()
  const token=generation
  status.textContent='正在生成预览…'
  try{localStorage.setItem(key,JSON.stringify(opts))}catch{}
  timer=setTimeout(async()=>{
   try{
    const persons=people.map((p,i)=>({name:aliases[i]||p.name||'·',avatar:avatars[i]||p.avatar}))
    await renderPages(selected,persons,{...opts},opts.bg===1?wall:opts.bg===4?custom:'',blob=>{
     const img=new Image()
     img.src=URL.createObjectURL(blob)
     urls.push(img.src)
     files.push(new File([blob],'chat-'+String(files.length+1).padStart(3,'0')+'.png',{type:'image/png'}))
     preview.append(img)
    },()=>generation!==token)
    if(token!==generation)return
    save.disabled=!files.length
    status.textContent=files.length?selected.length+' 条 · '+files.length+' 张 · 可长按图片保存':'没有可显示的消息'
   }catch{if(token===generation)status.textContent='生成失败，请减少消息或更换图片'}
  },140)
 }
 function field(panel,title,input){
  const label=document.createElement('label')
  label.append(title,input)
  panel.append(label)
 }
 function upload(panel,title,set){
  const input=document.createElement('input')
  input.type='file'
  input.accept='image/*'
  input.onchange=()=>{
   if(!input.files.length)return
   const url=URL.createObjectURL(input.files[0])
   uploads.add(url)
   set(url)
   refresh()
  }
  field(panel,title,input)
 }
 for(const [k,[title,list]] of Object.entries(fields)){
  const input=document.createElement(list?'select':'input')
  if(list){
   list.forEach(v=>input.add(new Option(v)))
   input.selectedIndex=opts[k]
  }else{input.type='checkbox';input.checked=!!opts[k]}
  input.onchange=()=>{opts[k]=list?input.selectedIndex:input.checked;refresh()}
  field(settings,title,input)
  if(k==='bg')upload(settings,'上传背景',url=>{custom=url;opts.bg=input.selectedIndex=4})
 }
 const mark=document.createElement('input')
 mark.placeholder='留空不显示'
 mark.value=opts.mark||''
 mark.oninput=()=>{opts.mark=mark.value;refresh()}
 field(settings,'水印',mark)
 ;['角色','自己'].forEach((title,i)=>{
  const input=document.createElement('input')
  input.placeholder='临时昵称'
  input.oninput=()=>{aliases[i]=input.value;refresh()}
  field(privatePanel,title,input)
  upload(privatePanel,title+'头像',url=>avatars[i]=url)
 })
 save.onclick=async()=>{
  try{
   if(navigator.canShare?.({files})){await navigator.share({files});return}
   for(const url of urls){
    const a=document.createElement('a')
    a.href=url;a.download=files[urls.indexOf(url)].name;a.click()
   }
   status.textContent='已请求下载，也可逐张长按保存'
  }catch(e){if(e.name!=='AbortError')status.textContent='分享不可用，请长按图片保存'}
 }
 function panel(which){
  for(const el of [settings,privatePanel])el.hidden=el!==which||!el.hidden
 }
 style.onclick=()=>panel(settings)
 privacy.onclick=()=>panel(privatePanel)
 choose.onclick=()=>{
  stop()
  settings.hidden=privatePanel.hidden=true
  style.disabled=privacy.disabled=true
  const picked=new Set(selected)
  let page=Math.max(0,Math.floor(rows.indexOf(selected[0])/50))
  const update=()=>{status.textContent=anchor===null?'已选 '+picked.size+' 条 · 点起点和终点可连续选择':'请选择终点'}
  function list(){
   preview.innerHTML='<nav><button>今日</button><button>近50条</button><button>清空</button><button>完成</button></nav><nav><button>上一页</button><span></span><button>下一页</button></nav>'
   const [today,last,reset,done,prev,next]=preview.querySelectorAll('button')
   const replace=arr=>{anchor=null;picked.clear();arr.forEach(r=>picked.add(r));list()}
   today.onclick=()=>replace(rows.filter(r=>r.date?.toDateString()===new Date().toDateString()))
   last.onclick=()=>replace(rows.slice(-50))
   reset.onclick=()=>replace([])
   done.onclick=()=>{
    selected=rows.filter(r=>picked.has(r))
    anchor=null
    style.disabled=privacy.disabled=false
    refresh()
   }
   prev.disabled=!page;next.disabled=(page+1)*50>=rows.length
   prev.onclick=()=>{page--;list()}
   next.onclick=()=>{page++;list()}
   preview.querySelector('span').textContent=(page+1)+' / '+Math.ceil(rows.length/50)
   rows.slice(page*50,page*50+50).forEach((r,j)=>{
    const item=document.createElement('article'),i=page*50+j
    item.innerHTML='<input type="checkbox"><span></span><button></button><button></button>'
    const box=item.firstChild,[range,mask]=item.querySelectorAll('button')
    box.checked=picked.has(r)
    box.onchange=()=>{if(box.checked)picked.add(r);else picked.delete(r);update()}
    const line=item.querySelector('span')
    line.textContent=(r.self?'我':'对方')+' · '+(r.mask?'已遮挡':r.text)
    line.onclick=()=>box.click()
    range.textContent=anchor===null?'起点':'终点'
    range.onclick=()=>{
     if(anchor===null){anchor=i;list()}
     else replace(rows.slice(Math.min(anchor,i),Math.max(anchor,i)+1))
    }
    mask.textContent=r.mask?'还原':'遮挡'
    mask.onclick=()=>{r.mask=!r.mask;list()}
    preview.append(item)
   })
   update()
  }
  list()
 }
 d.showModal()
 refresh()
}
