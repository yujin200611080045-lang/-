const ultimate='ultimate',farm='farm';
const quadrupedClips={idle:['Idle'],walk:['Walk'],run:['Gallop'],rest:['Idle_2'],eat:['Eating'],
 drink:['Idle_Headlow','Idle_2_HeadLow']};
const farmClips={idle:['Idle'],walk:['Walk'],run:['Run'],amble:['WalkSlow'],greet:['Jump']};
const model=(source,height,walk,run,clips,rotation=0,amble=walk)=>({source,height,speed:{walk,run,amble},clips,rotation});
export const animalModels={
 shiba:model(ultimate,.48,.45,1.26,quadrupedClips),
 husky:model(ultimate,.57,.52,1.45,quadrupedClips),
 corgi:model('gobkit',.41,.66,0,{idle:['Idle'],walk:['Walk']}),
 pug:model(farm,.39,.24,.91,farmClips,0,.18),
 cow:model(ultimate,1.23,.66,2.97,quadrupedClips),
 horse:model(ultimate,1.60,.81,3.66,quadrupedClips),
 whiteHorse:model(ultimate,1.60,.81,3.64,quadrupedClips),
 sheep:model(farm,.78,.72,3.23,farmClips,0,.54),
 pig:model(farm,.66,.58,2.14,farmClips,0,.43),
 alpaca:model(ultimate,1.29,.48,2.82,quadrupedClips),
 deer:model(ultimate,1.22,.69,3.69,quadrupedClips),
 fox:model(ultimate,.50,.54,1.67,quadrupedClips),
 donkey:model(ultimate,1.26,.77,4.10,quadrupedClips),
 cat:model('cat',.41,.22,0,{idle:['Idle'],walk:['Walking']},-Math.PI/2),
 chicken:model('chicken',.38,.39,0,{idle:['Idle','Stand'],walk:['Walk','Walking'],eat:['Peck','Eat']}),
 duck:model('duck',.37,.38,0,{idle:['Idle','Stand'],walk:['Waddle','Walk'],eat:['Peck'],swim:['Swim']}),
};

export const dogModelIds=['shiba','husky','pug','corgi'];
export function modelKey(row){
 if(row.kind==='dog')return dogModelIds.includes(row.appearance?.breed)?row.appearance.breed:'shiba';
 return Object.hasOwn(animalModels,row.kind)?row.kind:null;
}

export const clipName=name=>name.split('|').at(-1).toLowerCase().replace(/[^a-z0-9]/g,'');
export function mapAnimalClips(animations,config){
 const byName=new Map(animations.map(clip=>[clipName(clip.name),clip]));
 return Object.fromEntries(Object.entries(config.clips).flatMap(([state,aliases])=>{
  const clip=aliases.map(name=>byName.get(clipName(name))).find(Boolean);
  return clip?[[state,clip]]:[];
 }));
}
