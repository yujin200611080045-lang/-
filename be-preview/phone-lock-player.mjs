const blank=()=>({title:'陪你听夜色',artist:'晚安，做个好梦',cover:''});
const intervals=[0,15,30,60,300];
let defaultArt;
function moon(){
 if(defaultArt)return defaultArt;
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d');
 const sky=ctx.createLinearGradient(0,0,130,512);
 sky.addColorStop(0,'#283550');
 sky.addColorStop(.65,'#8e98b8');
 sky.addColorStop(1,'#f0c7b7');
 ctx.fillStyle=sky;
 ctx.fillRect(0,0,512,512);
 ctx.fillStyle='#fff6dd';
 ctx.beginPath();
 ctx.arc(260,224,88,0,Math.PI*2);
 ctx.fill();
 ctx.save();
 ctx.clip();
 ctx.fillStyle=sky;
 ctx.beginPath();
 ctx.arc(296,195,86,0,Math.PI*2);
 ctx.fill();
 ctx.restore();
 ctx.fillStyle='#fff5de';
 for(const [x,y,r] of [[114,164,7],[201,88,2],[299,252,4],[413,263,2],[346,114,10],[167,352,3],[381,376,6]]){
  ctx.beginPath();
  ctx.moveTo(x,y-r*1.6);
  ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.quadraticCurveTo(x,y,x,y+r*1.6);
  ctx.quadraticCurveTo(x,y,x-r,y);
  ctx.quadraticCurveTo(x,y,x,y-r*1.6);
  ctx.fill();
 }
 defaultArt=canvas.toDataURL();
 return defaultArt;
}

async function squareCover(src){
 const image=new Image();
 image.src=src;
 await image.decode();
 const size=Math.min(image.naturalWidth,image.naturalHeight);
 if(!size)throw Error('图片无法读取');
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#fff';
 ctx.fillRect(0,0,512,512);
 ctx.drawImage(image,(image.naturalWidth-size)/2,(image.naturalHeight-size)/2,size,size,0,0,512,512);
 return canvas.toDataURL('image/jpeg',.86);
}

export function createLockPlayer(prefix){
 const key=prefix+'lock-player-v1';
 let controls;
 let items=[blank()],index=0,interval=0,timer,audio;
 try{
  const saved=JSON.parse(localStorage.getItem(key));
  if(saved?.items?.length&&saved.items.every(item=>typeof item.title==='string'&&typeof item.artist==='string'&&typeof item.cover==='string')){
   items=saved.items;
   if(items[saved.index])index=saved.index;
   if(intervals.includes(saved.interval))interval=saved.interval;
  }
 }catch{}
 function step(direction){
  index=(index+direction+items.length)%items.length;
  paint();
 }
 function paint(){
  if(!audio||!navigator.mediaSession||!window.MediaMetadata)return;
  const item=items[index];
  const artwork=[{src:item.cover||moon(),sizes:'512x512',type:item.cover?'image/jpeg':'image/png'}];
  const fields={title:item.title||'小手机',artist:item.artist};
  try{navigator.mediaSession.metadata=new MediaMetadata({...fields,artwork})}
  catch{navigator.mediaSession.metadata=new MediaMetadata(fields)}
 }
 function bind(action,callback){
  try{navigator.mediaSession?.setActionHandler(action,callback)}catch{}
 }
 function update(){
  clearInterval(timer);
  if(!audio)return;
  paint();
  bind('play',()=>controls.play());
  bind('pause',()=>controls.pause());
  bind('previoustrack',items.length>1?()=>step(-1):null);
  bind('nexttrack',items.length>1?()=>step(1):null);
  if(interval&&items.length>1&&!audio.paused)timer=setInterval(()=>step(1),interval*1000);
 }
 function take(track,actions){
  controls=actions;
  audio=track;
  update();
 }
 function release(){
  if(!audio)return;
  audio=null;
  clearInterval(timer);
  for(const action of ['play','pause','previoustrack','nexttrack'])bind(action,null);
  if(navigator.mediaSession)navigator.mediaSession.metadata=null;
 }

 function edit(currentRole){
  let selected=index,pending=0;
  const draft=items.map(item=>({...item}));
  const dialog=document.createElement('dialog');
  dialog.className='phone-panel beLockEditor';
  dialog.innerHTML=`<style>
  .beLockEditor.phone-panel{background:rgba(29,33,48,.9);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);border:0;border-radius:26px;max-height:85dvh;box-sizing:border-box;overflow:auto}
  .beLockEditor h2{margin:0 0 14px;font-size:19px;font-weight:500}
  .beLockEditor .lockRow{display:flex;align-items:center;gap:10px;margin:8px 0}
  .beLockEditor button,.beLockEditor input,.beLockEditor select{border:none;border-radius:13px;background:#ffffff13;color:white;padding:10px;min-width:0;box-sizing:border-box;font-size:14px;margin:0}
  .beLockEditor input{font-size:16px;margin-top:5px}
  .beLockEditor label{display:block;font-size:13px;color:#dbdce5;margin:12px 0}
  .beLockEditor .lockPreview{display:flex;align-items:center;gap:15px;padding:14px;background:linear-gradient(120deg,#b2b8d53b,#f2d4db1a);border-radius:19px}
  .beLockEditor img{width:76px;height:76px;border-radius:13px;object-fit:cover}
  .beLockEditor .lockPreview div{min-width:0;overflow-wrap:anywhere}
  .beLockEditor small{display:block;margin-top:5px;opacity:.75}
  .beLockEditor [data-count]{min-width:55px;text-align:center;font-size:14px}
  .beLockEditor button:disabled{opacity:.4}
  .beLockEditor [data-save]{color:#292d40;background:#e6e8f6}
  .beLockEditor select{margin-left:12px}
  </style>
  <h2>锁屏陪伴栏</h2>
  <div class="lockPreview"><img alt="封面"><div><strong></strong><small></small></div></div>
  <div class="lockRow"><button data-prev>上一张</button><span data-count></span><button data-next>下一张</button></div>
  <div class="lockRow"><button data-upload>选照片</button><button data-avatar>用角色头像</button><button data-reset>默认封面</button></div>
  <input hidden type="file" accept="image/*">
  <label>标题<input data-title maxlength="60" placeholder="角色名 · 正在看书"></label>
  <label>副标题<input data-artist maxlength="100" placeholder="写一句想在锁屏看到的话"></label>
  <div class="lockRow"><button data-add>新增一张</button><button data-remove>删除这张</button></div>
  <label>自动切换<select><option value="0">关闭</option><option value="15">15 秒</option><option value="30">30 秒</option><option value="60">1 分钟</option><option value="300">5 分钟</option></select></label>
  <p role="status"></p>
  <div class="lockRow"><button data-close>取消</button><button data-save>保存并使用</button></div>`;
  const find=selector=>dialog.querySelector(selector);
  const title=find('[data-title]'),artist=find('[data-artist]'),file=find('input[type=file]'),status=find('[role=status]');
  find('select').value=String(interval);
  function preview(){
   const item=draft[selected];
   find('strong').textContent=item.title||'小手机';
   find('small').textContent=item.artist;
  }
  function show(){
   const item=draft[selected];
   title.value=item.title;
   artist.value=item.artist;
   find('img').src=item.cover||moon();
   find('[data-count]').textContent=(selected+1)+' / '+draft.length;
   for(const name of ['prev','next','remove'])find('[data-'+name+']').disabled=draft.length===1;
   preview();
  }
  title.oninput=artist.oninput=()=>{
   Object.assign(draft[selected],{title:title.value,artist:artist.value});
   preview();
  };
  async function choose(src){
   const item=draft[selected],request=++pending;
   status.textContent='正在处理图片…';
   find('[data-save]').disabled=true;
   try{
    const cover=await squareCover(src);
    if(request!==pending)return;
    item.cover=cover;
    status.textContent='';
    show();
   }catch{if(request===pending)status.textContent='无法读取图片，请换一张照片'}
   finally{if(request===pending)find('[data-save]').disabled=false}
  }
  find('[data-upload]').onclick=()=>file.click();
  file.onchange=async()=>{
   if(!file.files.length)return;
   const src=URL.createObjectURL(file.files[0]);
   file.value='';
   try{await choose(src)}finally{URL.revokeObjectURL(src)}
  };
  find('[data-avatar]').onclick=()=>{
   const role=currentRole?.();
   if(!role?.avatar){status.textContent='当前角色还没有头像';return}
   void choose(role.avatar);
  };
  find('[data-reset]').onclick=()=>{
   pending++;
   status.textContent='';
   find('[data-save]').disabled=false;
   draft[selected].cover='';
   show();
  };
  find('[data-add]').onclick=()=>{draft.push({...draft[selected]});selected=draft.length-1;show()};
  find('[data-remove]').onclick=()=>{draft.splice(selected,1);selected=Math.min(selected,draft.length-1);show()};
  find('[data-prev]').onclick=()=>{selected=(selected+draft.length-1)%draft.length;show()};
  find('[data-next]').onclick=()=>{selected=(selected+1)%draft.length;show()};
  find('[data-close]').onclick=()=>dialog.close();
  find('[data-save]').onclick=()=>{
   const seconds=Number(find('select').value);
   try{localStorage.setItem(key,JSON.stringify({items:draft,index:selected,interval:seconds}))}
   catch{status.textContent='本机储存空间不足，请减少照片后再保存';return}
   items=draft;index=selected;interval=seconds;
   update();
   dialog.close();
  };
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  show();
  dialog.showModal();
 }
 return {edit,take,release};
}
