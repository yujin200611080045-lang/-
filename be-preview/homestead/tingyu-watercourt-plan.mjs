// Independent design candidate. Coordinates in metres; +z faces the courtyard.
// No legacy save migration or build-plan registration.
// Five rectangular bedroom cores and compact private service strips.
// Each suite has a bedroom, a bathroom and an independent walk-in closet.
// Adjacent rooms share walls, never floor area.
const baseSuites=[
 {name:'西客卧',floor:0,bed:[-11.8,-1,-5,6],bath:[-15,-1,-11.8,2.5],closet:[-15,2.5,-11.8,6],entry:[-8.2,6,-6.7,6]},
 {name:'东客卧',floor:0,bed:[5,-1,11.8,4.5],bath:[11.8,-1,15,1.75],closet:[11.8,1.75,15,4.5],entry:[6,4.5,7.5,4.5]},
 {name:'西卧',floor:1,bed:[-11.2,-1,-5,5],bath:[-14,-1,-11.2,2],closet:[-14,2,-11.2,5],entry:[-7.5,5,-6,5]},
 {name:'主卧',floor:1,bed:[-11.55,7,-5,13.5],bath:[-14,7,-11.55,10.25],closet:[-14,10.25,-11.55,13.5],entry:[-8.2,7,-6.7,7]},
 {name:'东卧',floor:1,bed:[5,-1,11.2,5],bath:[11.2,-1,14,2],closet:[11.2,2,14,5],entry:[6,5,7.5,5]}
];
function suiteRooms(floor){return baseSuites.filter(s=>s.floor===floor).flatMap(s=>[[s.name,...s.bed],[s.name+'私卫',...s.bath],[s.name+'衣帽间',...s.closet]])}
function suiteWalls(floor){
 return baseSuites.filter(s=>s.floor===floor).flatMap(s=>{
  const [a,b,c,d]=s.bed, [e,f,g,h]=s.bath, [i,j,k,l]=s.closet;
  const x=c===e?c:a,split=h;
  const opening=(lo,hi)=>{const mid=(lo+hi)/2;return [mid-.52-b,mid+.52-b]};
  return [[x,b,x,d,'solid',[opening(f,h),opening(j,l)],['private','closet']],[e,split,g,split,'solid']];
 });
}
const baseCourt = {
 id:'tingyu-watercourt-v2', floorY:[.32,4.52], heights:[4.2,3.6],
 site:[-16,-2,16,25], pool:[-5,14,5,22], tea:[-2.5,16.25,2.5,19.75],
 bridge:[-.9,14,.9,16.25], porch:[-5,10,5,14],
 // Floor slabs: rectangular union, no floor across either atrium.
 floors:[
 [[-15,-1,-5,14],[-5,-1,5,10],[5,-1,15,14]],
 [[-14,-1,-5,5],[-14,5,-5,7],[-14,7,-5,13.5],[-5,-1,5,5],[-5,5,5,7],[5,-1,14,5],[5,5,14,7],[8.2,7,10.3,9]]
 ],
 rooms:[
 [...suiteRooms(0),['阅读厅',-15,6,-5,14],['开放厨房',-5,-1,0,4.5],['餐厅',0,-1,5,4.5],['挑高客厅',-5,4.5,5,10],['公卫',12,4.5,15,7],['休闲厅',5,4.5,12,14],['休闲厅东部',12,7,15,14]],
 [...suiteRooms(1),['家庭厅',-5,-1,5,5],['观景平台',-14,5,14,7]]
 ],
 // Wall format: x1,z1,x2,z2, type, optional clear opening intervals along segment.
 // Doors are true gaps, not painted on walls. Openings in shared room boundaries
 // keep baths accessible only from their own suites.
 partitions:[
 [
 ...suiteWalls(0),
 [-5,-1,-5,6,'solid'],[-5,6,-5,10,'glass',[[.45,3.55]],['public']],
 [5,-1,5,4.5,'solid'],[5,4.5,5,10,'glass',[[.5,5]],['public']],
 [-15,6,-5,6,'solid',[[6.8,8.3]]],
 [5,4.5,15,4.5,'solid',[[1,2.5]]],
 [12,4.5,12,7,'solid'],[12,7,15,7,'solid',[[.8,1.85]]]
 ],
 [
 ...suiteWalls(1),
 [-5,-1,-5,5,'solid'],[5,-1,5,5,'solid'],
 [-14,5,-5,5,'solid',[[6.5,8]]],[5,5,14,5,'solid',[[1,2.5]]],
 [-14,7,-5,7,'solid',[[5.8,7.3]]],[-5,7,-5,10,'solid']
 ]
 ],
 // North-facing private rooms have window bands; courtyard facades are glass.
 facades:[
 [[-15,-1,-11.8,-1,'solid'],[-11.8,-1,11.8,-1,'band'],[11.8,-1,15,-1,'solid'],[-15,-1,-15,6,'solid'],[-15,6,-15,14,'glass'],[-15,14,-5,14,'glass',[[7.5,9.2]]],[-5,10,-5,14,'glass',[[.8,2.6]]],[-5,10,5,10,'glass',[[4,6]]],[5,10,5,14,'glass',[[.8,2.6]]],[5,14,15,14,'glass',[[.8,2.5]]],[15,-1,15,7,'solid'],[15,7,15,14,'glass']],
 [[-14,-1,-11.2,-1,'solid'],[-11.2,-1,11.2,-1,'band'],[11.2,-1,14,-1,'solid'],[-14,-1,-14,13.5,'solid'],[-14,13.5,-11.2,13.5,'solid'],[-11.2,13.5,-5,13.5,'glass'],[-5,10,-5,13.5,'solid'],[-5,10,5,10,'glass'],[5,10,5,13.5,'glass'],[5,13.5,14,13.5,'glass'],[14,-1,14,5,'solid'],[14,5,14,13.5,'glass']]
 ],
 stair:{cx:8.2,cz:10.4,inner:1.45,outer:2.85,start:65,end:270,steps:24,landing:[8.2,7,10.3,9]}
};
// Expand the entire estate in plan, preserving the character-scale stair,
// ceiling heights and short bridge. Monotone mappings never compress any
// horizontal public room. The rear, wings, courtyard and approach grow together.
export const estateX=x=>Math.sign(x)*(Math.abs(x)<=5?Math.abs(x)*1.3:6.5+(Math.abs(x)-5)*1.15);
const zKnots=[[-2,-3],[-1,-2],[4.5,5.5],[5,6],[6,7.5],[7,9],[12,14],[14,18],[22,28],[25,32]];
export function estateZ(z){
 let i=0;while(i<zKnots.length-2&&z>zKnots[i+1][0])i++;
 const [a,b]=zKnots[i],[c,d]=zKnots[i+1];return b+(z-a)*(d-b)/(c-a);
}
const rect=r=>[estateX(r[0]),estateZ(r[1]),estateX(r[2]),estateZ(r[3])];
const transformedWall=w=>{
 const [x1,z1,x2,z2,type,open,styles]=w;
 const ax=estateX(x1),az=estateZ(z1),bx=estateX(x2),bz=estateZ(z2),L=Math.hypot(x2-x1,z2-z1);
 const along=t=>Math.hypot(estateX(x1+(x2-x1)*t/L)-ax,estateZ(z1+(z2-z1)*t/L)-az);
 return [ax,az,bx,bz,type,...(open?[open.map(([a,b])=>[along(a),along(b)]),styles??open.map(()=>type==='solid'?'private':'public')]:[])];
};
export const suites=baseSuites.map(s=>({...s,bed:rect(s.bed),bath:rect(s.bath),closet:rect(s.closet),entry:rect(s.entry)}));
const pool=[-6.5,19.5,6.5,29.5],tea=[-3.25,21.75,3.25,27.25];
export const court=Object.freeze({
 ...baseCourt,site:[-19.15,-3,19.15,33.5],pool,tea,bridge:[-1.15,19.5,1.15,21.75],
 porch:[-6.5,estateZ(10),6.5,19.5],floors:baseCourt.floors.map((f,i)=>f.map((r,j)=>i===1&&j===7?[estateX(8.2),estateZ(7),estateX(8.2)+2.5,estateZ(10.4)-.95]:rect(r))),
 rooms:baseCourt.rooms.map(f=>f.map(([name,...r])=>[name,...rect(r)])),
 partitions:baseCourt.partitions.map(f=>f.map(transformedWall)),
 facades:baseCourt.facades.map(f=>f.map(transformedWall)),
 stair:{...baseCourt.stair,cx:estateX(baseCourt.stair.cx),cz:estateZ(baseCourt.stair.cz),landing:[estateX(8.2),estateZ(7),estateX(8.2)+2.5,estateZ(10.4)-.95]}
});
// One door schedule is shared by geometry and future interaction/collision integration.
export function doorSchedule(){
 return ['partitions','facades'].flatMap(group=>court[group].flatMap((walls,floor)=>walls.flatMap((w,index)=>(w[5]??[]).map(([a,b],j)=>{
  const [x1,z1,x2,z2]=w,L=Math.hypot(x2-x1,z2-z1);
  const style=w[6]?.[j]??(w[4]==='solid'?'private':'public');
  return {id:group+':'+floor+':'+index+':'+j,group,floor,style,width:b-a,
   x1:x1+(x2-x1)*a/L,z1:z1+(z2-z1)*a/L,x2:x1+(x2-x1)*b/L,z2:z1+(z2-z1)*b/L};
 }))));
}
// Shared physical circulation data. Entry apron joins the two dry side paths
// to the central porch without walking through private or recreation rooms.
export const circulation=Object.freeze({
 apron:[-18,18,18,19.5],sidePaths:[[-9.05,19.5,-6.5,31.3],[6.5,19.5,9.05,31.3]],
 frontPath:[-9.05,29.5,9.05,31.3],entryPath:[-1.8,31.3,1.8,33.5],
 rails:(()=>{
  const [a,b,c,d]=court.stair.landing,lo=court.stair.cz-court.stair.outer-.08,hi=court.stair.cz-court.stair.inner+.08;
  return [[-6.5,9,6.5,9],[6.5,9,a,9],[c,9,estateX(14),9],[c,b,c,d],[a,d,c,d],[a,b,a,lo],[a,hi,a,d]];
 })(),
 // The gap in the left rail aligns with the whole radial last tread.
 stairExit:{x:court.stair.cx,z1:court.stair.cz-court.stair.outer-.08,z2:court.stair.cz-court.stair.inner+.08}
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
  const q=stairPoint(t,r);if(q.y+2.15<=court.floorY[1]||q.y>=court.floorY[1]-.01)continue;
  if(court.floors[1].some(rect=>contains(rect,q.x,q.z,-.01)))issues.push('stair headroom');
 }}
 for(const [i,floor] of [...court.partitions,...court.facades].entries())for(const w of floor){const length=Math.hypot(w[2]-w[0],w[3]-w[1]);for(const [a,b] of w[5]??[])if(a<0||b>length+.00001||a>=b)issues.push('door range '+i)}
 // Audit actual room footprints and openings, not just labels.
 const area=r=>(r[2]-r[0])*(r[3]-r[1]);
 const overlap=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
 for(const s of suites){
  const {bed,bath,closet,entry,floor}=s;
  if(bed[2]-bed[0]<6.1||bed[3]-bed[1]<5.4||area(bed)<50||s.name==='主卧'&&area(bed)<60||area(bath)<8||area(closet)<8)issues.push(s.name+' insufficient space');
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
 // Regression contract: every named public space and each individual private
 // room stays at least as large as in the last design; no area borrowing.
 const previousMain={主卧:40.3,主卧私卫:9.1,主卧衣帽间:9.1};
 for(let i=0;i<2;i++)for(const [name,...r] of baseCourt.rooms[i]){
  const old=previousMain[name]??area(r),next=court.rooms[i].find(row=>row[0]===name);
  if(!next||area(next.slice(1))+1e-7<old)issues.push(name+' lost area');
 }
 if(area(court.pool)<130||area(court.tea)<35||area(court.porch)<40)issues.push('outdoor proportions');
 const doors=doorSchedule();
 if(doors.filter(d=>d.style==='closet').length!==5)issues.push('closet door count');
 for(const suite of suites){
  const x=suite.bed[2]===suite.bath[0]?suite.bed[2]:suite.bed[0];
  for(const [room,style] of [[suite.bath,'private'],[suite.closet,'closet']]){
   if(!doors.some(d=>d.floor===suite.floor&&d.style===style&&Math.abs(d.x1-x)<1e-6&&Math.abs(d.x2-x)<1e-6&&d.z1>room[1]&&d.z2<room[3]))issues.push(suite.name+' door privacy');
  }
 }
 return {issues:[...new Set(issues)],rise,run,width:s.outer-s.inner,bridge:b[3]-b[1]};
}
