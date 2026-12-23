import {pondDistance} from './terrain.mjs?v=6';

const bodyHeight=1.65;
export function walkingContact(world,x,z,previous,options){
 const tile=world.terrain.sample(x,z);
 // Shallow, gentle streams may be waded on the isolated experimental ground;
 // lakes, waterfalls and the original player's island keep their existing rules.
 const shallow=world.terrain.experimental&&tile.waterLevel!==null&&tile.waterLevel-tile.y<=.24&&tile.slope<.50&&world.terrain.hydrology(x,z)?.kind==='river';
 const excavation=world.excavationAt?.(x,z);
 const ground=world.gradedElevation?.(x,z,tile.y)??tile.y;
 const natural=!excavation&&tile.shore>.25&&tile.y>.14&&(world.terrain.experimental?(tile.waterLevel===null||shallow)&&tile.slope<1.05:pondDistance(x,z)>-1.75);
 const surfaces=world.structureFloors?.(x,z)??[];
 const contacts=surfaces.map(surface=>typeof surface==='number'?{feet:surface,mode:'inside'}:surface);
 if(natural)contacts.push({feet:ground,mode:'outside'});
 const accessible=Number.isFinite(previous)?contacts.filter(({feet})=>feet<=previous+.205&&feet>=previous-.245):contacts;
 for(const contact of accessible.sort((a,b)=>b.feet-a.feet||Number(b.mode==='stairs')-Number(a.mode==='stairs'))){
  const {feet}=contact;
  if(excavation&&feet<excavation.bottom-.015)continue;
  if(!excavation&&feet<=ground+.10&&world.blocksWalking(x,z))continue;
  if(world.blocksStructure?.(x,z,feet,feet+(options?.height??bodyHeight),options))continue;
  return contact;
 }
 return null;
}
export function walkingSurface(world,x,z,previous){
 return walkingContact(world,x,z,previous)?.feet??null;
}
