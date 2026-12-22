// Compact spacing is calculated from the live body. Navigation capsule radius
// protects walls, but is not the distance between two consenting actors.
export function pairSpacing(spec,measurements){
 const m=measurements.map(v=>typeof v==='number'?{height:v}:v),h=Math.max(...m.map(a=>a.height));
 const shoulder=m.reduce((n,a)=>n+(a.shoulderSpan??a.height*.11)/2,0);
 const head=m.reduce((n,a)=>n+(a.headWidth??a.height*.32)/2,0);
 const clothes=m.reduce((n,a)=>n+(a.radius??a.height*.226)*.13,0);
 const compact=Math.max(shoulder+.19*h,head+clothes*.28);
 const factor={peace:.99,'cheek-one':.98,'cheek-two':1.02,heart:1.01,tilt:1.03,'cheek-touch':1.04,lean:1.07,'side-hug':1.01,hands:1.18,fingers:1.13,pat:.91,ears:1.19,'mutual-pat':1.19,laugh:1.15,sit:1.18};
 if(spec.motion==='pat')return Math.max(head+.02,.37*h);
 if(spec.motion==='walk')return Math.max(head+.08,shoulder+.34*h);
 if(spec.motion==='hug')return Math.max(.17*h,m.reduce((n,a)=>n+(a.torsoDepth??.15)/2,0)+.030);
 if(spec.motion==='rear-hug')return Math.max(.193*h,m.reduce((n,a)=>n+(a.torsoDepth??.15)/2,0)+.055);
 if(spec.motion==='invite-hug')return .78*h;
 if(spec.layout==='side'&&factor[spec.motion])return compact*factor[spec.motion];
 return Math.max(.34*h,spec.spacing*h);
}

// The rear actor stands behind the recipient with only a small lateral offset for cheek contact.
export function pairStagger(spec){return spec?.motion==='hug'?-.068:spec?.motion==='rear-hug'?-.065:0;}
