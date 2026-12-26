// Bridge the independent estate to the same walkingContact / characterPath
// contract used by the homestead. This is an isolated world, not a saved house.
import {court,circulation,contains,stairPoint,stairSurfaceAt,doorSchedule,doorMotion} from './tingyu-watercourt-plan.mjs?v=8';
import {characterPath} from './character-path.mjs';
import {walkingContact} from './walk-contact.mjs?v=5';
import {furnitureCatalog} from './furniture-catalog.mjs?v=8';
import {furnitureCollider} from './furniture-state.mjs';

const house={id:'tingyu-preview',x:0,z:0,y:0,angle:0};
const teaDoor={id:'tea:0',group:'tea',floor:0,style:'public',x1:court.bridge[0],x2:court.bridge[2],z1:court.tea[1],z2:court.tea[1],width:court.bridge[2]-court.bridge[0]};
export const estateDoors=()=>[...doorSchedule(),teaDoor];
const dist=(x,z,w)=>{
 const [a,b,c,d]=w,dx=c-a,dz=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(x-a-t*dx,z-b-t*dz);
};
const slabs=[court.floors[0],court.floors[1]];
const outdoor=[court.porch,circulation.apron,court.bridge,court.tea];
const paths=[...circulation.sidePaths,circulation.frontPath,circulation.entryPath];
const [a,b,c,d]=court.tea;
const teaWalls=[[a,b,c,b,'glass',[[teaDoor.x1-a,teaDoor.x2-a]]],[a,b,a,d,'glass'],[c,b,c,d,'glass'],[a,d,c,d,'glass']];
function solidSegments(w){
 const [x,z,X,Z,,opens=[]]=w,L=Math.hypot(X-x,Z-z),out=[];
 const at=t=>[x+(X-x)*t/L,z+(Z-z)*t/L];
 let last=0;
 for(const [lo,hi] of opens){if(lo>last)out.push([...at(last),...at(lo)]);last=hi;}
 if(last<L)out.push([...at(last),...at(L)]);
 return out;
}
const walls=court.partitions.map((w,i)=>[...w,...court.facades[i],...(i?[]:teaWalls)].flatMap(solidSegments));
export function leafSegments(door,open){
 const m=doorMotion(door),ux=(door.x2-door.x1)/door.width,uz=(door.z2-door.z1)/door.width;
 const point=(x,z)=>[door.x1+ux*x-uz*z,door.z1+uz*x+ux*z];
 return m.leaves.map((p,i)=>{
  const x=open?p.x:i*m.span,z=open?p.z:0,angle=open?p.rotation:0,len=m.span-.025;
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
  if(tread!==null)out.push({feet:tread,mode:'stairs'});
  return out;
 }
 function blocks(x,z,feet,head,options={}){
  const radius=options.radius??.18;
  if(furniture(x,z,feet,head,radius))return true;
  if(feet<y1-.22&&head>y1-.21&&has(slabs[1],x,z))return true;
  const floor=feet>=y1-.20?1:0;
  // Low floor supports, full-height walls, upper glass guardrails.
  for(let i=0;i<2;i++){
   if(head<=court.floorY[i]||feet>=court.floorY[i]+court.heights[i]-.005)continue;
   if(walls[i].some(w=>dist(x,z,w)<radius+.08))return true;
  }
  if(floor&&circulation.rails.some(w=>dist(x,z,w)<radius+.04))return true;
  for(const {door,closed,open:openedLeaves} of leaves){
   const base=court.floorY[door.floor];
   if(head<=base||feet>=base+(door.style==='public'?court.heights[door.floor]-.19:2.63))continue;
   if((options.routeDoors||open.has(door.id)?openedLeaves:closed).some(w=>dist(x,z,w)<radius+.045))return true;
  }
  // Stair-side barriers are only active while standing on the flight.
  if(feet>y0+.21&&feet<y1-.21){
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
  doorsNear(x,z,feet,radius=.65){return doors.filter(d=>Math.abs(court.floorY[d.floor]-feet)<.3&&dist(x,z,[d.x1,d.z1,d.x2,d.z2])<radius).map(d=>d.id);}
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
 const schemes={bed:['double-bed','nightstand','nightstand','desk','desk-chair','sofa'],bath:['bathtub','washbasin','toilet'],closet:['wardrobe','wardrobe','vanity'],kitchen:['kitchen-cabinet','stove','sink','retro-fridge'],dining:['dining-table','dining-chair','dining-chair'],study:['bookcase','desk','desk-chair','sofa'],living:['sofa','sofa','coffee-table','armchair'],tea:['sofa','coffee-table']};
 const fits=(r,x,z,w,h)=>x-w/2>=r[0]+.16&&x+w/2<=r[2]-.16&&z-h/2>=r[1]+.16&&z+h/2<=r[3]-.16;
 function addRoom(name,r,floor,kind){
  for(const [index,id] of schemes[kind].entries()){
   const spec=furnitureCatalog[id];if(!spec)throw Error('missing furniture '+id);
   const W=spec.width,D=spec.depth,angle=0;
   const candidates=[];
   for(const v of [.20,.80,.35,.65,.5])for(const u of [.22,.78,.35,.65,.5])candidates.push([r[0]+(r[2]-r[0])*u,r[1]+(r[3]-r[1])*v]);
   const p=candidates.find(([x,z])=>{
    if(!fits(r,x,z,W,D))return false;
    // An intentionally conservative radial buffer reserves door leaves and approaches.
    if(doors.some(d=>d.floor===floor&&dist(x,z,[d.x1,d.z1,d.x2,d.z2])<Math.hypot(W,D)/2+(d.style==='private'?d.width:.7)))return false;
    if(name==='休闲厅'&&Math.hypot(x-court.stair.cx,z-court.stair.cz)<court.stair.outer+Math.hypot(W,D)/2+.85)return false;
    return !items.some(o=>o.placement.levelId===String(floor)&&Math.abs(o.placement.x-x)<(furnitureCatalog[o.modelId].width+W)/2+.65&&Math.abs(o.placement.z-z)<(furnitureCatalog[o.modelId].depth+D)/2+.65);
   });
   if(p)items.push({id:name+':'+index,modelId:id,room:name,floor,placement:{buildingId:house.id,levelId:String(floor),x:p[0],z:p[1],y:court.floorY[floor],angle}});
  }
 }
 for(const [floor,rooms] of court.rooms.entries())for(const [name,...r] of rooms){
  if(name==='观景平台')continue;
  const kind=name.includes('衣帽间')?'closet':name.includes('卫')?'bath':name.includes('卧')?'bed':name.includes('厨房')?'kitchen':name==='餐厅'?'dining':name==='阅读厅'?'study':'living';
  addRoom(name,r,floor,kind);
 }
 addRoom('水中央茶室',court.tea,0,'tea');
 return items;
}
export function furnitureBounds(items){
 return items.map(o=>{const spec=furnitureCatalog[o.modelId],p=o.placement;return {id:o.id,name:spec.name,room:o.room,floor:o.floor,x:p.x,z:p.z,y:p.y,width:spec.width,depth:spec.depth,height:spec.height};});
}
