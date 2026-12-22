import {crops,animalProducts} from './farm-catalog.mjs?v=2';
import {species} from './animals-state.mjs?v=26';

/** Stock and prices can be supplied later by the island economy. */
export const outdoorOffers=Object.freeze([
 ...Object.keys(crops).map(id=>({id:'seed:'+id,kind:'resource',shop:'garden',price:null})),
 {id:'animalFeed',kind:'resource',shop:'ranch',price:null},
 ...Object.entries(species).map(([id,type])=>({id,kind:'animal',shop:type.pet?'pet':'ranch',price:null})),
 ...[...Object.keys(crops),...Object.keys(animalProducts)].map(id=>({id,kind:'product',shop:'produce',price:null})),
 ...['plank','stone','fiber','branch','brick'].map(id=>({id,kind:'material',shop:'material',price:null})),
]);
