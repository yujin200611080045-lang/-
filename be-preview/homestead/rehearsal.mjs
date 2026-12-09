import {pairSpacing} from './pair-spacing.mjs';
import {pairSpec,pairActions} from './pair-catalog.mjs?v=2';
export const soloTrials=['肩并肩比耶','双人拼心','单手托脸','双手捧脸','歪头贴贴','开心大笑','并肩坐在草地上','一起蹦跳','自然行走抓拍','挥手','点头','摇头','伸懒腰','打哈欠','揉眼睛','摊倒','聊天','拾取','蹲下','抚摸宠物','浇水','采摘','种植','锄地','除草','挖掘','站立'];
export const pairTrials=pairActions;
export function trialTime(time,dt,{paused=false,speed=1,loop=true,pose}){
 const duration=(pairSpec(pose)?.duration??3.2)+.8;
 const next=time+(paused?0:Math.max(0,dt)*Math.max(.1,Math.min(2,speed)));
 return loop?next%duration:Math.min(next,duration);
}
export function trialFormation(origin,heights,config,t){
 const spec=pairSpec(config.pose),yaw=config.heading??origin.yaw??0,spacing=(spec?.motion==='invite-hug'?pairSpacing(spec,heights)-.425:pairSpacing(spec??{spacing:.65,layout:'side'},heights))*(config.spacing??1);
 const side=spec?.layout==='side'||spec?.layout==='bed',rear=spec?.layout==='rear',bearing=side?yaw+Math.PI/2:yaw;
 const turn=spec?.motion==='spin'?Math.max(0,t-.55)*1.45:0,travel=['walk','hand-walk'].includes(spec?.motion)?Math.sin(t*.85)*.7:0;
 return heights.map((_,i)=>{
  const offset=heights.length===1?0:(i-.5)*spacing+(spec?.motion==='invite-hug'&&i===1?.42*Math.max(0,1-t/1.35):0);
  return {...origin,x:origin.x+Math.sin(bearing+turn)*offset+Math.sin(yaw)*travel,z:origin.z+Math.cos(bearing+turn)*offset+Math.cos(yaw)*travel,yaw:yaw+turn+(i&&!side&&!rear?Math.PI:0)+(rear?Math.PI:0)};
 });
}
