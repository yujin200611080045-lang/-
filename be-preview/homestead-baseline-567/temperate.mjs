// A single configuration, independent of terrain mesh and save format.
// All influences are continuous; no artificial region boundaries.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
export const temperateConfig=Object.freeze({
 id:'humid-temperate',species:{trees:['oak','maple','pine','willow','birch','beech'],herbs:['fern','moss','clover','daisy','lily-valley','wild-strawberry'],shrubs:['wild-rose','blueberry','blackberry'],fungi:['bolete','chanterelle','woodcap'],aquatic:['lily','reed','cattail','duckweed','watergrass']},
 seasons:{spring:{leaves:1,flowers:1},summer:{leaves:1,flowers:1},autumn:{leaves:.78,flowers:.45},winter:{leaves:.08,flowers:.08}},
});
export function habitatWeights(s,shade=0){
 const high=smooth(15,32,s.y),steep=smooth(.5,1.5,s.normalSlope??s.slope),wet=clamp(s.moisture??.45),bank=1-smooth(1,8,Math.abs(s.wet)),coast=1-smooth(2,10,s.shore);
 const water=s.waterLevel!=null;
 return {
  deciduous:water?0:(1-high*.75)*(1-steep*.8)*(1-coast*.7)*(.65+.35*wet),
  mixed:water?0:high*(1-steep*.75)*(1-coast*.65),
  understory:water?0:clamp(shade*.7+wet*.25)*(1-steep*.5),
  mountain:water?0:high*(.65+.35*steep),
  wetland:water?clamp(1-(s.waterLevel-s.y)/1.8):wet*bank*(1-steep),
  river:bank*(1-coast*.65),
  coast,
 };
}
export function treeSpecies(variant){return temperateConfig.species.trees[variant]??'oak'}
export function speciesFor(o,random=0){
 if(o.kind==='tree')return treeSpecies(o.variant);
 if(o.kind==='fern')return 'fern';
 if(o.kind==='moss')return 'moss';
 if(o.kind==='shrub')return random<.21?'blueberry':random<.38?'blackberry':random<.54?'wild-rose':'shrub';
 if(o.kind==='flower')return random<.20?'wild-strawberry':random<.4?'clover':random<.57?'lily-valley':'daisy';
 if(o.kind==='mushroom')return temperateConfig.species.fungi[o.variant%3];
 return o.kind;
}
export function fruitSeason(species,season){
 return ({'wild-strawberry':['spring','summer'],blueberry:['summer'],blackberry:['summer','autumn'],oak:['autumn'],beech:['autumn'],pine:['autumn','winter']})[species]?.includes(season)??false;
}
export function wildYield(o,season,stage){
 if(!o?.species)return {};
 const result={};
 if(o.species==='wild-strawberry'&&fruitSeason(o.species,season)){result.strawberry=2;result['seed:strawberry']=1}
 if(['blueberry','blackberry'].includes(o.species)&&fruitSeason(o.species,season)){result[o.species]=2;result['seed:'+o.species]=1}
 if(o.species==='pine'&&fruitSeason(o.species,season))result.pinecone=1;
 return result;
}
