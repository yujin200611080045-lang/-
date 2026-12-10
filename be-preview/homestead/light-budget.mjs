// A fixed pool of real lights shared by indoor and outdoor fixtures.
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function lampSettings(value={}){
 value=value??{};
 return {brightness:Number.isFinite(value.brightness)?clamp(value.brightness,0,2):1,kelvin:Number.isFinite(value.kelvin)?clamp(value.kelvin,2200,6500):3000,...(/^#[0-9a-f]{6}$/i.test(value.color??'')?{color:value.color}:{})};
}
export function lampColor(value={}){
 const {kelvin,color}=lampSettings(value);if(color)return color;
 const t=(kelvin-2200)/4300, rgb=[255,Math.round(164+91*t),Math.round(91+164*t)];
 return '#'+rgb.map(n=>n.toString(16).padStart(2,'0')).join('');
}
export function fixtureLight(spec,settings={}){
 const {brightness}=lampSettings(settings),ceiling=spec.placement==='ceiling',wall=spec.placement==='wall';
 return {strength:(ceiling?65:wall?32:25)*brightness,range:ceiling?9:wall?6:7,color:lampColor(settings)};
}
export const duskIntensity=daylight=>clamp((.28-daylight)/.20,0,1);
export function rankLights(candidates,position,limit=3){
 return candidates.filter(l=>l.strength>0&&Math.hypot(l.x-position.x,l.z-position.z)<l.range+5)
 .map(l=>({...l,score:Math.hypot(l.x-position.x,l.z-position.z,Math.max(0,Math.abs(l.y-(position.feet??l.y))-1))+(l.priority??0)}))
 .sort((a,b)=>a.score-b.score||String(a.id).localeCompare(String(b.id))).slice(0,limit);
}

// Connected rooms ignore doors and walls, so a lamp cannot light the next
// closed room's window merely because its Euclidean distance is small.
export function roomComponents(cells,edges){
 const rooms=new Map(),keys=Object.keys(cells);let index=0;
 for(const key of keys){
  if(rooms.has(key))continue;const queue=[key];rooms.set(key,index);
  for(let i=0;i<queue.length;i++){
   const [x,z]=queue[i].split(',').map(Number);
   for(const [nx,nz,edge] of [[x+1,z,'v:'+(x+1)+','+z],[x-1,z,'v:'+x+','+z],[x,z+1,'h:'+x+','+(z+1)],[x,z-1,'h:'+x+','+z]]){
    const next=nx+','+nz;if(!Object.hasOwn(cells,next)||rooms.has(next)||edges.has(edge))continue;
    rooms.set(next,index);queue.push(next);
   }
  }index++;
 }
 return rooms;
}
