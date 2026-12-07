import {createPetAssets,createPetModel} from './pet-model.mjs?v=1';

// The world and the preview consume the same rig contract. A different loader can
// provide root, parts, animate(), setDistance() and dispose() for the same save row.
export function createPetResources(factory=createPetModel){
 const shared=createPetAssets();
 return {load:row=>factory(shared,row),dispose:()=>shared.dispose()};
}
