// Only coordinate deltas, never a replacement animal or full phone snapshot.
// A journal entry is tied to the last durable animal position and identity.
export function animalPositionDeltas(saved,current){
 const base=new Map(saved.map(a=>[a.id,a])),rows=Object.create(null);
 for(const a of current){const b=base.get(a.id);if(!b||a.kind!==b.kind||![a.x,a.z,a.y,b.x,b.z].every(Number.isFinite))continue;
  rows[a.id]={kind:a.kind,from:{x:b.x,z:b.z},to:{x:a.x,z:a.z,y:a.y}};
 }
 return rows;
}
export function replayAnimalPositions(animals,rows){
 if(!rows||typeof rows!=='object')return animals;
 return animals.map(a=>{const c=Object.hasOwn(rows,a.id)?rows[a.id]:null;
  if(!c||c.kind!==undefined&&c.kind!==a.kind||a.x!==c.from?.x||a.z!==c.from?.z||![c.to?.x,c.to?.z,c.to?.y].every(Number.isFinite))return a;
  return {...a,x:c.to.x,z:c.to.z,y:c.to.y};
 });
}
export function writeAnimalPositions(store,key,saved,current){
 store.setItem(key,JSON.stringify(animalPositionDeltas(saved,current)));return true;
}
