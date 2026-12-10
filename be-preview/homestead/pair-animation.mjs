import {pairSpacing,pairStagger} from './pair-spacing.mjs?v=6';
import {walkingContact} from './walk-contact.mjs?v=5';
import {ease} from './motion-rig.mjs?v=10';
import {pairActions,pairSpec} from './pair-catalog.mjs?v=5';
import {applyPairPose,auditPairSpace,headContactLimit,patReaction} from './pair-pose.mjs?v=13';
export {pairActions};
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function pairTracks(origin,yaw,spacing,length){const f={x:Math.sin(yaw),z:Math.cos(yaw)},s={x:Math.cos(yaw),z:-Math.sin(yaw)};return [0,1].map(i=>[0,length].map(d=>({x:origin.x+s.x*spacing*i+f.x*d,z:origin.z+s.z*spacing*i+f.z*d,feet:origin.feet})))}
export function createPairAnimator({actorFor,world,blocked,changed}){
 let current=null,failure=null,approach=null;
 const actors=p=>p.keys.map(actorFor);
 const point=(p,a,keys)=>{const c=walkingContact(world,p.x,p.z,p.feet,a.dimensions());return c&&Math.abs(c.feet-p.feet)<.16&&!blocked(keys,p.x,p.z,c.feet)?{...p,feet:c.feet}:null};
 function cancel(reason='cancelled'){approach=null;if(current&&current.status==='active'){for(const a of actors(current.plan))a?.finishFormation();current.status='failed';current.reason=reason;changed()}}
 function prepare(keys,name,options={}){
  cancel();current=null;failure=null;const spec=pairSpec(name);if(!spec||keys.length!==2||keys[0]===keys[1]){failure='animation';return null}
  const aa=keys.map(actorFor),ss=aa.map(a=>a?.snapshot());if(ss.some(s=>!s?.ready)||aa.some(a=>!a.rig()?.head())){failure='model';return null}
  if(spec.layout==='bed'){failure='bed';return null}
  const initial=ss[0].at,other=ss[1].at,angle=Math.atan2(other.x-initial.x,other.z-initial.z),side=spec.layout==='side',length=['walk','hand-walk'].includes(spec.motion)?1.25:0;
  const embrace=['hug','rear-hug'].includes(spec.motion),close=spec.motion==='rear-hug'?.18:embrace?.12:0,spacing=pairSpacing(spec,aa.map(a=>({...a.dimensions(),...a.rig()?.measure?.()})))+close;let safe=false;
  let attempted=0;const centers=[initial,...[.55,1.1,1.8].flatMap(r=>Array.from({length:8},(_,i)=>({...initial,x:initial.x+Math.sin(i*Math.PI/4)*r,z:initial.z+Math.cos(i*Math.PI/4)*r})))];
  for(const anchor of centers){const origin=point(anchor,aa[0],keys);if(!origin)continue;for(let i=0;i<16;i++){
   const j=side?Math.floor(i/2):i,reverse=side&&i%2===1,bearing=angle+(j===0?0:Math.ceil(j/2)*(j%2?1:-1)*Math.PI/8),yaw=side?bearing-Math.PI/2+(reverse?Math.PI:0):spec.layout==='rear'?bearing+Math.PI:bearing;
   const tracks=side?pairTracks(origin,yaw,reverse?-spacing:spacing,length):[[origin,origin],[{x:origin.x+Math.sin(bearing)*spacing,z:origin.z+Math.cos(bearing)*spacing,feet:origin.feet},null]];
   const targets=tracks.map((t,j)=>{const stagger=j*(pairStagger(spec));return point({...t[0],x:t[0].x+Math.cos(bearing)*stagger,z:t[0].z-Math.sin(bearing)*stagger},aa[j],keys)});if(targets.some(t=>!t)||spec.motion==='rear-hug'&&Math.abs(targets[0].feet-targets[1].feet)>.055)continue;
   const headings=spec.motion==='pat'?[yaw+(reverse?-1:1)*.92,yaw+(reverse?1:-1)*.92]:side||spec.layout==='rear'?[yaw,yaw]:[yaw,yaw+Math.PI];
   // Validate the entire pose footprint; the peer-aware navigator handles approach detours.
   let valid=true;for(let k=0;k<=(length||embrace||['spin','invite-hug'].includes(spec.motion)?12:0);k++)for(let j=0;j<2;j++){
    let p=targets[j];if(embrace){const d=close*k/24*(j===0?1:-1);p={...p,x:p.x+Math.sin(bearing)*d,z:p.z+Math.cos(bearing)*d}}if(length)p={...p,x:p.x+Math.sin(yaw)*length*k/12,z:p.z+Math.cos(yaw)*length*k/12};
    if(spec.motion==='invite-hug'&&j===1){const d=(spacing-.405)*k/12;p={...p,x:p.x-Math.sin(yaw)*d,z:p.z-Math.cos(yaw)*d}}
    if(spec.motion==='spin'){const mid={x:(targets[0].x+targets[1].x)/2,z:(targets[0].z+targets[1].z)/2},a=k/12*Math.PI*2;p={...p,x:mid.x+(p.x-mid.x)*Math.cos(a)+(p.z-mid.z)*Math.sin(a),z:mid.z-(p.x-mid.x)*Math.sin(a)+(p.z-mid.z)*Math.cos(a)}}
    if(!point(p,aa[j],keys))valid=false;if(spec.motion==='prone'&&[-.35,.35,.75].some(d=>!point({...p,x:p.x+Math.sin(yaw)*d,z:p.z+Math.cos(yaw)*d},aa[j],keys)))valid=false;
   }
   if(!valid)continue;safe=true;if(++attempted>12){approach=null;failure='path';return null}approach={keys,spacing};
   if(!aa[0].go(targets[0],{avoidPeers:true})||!aa[1].go(targets[1],{avoidPeers:true})){aa.forEach(a=>a.stopActivity(true));continue}
   return {keys,name,spec,targets,yaw,length,tracks,headings,close,bearing,hold:!!options.hold,freeze:!!options.freeze};
  }}approach=null;failure=safe?'path':'space';return null;
 }
 function begin(plan){const aa=actors(plan);if(aa.some((a,i)=>!a?.snapshot().ready||a.snapshot().moving||gap(a.snapshot().at,plan.targets[i])>.12)){failure='path';return false}current={plan,status:'active',elapsed:0,motionTime:0,distance:0,contactFrames:0,visibleFrames:0,gap:null,maxGap:0};changed();return true}
 function step(dt){
  if(current?.status!=='active')return;const c=current,p=c.plan,aa=actors(p);if(aa.some(a=>!a?.snapshot().ready)){cancel('model');return}
  c.elapsed+=dt;const holdAt=p.spec.motion==='invite-hug'?1.8:1.25;if(!p.freeze||c.motionTime<holdAt)c.motionTime=Math.min(c.motionTime+dt,p.freeze?holdAt:p.spec.duration);const time=c.motionTime,distance=p.length?Math.min(p.length,Math.max(0,time-.55)*.42):0,advance=distance-c.distance;
  const turn=p.spec.motion==='spin'?Math.max(0,time-.55)*1.45:0,mid={x:(p.targets[0].x+p.targets[1].x)/2,z:(p.targets[0].z+p.targets[1].z)/2};
  const next=p.targets.map((s,i)=>{let q={...s,x:s.x+Math.sin(p.yaw)*distance,z:s.z+Math.cos(p.yaw)*distance};if(p.close){const d=p.close/2*ease((time-.1)/.8)*(p.hold?1:1-ease((c.elapsed-p.spec.duration)/.45))*(i===0?1:-1);q.x+=Math.sin(p.bearing)*d;q.z+=Math.cos(p.bearing)*d;}if(p.spec.motion==='invite-hug'&&i===1){const d=.425*ease((time-.7)/.65);q={...q,x:q.x-Math.sin(p.yaw)*d,z:q.z-Math.cos(p.yaw)*d}}if(turn)q={...q,x:mid.x+(s.x-mid.x)*Math.cos(turn)+(s.z-mid.z)*Math.sin(turn),z:mid.z-(s.x-mid.x)*Math.sin(turn)+(s.z-mid.z)*Math.cos(turn)};return point(q,aa[i],p.keys)});
  if(next.some(n=>!n)||p.spec.motion==='rear-hug'&&Math.abs(next[0].feet-next[1].feet)>.055||aa.some((a,i)=>gap(a.snapshot().at,next[i])>.24)){cancel('space');return}
  for(let i=0;i<2;i++){aa[i].formation(next[i],p.headings[i]+turn,p.close||p.spec.motion==='spin'||p.spec.motion==='invite-hug'?gap(aa[i].snapshot().at,next[i]):advance,p.name);const t=next[1-i];if(p.spec.motion==='pat')aa[i].setPairReaction?.(i===1?patReaction(time)*(p.hold?1:1-ease((c.elapsed-p.spec.duration)/.45)):0);if(p.spec.layout==='face'||p.spec.motion==='pat')aa[i].setGaze({x:t.x,y:t.feet+aa[1-i].dimensions().height*.8,z:t.z})}
  c.distance=distance;
 }
 function pose(camera){
  if(current?.status!=='active')return;const c=current,p=c.plan,aa=actors(p);if(aa.some(a=>!a.rig())){cancel('model');return}
  const motionTime=p.hold&&!p.freeze&&['jump','laugh','hug','side-hug','rear-hug','pat','ears','lean','sit','mutual-pat','playful'].includes(p.spec.motion)?c.elapsed:c.motionTime,end=p.hold?1:1-ease((c.elapsed-p.spec.duration)/.45),w=ease(c.elapsed/.55)*end;
  const error=applyPairPose(aa,p.spec,motionTime,w);c.gap=error;c.visibleFrames++;if(w>.95&&['peace','heart','hug','rear-hug','cheek-one','cheek-two','pat'].includes(p.spec.motion)&&(!c.spaceAudit||c.elapsed-(c.auditAt??0)>.25)){c.spaceAudit=auditPairSpace(aa);c.auditAt=c.elapsed}if(w>.95&&error<(p.spec.motion==='rear-hug'?.035:.09)&&(!c.spaceAudit||c.spaceAudit.head<=.006&&(!['hug','rear-hug','pat'].includes(p.spec.motion)||c.spaceAudit.heads<=headContactLimit(p.spec.motion)))&&(!p.close||motionTime>=1.05)&&(p.spec.motion!=='invite-hug'||motionTime>=1.35))c.contactFrames++;if(w>.95)c.maxGap=Math.max(c.maxGap,error);
  if(!p.hold&&c.elapsed>=p.spec.duration+.45){if(c.contactFrames>=6){c.status='completed';approach=null;aa.forEach(a=>a.finishFormation());changed()}else cancel('animation')}
  if(p.hold&&c.elapsed>3&&c.contactFrames<6)cancel('animation');
 }
 return {prepare,begin,step,pose,cancel,clearance:(a,b)=>approach?.keys.includes(a)&&approach.keys.includes(b)?.24:.46,failure:()=>failure,freeze:value=>{if(current)current.plan.freeze=!!value},includes:key=>current?.status==='active'&&current.plan.keys.includes(key),progress:()=>current?{status:current.status,reason:current.reason,elapsed:current.elapsed,distance:current.distance,contactFrames:current.contactFrames,visibleFrames:current.visibleFrames,gap:current.gap,maxGap:current.maxGap,spaceAudit:current.spaceAudit??null}:null};
}
