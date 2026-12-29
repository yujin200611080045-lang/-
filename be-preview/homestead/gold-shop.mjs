import {badgeArt} from './enamel.mjs?v=1';
import {stockArt} from './shop-art.mjs?v=1';
import {magnets} from './island-rewards.mjs?v=1';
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
 #beGoldShop{padding:max(env(safe-area-inset-top),8px) 18px max(env(safe-area-inset-bottom),8px);margin:auto;border:none;color:#252526;background:#fff;width:min(100%,520px);max-width:100%;height:100dvh;max-height:100%;font:14px/1.45 system-ui;box-sizing:border-box;overflow:hidden}
 #beGoldShop[open]{display:flex;flex-direction:column}
 #beGoldShop *{box-sizing:border-box}
 #beGoldShop button,#beGoldShop input,#beGoldShop select{appearance:none;border:0;background:none;color:inherit;font:inherit;padding:0;min-width:0;box-shadow:none;width:auto;height:auto;border-radius:0;cursor:pointer}
 #beGoldShop button:disabled{opacity:.47}
 #beGoldShop .goldHead{display:grid;grid-template-columns:42px minmax(0,1fr) auto;align-items:center;min-height:54px;flex:none;white-space:nowrap}
 #beGoldShop .goldHead button{width:42px;height:44px;display:flex;align-items:center}
 #beGoldShop .goldHead span{font-size:17px;font-weight:600;letter-spacing:1px}
 #beGoldShop .goldHead b{font:600 14px system-ui;display:flex;align-items:center;gap:6px;font-variant-numeric:tabular-nums;max-width:42vw;overflow:auto}
 #beGoldShop .goldHead b:before,#beGoldShop .goldRows strong.coin:before{content:'';display:inline-block;width:14px;height:14px;border-radius:50%;background:#d4af73;box-shadow:inset 0 0 0 2px #eed8af,inset 0 0 0 3px #b78a52;flex:none}
 #beGoldShop button[data-shelf]{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#f2f3f0;border-radius:17px;padding:0 16px;height:84px;width:100%;margin:5px 0 8px;overflow:hidden;white-space:nowrap;flex:none;text-align:left}
 #beGoldShop [data-shelf] span{font-size:15px;font-weight:600;flex:none}
 #beGoldShop [data-shelf] small{display:block;margin-top:6px;font:12px system-ui;color:#666}
 #beGoldShop [data-shelf] i{display:flex;align-items:center;justify-content:flex-end;min-width:0;max-width:53%}
 #beGoldShop [data-shelf] svg{width:min(16vw,72px);height:auto;margin-left:-7px;filter:drop-shadow(0px 3px 2px #40332922);transform:rotate(-12deg)}
 #beGoldShop [data-shelf] svg:nth-child(2){transform:rotate(9deg) translateY(4px)}
 #beGoldShop [data-shelf] svg:last-child{transform:rotate(12deg) translateY(-4px)}
 #beGoldShop .goldTabs{display:flex;align-items:center;justify-content:space-between;margin:2px 0 12px;flex:none}
 #beGoldShop .goldTabs button{position:relative;min-height:42px;min-width:32px;font-size:14px;white-space:nowrap;color:#747474}
 #beGoldShop .goldTabs [aria-pressed=true]{color:#171717;font-weight:600}
 #beGoldShop .goldTabs [aria-pressed=true]:after{content:'';position:absolute;left:20%;right:20%;bottom:1px;height:2px;background:currentColor}
 #beGoldShop .goldRows{overflow:auto;flex:1;min-height:0;overscroll-behavior:contain;touch-action:pan-y;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:17px 12px;align-content:start;padding-bottom:14px}
 #beGoldShop .goldRows>select{appearance:auto;grid-column:1/-1;justify-self:start;padding:7px 10px;background:#f6f6f5;border-radius:8px}
 #beGoldShop .goldRows>button{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;align-content:start;gap:8px 4px;text-align:left;font-size:14px;font-weight:500;scroll-margin:6px}
 #beGoldShop .goldRows .art{grid-column:1/-1;display:grid;place-items:center;background:#f6f6f5;border-radius:15px;aspect-ratio:1.42;overflow:hidden;width:100%}
 #beGoldShop .goldRows .merch,#beGoldShop .goldRows img{height:auto;width:55%;max-height:100%;object-fit:contain;display:block}
 #beGoldShop .goldRows img{width:65%}
 #beGoldShop .goldRows button[aria-pressed=true] .art{box-shadow:inset 0 0 0 1.5px #242424;background:#efefed}
 #beGoldShop .goldRows small{font-size:11px;font-weight:400;color:#757575;display:block;margin-top:3px}
 #beGoldShop .goldRows strong{font-size:13px;font-weight:600;display:flex;align-items:center;gap:4px;white-space:nowrap;font-variant-numeric:tabular-nums}
 #beGoldShop .goldRows strong.coin:before{width:11px;height:11px}
 #beGoldShop .goldRows>div{grid-column:1/-1;font-size:13px;border-bottom:1px solid #eee;padding:5px 0 14px}
 #beGoldShop .goldRows .goldNote{grid-column:1/-1;color:#767676;font-size:12px;line-height:1.6;border:0;padding:4px 0}
 #beGoldShop .goldBottom{flex:none;max-height:38dvh;overflow:auto}
 #beGoldShop .goldBottom [role=status]:not(:empty){padding:12px 0 10px;border-top:1px solid #eee;font-size:13px;line-height:1.6}
 #beGoldShop .goldOrder{display:flex;align-items:center;gap:6px;padding-bottom:6px}
 #beGoldShop .goldOrder[hidden]{display:none}
 #beGoldShop .goldOrder button{width:36px;height:44px;text-align:center;font-size:18px}
 #beGoldShop .goldOrder button:last-child{border-radius:14px;background:#242426;color:#fff;flex:1;font-size:14px;font-weight:500}
 #beGoldShop input{width:46px;height:40px;text-align:center;font-size:16px;background:#f6f6f5;border-radius:10px}
 @media(max-height:550px){#beGoldShop button[data-shelf]{height:40px;margin:0}#beGoldShop [data-shelf] small{display:inline;margin-left:10px}#beGoldShop [data-shelf] svg{width:40px}#beGoldShop .goldRows{grid-template-columns:repeat(3,minmax(0,1fr))}#beGoldShop .goldTabs{margin:0 0 5px}}
 </style><div class="goldHead"><button aria-label="返回"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 4l-8 8 8 8"/></svg></button><span>岛屿商店</span><b></b></div>
 <button data-shelf><span>冰箱贴收藏　›<small></small></span><i aria-hidden="true"></i></button>
 <div class="goldTabs"></div><div class="goldRows"></div>
 <div class="goldBottom"><div role="status"></div><div class="goldOrder" hidden><button>−</button><input type="number" inputmode="numeric" min="1" max="99" value="1" aria-label="数量"><button>＋</button><button></button></div></div>`;
 const q=s=>dialog.querySelector(s),rows=q('.goldRows'),nav=q('.goldTabs'),order=q('.goldOrder'),notice=q('[role=status]'),field=q('input');
 const [minus,plus,buy]=order.querySelectorAll('button');
 let chosen,busy=false,category='';
 q('[data-shelf]').onclick=async()=>{
  try{const {showShelf}=await import('./magnet-shelf.mjs?v=2');if(dialog.open)await showShelf(dialog,read().gold)}
  catch{notice.textContent='收藏加载失败，请重试'}
 };
 q('[data-shelf] i').innerHTML=['book','sheep','berry'].map(badgeArt).join('');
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
  q('[data-shelf] small').textContent='已收藏 '+Object.keys(magnets).filter(k=>read().gold?.magnets?.[k]).length+' / '+Object.keys(magnets).length;
  const guide=document.createElement('div');guide.className='goldNote';guide.textContent=tabs[section];
  nav.replaceChildren();rows.replaceChildren();
  for(const title of Object.keys(tabs)){
   const btn=document.createElement('button');
   btn.textContent=title;btn.setAttribute('aria-pressed',title===section);
   btn.onclick=()=>{if(!busy){category='';section=title;paint();rows.scrollTop=0}};
   nav.append(btn);
  }
  if(section==='明细'){
   rows.append(guide);const w=money();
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
   const art=document.createElement('div');art.className='art';
   if(p.category||p.kit){
    const img=new Image();img.loading='lazy';img.alt='';img.src=thumbUrl(p.id);art.append(img);
   }else art.innerHTML=stockArt(p);
   btn.append(art);
   label.textContent=p.name;
   hint.textContent=p.kit?describe(p,1):p.kind==='animal'?'待放养 '+owned(stock(),p)+' · 占 '+p.capacity+' 格':(p.category?'仓库 · '+p.category:'背包')+'　'+owned(stock(),p);
   if(p.lot>1)hint.textContent+=' · '+p.lot+' 份/组';
   if(!p.kit)price.className='coin';
   label.append(hint);price.textContent=p.kit?'组装':(p.kind==='sell'?'+':'')+p.price;
   btn.append(label,price);rows.append(btn);
   btn.onclick=()=>{
    if(busy)return;
    rows.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
    btn.setAttribute('aria-pressed','true');chosen=p;field.value='1';order.hidden=false;quote();
    btn.scrollIntoView?.({block:'nearest'});
   };
  }
  rows.append(guide);rows.scrollTop=top;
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
