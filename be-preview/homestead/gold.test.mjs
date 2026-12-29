import test from 'node:test';
import assert from 'node:assert/strict';
import {offers,trade,wallet,redeem} from './gold.mjs';
import {items,readInventory} from './harvest.mjs?v=13';
import {crops} from './farm-catalog.mjs?v=2';
import {species,giveAnimal} from './animals-state.mjs?v=35';
import {furnitureCatalog} from './furniture-catalog.mjs?v=8';
import {craftFurniture,readFurniture} from './furniture-state.mjs?v=40';
const goods=offers({items,crops,species,furnitureCatalog});
const order=(home,key,n=1,gold=50)=>trade(home,gold,goods,key,n,(s,id,q)=>craftFurniture(s,id,q,true));
const fresh=()=>({island:{inventory:{log:4},outdoor:{animals:[],regions:{p:'pasture'}}}});
test('wallet is shared across maps and daily claims never pay twice',()=>{
 const h=fresh(),sale=order(h,'sell:log',3);
 assert.equal(h.island.inventory.log,4);
 assert.equal(sale.gold.balance,59);
 const swapped={...sale,island:fresh().island};
 assert.equal(wallet(swapped,50).balance,59);
 assert.equal(wallet(swapped,55).balance,64);
 assert.equal(wallet(swapped,0).balance,59);
 assert.equal(wallet(fresh(),0).balance,0);
 assert.throws(()=>order(sale,'sell:log',2));
 assert.throws(()=>order(sale,'stock:log'));
 assert.throws(()=>order(sale,'animal:cow'));
 for(const n of [0,1.5,-1,NaN,100])assert.throws(()=>order(sale,'stock:plank',n));
});
test('orders survive native inventory and warehouse normalization',()=>{
 for(const p of goods){
  if(p.kind==='sell'||p.kit)continue;
  const s=order(fresh(),p.key,1,10000).island;
  if(p.kind==='stock')assert.equal(readInventory(s.inventory)[p.id],1);
  if(p.kind==='furniture')assert.equal(readFurniture(s.furniture).items[0].modelId,p.id);
 }
 const h=order(fresh(),'part:glass');
 assert.throws(()=>order(h,'assemble:table-lamp'));
 const ready=order(h,'part:metal'),done=order(ready,'assemble:table-lamp');
 assert.deepEqual(done.island.workshop,{});
 assert.equal(done.gold.balance,35);
 assert.equal(done.island.furniture.items[0].placement,null);
 assert.throws(()=>order(done,'assemble:table-lamp'));
});
test('failed placement keeps reservation and a successful placement consumes it once',()=>{
 const h=order(fresh(),'animal:chicken');
 const place=pen=>giveAnimal(redeem(h.island,'chicken'),'chicken',pen,{x:0,y:1,z:0});
 assert.throws(()=>place(null));
 assert.equal(h.island.reservedAnimals.chicken,1);
 const s=place({id:'p',capacity:1});
 assert.equal(s.outdoor.animals.length,1);
 assert.throws(()=>redeem(s,'chicken'));
});
test('every assembly consumes its listed inputs and costs less than buying finished',()=>{
 for(const p of goods.filter(x=>x.kit)){
  let h=fresh();
  for(const [id,n] of Object.entries(p.kit)){
   const line=goods.find(x=>x.id===id&&['stock','part'].includes(x.kind));
   h=order(h,line.key,n,500);
  }
  assert.ok(500-h.gold.balance<goods.find(x=>x.key==='furniture:'+p.id).price);
  const result=order(h,p.key,1,500);
  assert.deepEqual(result.island.inventory,{log:4});
  assert.deepEqual(result.island.workshop,{});
  assert.equal(readFurniture(result.island.furniture).items[0].modelId,p.id);
 }
});
