import {chooseEntry,cycle,roomThemes} from './phone-couple-room-state.mjs';
const svg=(path)=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
function style(){
 if(document.getElementById('beCoupleRoomCSS'))return;
 const link=document.createElement('link');link.id='beCoupleRoomCSS';link.rel='stylesheet';
 link.href=new URL('./phone-couple-room.css?v=1',import.meta.url);document.head.append(link);
}
export function mountRoomEntry(root,{cards,masks,currentMask,read,look,avatar,appearance,days,enter,manage,close,toneOf,loadPreviewAvatar}){
 style();
 root.innerHTML='<div class="roomWallpaper"></div><div class="roomWash"></div><header class="roomHeader"><button type="button" class="roomIcon" data-room-close aria-label="返回桌面">'+svg('M15 5l-7 7 7 7')+'</button><div class="roomTitle"><small>OUR LITTLE WORLD</small><h1>情侣空间</h1></div><button type="button" class="roomIcon" data-room-options aria-label="房间美化" aria-expanded="false">'+svg('M12 3v18 M3 12h18 M5.6 5.6l12.8 12.8 M18.4 5.6L5.6 18.4')+'</button></header><div class="roomOptions" hidden><label>房间装饰 <select data-room-theme><option value="neutral">日常</option><option value="spring">春节</option><option value="birthday">生日</option></select></label><label>界面色调 <select data-room-tone><option value="auto">随壁纸</option><option value="light">浅色</option><option value="dark">深色</option></select></label></div><div class="roomStage" aria-label="双人悬浮小屋">'+[0,1].map(i=>'<div class="roomPortrait" data-portrait="'+i+'" hidden></div><span class="roomName" data-name="'+i+'"></span><button type="button" class="roomTarget" data-side="'+i+'" aria-label="'+(i?'上下滑动切换面具':'上下滑动切换已绑定角色')+'"></button>').join('')+'</div><div class="roomMeta"><span data-role-index></span><span data-mask-index></span></div><p class="roomHint">上下滑动小人，切换角色与面具</p><div class="roomFoot"><p class="roomDays" aria-live="polite"></p><button type="button" class="roomEnter" data-room-enter>进入空间　↗</button><button type="button" class="roomManage" data-room-manage>管理绑定角色　›</button><p class="roomStatus" role="status"></p></div>';
 const q=s=>root.querySelector(s),stage=q('.roomStage'),status=q('.roomStatus');
 let mid=currentMask,cid=null,scene=null,busy=false,theme='neutral',tone='auto',entries=[],messages=['',''],ready=[false,false];
 const state=()=>chooseEntry(cards(),masks(),mid,cid,read);
 function palette(c,m){
  const value=c&&m?appearance(c,m)||{}:{},image=value.image||'',solid=toneOf(image),dark=tone==='dark'||tone==='auto'&&solid==='black';
  root.dataset.roomTone=dark?'dark':'light';const wallpaper=q('.roomWallpaper');
  wallpaper.style.backgroundImage=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(image)&&!solid?'url("'+image+'")':'none';
  wallpaper.style.opacity=String(Math.max(0,Math.min(100,Number(value.alpha??100)))/100);
  wallpaper.style.filter='blur('+Math.max(0,Math.min(30,Number(value.blur)||0))+'px)';
  q('.roomWash').style.opacity=wallpaper.style.backgroundImage==='none'?'0':'.42';
  const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=dark?'#171717':'#f6f6f5';
 }
 function position(i,x,y){
  const p=q('[data-portrait="'+i+'"]'),n=q('[data-name="'+i+'"]');
  p.style.left=x+'%';p.style.top=y+'%';n.style.left=Math.max(5,Math.min(95,x+(i?13:-13)))+'%';n.style.top=(y+3)+'%';
 }
 function avatarState(i,ok,message){ready[i]=ok;messages[i]=message||'';q('[data-portrait="'+i+'"]').hidden=ok||!entries[i];status.textContent=messages.filter(Boolean).join(' · ')}
 function update(){
  const {mask,roles,role}=state();mid=mask?.id??null;cid=role?.id??null;const next=[role,mask];for(let i=0;i<2;i++)if(entries[i]?.id!==next[i]?.id){ready[i]=false;messages[i]=''}entries=next;
  palette(role,mask);
  for(const [i,item] of entries.entries()){
   const n=q('[data-name="'+i+'"]'),p=q('[data-portrait="'+i+'"]');n.textContent=item?.name??(i?'未选择面具':'尚未绑定');n.title=item?.name??'';p.innerHTML=item?avatar(item):'';p.hidden=!item||ready[i];
   q('[data-side="'+i+'"]').disabled=i?masks().length<2:roles.length<2;
   if(scene)scene.setAvatar(i,item?{id:item.id,look:look(item,i?'mask':'card')}:null);
  }
  q('[data-role-index]').textContent=role?String(roles.indexOf(role)+1).padStart(2,'0')+' / '+String(roles.length).padStart(2,'0'):'00 / 00';
  q('[data-mask-index]').textContent=mask?String(masks().findIndex(m=>m.id===mask.id)+1).padStart(2,'0')+' / '+String(masks().length).padStart(2,'0'):'00 / 00';
  q('.roomDays').textContent=role?'在一起的第 '+days(read(role,mask).startDate)+' 天':'还没有绑定的情侣空间';
  status.textContent=messages.filter(Boolean).join(' · ');q('[data-room-enter]').disabled=!role||busy;q('[data-room-manage]').disabled=!mask||busy;
 }
 function change(i,d){if(busy)return;const {mask,role,roles}=state();if(i){const next=cycle(masks(),mask?.id,d);mid=next?.id; }else{const next=cycle(roles,role?.id,d);cid=next?.id}update()}
 for(const button of root.querySelectorAll('[data-side]')){
  const i=Number(button.dataset.side);let y=null,id=null;
  button.addEventListener('pointerdown',e=>{if(!e.isPrimary)return;y=e.clientY;id=e.pointerId;button.setPointerCapture(id)});
  button.addEventListener('pointerup',e=>{if(e.pointerId!==id)return;const d=e.clientY-y;y=id=null;if(Math.abs(d)>=22)change(i,d<0?1:-1)});
  button.addEventListener('pointercancel',()=>{y=id=null});
  button.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();change(i,e.key==='ArrowUp'?1:-1)}});
  button.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)<8)return;e.preventDefault();if(button.dataset.wheel==='1')return;button.dataset.wheel='1';change(i,e.deltaY>0?1:-1);setTimeout(()=>delete button.dataset.wheel,300)},{passive:false});
 }
 q('[data-room-close]').onclick=close;
 q('[data-room-options]').onclick=()=>{const options=q('.roomOptions');options.hidden=!options.hidden;q('[data-room-options]').setAttribute('aria-expanded',String(!options.hidden))};
 q('[data-room-theme]').onchange=e=>{theme=Object.hasOwn(roomThemes,e.target.value)?e.target.value:'neutral';scene?.setTheme(theme)};
 q('[data-room-tone]').onchange=e=>{tone=e.target.value;const {role,mask}=state();palette(role,mask)};
 async function act(fn){if(busy)return;busy=true;update();try{await fn(state())}catch(e){messages[0]=String(e.message??e)}finally{busy=false;if(root.isConnected)update()}}
 q('[data-room-enter]').onclick=()=>act(({role,mask})=>role&&enter(role,mask));
 q('[data-room-manage]').onclick=()=>act(({mask})=>mask&&manage(mask));
 position(0,32,42);position(1,68,42);update();
 import('./phone-couple-room-render.mjs?v=1').then(module=>{
  if(!root.isConnected)return;
  scene=module.mountCoupleRoom(stage,{onAvatar:avatarState,onError:msg=>{status.textContent=msg;for(let i=0;i<2;i++)avatarState(i,false,msg)},onPosition:position,loadPreviewAvatar});scene.setTheme(theme);update();
 }).catch(e=>{if(root.isConnected)status.textContent='3D 暂不可用，仍可选择角色和面具'});
}
