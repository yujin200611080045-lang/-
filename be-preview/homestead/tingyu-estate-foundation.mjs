// Immutable terrain overlay for the fixed estate. It never modifies terrainEdits
// or the island seed. All derived mesh/ground changes disappear on removal.
import {court} from './tingyu-watercourt-plan.mjs?v=8';
import {localPoint,worldPoint,poseAngle} from './build-transform.mjs?v=1';
export const estateApron=6;
export const maxEstateSpread=6.0;
export const maxEstateCutFill=3.25;
export const estateApronFor=pose=>[6,10,14].includes(pose?.apron)?pose.apron:estateApron;
export const isEstate=record=>record?.architecture==='tingyu-watercourt'&&record.revision===1;
export function estateGradingSite(pose){
 const [x0,z0,x1,z1]=court.site;
 const landing=pose.id==='inspection-estate'?{x0:-2.15,z0:z1,x1:2.15,z1:z1+3}:null;
 return {pose,cells:[{x0,z0,x1,z1},...(landing?[landing]:[])],x0,z0,x1,z1:landing?landing.z1:z1,flush:true,apron:estateApronFor(pose),padding:0,target:pose.y-.015,estate:true};
}
export function estatePoolCut(pose){
 const [x0,z0,x1,z1]=court.pool;
 return {buildingId:pose.id,pose,bottom:pose.y-.65,x0,z0,x1,z1,key:'estate-pool'};
}
export function estateInfluence(pose){
 const [a,b,c,d]=court.site,[x,z]=worldPoint(pose,(a+c)/2,(b+d)/2);
 return {x,z,angle:poseAngle(pose),hw:(c-a)/2+estateApronFor(pose),hd:(d-b)/2+estateApronFor(pose),bottom:-Infinity,top:(pose.y??0)+12};
}
export function estateGradeAt(pose,x,z,natural){
 const [a,b,c,d]=court.site,[u,v]=localPoint(pose,x,z);
 const dist=Math.hypot(Math.max(a-u,0,u-c),Math.max(b-v,0,v-d));
 const apron=estateApronFor(pose);if(dist>=apron)return natural;
 const t=1-dist/apron,w=t*t*(3-2*t);
 return natural+(pose.y-.015-natural)*w;
}
function surveyWithApron(terrain,pose,apron){
 const [a,b,c,d]=court.site,limit=terrain.exploreRadius??150;
 const samples=[],dry=t=>t.shore>=1&&t.y>=.18&&(terrain.experimental?t.waterLevel==null:t.wet>=.3);
 let high=-Infinity,low=Infinity,wet=false,edge=false;
 const nx=Math.ceil(c-a),nz=Math.ceil(d-b);
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const [x,z]=worldPoint(pose,a+(c-a)*i/nx,b+(d-b)*j/nz),t=terrain.sample(x,z);
  high=Math.max(high,t.y);low=Math.min(low,t.y);wet||=!dry(t);edge||=Math.hypot(x,z)>limit-.8;
 }
 const y=(high+low)/2+.015,placed={...pose,y,apron},errors=[];
 // Check the complete apron, including the entrance approach. Reject rather
 // than flatten protected natural water or create a cliff at the boundary.
 for(let u=a-apron;u<=c+apron+.01;u+=.75)for(let v=b-apron;v<=d+apron+.01;v+=.75){
  const [x,z]=worldPoint(pose,u,v),t=terrain.sample(x,z),target=estateGradeAt(placed,x,z,t.y),delta=Math.abs(target-t.y);
  if(delta<.025&&!(u>=a&&u<=c&&v>=b&&v<=d))continue;
  wet||=!dry(t);edge||=Math.hypot(x,z)>limit-.8;
  samples.push({x,z,natural:t.y,target,delta});
 }
 const maxChange=Math.max(0,...samples.map(s=>s.delta));
 if(wet)errors.push('完整院落及平整缓坡不得覆盖自然水系');
 if(edge)errors.push('院落或地基缓坡超出可探索范围');
 if(high-low>maxEstateSpread||maxChange>maxEstateCutFill)errors.push('地形高差过大：院内最多6米，局部填挖最多3.25米');
 if(y<.85)errors.push('地基海拔过低，水池底部需高于海岸水位');
 // The gate's graded surface is continuous with the ground. Compare the
 // rendered surface over successive 25cm intervals, not just one endpoint.
 for(let v=d;v<d+apron;v+=.25){
  const p=worldPoint(pose,0,v),q=worldPoint(pose,0,v+.25);
  const h=estateGradeAt(placed,...p,terrain.sample(...p).y),k=estateGradeAt(placed,...q,terrain.sample(...q).y);
  if(Math.abs(h-k)>.16){errors.push('正门外缓坡过陡，无法安全步行');break;}
 }
 return {errors,y,apron,high,low,maxChange,foundationRise:high-low,footprint:estateInfluence(placed)};
}

// Expand the grading transition only when the smaller apron fails. Natural
// water and the exploration boundary remain hard constraints in real builds.
export function surveyFoundation(terrain,pose){
 let first;
 for(const apron of [6,10,14]){
  const report=surveyWithApron(terrain,pose,apron);first??=report;
  if(!report.errors.length)return report;
  if(report.errors.some(e=>!e.includes('缓坡过陡')&&!e.includes('高差过大')))break;
  if(report.foundationRise>maxEstateSpread)break;
 }
 return first;
}
