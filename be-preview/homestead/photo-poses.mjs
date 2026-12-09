import {cheekContact} from './pair-pose.mjs?v=5';
import * as T from '../park-vendor/three.module.js';
export {photoPoses} from './pair-catalog.mjs?v=3';
export const expressions=[['auto','自然'],['happy','笑眼'],['shy','害羞'],['surprised','惊喜'],['laugh','大笑'],['neutral','平静']];
const vec=(x,y,z)=>new T.Vector3(x,y,z);
export function applyPhotoPose(actor,other,pose,i,t,weight,camera,gaze){
 const r=actor.rig();if(!r)return;
 const h=r.head();if(!h)return;
 const group=actor.group,side=i?'left':'right',inner=i?'right':'left',sign=i?1:-1;
 const localHead=group.worldToLocal(h.clone()),height=actor.dimensions().height;
 const hand=(s,x,y,z)=>r.localHand(s,x,y,z,weight);
 const tilt=a=>r.rotate('head',0,0,a*sign,weight);
 const faceHand=()=>cheekContact(actor,side,weight);
 const partner=other?.rig(),partnerHead=partner?.head();
 if(gaze!=='natural'){const target=gaze==='partner'&&partnerHead?partnerHead:camera.position;actor.setGaze(target)}
 if(pose==='肩并肩比耶'){hand(side,sign*.23,localHead.y+.04,.16);tilt(.10)}
 if(pose==='双人拼心'){hand('left',.10,localHead.y-.24,.24);hand('right',-.10,localHead.y-.24,.24);r.rotate('leftHand',0,0,-.35,weight);r.rotate('rightHand',0,0,.35,weight)}
 if(pose==='单手托脸'){tilt(.13);faceHand()}
 if(pose==='双手捧脸'){tilt(.08);cheekContact(actor,'left',weight);cheekContact(actor,'right',weight)}
 if(pose==='歪头贴贴'||pose==='脸颊相靠'||pose==='靠着对方肩膀'){tilt(pose==='脸颊相靠'?.18:.22);r.rotate('spine',0,0,.06*sign,weight);if(pose==='靠着对方肩膀')faceHand()}
 if(['牵手看镜头','侧面拥抱','背后拥抱'].includes(pose)&&partner){
  const candidates=['left','right'].map(s=>[s,r.hand(s)]).filter(x=>x[1]).sort((a,b)=>a[1].shoulder.distanceTo(other.group.position)-b[1].shoulder.distanceTo(other.group.position));
  const counterpart=['left','right'].map(s=>partner.hand(s)).filter(Boolean).sort((a,b)=>a.shoulder.distanceTo(group.position)-b.shoulder.distanceTo(group.position))[0];
  if(candidates[0]&&counterpart){const [s,g]=candidates[0],target=g.shoulder.clone().lerp(counterpart.shoulder,.5).add(vec(0,pose==='牵手看镜头'?-.20:-.08,.04));r.contact(s,target,target.clone().sub(g.shoulder),weight)}
 }
 if(pose==='兔耳恶作剧'){if(i===0&&partnerHead){const g=r.hand(inner);if(g){const target=partnerHead.clone().add(vec(0,height*.22,0));r.contact(inner,target,target.clone().sub(g.shoulder),weight)}}else faceHand()}
 if(pose==='开心大笑'){r.rotate('head',-.12,0,Math.sin(t*2)*.06,weight);hand(side,sign*.20,localHead.y-.21,.23)}
 if(pose==='并肩坐在草地上'){group.position.y-=height*.27*weight;for(const s of ['left','right']){r.rotate(s+'UpperLeg',-1.2,0,0,weight);r.rotate(s+'LowerLeg',.75,0,0,weight)}hand('left',.14,height*.32,.23);hand('right',-.14,height*.32,.23)}
 if(pose==='两人一起趴在床上'){r.rotate('head',-.25,0,.06*sign,weight);hand(side,sign*.17,localHead.y-.15,.21)}
 if(pose==='面对面互看'){tilt(.08);if(partnerHead)actor.setGaze(partnerHead)}
 if(pose==='一起蹦跳'){const hop=Math.max(0,Math.sin(t*3.2+i*.16))*height*.12;group.position.y+=hop*weight;hand(side,sign*.25,localHead.y+.12,.16);r.rotate('leftUpperLeg',-.27,0,0,weight);r.rotate('rightUpperLeg',-.28,0,0,weight)}
 if(pose==='自然行走抓拍'){const phase=Math.sin(t*4+i*.6);r.rotate('leftUpperLeg',phase*.25,0,0,weight);r.rotate('rightUpperLeg',-phase*.25,0,0,weight);r.rotate('leftUpperArm',-phase*.22,0,0,weight);r.rotate('rightUpperArm',phase*.22,0,0,weight)}
}
