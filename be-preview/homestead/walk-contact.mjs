import {pondDistance} from './terrain.mjs?v=6';

export const eyeHeight=1.72;
const bodyHeight=1.65;
export function walkingSurface(world,x,z,previous){
 const tile=world.terrain.sample(x,z);
 const natural=tile.shore>.25&&tile.y>.14&&pondDistance(x,z)>-1.75;
 const surfaces=world.structureFloors?.(x,z)??[];
 if(natural)surfaces.push(tile.y);
 const accessible=Number.isFinite(previous)?surfaces.filter(y=>y<=previous+.205&&y>=previous-.245):surfaces;
 for(const feet of accessible.sort((a,b)=>b-a)){
  if(feet<=tile.y+.10&&world.blocksWalking(x,z))continue;
  if(world.blocksStructure?.(x,z,feet,feet+bodyHeight))continue;
  return feet;
 }
 return null;
}
