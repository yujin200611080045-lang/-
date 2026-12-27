import {chooseEntry,cycle} from './phone-couple-room-state.mjs?v=7';
// The chooser is deliberately DOM-only: no WebGL, no room assets, no timers.
export function mountRoleWheel(root,{cards,masks,currentMask,read,avatar,enter,manage,close}){
 if(!document.getElementById('beCoupleWheelCSS')){const link=document.createElement('link');link.id='beCoupleWheelCSS';link.rel='stylesheet';link.href=new URL('./phone-couple-wheel.css?v=1',import.meta.url);document.head.append(link)}
 root.className='beCoupleRoleWheel';
 root.innerHTML='<header class="wheelHeader"><button type="button" data-wheel-back aria-label="返回桌面"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><h1>情侣空间</h1><button type="button" data-wheel-manage aria-label="管理绑定与邀请"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></header><div class="wheelBody" aria-label="上下滑动选择角色"><div class="wheelTrack"><button type="button" class="wheelNeighbor wheelPrev" data-wheel-prev></button><div class="wheelCenter"><button type="button" class="wheelCurrent" data-wheel-enter><span class="wheelPortrait" data-wheel-role-face></span><span data-wheel-role-name></span></button><button type="button" class="wheelMask" data-wheel-mask aria-label="切换面具"></button></div><button type="button" class="wheelNeighbor wheelNext" data-wheel-next></button><div class="wheelEmpty" hidden><p>尚未绑定情侣空间</p><button type="button" data-wheel-bind>添加角色 ↗</button></div></div></div><footer class="wheelFoot"><span data-wheel-hint></span><p role="status" data-wheel-status></p></footer>';
 const q=s=>root.querySelector(s),body=q('.wheelBody'),track=q('.wheelTrack');
 let mid=currentMask,cid=null,busy=false,start=null,suppressUntil=0,lastWheel=0;
 const state=()=>chooseEntry(cards(),masks(),mid,cid,read);
 function neighbors(roles,role){
  const i=roles.findIndex(r=>r.id===role?.id);
  if(i<0||roles.length<2)return [null,null];
  if(roles.length===2)return [i===1?roles[0]:null,i===0?roles[1]:null];
  return [roles[(i+roles.length-1)%roles.length],roles[(i+1)%roles.length]];
 }
 function update(){
  const {mask,roles,role}=state();mid=mask?.id??null;cid=role?.id??null;
  const [prev,next]=neighbors(roles,role);
  for(const [selector,item] of [['[data-wheel-prev]',prev],['[data-wheel-next]',next]]){
   const b=q(selector);b.innerHTML=item?avatar(item):'';b.hidden=!item;b.disabled=busy||!item;b.setAttribute('aria-label',item?'选择 '+item.name:'');
  }
  q('.wheelCenter').hidden=!role;q('.wheelEmpty').hidden=!!role;
  q('[data-wheel-role-face]').innerHTML=role?avatar(role):'';
  q('[data-wheel-role-name]').textContent=role?.name??'';
  q('[data-wheel-enter]').disabled=busy||!role;q('[data-wheel-enter]').setAttribute('aria-label',role?'进入 '+role.name+' 的情侣空间':'');
  const mb=q('[data-wheel-mask]');mb.innerHTML=mask?avatar(mask):'';mb.hidden=!mask;mb.disabled=busy||masks().length<2;mb.title=mask?.name??'';mb.setAttribute('aria-label',mask?'当前面具：'+mask.name+'，点击切换':'切换面具');
  q('[data-wheel-manage]').disabled=busy||!mask;q('[data-wheel-bind]').disabled=busy||!mask;
  q('[data-wheel-hint]').textContent=roles.length>1?'上下滑动 · 点击进入':role?'点击头像进入':'';
 }
 function change(delta){if(busy)return;const {roles,role}=state();if(roles.length<2)return;const next=cycle(roles,role?.id,delta);cid=next?.id;update()}
 async function act(fn){if(busy)return;busy=true;q('[data-wheel-status]').textContent='';update();try{await fn(state())}catch(e){if(root.isConnected)q('[data-wheel-status]').textContent=String(e.message??e)}finally{busy=false;if(root.isConnected)update()}}
 q('[data-wheel-back]').onclick=close;
 q('[data-wheel-prev]').onclick=()=>change(-1);q('[data-wheel-next]').onclick=()=>change(1);
 q('[data-wheel-enter]').onclick=()=>act(({role,mask})=>role&&mask&&enter(role,mask));
 q('[data-wheel-mask]').onclick=()=>{if(busy)return;const {mask}=state();mid=cycle(masks(),mask?.id,1)?.id;cid=null;update()};
 const openManage=()=>act(({mask})=>mask&&manage(mask));q('[data-wheel-manage]').onclick=openManage;q('[data-wheel-bind]').onclick=openManage;
 body.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.pointerType==='mouse'&&e.button!==0)return;start={id:e.pointerId,x:e.clientX,y:e.clientY};});
 body.addEventListener('pointermove',e=>{if(start?.id!==e.pointerId||busy)return;const dy=e.clientY-start.y;track.style.setProperty('--wheel-drag',Math.max(-28,Math.min(28,dy*.22))+'px')});
 function end(e,cancel=false){if(start?.id!==e.pointerId)return;const dy=e.clientY-start.y,dx=e.clientX-start.x;start=null;track.style.removeProperty('--wheel-drag');if(!cancel&&Math.abs(dy)>28&&Math.abs(dy)>Math.abs(dx)){suppressUntil=performance.now()+350;change(dy<0?1:-1)}}
 body.addEventListener('pointerup',endEvent=>end(endEvent));body.addEventListener('pointercancel',e=>end(e,true));body.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')end(e,true)});
 body.addEventListener('click',e=>{if(performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
 body.addEventListener('wheel',e=>{e.preventDefault();if(Math.abs(e.deltaY)<5||performance.now()-lastWheel<300)return;lastWheel=performance.now();change(e.deltaY>0?1:-1)},{passive:false});
 body.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();change(e.key==='ArrowDown'?1:-1)}});
 const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content='#ffffff';update();
}
