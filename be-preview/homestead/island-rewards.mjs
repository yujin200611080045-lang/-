// Reward events are committed with the enclosing save. Inventory stays per island.
export const magnets={
 study:['半页晚安','完成一次自习','book'],
 scholar:['猫头鹰同学','累计自习 120 分钟','owl'],
 gomoku:['五子连星','完成一局五子棋','board'],
 maze:['迷路的小鱼','通过一关滚珠迷宫','fish'],
 ranch:['云朵绵羊','在大岛放养第一只牲畜','sheep'],
 home:['松林小屋','在大岛拥有第一座住宅','house'],
 crop:['森林草莓','首次出售大岛作物','berry'],
 grow:['小小森林','在大岛恢复树木','tree']
};
const localDay=t=>{const d=new Date(t);return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-')};
export const minutes=[5,15,25,45,60];
export function beginStudy(gold={},duration,now=Date.now()){
 if(!minutes.includes(duration)||gold.focus)throw Error('请先完成当前自习');
 return {...gold,focus:{start:now,duration}};
}
function pay(gold,action,name,delta,at){
 const balance=(gold.balance??0)+delta;
 if(!Number.isSafeInteger(balance)||balance<0)throw Error('金币余额异常');
 return {...gold,balance,history:[{at,action,name,n:1,delta},...(gold.history??[])].slice(0,50)};
}
export function stamp(gold={},id,now=Date.now()){
 if(!Object.hasOwn(magnets,id)||gold.magnets?.[id])return gold;
 const [name,condition]=magnets[id];
 let g=pay(gold,'成就',condition,10,now);
 g=pay(g,'冰箱贴',name,5,now);
 return {...g,magnets:{...gold.magnets,[id]:now}};
}
export function settle(gold={},type,id,now=Date.now()){
 const day=localDay(now);
 let daily=gold.daily?.day===day?{...gold.daily}:{day,study:0,games:0};
 let g=gold;
 if(type==='study'){
  const f=gold.focus;
  if(!f||!minutes.includes(f.duration)||f.start!==id||now<f.start+60000*f.duration)throw Error('尚未完成或已结算');
  const earned=Math.min(f.duration,Math.max(0,120-daily.study));
  daily.study+=earned;
  g={...gold,focus:null,minutes:(gold.minutes??0)+f.duration};
  if(earned)g=pay(g,'自习',f.duration+' 分钟',earned,now);
  g=stamp(g,'study',now);
  if(g.minutes>=120)g=stamp(g,'scholar',now);
 }else{
  if(!['gomoku','maze'].includes(type)||!id||typeof id!=='string'||id.length>110)return gold;
  const key=type+':'+id;
  if(gold.games?.includes(key))return gold;
  g={...gold,games:[key,...(gold.games??[])].slice(0,128)};
  if(daily.games<5){
   daily.games++;
   g=pay(g,'小游戏',type==='gomoku'?'五子棋':'滚珠迷宫',8,now);
  }
  g=stamp(g,type,now);
 }
 return {...g,daily};
}
export function islandBadges(gold,prev,next,events){
 if(next.map!=='expanded-v1')return gold;
 let g=gold;
 if(next.buildings?.length||next.estates?.length)g=stamp(g,'home');
 if(next.outdoor?.animals?.some(a=>a.kind!=='cat'&&a.kind!=='dog'))g=stamp(g,'ranch');
 if(events?.some?.(e=>e.object?.kind==='tree'&&prev.objects?.[e.object.id]?.removed&&next.objects?.[e.object.id]?.plantedAt))g=stamp(g,'grow');
 return g;
}
export function rewardNotice(before,after){
 const names=Object.keys(after?.magnets??{}).filter(k=>magnets[k]&&!before?.magnets?.[k]).map(k=>magnets[k][0]);
 return names.length?'获得冰箱贴「'+names.join('」「')+'」 · 成就和收藏 +'+names.length*15+' 金币':'';
}
