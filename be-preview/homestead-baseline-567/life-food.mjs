import {spendMaterials} from './harvest.mjs?v=12';
export function prepareMeal(state){
 const crops=['potato','carrot','tomato','pumpkin','wheat','egg','duckEgg'];
 const ingredient=crops.find(id=>(state.inventory[id]??0)>0);
 if(!ingredient)throw Error('没有可用食材，请先采收农作物或鸡蛋');
 const inventory=spendMaterials(state.inventory,{[ingredient]:1});inventory.homeMeal=(inventory.homeMeal??0)+1;
 return {...state,inventory};
}
export function eatMeal(state){return {...state,inventory:spendMaterials(state.inventory,{homeMeal:1})}}
