// Hold the fallback texture plus only the active palettes. Latest selection wins.
export function createHairPaletteCache({white,names,load,release,assign}){
 const known=new Set(names),maps=new Map([['white',white]]);let closed=false,revision=0,tail=Promise.resolve();
 function select(entries){
  if(closed)return Promise.resolve(false);
  const id=++revision,desired=new Map([...entries].map(([key,name])=>[key,known.has(name)?name:'white']));
  const keep=new Set(['white',...desired.values()]);
  const work=tail.catch(()=>{}).then(async()=>{
   if(closed||id!==revision)return false;
   const added=[];let committed=false;
   try{
    for(const name of keep){if(maps.has(name))continue;
     const texture=await load(name,()=>closed||id!==revision);
     if(closed||id!==revision){release(texture);return false}
     maps.set(name,texture);added.push(name);
    }
    if(closed||id!==revision)return false;
    assign(new Map([...desired].map(([key,name])=>[key,maps.get(name)])));
    for(const [name,t] of maps)if(!keep.has(name)){maps.delete(name);release(t)}
    committed=true;return true;
   }finally{
    // Incomplete selections never leave an unused newly decoded palette resident.
    if(!committed)for(const name of added){const t=maps.get(name);if(t){maps.delete(name);release(t)}}
   }
  }).catch(e=>{if(closed||id!==revision)return false;throw e});
  tail=work;return work;
 }
 return {select,dispose(){if(closed)return;closed=true;revision++;for(const [name,t] of maps)if(name!=='white')release(t);maps.clear()},count:()=>maps.size};
}
