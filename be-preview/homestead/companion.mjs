// Continuous user-directed companionship, using existing collision-aware navigation.
export const companionModes=['一起散步','跟随玩家','并肩行走','牵手散步','自由探索','一起回家','坐在一起休息','邀请合照','暂时分开活动','结束陪伴'];
export function companionTarget(player,guest,mode){
 const p=player.at,yaw=player.yaw||0,side=mode==='并肩行走'||mode==='牵手散步',spacing=mode==='牵手散步'?.68:.57;
 const sign=(guest.at.x-p.x)*Math.cos(yaw)-(guest.at.z-p.z)*Math.sin(yaw)<0?-1:1;
 return {x:p.x+(side?Math.cos(yaw)*spacing*sign:-Math.sin(yaw)*1.45),z:p.z+(side?-Math.sin(yaw)*spacing*sign:-Math.cos(yaw)*1.45),feet:p.feet};
}
export function createCompanion({world,primary,notice,allowed}){
 let active=null,last=0,target=null,failures=0;
 function end(){world.companionHands?.(null);if(active){world.actorWalkGaze?.(active.key,null);world.actorWalkGaze?.(primary(),null);world.actorStop(active.key)}active=null;target=null;failures=0}
 function set(key,mode){end();if(mode==='结束陪伴'||mode==='暂时分开活动'||mode==='自由探索')return true;if(!allowed(key,mode))return false;active={key,mode};world.companionHands?.(mode==='牵手散步'?[primary(),key]:null);last=0;return true}
 function tick(now=performance.now()){
  if(!active||now-last<650)return;last=now;
  const p=world.actorSnapshot(primary()),g=world.actorSnapshot(active.key);if(!p?.ready||!g?.ready)return;
  const side=active.mode==='并肩行走'||active.mode==='牵手散步',near=Math.hypot(p.at.x-g.at.x,p.at.z-g.at.z)<1.3;const glance=side&&near&&p.moving&&now%8400<1500;world.actorWalkGaze?.(primary(),glance?{...g.at,y:g.at.feet+.9}:null);world.actorWalkGaze?.(active.key,glance?{...p.at,y:p.at.feet+.9}:null);
  const desired=companionTarget(p,g,active.mode),distance=Math.hypot(desired.x-g.at.x,desired.z-g.at.z),vertical=Math.abs(p.at.feet-g.at.feet);
  if(distance<(side?.18:.48)&&vertical<.24){if(g.moving)world.actorStop(active.key);if(!p.moving)world.actorFace(active.key,{x:g.at.x+Math.sin(p.yaw),z:g.at.z+Math.cos(p.yaw),feet:g.at.feet});target=null;return}
  if(g.moving&&target&&Math.hypot(desired.x-target.x,desired.z-target.z)<(side?.42:1.0)&&Math.abs(desired.feet-target.feet)<.3)return;
  const next=world.actorPoint(active.key,desired);
  if(next&&Math.hypot(next.x-desired.x,next.z-desired.z)<1.8&&world.actorGo(active.key,next,{run:distance>4,pace:side?Math.min(1.25,Math.max(.82,.88+distance*.35)):Math.min(1.4,Math.max(.55,distance/1.6))})){target=next;failures=0}
  else if(++failures===4)notice('同伴正在寻找可通行路线，请在附近稍等。');
 }
 return {set,end,tick,get:()=>active};
}
