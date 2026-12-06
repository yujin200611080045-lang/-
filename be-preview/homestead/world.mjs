import {clamp,createTerrain,extent,hash,noise,smooth} from './terrain.mjs?v=3';

const cellSize=15;
export function createWorld(state){
 const {seed}=state;
 const terrain=createTerrain(seed);
 const objects=new Map(),chunks=new Map();
 const put=(kind,i,j,x,z,y,variant,scale,angle)=>{
  const id=kind+':'+i+':'+j;
  const placement={id,kind,x,y,z,variant,scale,angle};
  objects.set(id,placement);
  if(state.objects[id]?.removed===true)return;
  const cx=Math.floor(x/cellSize),cz=Math.floor(z/cellSize),key=cx+':'+cz;
  if(!chunks.has(key))chunks.set(key,{x:(cx+.5)*cellSize,z:(cz+.5)*cellSize,objects:[]});
  chunks.get(key).objects.push(placement);
 };
 const grove=(x,z)=>(
  noise(x*.051,z*.051,seed+3)*.66+noise(x*.15,z*.15,seed+19)*.34+
  .24*Math.exp(-((x+29)**2+(z+18)**2)/800)+.17*Math.exp(-((x-26)**2+(z+19)**2)/520)-
  .15*smooth(10,45,z)
 );
 // Plot size fixes IDs independently of quality, visibility, and save edits.
 function scatter(kind,spacing,salt,visit){
  const size=Math.ceil((extent-8)/spacing);
  for(let i=-size;i<=size;i++)for(let j=-size;j<=size;j++){
   const random=offset=>hash(i,j,seed+salt+offset);
   const x=(i+.13+.74*random(0))*spacing,z=(j+.13+.74*random(1))*spacing;
   const tile=terrain.sample(x,z);
   if(tile.shore<-2)continue;
   const density=grove(x,z);
   const placement=visit(tile,density,random,x,z);
   if(placement)put(kind,i,j,x,z,tile.y,placement[0],placement[1],random(13)*Math.PI*2);
  }
 }
 scatter('tree',4.8,200,(s,d,r,x,z)=>{
  if(s.shore<7||s.wet<2||r(2)>.58+.42*smooth(.18,.72,d))return;
  const kind=s.wet<5&&r(7)<.65?3:Math.floor(r(7)*3);
  return [kind,.72+r(3)*.72];
 });
 const treeBins=new Map();
 for(const chunk of chunks.values()){
  const key=Math.round(chunk.x/cellSize-.5)+':'+Math.round(chunk.z/cellSize-.5);
  treeBins.set(key,chunk.objects.slice());
 }
 function shade(x,z){
  const i=Math.floor(x/cellSize),j=Math.floor(z/cellSize);
  let result=0;
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   for(const tree of treeBins.get(a+':'+b)??[]){
    const reach=tree.scale*3.9;
    const d=((tree.x+.6-x)**2+(tree.z+.8-z)**2)/(reach*reach);
    result=Math.max(result,1-clamp(d));
   }
  }
  return result;
 }
 scatter('grass',.58,300,(s,d,r,x,z)=>{
  if(s.shore<4.9||s.wet<.33||r(2)<.08+.25*shade(x,z))return;
  return [Math.floor(r(5)*6),.62+r(6)*.91];
 });
 scatter('fern',2.2,400,(s,d,r,x,z)=>{
  if(s.shore<7||s.wet<.35||r(2)>.09+.39*shade(x,z)+.12*(s.wet<2.8))return;
  return [Math.floor(r(4)*3),.68+r(5)*.86];
 });
 scatter('shrub',3.6,500,(s,d,r,x,z)=>{
  if(s.shore<5.5||s.wet<.75||r(2)>.15+.49*shade(x,z))return;
  return [Math.floor(r(4)*4),.58+r(5)*.98];
 });
 scatter('flower',1.23,600,(s,d,r,x,z)=>{
  const patch=noise(x*.195,z*.195,seed+115);
  if(s.shore<6||s.wet<.55||shade(x,z)>.55||patch<.59||r(2)>.86)return;
  return [Math.floor(noise(x*.10,z*.10,seed+116)*4),.58+r(5)*.72];
 });
 scatter('stone',3.45,700,(s,d,r)=>{
  if(s.shore<-2||s.wet<-.45||r(2)>(s.shore<6?.48:.16))return;
  return [Math.floor(r(3)*4),.55+r(5)*(s.shore<6?2.3:1.38)];
 });
 scatter('moss',2.65,800,(s,d,r,x,z)=>{
  if(s.shore<5||s.wet<-.08||r(2)>.08+.45*shade(x,z))return;
  return [Math.floor(r(3)*3),.45+r(5)*.74];
 });
 scatter('log',6.4,900,(s,d,r,x,z)=>{
  if(s.shore<8||s.wet<2.6||r(2)>.045+.15*shade(x,z))return;
  return [Math.floor(r(3)*2),.70+r(5)*.78];
 });
 scatter('mushroom',1.75,1000,(s,d,r,x,z)=>{
  if(s.shore<8||s.wet<.4||shade(x,z)<.42||noise(x*.29,z*.29,seed+604)<.64||r(2)>.55)return;
  return [Math.floor(r(3)*3),.55+r(5)*.78];
 });
 function blocksWalking(x,z){
  const i=Math.floor(x/cellSize),j=Math.floor(z/cellSize);
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   for(const tree of treeBins.get(a+':'+b)??[]){
    if((x-tree.x)**2+(z-tree.z)**2<(.38*tree.scale+.30)**2)return true;
   }
  }
  return false;
 }
 function obstructsView(x,z){
  const i=Math.floor(x/cellSize),j=Math.floor(z/cellSize);
  const footprints={tree:1,shrub:1.05,stone:.92,log:1.15};
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   for(const object of chunks.get(a+':'+b)?.objects??[]){
    const radius=footprints[object.kind];
    if(radius&&(x-object.x)**2+(z-object.z)**2<(object.scale*radius+.37)**2)return true;
   }
  }
  return false;
 }
 return {seed,terrain,objects,chunks,shade,blocksWalking,obstructsView};
}
