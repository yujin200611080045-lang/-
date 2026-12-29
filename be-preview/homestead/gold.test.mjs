import test from 'node:test';
import assert from 'node:assert/strict';
import {offers,trade,wallet,redeem} from './gold.mjs';
import {items,readInventory} from './harvest.mjs?v=14';
import {crops} from './farm-catalog.mjs?v=2';
import {species,giveAnimal} from './animals-state.mjs?v=36';
import {furnitureCatalog} from './furniture-catalog.mjs?v=9';
import {craftFurniture,readFurniture} from './furniture-state.mjs?v=42';
const goods=offers({items,crops,species,furnitureCatalog});
const order=(home,key,n=1,gold=50)=>trade(home,gold,goods,key,n,(s,id,q)=>craftFurniture(s,id,q,true));
const fresh=()=>({island:{inventory:{log:8},outdoor:{animals:[],regions:{p:'pasture'}}}});
test('wallet is shared across maps and daily claims never pay twice',()=>{
 const h=fresh(),sale=order(h,'sell:log',3);
 assert.equal(h.island.inventory.log,8);
 assert.equal(sale.gold.balance,53);
 const swapped={...sale,island:fresh().island};
 assert.equal(wallet(swapped,50).balance,53);
 assert.equal(wallet(swapped,55).balance,58);
 assert.equal(wallet(swapped,0).balance,53);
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
 assert.deepEqual(done.island.inventory,{log:8});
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
  assert.deepEqual(result.island.inventory,{log:8});
  assert.deepEqual(result.island.workshop,undefined);
  assert.equal(readFurniture(result.island.furniture).items[0].modelId,p.id);
 }
});

import {beginStudy,settle,islandBadges,magnets} from './island-rewards.mjs';
import {primaryIslandHome,swapIsland,originalMap,expandedMap} from './island-migration.mjs';
import {buildMagnet} from './magnet-shelf.mjs';
import * as THREE from '../park-vendor/three.module.js';
test('large island defaults, preserves previous inventories and converts legacy workshop once',()=>{
 const old={version:1,map:originalMap,inventory:{log:5},seed:2751832};
 const h=primaryIslandHome({island:old,gold:{balance:55}}).home;
 assert.equal(h.island.map,expandedMap);
 assert.deepEqual(h.islandArchive[originalMap],old);
 const back=primaryIslandHome(swapIsland(h,originalMap)).home;
 assert.equal(back.island.inventory.log,5);
 assert.equal(back.gold.balance,55);
 const converted=primaryIslandHome({...h,island:{...h.island,workshop:{metal:3}}}).home;
 assert.equal(primaryIslandHome(converted).home.island.inventory.metal,3);
});
test('study rewards survive reload, reject early completion, and never pay twice',()=>{
 const t=new Date(2026,8,6,10).getTime();
 let g=beginStudy({balance:3},60,t);
 assert.throws(()=>settle(g,'study',t,t+1000));
 g=settle(JSON.parse(JSON.stringify(g)),'study',t,t+3600000);
 assert.equal(g.balance,78);
 assert.throws(()=>settle(g,'study',t,t+3600000));
 g=settle(beginStudy(g,60,t+3600000),'study',t+3600000,t+7200000);
 assert.equal(g.balance,153);
 g=settle(beginStudy(g,25,t+7200000),'study',t+7200000,t+9000000);
 assert.equal(g.balance,153);
 assert.equal(g.minutes,145);
});
test('games, shop transactions and island achievements share one durable wallet',()=>{
 let g=settle({},'maze','a');
 assert.equal(g.balance,23);
 assert.equal(settle(g,'maze','a'),g);
 for(let n=0;n<8;n++)g=settle(g,'gomoku',String(n));
 assert.equal(g.balance,70);
 let h=order({...fresh(),gold:g},'stock:plank',1,5);
 assert.equal(h.gold.balance,73);
 assert.ok(h.gold.magnets.maze);
 const next={map:expandedMap,buildings:[{}],outdoor:{animals:[{kind:'cow'}]}};
 g=islandBadges(h.gold,{},next,[]);
 assert.equal(g.balance,103);
 assert.equal(islandBadges(g,next,next,[]),g);
});
test('every magnet is a distinct finite 3D model with a backing',()=>{
 const signatures=new Set();
 for(const [,,kind] of Object.values(magnets)){
  const root=buildMagnet(THREE,kind),box=new THREE.Box3().setFromObject(root);
  assert.ok(root.children.length>=5&&box.max.z>box.min.z&&box.min.z<0);
  const body=root.children[0].geometry;
  assert.ok(body.attributes.position.array.every(Number.isFinite));
  signatures.add(JSON.stringify([body.type,body.parameters.shapes.getPoints(12)]));
 }
 assert.equal(signatures.size,8);
});
test('shop and home furniture recipes agree, including industrial components',()=>{
 for(const offer of goods.filter(x=>x.kit)){
  assert.deepEqual(furnitureCatalog[offer.id].cost,offer.kit);
  assert.throws(()=>craftFurniture({inventory:{plank:100,stone:100,fiber:100}},offer.id,1));
  const made=craftFurniture({inventory:{...offer.kit}},offer.id,1);
  assert.deepEqual(made.inventory,{});
 }
});
