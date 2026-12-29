import {rewardNotice} from './island-rewards.mjs?v=1';
import {offers,wallet,owned,trade,parts} from './gold.mjs?v=2';
import {items} from './harvest.mjs?v=14';
import {crops} from './farm-catalog.mjs?v=2';
import {species} from './animals-state.mjs?v=36';
import {furnitureCatalog,thumbUrl} from './furniture-catalog.mjs?v=9';
import {craftFurniture} from './furniture-state.mjs?v=42';

const goods=offers({items,crops,species,furnitureCatalog});
const tabs={
 材料:'木板等存入背包。配件也在背包中。可在家园制作布料和饲料。',
 家具:'成品直接存入家具仓库，在家园建造模式中摆放。',
 组装:'使用配件和背包材料组装，不另收金币。成品存入家具仓库。',
 农牧:'种子和饲料存入背包。动物购买后，在建造 → 牧场 → 放养动物选择封闭牧场。',
 出售:'出售当前岛屿背包中的采集物、作物和畜产品。采集物按组出售，数量为组数。',
 明细:'自习每分钟 1 金币，每日最多 120。五子棋完局或迷宫通关每次 8 金币，每日共 5 次。每天同一情侣空间双方分享餐食可获得 5 金币。'
};
export function showGoldShop({read,earned,commit,signal,section='材料'}){
 if(signal?.aborted||document.getElementById('beGoldShop'))return;
 const dialog=document.createElement('dialog');
 dialog.id='beGoldShop';
 dialog.innerHTML=`<style>
 #beGoldShop{padding:0;margin:auto;border:0;color:#242426;background:#fff;width:min(100%,500px);max-width:100%;height:100dvh;max-height:100%;font:14px/1.5 system-ui;box-sizing:border-box;padding:env(safe-area-inset-top) 18px env(safe-area-inset-bottom)}
 #beGoldShop[open]{display:flex;flex-direction:column}
 #beGoldShop *{box-sizing:border-box}
 #beGoldShop button,#beGoldShop input,#beGoldShop select{appearance:auto;border:0;background:none;color:inherit;font:inherit;padding:9px 0;min-width:0;box-shadow:none;width:auto;height:auto}
 #beGoldShop button:disabled{opacity:.38}
 #beGoldShop .goldHead,#beGoldShop .goldTabs,#beGoldShop .goldOrder{display:flex;align-items:center;justify-content:space-between;gap:6px}
 #beGoldShop .goldHead{padding:12px 0;font-weight:600}
 #beGoldShop .goldHead button{font-size:26px;width:32px;text-align:left;line-height:1}
 #beGoldShop .goldHead b{font-size:19px;font-variant-numeric:tabular-nums}
 #beGoldShop .goldHead b:before{content:'♦';display:inline-grid;place-items:center;font-size:11px;vertical-align:2px;color:#fff;background:#b58a4b;border:2px solid #dfc397;border-radius:50%;width:16px;height:16px;margin-right:6px}
 #beGoldShop .goldTabs button{border-bottom:2px solid transparent;white-space:nowrap;font-size:13px}
 #beGoldShop .goldTabs [aria-pressed=true]{font-weight:650;border-color:currentColor}
 #beGoldShop .goldNote,#beGoldShop small{display:block;color:#67676a;font-size:12px;font-weight:400}
 #beGoldShop .goldNote{padding:12px 0}
 #beGoldShop .goldRows{overflow:auto;flex:1;overscroll-behavior:contain;touch-action:pan-y}
 #beGoldShop .goldRows>button,#beGoldShop .goldRows>div{display:flex;gap:10px;align-items:center;width:100%;text-align:left;border-top:1px solid #eee;padding:14px 4px}
 #beGoldShop .goldRows>button[aria-pressed=true]{background:#f4f4f4}
 #beGoldShop .goldRows span{flex:1}
 #beGoldShop img{width:52px;height:52px;object-fit:contain}
 #beGoldShop .goldBottom{border-top:1px solid #eee;padding:10px 0}
 #beGoldShop .goldOrder[hidden]{display:none}
 #beGoldShop .goldOrder button{padding:10px}
 #beGoldShop .goldOrder button:last-child{border-radius:12px;background:#242426;color:white;flex:1}
 #beGoldShop input{width:45px;text-align:center;font-size:16px;background:#f5f5f5;border-radius:8px}
 </style><div class="goldHead"><button aria-label="返回">‹</button><button data-shelf>冰箱贴 ›</button><b></b></div>
 <div class="goldTabs"></div><div class="goldNote"></div><div class="goldRows"></div>
 <div class="goldBottom"><div role="status"></div><div class="goldOrder" hidden><button>−</button><input type="number" inputmode="numeric" min="1" max="99" value="1" aria-label="数量"><button>＋</button><button></button></div></div>`;
 const q=s=>dialog.querySelector(s),rows=q('.goldRows'),nav=q('.goldTabs'),order=q('.goldOrder'),notice=q('[role=status]'),field=q('input');
 const [minus,plus,buy]=order.querySelectorAll('button');
 let chosen,busy=false,category='';
 q('[data-shelf]').onclick=async()=>{
  try{const {showShelf}=await import('./magnet-shelf.mjs?v=1');if(dialog.open)await showShelf(dialog,read().gold)}
  catch{notice.textContent='收藏加载失败，请重试'}
 };
 const stock=()=>read().island;
 const money=()=>wallet(read(),earned());
 const describe=(p,n)=>Object.entries(p.kit).map(([id,v])=>{
  const have=stock().inventory?.[id];
  return (parts[id]?.[0]??items[id].name)+' '+(have||0)+'/'+v*n;
 }).join(' · ');
 function quote(){
  const p=chosen,n=field.valueAsNumber,valid=Number.isInteger(n)&&n>=1&&n<=99;
  const selling=p.kind==='sell',total=n*p.price;
  const short=p.kit&&Object.entries(p.kit).some(([id,v])=>(stock().inventory?.[id]??0)<v*n);
  notice.textContent=p.name+(p.kit?' · 已有 / 需要　'+describe(p,valid?n:1) :p.lot>1?' · '+(valid?n:'—')+' 组，共 '+(valid?n*p.lot:'—')+' 份':' × '+(valid?n:'—'));
  const reason=!valid?'请输入 1–99':selling&&n*(p.lot??1)>owned(stock(),p)?'库存不足':short?'材料不足':!selling&&money().balance<total?'金币不足':'';
  buy.disabled=busy||!!reason;
  buy.textContent=reason||(selling?'出售 +'+total:p.kit?'确认组装':'购买 −'+total);
 }
 function paint(message=''){
  const top=rows.scrollTop;
  chosen=null;order.hidden=true;
  notice.textContent=message||'';
  q('b').textContent=money().balance+' 金币';
  q('.goldNote').textContent=tabs[section];
  nav.replaceChildren();rows.replaceChildren();
  for(const title of Object.keys(tabs)){
   const btn=document.createElement('button');
   btn.textContent=title;btn.setAttribute('aria-pressed',title===section);
   btn.onclick=()=>{if(!busy){category='';section=title;paint();rows.scrollTop=0}};
   nav.append(btn);
  }
  if(section==='明细'){
   const w=money();
   for(const text of ['餐桌累计奖励　+'+w.credited+' 金币',...w.history.map(h=>new Date(h.at).toLocaleDateString()+'　'+h.action+' '+h.name+' × '+h.n+'　'+(h.delta>0?'+':'')+h.delta)]){
    const line=document.createElement('div');line.textContent=text;rows.append(line);
   }
   return;
  }
  const list=goods.filter(p=>p.section===section);
  if(section==='家具'){
   const select=document.createElement('select');
   select.add(new Option('全部家具',''));
   for(const c of new Set(list.map(p=>p.category)))select.add(new Option(c,c));
   select.value=category;select.onchange=()=>{if(!busy){category=select.value;paint();rows.scrollTop=0}};
   rows.append(select);
  }
  if(section==='出售')list.sort((a,b)=>owned(stock(),b)-owned(stock(),a));
  for(const p of list){
   if(category&&p.category!==category)continue;
   const btn=document.createElement('button'),label=document.createElement('span'),hint=document.createElement('small'),price=document.createElement('strong');
   if(p.category||p.kit){
    const img=new Image();img.loading='lazy';img.alt='';img.src=thumbUrl(p.id);btn.append(img);
   }
   label.textContent=p.name+(p.lot>1?' · '+p.lot+' 份/组':'');
   hint.textContent=p.kit?describe(p,1):p.kind==='animal'?'待放养 '+owned(stock(),p)+' · 占 '+p.capacity+' 格':(p.category?'仓库 · '+p.category:'背包')+'　'+owned(stock(),p);
   label.append(hint);price.textContent=p.kit?'组装':(p.kind==='sell'?'+':'')+p.price+' 金币';
   btn.append(label,price);rows.append(btn);
   btn.onclick=()=>{
    if(busy)return;
    rows.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
    btn.setAttribute('aria-pressed','true');chosen=p;field.value='1';order.hidden=false;quote();
    btn.scrollIntoView?.({block:'nearest'});
   };
  }
  rows.scrollTop=top;
 }
 minus.onclick=()=>{field.stepDown();quote()};
 plus.onclick=()=>{field.stepUp();quote()};
 field.oninput=quote;
 buy.onclick=async()=>{
  if(!chosen||busy)return;
  busy=true;buy.disabled=field.disabled=minus.disabled=plus.disabled=true;
  const p=chosen,n=field.valueAsNumber;
  try{
   const before=read();
   const next=trade(before,earned(),goods,p.key,n,(s,id,qty)=>craftFurniture(s,id,qty,true));
   await commit(next,before);
   paint((rewardNotice(before.gold,next.gold)||'')+' '+p.name+' × '+n*(p.lot??1)+(p.kind==='animal'?' 已购入，请到牧场放养':p.kind==='sell'?' 已出售':p.category||p.kit?' 已入家具仓库':' 已入背包'));
  }catch(e){paint(e.message)}
  finally{busy=false;field.disabled=minus.disabled=plus.disabled=false}
 };
 q('button').onclick=()=>{if(!busy)dialog.close()};
 dialog.oncancel=e=>{if(busy)e.preventDefault()};
 const close=()=>dialog.close();
 dialog.onclose=()=>{signal?.removeEventListener('abort',close);dialog.remove()};
 signal?.addEventListener('abort',close,{once:true});
 paint();document.body.append(dialog);dialog.showModal();
}
