// Independent design candidate. Coordinates in metres; +z faces the courtyard.
// No legacy save migration or build-plan registration.
export const court = Object.freeze({
 id:'tingyu-watercourt-v2', floorY:[.32,4.52], heights:[4.2,3.6],
 site:[-14,-1,14,25], pool:[-5,14,5,22], tea:[-2.5,16.25,2.5,19.75],
 bridge:[-.9,14,.9,16.25], porch:[-5,10,5,14],
 // Floor slabs: rectangular union, no floor across either atrium.
 floors:[
 [[-13,0,-5,14],[-5,0,5,10],[5,0,13,14]],
 [[-12,0,-5,5],[-12,5,-5,7],[-12,7,-5,12],[-5,0,5,5],[-5,5,5,7],[5,0,12,5],[5,5,12,7],[8.2,7,10.3,9]]
 ],
 rooms:[
 [['客卧西',-13,0,-5,6],['西客卫',-13,0,-10,2.7],['阅读厅',-13,6,-5,14],['开放厨房',-5,0,0,4.5],['餐厅',0,0,5,4.5],['挑高客厅',-5,4.5,5,10],['客卧东',5,0,13,4.5],['东客卫',10,0,13,2.6],['公卫',10,4.5,13,7],['休闲厅',5,4.5,13,14]],
 [['西卧',-12,0,-5,5],['西卧私卫',-12,0,-9.3,2.5],['主卧',-12,7,-5,12],['主卧私卫',-12,7,-9.3,9.6],['家庭厅',-5,0,5,5],['观景平台',-12,5,12,7],['东卧',5,0,12,5],['东卧私卫',9.3,0,12,2.5]]
 ],
 // Wall format: x1,z1,x2,z2, type, optional clear opening intervals along segment.
 // Doors are true gaps, not painted on walls. Openings in shared room boundaries
 // keep baths accessible only from their own suites.
 partitions:[
 [
 [-5,0,-5,6,'solid'],[-5,6,-5,10,'solid',[[.45,3.55]]],
 [5,0,5,4.5,'solid'],[5,4.5,5,10,'solid',[[.5,5]]],
 [-13,6,-5,6,'solid',[[4.8,6.3]]],
 [-10,0,-10,2.7,'solid',[[.8,1.85]]],[-13,2.7,-10,2.7,'solid'],
 [5,4.5,13,4.5,'solid',[[1,2.5]]],
 [10,0,10,2.6,'solid',[[.7,1.75]]],[10,2.6,13,2.6,'solid'],
 [10,4.5,10,7,'solid'],[10,7,13,7,'solid',[[.8,1.85]]]
 ],
 [
 [-5,0,-5,5,'solid'],[5,0,5,5,'solid'],
 [-12,5,-5,5,'solid',[[4.5,6]]],[5,5,12,5,'solid',[[1,2.5]]],
 [-12,7,-5,7,'solid',[[3.8,5.3]]],[-5,7,-5,12,'solid'],
 [-9.3,0,-9.3,2.5,'solid',[[.65,1.7]]],[-12,2.5,-9.3,2.5,'solid'],
 [-9.3,7,-9.3,9.6,'solid',[[.7,1.75]]],[-12,9.6,-9.3,9.6,'solid'],
 [9.3,0,9.3,2.5,'solid',[[.65,1.7]]],[9.3,2.5,12,2.5,'solid']
 ]
 ],
 // North-facing private rooms have window bands; courtyard facades are glass.
 facades:[
 [[-13,0,-10,0,'solid'],[-10,0,10,0,'band'],[10,0,13,0,'solid'],[-13,0,-13,6,'solid'],[-13,6,-13,14,'glass'],[-13,14,-5,14,'glass',[[5.5,7.2]]],[-5,10,-5,14,'glass',[[.8,2.6]]],[-5,10,5,10,'glass',[[4,6]]],[5,10,5,14,'glass',[[.8,2.6]]],[5,14,13,14,'glass',[[.8,2.5]]],[13,0,13,7,'solid'],[13,7,13,14,'glass']],
 [[-12,0,-9.3,0,'solid'],[-9.3,0,9.3,0,'band'],[9.3,0,12,0,'solid'],[-12,0,-12,7,'solid'],[-12,7,-12,12,'glass'],[-12,12,-5,12,'glass'],[-5,10,-5,12,'glass'],[-5,10,5,10,'glass'],[5,10,5,12,'glass'],[5,12,12,12,'glass'],[12,0,12,5,'solid'],[12,5,12,12,'glass']]
 ],
 stair:{cx:8.2,cz:10.4,inner:1.45,outer:2.85,start:65,end:270,steps:24,landing:[8.2,7,10.3,9]}
});
export const contains=(r,x,z,epsilon=0)=>x>=r[0]-epsilon&&x<=r[2]+epsilon&&z>=r[1]-epsilon&&z<=r[3]+epsilon;
export function stairPoint(t,r=(court.stair.inner+court.stair.outer)/2){
 const s=court.stair,a=(s.start+(s.end-s.start)*t)*Math.PI/180;
 return {x:s.cx+r*Math.cos(a),y:court.floorY[0]+(court.floorY[1]-court.floorY[0])*t,z:s.cz+r*Math.sin(a)};
}
export function stairSurfaceAt(x,z){
 const s=court.stair,r=Math.hypot(x-s.cx,z-s.cz);
 if(r<s.inner||r>s.outer)return null;
 let a=Math.atan2(z-s.cz,x-s.cx)*180/Math.PI;if(a<0)a+=360;
 if(a<s.start||a>s.end)return null;
 const t=(a-s.start)/(s.end-s.start);
 return court.floorY[0]+(court.floorY[1]-court.floorY[0])*Math.min(s.steps,Math.floor(t*s.steps)+1)/s.steps;
}
export function planAudit(){
 const issues=[],s=court.stair,p=court.pool,t=court.tea,b=court.bridge;
 if((p[0]+p[2])!==(t[0]+t[2])||(p[1]+p[3])!==(t[1]+t[3]))issues.push('tea not centred');
 if(b[1]!==p[1]||b[3]!==t[1]||b[3]-b[1]>2.5)issues.push('bridge');
 if(!(t[0]>p[0]&&t[2]<p[2]&&t[3]<p[3]))issues.push('tea not surrounded');
 const rise=(court.floorY[1]-court.floorY[0])/s.steps,run=(s.end-s.start)*Math.PI/180*(s.inner+(s.outer-s.inner)*.65)/s.steps;
 if(rise>.19||run<.26||s.outer-s.inner<1.35)issues.push('stair dimensions');
 const start=stairPoint(0),end=stairPoint(1);
 if(!court.floors[0].some(r=>contains(r,start.x,start.z)))issues.push('lower stair start');
 if(!contains(s.landing,end.x,end.z,.0001))issues.push('upper stair landing');
 // Upper slab must not cover the flight below head clearance.
 for(let i=0;i<120;i++){const t=i/120;for(const r of [s.inner+.05,(s.inner+s.outer)/2,s.outer-.05]){
  const q=stairPoint(t,r);if(q.y+2.15>court.floorY[1])continue;
  if(court.floors[1].some(rect=>contains(rect,q.x,q.z,-.01)))issues.push('stair headroom');
 }}
 for(const [i,floor] of court.partitions.entries())for(const w of floor){const length=Math.hypot(w[2]-w[0],w[3]-w[1]);for(const [a,b] of w[5]??[])if(a<0||b>length+.00001||a>=b)issues.push('door range '+i)}
 return {issues:[...new Set(issues)],rise,run,width:s.outer-s.inner,bridge:b[3]-b[1]};
}
