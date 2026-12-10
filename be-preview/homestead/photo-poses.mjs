import {cheekContact,peacePose,heartPose} from './pair-pose.mjs?v=11';
import {pairSpec} from './pair-catalog.mjs?v=5';
export {photoPoses} from './pair-catalog.mjs?v=5';
export const expressions=[['auto','自然'],['happy','笑眼'],['shy','害羞'],['surprised','惊喜'],['laugh','大笑'],['neutral','平静']];
export function applyPhotoPose(actor,other,pose,i,t,w,camera,gaze){
 const r=actor.rig();if(!r?.head())return;
 const motion=pairSpec(pose)?.motion,side=i?'left':'right';
 if(gaze!=='natural')actor.setGaze(gaze==='partner'&&other?other.rig()?.head():camera.position);
 r.rotate('head',.015,0,i?-.09:.09,w);
 if(motion==='peace')return peacePose(actor,side,w);
 if(motion==='heart')return heartPose([actor],['left','right'],w);
 if(motion==='cheek-one')return cheekContact(actor,side,w);
 if(motion==='cheek-two')return Math.max(cheekContact(actor,'left',w),cheekContact(actor,'right',w));
}
