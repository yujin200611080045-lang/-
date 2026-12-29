// Two independently restorable islands. Never reinterpret legacy world IDs,
// buildings, pens or positions against the new height map.
import {readIsland,defaultSeed} from './state.mjs?v=46';
import {createWorld} from './world.mjs?v=17';
import {walkingContact} from './walk-contact.mjs?v=5';
import {species} from './animals-state.mjs?v=36';
import {readOutdoor} from './outdoor-site.mjs?v=12';
import {originalMap,legacyMap,expandedMap,islandMaps} from './island-map-ids.mjs';
export {originalMap,legacyMap,expandedMap};
const clone=value=>JSON.parse(JSON.stringify(value));
const mapOf=s=>islandMaps.includes(s?.map)?s.map:legacyMap;
const fresh=(home,quality)=>{
 const s=readIsland(home,quality);
 const next={...s,seed:defaultSeed,map:originalMap,terrainEdits:[],objects:{},buildings:[],estates:[],outdoor:readOutdoor(),
  furniture:{...s.furniture,items:s.furniture.items.map(item=>({...item,placement:null,interaction:{...item.interaction,on:false}}))}};
 const pets=s.outdoor.animals.filter(a=>species[a.kind]?.pet);
 if(pets.length){
  const world=createWorld(next),lake=world.terrain.lakes.find(l=>l.id==='main-lake');
  for(const pet of pets){
   for(let i=0;i<240;i++){
    const a=i*2.399,r=3+Math.sqrt(i)*.55,x=lake.x+Math.cos(a)*(lake.rx+r),z=lake.z+Math.sin(a)*(lake.rz+r);
    const contact=walkingContact(world,x,z);
    if(!contact||world.terrain.sample(x,z).waterLevel!==null||next.outdoor.animals.some(a=>Math.hypot(x-a.x,z-a.z)<.8))continue;
    next.outdoor.animals.push({...pet,x,z,y:contact.feet,originX:x,originZ:z,pen:null});break;
   }
  }
 }
 return next;
};
export function prepareIslandHome(home,quality='medium'){
 const h=home??{},old=h.island;
 if(old?.version!==1)return {home:{...h,island:fresh(h,quality)},needsSave:false,migrated:false};
 if(islandMaps.includes(old.map))return {home:h,needsSave:false,migrated:false};
 // Copy the original payload verbatim, including unrecognized future fields.
 // Transfer portable supplies and blueprints, not coordinate-dependent records.
 const backup=clone(old);
 return {home:{...h,island:fresh(h,quality),islandArchive:{...h.islandArchive,[legacyMap]:backup}},needsSave:true,migrated:true};
}
// Select the large island once. Later explicit map switches remain authoritative.
export function primaryIslandHome(home,quality='medium'){
 const prepared=prepareIslandHome(home,quality);
 let h=prepared.home;
 if(!h.largeIslandSelected){
  if(h.island.map!==expandedMap)h=enterExpandedIsland(h);
  h={...h,largeIslandSelected:true};
 }
 if(h.island.workshop){
  const inventory={...h.island.inventory};
  for(const id of ['cloth','metal','china','glass','motor']){
   const n=h.island.workshop[id];if(Number.isSafeInteger(n)&&n>0)inventory[id]=(inventory[id]??0)+n;
  }
  const {workshop,...rest}=h.island;
  h={...h,island:{...rest,inventory}};
 }
 return {...prepared,home:h,needsSave:prepared.needsSave||h!==prepared.home};
}
export function swapIsland(home,target){
 if(!islandMaps.includes(target)||!home?.island||mapOf(home.island)===target)throw Error('无效的岛屿切换');
 const archived=home.islandArchive?.[target];
 if(!archived||archived.version!==1)throw Error('没有可恢复的岛屿备份');
 const current=mapOf(home.island),archive={...home.islandArchive,[current]:clone(home.island)};
 delete archive[target];
 return {...home,island:{...clone(archived),map:target},islandArchive:archive};
}

export function enterExpandedIsland(home){
 if(!home?.island||home.island.map===expandedMap)throw Error('无效的扩展岛入口');
 if(home.islandArchive?.[expandedMap])return swapIsland(home,expandedMap);
 const source=home.island,fresh=readIsland(null,source.quality);
 const island={...fresh,seed:source.seed||defaultSeed,map:expandedMap,terrainEdits:[],powerSaving:source.powerSaving??fresh.powerSaving,walk:clone(source.walk??fresh.walk),ambience:clone(source.ambience??fresh.ambience),characterLook:source.characterLook?clone(source.characterLook):undefined,characterIdentity:source.characterIdentity,characterEnabled:true,orientationPreference:source.orientationPreference};
 return {...home,island:clone(island),islandArchive:{...home.islandArchive,[mapOf(source)]:clone(source)}};
}
