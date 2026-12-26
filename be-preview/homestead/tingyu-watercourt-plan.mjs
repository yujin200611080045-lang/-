// Independent design candidate. Coordinates in metres; +z faces the courtyard.
// No legacy save migration or build-plan registration.
// Five rectangular bedroom cores and compact private service strips.
// Each suite has a bedroom, a bathroom and an independent walk-in closet.
// Adjacent rooms share walls, never floor area.
export const suites=[
 {name:'西客卧',floor:0,bed:[-10.2,0,-5,6],bath:[-13,0,-10.2,2.8],closet:[-13,2.8,-10.2,6],entry:[-8.2,6,-6.7,6]},
 {name:'东客卧',floor:0,bed:[5,0,10.2,4.5],bath:[10.2,0,13,2.3],closet:[10.2,2.3,13,4.5],entry:[6,4.5,7.5,4.5]},
 {name:'西卧',floor:1,bed:[-9.2,0,-5,5],bath:[-12,0,-9.2,2.5],closet:[-12,2.5,-9.2,5],entry:[-7.5,5,-6,5]},
 {name:'主卧',floor:1,bed:[-9.2,7,-5,12],bath:[-12,7,-9.2,9.6],closet:[-12,9.6,-9.2,12],entry:[-8.2,7,-6.7,7]},
 {name:'东卧',floor:1,bed:[5,0,9.2,5],bath:[9.2,0,12,2.5],closet:[9.2,2.5,12,5],entry:[6,5,7.5,5]}
];
function suiteRooms(floor){return suites.filter(s=>s.floor===floor).flatMap(s=>[[s.name,...s.bed],[s.name+'私卫',...s.bath],[s.name+'衣帽间',...s.closet]])}
function suiteWalls(floor){
 return suites.filter(s=>s.floor===floor).flatMap(s=>{
  const [a,b,c,d]=s.bed, [e,f,g,h]=s.bath, [i,j,k,l]=s.closet;
  const x=c===e?c:a,split=h;
  const opening=(lo,hi)=>{const mid=(lo+hi)/2;return [mid-.52-b,mid+.52-b]};
  return [[x,b,x,d,'solid',[opening(f,h),opening(j,l)]],[e,split,g,split,'solid']];
 });
}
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
 [...suiteRooms(0),['阅读厅',-13,6,-5,14],['开放厨房',-5,0,0,4.5],['餐厅',0,0,5,4.5],['挑高客厅',-5,4.5,5,10],['公卫',10,4.5,13,7],['休闲厅',5,4.5,10,14],['休闲厅东部',10,7,13,14]],
 [...suiteRooms(1),['家庭厅',-5,0,5,5],['观景平台',-12,5,12,7]]
 ],
 // Wall format: x1,z1,x2,z2, type, optional clear opening intervals along segment.
 // Doors are true gaps, not painted on walls. Openings in shared room boundaries
 // keep baths accessible only from their own suites.
 partitions:[
 [
 ...suiteWalls(0),
 [-5,0,-5,6,'solid'],[-5,6,-5,10,'solid',[[.45,3.55]]],
 [5,0,5,4.5,'solid'],[5,4.5,5,10,'solid',[[.5,5]]],
 [-13,6,-5,6,'solid',[[4.8,6.3]]],
 [5,4.5,13,4.5,'solid',[[1,2.5]]],
 [10,4.5,10,7,'solid'],[10,7,13,7,'solid',[[.8,1.85]]]
 ],
 [
 ...suiteWalls(1),
 [-5,0,-5,5,'solid'],[5,0,5,5,'solid'],
 [-12,5,-5,5,'solid',[[4.5,6]]],[5,5,12,5,'solid',[[1,2.5]]],
 [-12,7,-5,7,'solid',[[3.8,5.3]]],[-5,7,-5,12,'solid']
 ]
 ],
 // North-facing private rooms have window bands; courtyard facades are glass.
 facades:[
 [[-13,0,-10.2,0,'solid'],[-10.2,0,10.2,0,'band'],[10.2,0,13,0,'solid'],[-13,0,-13,6,'solid'],[-13,6,-13,14,'glass'],[-13,14,-5,14,'glass',[[5.5,7.2]]],[-5,10,-5,14,'glass',[[.8,2.6]]],[-5,10,5,10,'glass',[[4,6]]],[5,10,5,14,'glass',[[.8,2.6]]],[5,14,13,14,'glass',[[.8,2.5]]],[13,0,13,7,'solid'],[13,7,13,14,'glass']],
 [[-12,0,-9.2,0,'solid'],[-9.2,0,9.2,0,'band'],[9.2,0,12,0,'solid'],[-12,0,-12,7,'solid'],[-12,7,-12,12,'solid'],[-12,12,-9.2,12,'solid'],[-9.2,12,-5,12,'glass'],[-5,10,-5,12,'glass'],[-5,10,5,10,'glass'],[5,10,5,12,'glass'],[5,12,12,12,'glass'],[12,0,12,5,'solid'],[12,5,12,12,'glass']]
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
 // Audit actual room footprints and openings, not just labels.
 const area=r=>(r[2]-r[0])*(r[3]-r[1]);
 const overlap=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
 for(const s of suites){
  const {bed,bath,closet,entry,floor}=s;
  if(bed[2]-bed[0]<4.1||bed[3]-bed[1]<4.4||area(bath)<6||area(closet)<6)issues.push(s.name+' insufficient space');
  if(overlap(bed,bath)||overlap(bed,closet)||overlap(bath,closet))issues.push(s.name+' overlapping rooms');
  for(const r of [bed,bath,closet]){
   if(!court.floors[floor].some(f=>contains(f,r[0],r[1])&&contains(f,r[2],r[3])))issues.push(s.name+' outside slab');
   if(!court.rooms[floor].some(row=>row.slice(1).every((n,i)=>n===r[i])))issues.push(s.name+' missing room');
  }
  const walls=court.partitions[floor];
  const door=walls.find(w=>w[1]===entry[1]&&w[3]===entry[3]&&(w[5]??[]).some(([a,b])=>Math.abs(w[0]+a-entry[0])<1e-6&&Math.abs(w[0]+b-entry[2])<1e-6));
  if(!door||entry[0]<bed[0]||entry[2]>bed[2])issues.push(s.name+' entry');
  const boundary=walls.find(w=>w[0]===w[2]&&w[1]===bed[1]&&w[3]===bed[3]&&(w[0]===bed[0]||w[0]===bed[2])&&(w[5]??[]).length===2);
  if(!boundary)issues.push(s.name+' private doors');
  else for(const [a,b] of boundary[5]){const z=boundary[1]+(a+b)/2;if(![bath,closet].some(r=>z>r[1]&&z<r[3]))issues.push(s.name+' invalid service door')}
 }
 return {issues:[...new Set(issues)],rise,run,width:s.outer-s.inner,bridge:b[3]-b[1]};
}
