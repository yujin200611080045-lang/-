import {galleryBlocks} from './tingyu-moon-gallery.mjs?v=1';
import {moonSize} from './moon-style.mjs?v=2';
// Bridge the independent estate to the same walkingContact / characterPath
// contract used by the homestead. This is an isolated world, not a saved house.
import {teaEdges,court,circulation,contains,stairPoint,stairSurfaceAt,stairVisualHeightAt,doorSchedule,doorMotion,gateDoor,doorBase,doorHeight} from './tingyu-watercourt-plan.mjs?v=10';
import {characterPath} from './character-path.mjs';
import {walkingContact} from './walk-contact.mjs?v=5';
import {furnitureCatalog} from './furniture-catalog.mjs?v=8';
import {furnitureCollider} from './furniture-state.mjs';

const house={id:'tingyu-preview',x:0,z:0,y:0,angle:0};
export const estateDoors=()=>[...doorSchedule(),gateDoor];
const dist=(x,z,w)=>{
 const [a,b,c,d]=w,dx=c-a,dz=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(x-a-t*dx,z-b-t*dz);
};
const slabs=[court.floors[0],court.floors[1]];
const outdoor=[court.porch,circulation.apron,court.bridge,court.tea];
const paths=[...circulation.sidePaths,circulation.frontPath,circulation.entryPath];
const [a,b,c,d]=court.tea;
function solidSegments(w){
 const [x,z,X,Z,,opens=[]]=w,L=Math.hypot(X-x,Z-z),out=[];
 const at=t=>[x+(X-x)*t/L,z+(Z-z)*t/L];
 let last=0;
 for(const [lo,hi] of opens){if(lo>last)out.push([...at(last),...at(lo)]);last=hi;}
 if(last<L)out.push([...at(last),...at(L)]);
 return out;
}
const walls=court.partitions.map((w,i)=>[...w,...court.facades[i]].flatMap(solidSegments));
export function leafSegments(door,open){
 const m=doorMotion(door),ux=(door.x2-door.x1)/door.width,uz=(door.z2-door.z1)/door.width;
 const point=(x,z)=>[door.x1+ux*x-uz*z,door.z1+uz*x+ux*z];
 return m.leaves.map((p,i)=>{
  const x=open?p.x:p.closedX,z=open?p.z:p.closedZ,angle=open?p.rotation:p.closedRotation,len=m.span-.025;
  return [...point(x,z),...point(x+Math.cos(angle)*len,z-Math.sin(angle)*len)];
 });
}
export function stairApproaches(){
 const s=court.stair,a=s.start*Math.PI/180,p=stairPoint(0),q=stairPoint(1);
 return {lower:{x:p.x+.65*Math.sin(a),z:p.z-.65*Math.cos(a),feet:court.floorY[0]},upper:{x:q.x+.65,z:q.z,feet:court.floorY[1]}};
}
export function createEstateWorld({items=[],opened=[]}={}){
 const open=new Set(opened),doors=estateDoors(),furniture=furnitureCollider({items},[house]);
 const leaves=doors.map(door=>({door,closed:leafSegments(door,false),open:leafSegments(door,true)}));
 const y0=court.floorY[0],y1=court.floorY[1],s=court.stair;
 const has=(rs,x,z)=>rs.some(r=>contains(r,x,z));
 function surface(x,z){
  const out=[];
  if(has(slabs[0],x,z)||has(outdoor,x,z))out.push({feet:y0,mode:'inside'});
  if(has(slabs[1],x,z))out.push({feet:y1,mode:'inside'});
  if(has(paths,x,z)){
   const dz=z-court.pool[1];
   out.push({feet:dz>=0&&dz<.45?.22:dz>=.45&&dz<.9?.12:.035,mode:'stairs'});
  }
  const tread=stairSurfaceAt(x,z);
  if(tread!==null)out.push({feet:tread,visualFeet:stairVisualHeightAt(x,z),mode:'stairs'});
  return out;
 }
 function blocks(x,z,feet,head,options={}){
  const radius=options.radius??.18;
  if(galleryBlocks(x,z,feet,head,radius)||furniture(x,z,feet,head,radius))return true;
  // Reject capsule overhang on water, voids and stair sides, while allowing normal tread transitions.
  if(options.requireSupport!==false)for(let k=0;k<8;k++){const a=k*Math.PI/4;if(!surface(x+radius*Math.cos(a),z+radius*Math.sin(a)).some(v=>v.feet>=feet-.246&&v.feet<=feet+.206))return true;}
  if(feet<y1-.22&&head>y1-.21&&has(slabs[1],x,z))return true;
  const floor=feet>=y1-.20?1:0;
  // Low seats stop feet, not eye-level cameras. Four posts support the roof.
  if(head>y0&&feet<3.16&&x>=a-radius-.5&&x<=c+radius+.5&&z>=b-radius&&z<=d+radius+.5){
   if(feet<y0+.87&&teaEdges.some(edge=>dist(x,z,edge)<radius+.085))return true;
   if(Math.min(Math.abs(x-a),Math.abs(x-c))<radius+.06&&Math.min(Math.abs(z-b),Math.abs(z-d))<radius+.06)return true;
   if(x>c-1.02-radius&&Math.abs(z-d)<radius+.05)return true;
  }
  // Low floor supports, full-height walls, upper glass guardrails.
  for(let i=0;i<2;i++){
   if(head<=court.floorY[i]||feet>=court.floorY[i]+court.heights[i]-.005)continue;
   if(walls[i].some(w=>dist(x,z,w)<radius+.08))return true;
  }
  if(floor&&circulation.rails.some(w=>dist(x,z,w)<radius+.04))return true;
  for(const {door,closed,open:openedLeaves} of leaves){
   const base=doorBase(door);
   if(head<=base||feet>=base+doorHeight(door))continue;
   if((options.routeDoors||open.has(door.id)?openedLeaves:closed).some(w=>dist(x,z,w)<radius+.045))return true;
  }
  // Stair-side barriers are only active while standing on the flight.
  if(!options.camera&&feet>y0+.21&&feet<y1-.21){
   const r=Math.hypot(x-s.cx,z-s.cz);
   if(r<s.inner+radius||r>s.outer-radius)return true;
  }
  return false;
 }
 const world={
  terrain:{exploreRadius:80,experimental:false,sample:()=>({shore:0,y:0,slope:0,waterLevel:null})},
  structureFloors:surface,blocksWalking:()=>false,blocksStructure:blocks,
  setDoor(id,value){if(value)open.add(id);else open.delete(id);},
  doorIsOpen:id=>open.has(id),
  doorsNear(x,z,feet,radius=.65){return doors.filter(d=>Math.abs(doorBase(d)-feet)<.3&&dist(x,z,[d.x1,d.z1,d.x2,d.z2])<radius).map(d=>d.id);}
 };
 return world;
}
export function estateRoute(world,start,end,options={}){
 return characterPath(world,start,end,{step:.16,maxNodes:24000,height:1.2,radius:.18,routeDoors:true,...options});
}
export function walkEstateRoute(world,start,route,{radius=.18,height=1.2}={}){
 let p={...start};const opened=new Set();
 for(const q of route??[]){
  const n=Math.max(1,Math.ceil(Math.hypot(q.x-p.x,q.z-p.z)/.075)),from=p;
  for(let i=1;i<=n;i++){
   const x=from.x+(q.x-from.x)*i/n,z=from.z+(q.z-from.z)*i/n;
   for(const id of world.doorsNear(x,z,p.feet)){world.setDoor(id,true);opened.add(id);}
   const contact=walkingContact(world,x,z,p.feet,{height,radius});
   if(!contact)return {ok:false,at:{x,z,feet:p.feet},opened:[...opened]};
   p={x,z,feet:contact.feet};
  }
 }
 return {ok:!!route?.length,at:p,opened:[...opened]};
}
// Sample furnishing only: the real furniture catalog supplies width/depth/height.
// Objects are distributed at the room perimeter and kept out of every door sweep.
export function sampleEstateFurniture(){
 const items=[],doors=estateDoors();
 const schemes={bed:['double-bed','nightstand','nightstand','desk','desk-chair','sofa'],bath:['shower-unit','washbasin','toilet'],wc:['washbasin','toilet'],closet:['wardrobe','wardrobe','vanity'],kitchen:['kitchen-cabinet','stove','sink','retro-fridge'],dining:['dining-table','dining-chair','dining-chair'],study:['bookcase','desk','desk-chair','sofa'],living:['sofa','sofa','coffee-table','armchair'],tea:['sofa','coffee-table']};
 const fits=(r,x,z,w,h)=>x-w/2>=r[0]+.16&&x+w/2<=r[2]-.16&&z-h/2>=r[1]+.16&&z+h/2<=r[3]-.16;
 function addRoom(name,r,floor,kind){
  for(const [index,id] of schemes[kind].entries()){
   const spec=furnitureCatalog[id];if(!spec)throw Error('missing furniture '+id);
   const W=spec.width,D=spec.depth;
   const candidates=[];
   for(const v of [.20,.80,.35,.65,.5,.12,.88,.27,.73,.42,.58])for(const u of [.22,.78,.35,.65,.5,.12,.88,.27,.73,.42,.58])for(const angle of [0,Math.PI/2])candidates.push([r[0]+(r[2]-r[0])*u,r[1]+(r[3]-r[1])*v,angle]);
   const p=candidates.find(([x,z,angle])=>{
    const w=angle?D:W,h=angle?W:D;
    if(!fits(r,x,z,w,h))return false;
    // Reserve the real swing arc / stacked leaf and the approach at the opening.
    const boxDist=(px,pz)=>Math.hypot(Math.max(0,Math.abs(px-x)-w/2),Math.max(0,Math.abs(pz-z)-h/2));
    if(doors.some(d=>{
     if(d.floor!==floor)return false;
     const segs=[...leafSegments(d,false),...leafSegments(d,true)];
     for(const [a,b,c,e] of segs)for(let i=0;i<=8;i++)if(boxDist(a+(c-a)*i/8,b+(e-b)*i/8)<.46)return true;
     if(d.style==='private'){
      const ux=(d.x2-d.x1)/d.width,uz=(d.z2-d.z1)/d.width,rot=doorMotion(d).leaves[0].rotation;
      for(let j=1;j<8;j++)for(let i=1;i<=6;i++){
       const a=rot*j/8,t=d.width*i/6;
       if(boxDist(d.x1+t*(ux*Math.cos(a)+uz*Math.sin(a)),d.z1+t*(uz*Math.cos(a)-ux*Math.sin(a)))<.12)return true;
      }
     }
     return false;
    }))return false;
    if(name==='休闲厅'&&Math.hypot(x-court.stair.cx,z-court.stair.cz)<court.stair.outer+Math.hypot(W,D)/2+.85)return false;
    return !items.some(o=>{
     const q=o.placement,sp=furnitureCatalog[o.modelId],ow=q.angle?sp.depth:sp.width,od=q.angle?sp.width:sp.depth;
     return q.levelId===String(floor)&&Math.abs(q.x-x)<(ow+w)/2+.55&&Math.abs(q.z-z)<(od+h)/2+.55;
    });
   });
   if(p)items.push({id:name+':'+index,modelId:id,room:name,floor,placement:{buildingId:house.id,levelId:String(floor),x:p[0],z:p[1],y:court.floorY[floor],angle:p[2]}});
  }
 }
 for(const [floor,rooms] of court.rooms.entries())for(const [name,...r] of rooms){
  if(name==='观景平台')continue;
  const kind=name.includes('衣帽间')?'closet':name==='公卫'?'wc':name.includes('卫')?'bath':name.includes('卧')?'bed':name.includes('厨房')?'kitchen':name==='餐厅'?'dining':name==='阅读厅'?'study':'living';
  addRoom(name,r,floor,kind);
 }
 addRoom('水中央茶室',court.tea,0,'tea');
 return items;
}
export function furnitureBounds(items){
 return items.map(o=>{const spec=o.moon?.enabled?moonSize(furnitureCatalog[o.modelId]):furnitureCatalog[o.modelId],p=o.placement;return {id:o.id,name:spec.name,modelId:o.modelId,room:o.room,floor:o.floor,x:p.x,z:p.z,y:p.y,width:p.angle?spec.depth:spec.width,depth:p.angle?spec.width:spec.depth,height:spec.height,angle:p.angle};});
}

// Flood each furnished floor with the actual contact/collision functions.
// Store parents so every reported route can also be replayed with doors shut.
export function auditFurnishedEstate(items=sampleEstateFurniture(),{step=.24,radius=.18,height=1.2}={}){
 const world=createEstateWorld({items}),starts=stairApproaches(),gate={x:0,z:court.site[3]-.55,feet:.035};
 const opts={radius,height,routeDoors:true},bounds=furnitureBounds(items),issues=[],routes=[],checks=[];
 const nx=Math.ceil((court.site[2]-court.site[0])/step)+1,nz=Math.ceil((court.site[3]-court.site[1])/step)+1,N=nx*nz;
 const at=k=>({x:court.site[0]+(k%nx)*step,z:court.site[1]+Math.floor(k/nx)*step});
 function flood(floor,seed){
  const heights=new Float32Array(N).fill(NaN),parent=new Int32Array(N).fill(-1),queue=new Int32Array(N);
  const permitted=y=>floor?Math.abs(y-court.floorY[1])<.021:y<=court.floorY[0]+.01;
  for(let k=0;k<N;k++){
   const {x,z}=at(k),surface=world.structureFloors(x,z).filter(s=>permitted(s.feet)).sort((a,b)=>b.feet-a.feet)[0];
   if(!surface)continue;
   const hit=walkingContact(world,x,z,surface.feet,opts);
   if(hit&&permitted(hit.feet))heights[k]=hit.feet;
  }
  let start=-1,min=.6;
  for(let k=0;k<N;k++){if(!Number.isFinite(heights[k]))continue;const p=at(k),d=Math.hypot(p.x-seed.x,p.z-seed.z);if(d<min){min=d;start=k;}}
  let head=0,tail=0;if(start>=0){parent[start]=start;queue[tail++]=start;}
  while(head<tail){
   const k=queue[head++],x=k%nx,z=Math.floor(k/nx),p=at(k);
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const i=x+dx,j=z+dz;if(i<0||i>=nx||j<0||j>=nz)continue;
    const v=j*nx+i;if(parent[v]>=0||!Number.isFinite(heights[v]))continue;
    const q=at(v);let y=heights[k],ok=true;
    for(const t of [1/3,2/3,1]){
     const h=walkingContact(world,p.x+(q.x-p.x)*t,p.z+(q.z-p.z)*t,y,opts);
     if(!h||!permitted(h.feet)){ok=false;break;}y=h.feet;
    }
    if(!ok)continue;
    parent[v]=k;queue[tail++]=v;
   }
  }
  function nearest(predicate,target){
   let best=-1,min=Infinity;
   for(let i=0;i<tail;i++){const k=queue[i],p=at(k);if(!predicate(p))continue;
    const d=Math.hypot(p.x-target[0],p.z-target[1]);if(d<min){best=k;min=d;}
   }return best;
  }
  function route(k){
   if(k<0)return null;const path=[];while(parent[k]!==k){path.push({...at(k),feet:heights[k]});k=parent[k];}path.push({...at(k),feet:heights[k]});return path.reverse();
  }
  return {nearest,route,count:tail};
 }
 const graph=[flood(0,gate),flood(1,starts.upper)];
 const rectCenter=r=>[(r[0]+r[2])/2,(r[1]+r[3])/2];
 function room(name,r,floor){
  const g=graph[floor],k=g.nearest(p=>contains(r,p.x,p.z,-.35),rectCenter(r)),route=g.route(k);
  checks.push({name,floor,ok:!!route});if(!route)issues.push(name+' inaccessible');
  else routes.push({name,floor,path:route});
 }
 for(const [floor,rooms] of court.rooms.entries())for(const [name,...r] of rooms)room(name,r,floor);
 room('水中央茶室',court.tea,0);room('西回廊',circulation.sidePaths[0],0);room('东回廊',circulation.sidePaths[1],0);
 // A usable standing position by each furniture item, not an intersection
 // with the item itself. Interaction animations remain a separate integration.
 for(const b of bounds){
  const roomRect=b.room==='水中央茶室'?court.tea:court.rooms[b.floor].find(r=>r[0]===b.room)?.slice(1);
  const k=graph[b.floor].nearest(p=>{
   if(!roomRect||!contains(roomRect,p.x,p.z,-radius))return false;
   const dx=Math.max(0,Math.abs(p.x-b.x)-b.width/2),dz=Math.max(0,Math.abs(p.z-b.z)-b.depth/2),d=Math.hypot(dx,dz);
   return d>=radius&&d<=.75;
  },[b.x,b.z]);
  if(k<0)issues.push(b.id+' no standing approach');
 }
 const lowerLink=graph[0].route(graph[0].nearest(p=>Math.hypot(p.x-starts.lower.x,p.z-starts.lower.z)<.35,[starts.lower.x,starts.lower.z]));
 if(!lowerLink)issues.push('gate to curved stair');
 else routes.push({name:'弧梯下口',floor:0,path:lowerLink});
 // Replay each route against physically closed leaves. The route executor
 // opens only doors close to the walking capsule, as an isolated integration.
 for(const r of routes){
  const replay=walkEstateRoute(createEstateWorld({items}),r.path[0],r.path.slice(1),{radius,height});
  if(!replay.ok&&r.path.length>1)issues.push(r.name+' door replay blocked');
 }
 const up=estateRoute(world,starts.lower,starts.upper,{step:.12,maxNodes:16000}),down=estateRoute(world,starts.upper,starts.lower,{step:.12,maxNodes:16000});
 const stairOK=!!up&&!!down&&walkEstateRoute(world,starts.lower,up).ok&&walkEstateRoute(world,starts.upper,down).ok;
 if(!stairOK)issues.push('curved stair traversal');
 // Join the lower flood route, stair flight, and upper flood routes, then
 // validate a complete entry-to-upstairs journey without teleporting.
 let fullRoute=null,fullReplay=null;
 const target=routes.find(r=>r.name==='主卧衣帽间'&&r.floor===1);
 if(lowerLink&&up&&target){
  const join1=estateRoute(world,lowerLink.at(-1),starts.lower,{step:.08,maxNodes:2000});
  const join2=estateRoute(world,starts.upper,target.path[0],{step:.08,maxNodes:2000});
  if(join1&&join2){
   fullRoute=[...lowerLink,...join1,...up,...join2,...target.path];
   fullReplay=walkEstateRoute(createEstateWorld({items}),fullRoute[0],fullRoute.slice(1),{radius,height});
  }
 }
 if(!fullReplay?.ok||Math.abs(fullReplay.at.feet-court.floorY[1])>.02)issues.push('entry to upper dressing room');
 return {issues,checks,routes,visited:graph.map(g=>g.count),furniture:bounds,stairOK,stairs:{up:up??[],down:down??[]},fullRoute:fullRoute??[],fullReplay};
}
