// Original water-edge decorative community. No external downloads, no save writes.
import {hash,noise} from './terrain.mjs?v=11';
import {islandEcologyPolicy} from './island-ecology-policy.mjs';
export function watersidePlacements(terrain,seed){
 if(!terrain.experimental)return [];
 const horizontal=terrain.horizontal??1;
 const placements=[],step=2.15*islandEcologyPolicy(horizontal).shoreSpacing;
 const bound=horizontal===1?57:Math.ceil(57*horizontal/Math.sqrt(horizontal));
 for(let i=-bound;i<=bound;i++)for(let j=-bound;j<=bound;j++){
  const r=n=>hash(i,j,seed+1971+n),x=(i+.12+r(1)*.75)*step,z=(j+.12+r(2)*.75)*step,s=terrain.sample(x,z);
  if(s.shore<.7||s.slope>.88||s.wet>2.8)continue;
  const w=terrain.waterAt(x,z),h=terrain.hydrology(x,z),patch=noise(x*.19,z*.19,seed+327);
  if(!h||patch<.28)continue;
  let kind,y=s.y;
  if(w){
   if(w.depth<.43&&h.kind!=='river'&&r(3)<.72){kind=r(4)<.54?'reed':'cattail'}
   else if(w.depth<1.5&&h.kind!=='river'&&h.level<20&&patch>.52&&r(3)<.48){kind=r(4)<.74?'lily':'duckweed';y=w.level+.045}
   else if(w.depth<.8&&r(5)<.55){kind=r(4)<.45?'pebble':'watergrass'}
  }else if(s.wet<2.3&&s.moisture>.73&&r(3)<.66){kind=r(4)<.49?'sedge':r(4)<.82?'reed':'cattail'}
  if(kind)placements.push({kind,x,y,z,scale:.65+r(5)*.8,angle:r(6)*Math.PI*2,waterDepth:w?.depth??0});
 }
 return placements;
}
