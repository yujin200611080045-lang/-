import {worldPoint} from './build-transform.mjs';
import {outdoorCost,commitOutdoor} from './outdoor-site.mjs?v=12';
export const isCanopyVilla=plan=>plan?.id==='official:modern-canopy-villa';
// Local metres: house envelope 0..16 by 0..14, garden -4..20 by -5..23.
export function villaCourtyardRows(building){
 if(!isCanopyVilla(building.plan))throw Error('此庭院仅适用于绿境原版图纸');
 const specs=[['stonewall',[[-4,23],[-4,-5],[20,-5],[20,23],[11,23]]],['stonewall',[[-4,23],[7,23]]],['flagstone',[[9,23],[9,17]]],['reflection-pool',[[1,16]]],['villa-seat',[[1,19]]],['villa-planter',[[4,20]]],['villa-planter',[[14,20]]],['villa-planter',[[18,3]]],['villa-planter',[[18,8]]],['villa-maple',[[-.5,20.5]]],['villa-maple',[[-.5,-3]]],['villa-pine',[[18,12]]]];
 return specs.map(([kind,points],i)=>({id:building.id+':yard:'+i,kind,points:points.map(([x,z])=>{const [a,b]=worldPoint(building,x,z);return {x:a,z:b}}),angle:building.angle??0,width:kind==='flagstone'?2:1.35,arch:.5,gates:[],open:[]}));
}
export function villaCourtyardCost(building){const cost={};for(const row of villaCourtyardRows(building))for(const [key,n] of Object.entries(outdoorCost(row)))cost[key]=(cost[key]??0)+n;return cost}
export function planVillaCourtyard(state,world,building){
 const rows=villaCourtyardRows(building);if(state.outdoor.objects.some(o=>rows.some(r=>r.id===o.id)))throw Error('庭院已建造，请在户外设施中调整');
 let next=state,events=[];
 for(const row of rows){const probe={...world,nearby:(...args)=>world.nearby(...args).filter(o=>!next.objects?.[o.id]?.removed)};try{const result=commitOutdoor(probe,next,row);next=result.state;events.push(...result.events)}catch(error){throw Error(row.kind+'：'+error.message)}}
 return {state:next,events};
}
