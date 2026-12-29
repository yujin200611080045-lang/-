import {minutes,beginStudy,settle,rewardNotice} from './island-rewards.mjs?v=1';
export function focusRoom(read,change){
 if(document.querySelector('#beFocusRoom'))return;
 const d=document.createElement('dialog');
 d.id='beFocusRoom';
 d.innerHTML=`<style>
 #beFocusRoom{color:#202020;background:#fafafa;border:none;margin:auto;padding:24px;width:min(100%,460px);height:100dvh;max-width:100%;max-height:100%;box-sizing:border-box;font:14px/1.7 system-ui;text-align:center}
 #beFocusRoom[open]{display:flex;flex-direction:column;justify-content:center;gap:18px}
 #beFocusRoom button,#beFocusRoom select{font:inherit;background:white;color:inherit;padding:12px;border-radius:14px;border:1px solid #ddd}
 #beFocusRoom button[data-start]{background:#222;color:white}
 #beFocusRoom [data-exit]{position:absolute;left:20px;top:calc(16px + env(safe-area-inset-top));border:none;background:none;font-size:24px}
 #beFocusRoom output{font:clamp(52px,15vw,80px)/1.35 Georgia,serif;font-variant-numeric:tabular-nums}
 #beFocusRoom small{color:#666}
 </style><button data-exit aria-label="返回">‹</button><b>自习室</b><output></output><select aria-label="自习时长"></select><button data-start></button><small></small><div role="status"></div>`;
 const q=s=>d.querySelector(s),select=q('select'),start=q('[data-start]'),note=q('[role=status]');
 for(const n of minutes)select.add(new Option(n+' 分钟',n));
 select.value='25';
 let pending=false;
 async function apply(fn){
  if(pending)return;
  pending=true;start.disabled=true;
  try{
   const before=read(),after=await change(fn),amount=(after.balance??0)-(before.balance??0);
   note.textContent=amount>0?'本次共 +'+amount+' 金币　'+rewardNotice(before,after):after.focus?'可以离开此页，计时会继续。':after.minutes>before.minutes?'今日奖励已达上限':'已取消本次计时';
  }catch(e){note.textContent=e.message}
  finally{pending=false;start.disabled=false;paint()}
 }
 function paint(){
  const g=read(),f=g.focus;
  const seconds=f?Math.max(0,Math.ceil((f.start+f.duration*60000-Date.now())/1000)):Number(select.value)*60;
  q('output').textContent=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(' : ');
  select.hidden=!!f;
  start.textContent=!f?'开始自习':seconds?'结束并放弃本次奖励':'领取自习奖励';
  q('small').textContent='已完成 '+(g.minutes??0)+' 分钟 · 每分钟 1 金币，每日上限 120。离开后可回来结算。';
  start.onclick=()=>!f?apply(v=>beginStudy(v,Number(select.value))):!seconds?apply(v=>settle(v,'study',f.start)):confirm('放弃本次自习？')&&apply(v=>({...v,focus:null}));
 }
 select.onchange=paint;
 q('[data-exit]').onclick=()=>d.close();
 const timer=setInterval(paint,500);
 d.onclose=()=>{clearInterval(timer);d.remove()};
 document.body.append(d);paint();d.showModal();
}
