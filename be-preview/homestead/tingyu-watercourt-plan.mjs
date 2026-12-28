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
// Along each bench u runs parallel to the water, v points back onto the deck.
export const teaBenches=[
 {x:tea[0]-.13,z:(tea[1]+tea[3])/2,yaw:Math.PI/2,length:4.78},
 {x:tea[2]+.13,z:(tea[1]+tea[3])/2,yaw:-Math.PI/2,length:4.78},
 {x:0,z:tea[3]+.13,yaw:Math.PI,length:5.90}
];
export const teaEdges=[[tea[0],tea[1],court.bridge[0],tea[1]],[court.bridge[2],tea[1],tea[2],tea[1]],
 [tea[0],tea[1],tea[0],tea[3]],[tea[2],tea[1],tea[2],tea[3]],[tea[0],tea[3],tea[2],tea[3]]];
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
// Shared door travel and clear-width contract: narrow public sliders stack
// to one side; broad multi-panel sliders stack at both edges of the opening.
// Dressing room leaves slide outside their opening, on the bedroom face.
export const gateDoor=Object.freeze({id:'gate:0',group:'gate',floor:0,style:'gate',x1:-2.03,x2:2.03,z1:court.site[3]-.2,z2:court.site[3]-.2,width:4.06});
export const doorBase=d=>d.group==='gate'?.035:court.floorY[d.floor];
export const doorHeight=d=>d.group==='gate'?2.40:d.style==='public'?court.heights[d.floor]-.19:2.63;
export function doorMotion(d){
 if(d.style==='gate'){
  const span=d.width/2;
  return {n:2,span,clear:d.width-.20,leaves:[{closedX:0,closedZ:0,closedRotation:0,x:0,z:0,rotation:Math.PI/2},{closedX:d.width,closedZ:0,closedRotation:Math.PI,x:d.width,z:0,rotation:Math.PI/2}]};
 }
 const n=d.style==='public'?Math.max(2,Math.ceil(d.width/1.45)):d.style==='closet'?2:1,span=d.width/n;
 const dx=d.x2-d.x1,dz=d.z2-d.z1,nx=-dz/d.width,nz=dx/d.width,mx=(d.x1+d.x2)/2,mz=(d.z1+d.z2)/2;
 const touch=r=>mx>=r[0]-.001&&mx<=r[2]+.001&&mz>=r[1]-.001&&mz<=r[3]+.001;
 let target=null;
 if(d.style==='closet')target=suites.find(s=>s.floor===d.floor&&touch(s.closet))?.bed;
 if(d.style==='private'){
  const suite=suites.find(s=>s.floor===d.floor&&touch(s.bath)&&touch(s.bed));
  target=suite?.bath??suites.find(s=>s.floor===d.floor&&touch(s.bed))?.bed??court.rooms[d.floor].find(r=>r[0]==='公卫')?.slice(1);
 }
 const sign=target&&((target[0]+target[2])/2-mx)*nx+((target[1]+target[3])/2-mz)*nz<0?-1:1;
 const leaves=Array.from({length:n},(_,i)=>{
  const left=i<n/2,stack=d.style==='public'&&n===2;
  const x=d.style==='private'?0:d.style==='closet'?(left?-span-.035:d.width+.035):stack?0:left?0:d.width-span;
  const z=d.style==='private'?0:sign*(d.style==='closet'?.16+i*.075:.055+i*.075);
  return {x,z,rotation:d.style==='private'?-sign*Math.PI/2:0,closedX:i*span,closedZ:z,closedRotation:0};
 });
 const clear=d.style==='public'?d.width-span*(n===2?1:2)-.06:d.width-.10;
 return {n,span,leaves,clear};
}
export const contains=(r,x,z,epsilon=0)=>x>=r[0]-epsilon&&x<=r[2]+epsilon&&z>=r[1]-epsilon&&z<=r[3]+epsilon;
export function stairPoint(t,r=(court.stair.inner+court.stair.outer)/2){
 const s=court.stair,a=(s.start+(s.end-s.start)*t)*Math.PI/180;
 return {x:s.cx+r*Math.cos(a),y:court.floorY[0]+(court.floorY[1]-court.floorY[0])*t,z:s.cz+r*Math.sin(a)};
}
export function stairProgressAt(x,z){
 const s=court.stair,r=Math.hypot(x-s.cx,z-s.cz);
 if(r<s.inner||r>s.outer)return null;
 let a=Math.atan2(z-s.cz,x-s.cx)*180/Math.PI;if(a<0)a+=360;
 if(a<s.start||a>s.end)return null;
 return (a-s.start)/(s.end-s.start);
}
export function stairSurfaceAt(x,z){const t=stairProgressAt(x,z);if(t===null)return null;return stairPoint(Math.min(court.stair.steps,Math.floor(t*court.stair.steps)+1)/court.stair.steps).y;}
export function stairVisualHeightAt(x,z){const t=stairProgressAt(x,z);if(t===null)return null;return stairPoint(Math.min(1,t+.5/court.stair.steps)).y;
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
 if(doors.some(d=>doorMotion(d).clear<.85))issues.push('door clear width');
 if(doors.filter(d=>d.style==='closet').length!==5)issues.push('closet door count');
 for(const suite of suites){
  const x=suite.bed[2]===suite.bath[0]?suite.bed[2]:suite.bed[0];
  for(const [room,style] of [[suite.bath,'private'],[suite.closet,'closet']]){
   if(!doors.some(d=>d.floor===suite.floor&&d.style===style&&Math.abs(d.x1-x)<1e-6&&Math.abs(d.x2-x)<1e-6&&d.z1>room[1]&&d.z2<room[3]))issues.push(suite.name+' door privacy');
  }
 }
 return {issues:[...new Set(issues)],rise,run,width:s.outer-s.inner,bridge:b[3]-b[1]};
}

// Independent plan-space walking audit, using the actual slabs, wall gaps and
// guardrail segments shared by the rendered geometry. Not the production NPC AI.
export function auditCirculation({radius=.30,step=.20}={}){
 const issues=[],routes=[],p=court.pool,t=court.tea,b=court.bridge;
 const allLower=[...court.floors[0],court.porch,circulation.apron,...circulation.sidePaths,circulation.frontPath,circulation.entryPath,b,t];
 const teaWalls=teaEdges;
 const center=r=>[(r[0]+r[2])/2,(r[1]+r[3])/2];
 function segments(w,publicOnly){
  const [x,z,X,Z,,opens=[],styles=[]]=w,L=Math.hypot(X-x,Z-z);
  if(L<1e-6)return [];
  const out=[],at=a=>[x+(X-x)*a/L,z+(Z-z)*a/L];
  let last=0;
  for(const [i,[a,c]] of opens.entries()){
   if(publicOnly&&styles[i]!=='public')continue;
   if(a>last)out.push([...at(last),...at(a)]);
   last=c;
  }
  if(last<L)out.push([...at(last),...at(L)]);
  return out;
 }
 function distance(x,z,w){
  const [a,b,c,d]=w,dx=c-a,dz=d-b;
  const q=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-a-q*dx,z-b-q*dz);
 }
 function flood(floor,seed,publicOnly){
  const slabs=floor?court.floors[1]:allLower;
  const walls=[...court.partitions[floor],...court.facades[floor],...(floor?[]:teaWalls)].flatMap(w=>segments(w,publicOnly));
  if(floor)walls.push(...circulation.rails);
  const minX=court.site[0],minZ=court.site[1],nx=Math.ceil((court.site[2]-minX)/step)+1,nz=Math.ceil((court.site[3]-minZ)/step)+1;
  const mask=new Uint8Array(nx*nz),seen=new Uint8Array(nx*nz),queue=new Int32Array(nx*nz);
  const point=(i,j)=>[minX+i*step,minZ+j*step];
  const inside=(x,z)=>slabs.some(r=>contains(r,x,z));
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
   const [x,z]=point(i,j);
   if(!inside(x,z))continue;
   let good=true;
   for(let k=0;k<8;k++)if(!inside(x+radius*Math.cos(k*Math.PI/4),z+radius*Math.sin(k*Math.PI/4))){good=false;break;}
   if(good&&!walls.some(w=>distance(x,z,w)<radius+.08))mask[j*nx+i]=1;
  }
  function nearest(q,max=.65){
   let best=-1,dist=max;
   const i0=Math.round((q[0]-minX)/step),j0=Math.round((q[1]-minZ)/step),n=Math.ceil(max/step);
   for(let j=Math.max(0,j0-n);j<=Math.min(nz-1,j0+n);j++)for(let i=Math.max(0,i0-n);i<=Math.min(nx-1,i0+n);i++){
    const k=j*nx+i;if(!mask[k])continue;
    const [x,z]=point(i,j),d=Math.hypot(x-q[0],z-q[1]);if(d<dist){best=k;dist=d;}
   }return best;
  }
  const start=nearest(seed);let head=0,tail=0;
  if(start>=0){seen[start]=1;queue[tail++]=start;}
  while(head<tail){
   const k=queue[head++],i=k%nx,j=Math.floor(k/nx);
   for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=i+di,z=j+dj;if(x<0||x>=nx||z<0||z>=nz)continue;
    const v=z*nx+x;if(!mask[v]||seen[v])continue;seen[v]=1;queue[tail++]=v;
   }
  }
  return {reachable(q){const k=nearest(q);return k>=0&&!!seen[k]},count:tail};
 }
 const st=court.stair,theta=st.start*Math.PI/180,start=stairPoint(0),end=stairPoint(1);
 const lowerApproach=[start.x+.55*Math.sin(theta),start.z-.55*Math.cos(theta)];
 const upperApproach=[end.x+.65,end.z],gate=[0,court.site[3]-.55];
 const lower=flood(0,gate,false),upper=flood(1,upperApproach,false);
 const publicLower=flood(0,gate,true),publicUpper=flood(1,upperApproach,true);
 function check(name,ok){routes.push({name,ok});if(!ok)issues.push(name);}
 check('正门至弧梯下口',publicLower.reachable(lowerApproach));
 check('弧梯上口至二楼平台',publicUpper.reachable(center(court.rooms[1].find(r=>r[0]==='观景平台').slice(1))));
 check('梯口净宽',circulation.stairExit.z2-circulation.stairExit.z1>=st.outer-st.inner+.10);
 check('梯口无横向护栏',!circulation.rails.some(r=>distance(end.x,end.z,r)<radius+.08));
 const wc=court.rooms[0].find(r=>r[0]==='公卫');
 check('公卫门外公共路线',publicLower.reachable([(wc[1]+wc[3])/2,wc[4]+.55]));
 for(const [i,rooms] of court.rooms.entries())for(const [name,...r] of rooms){
  const priv=suites.some(s=>s.floor===i&&[s.name,s.name+'私卫',s.name+'衣帽间'].includes(name));
  const q=center(r),graph=i?upper:lower,publicGraph=i?publicUpper:publicLower;
  check((i+1)+'F '+name,graph.reachable(q));
  if(!priv&&name!=='公卫')check(name+'无需穿越卧室',publicGraph.reachable(q));
  if(priv)check(name+'私密分区',!publicGraph.reachable(q));
 }
 for(const [name,r] of [['西回廊',circulation.sidePaths[0]],['东回廊',circulation.sidePaths[1]],['主厅露台',court.porch],['短连桥',b],['水中央茶室',t]])check(name,publicLower.reachable(center(r)));
 return {issues,routes,visited:[lower.count,upper.count]};
}
