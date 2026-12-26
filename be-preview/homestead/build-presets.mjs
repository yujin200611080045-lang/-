import {integratedVillaCandidate} from './villa-integrated-plan.mjs?v=2';
import {cellKey,cellPoint,cellEdges,edgeCells,cellSize,floorStair,floorSlab,newLevel,makeId,describePlan,constructionCost} from './build-plan.mjs?v=21';

const area=(name,x,z,w,d)=>({name,x,z,w,d});
const cottage=['pine','pine','#916149',32];
const stone=['fieldstone','pine','#826654',31];
const green=['pine','thatch','#788050',34];
const slate=['pine','fieldstone','#647778',25];
const specifications=[
 // Coastal residence: the upper terrace is a real walkable deck above the lower wing.
 {id:'coastal-terrace-villa',rank:5,source:'原创游戏图纸',name:'澜岸 · 海岸露台别墅',metric:{x:Object.fromEntries(Array.from({length:10},(_,i)=>[i,2])),z:Object.fromEntries(Array.from({length:8},(_,i)=>[i,2]))},levels:[
  {style:['limestone','pine','#ad7255',24],roof:'hip',frame:'plain',height:3.8,entry:'h:3,0',stair:{x:1,z:1,dir:0},
   rooms:[area('入户起居厅',0,0,7,3),area('海景客厅',0,3,4,3),area('餐厅',4,3,3,3),area('厨房',7,0,3,3),area('客卧',7,3,3,3),area('公共卫浴',0,6,2,2),area('储物间',2,6,2,2)],
   doors:[['入户起居厅','海景客厅'],['入户起居厅','厨房'],['海景客厅','餐厅'],['餐厅','客卧'],['海景客厅','公共卫浴'],['海景客厅','储物间']],
   glazing:['v:0,3','v:0,4','v:0,5','h:4,6','h:6,6','v:10,3','v:10,4'],glassDoors:['h:5,6']},
  {style:['limestone','pine','#ad7255',24],roof:'hip',frame:'plain',height:3.5,
   rooms:[area('海景家庭厅',0,0,7,3),area('主卧套间',0,3,4,3),area('衣帽间',0,6,2,2),area('主卫',2,6,2,2),area('次卧',7,0,3,2),area('公共卫浴',7,2,3,1)],
   doors:[['海景家庭厅','主卧套间'],['主卧套间','衣帽间'],['主卧套间','主卫'],['海景家庭厅','次卧'],['海景家庭厅','公共卫浴']],
   decks:[[4,3,6,3]],glazing:['h:4,3','h:6,3','v:0,3','v:0,4','v:0,5','v:4,3','v:4,4','v:4,5'],glassDoors:['h:5,3']}
 ]},
 // The French manor is a larger symmetrical masonry volume with private suites.
 {id:'french-garden-manor',rank:5,source:'原创游戏图纸',name:'白榆 · 法式庄园',metric:{x:Object.fromEntries(Array.from({length:12},(_,i)=>[i,2])),z:Object.fromEntries(Array.from({length:8},(_,i)=>[i,2]))},levels:[
  {style:['limestone','pine','#58616c',35],roof:'mansard',frame:'trim',height:4,entry:'h:6,0',stair:{x:4,z:1,dir:0},
   rooms:[area('中央门厅',3,0,6,3),area('大客厅',3,3,6,5),area('厨房',0,0,3,3),area('正式餐厅',0,3,3,3),area('公共卫浴',0,6,3,2),area('图书室',9,0,3,3),area('客卧套间',9,3,3,3),area('客卫',9,6,3,2)],
   doors:[['中央门厅','大客厅'],['中央门厅','厨房'],['中央门厅','图书室'],['大客厅','正式餐厅'],['大客厅','公共卫浴'],['大客厅','客卧套间'],['客卧套间','客卫']],
   glazing:['h:3,8','h:4,8','h:5,8','h:6,8','h:7,8','h:8,8','v:0,3','v:0,4','v:12,3','v:12,4'],glassDoors:['h:6,8']},
  {style:['limestone','pine','#58616c',35],roof:'mansard',frame:'trim',height:3.7,
   rooms:[area('中央楼梯厅',3,0,6,3),area('家庭画廊',3,3,6,3),area('家庭画廊',5,6,4,2),area('公共卫浴',3,6,2,2),
    area('主卧套间',0,0,3,5),area('主衣帽间',0,5,1,3),area('主卫',1,5,2,3),
    area('次卧套间',9,0,3,3),area('次衣帽间',9,3,1,2),area('次卫',10,3,2,2),area('第三卧室',9,5,3,3)],
   doors:[['中央楼梯厅','家庭画廊'],['家庭画廊','公共卫浴'],['中央楼梯厅','主卧套间'],['主卧套间','主衣帽间'],['主卧套间','主卫'],['中央楼梯厅','次卧套间'],['次卧套间','次衣帽间'],['次卧套间','次卫'],['家庭画廊','第三卧室']],
   glazing:['h:0,0','h:1,0','h:2,0','h:9,0','h:10,0','h:11,0','h:5,8','h:6,8','h:7,8','h:8,8','v:12,5','v:12,6']}
 ]},
 // New residences use the existing editable room-cell, collision and cost contracts.
 // The central garden is open ground, not a roofed room or a fictitious floor.
 {id:'engawa-garden-house',rank:4,source:'原创游戏图纸',name:'栖庭 · 日式庭居',metric:{x:Object.fromEntries(Array.from({length:9},(_,i)=>[i,2])),z:Object.fromEntries(Array.from({length:8},(_,i)=>[i,2]))},levels:[
  {style:['walnut','pine','#454c46',22],roof:'gable',frame:'lattice',height:3.5,entry:'h:4,0',
   rooms:[area('餐厨',0,0,3,3),area('起居厅',3,0,3,3),area('茶厅',6,0,3,3),
    area('西缘廊',2,3,1,5),area('主卧',0,3,2,3),area('卫浴',0,6,2,2),
    area('东缘廊',6,3,1,5),area('书房',7,3,2,3),area('次卧',7,6,2,2)],
   doors:[['餐厨','起居厅'],['起居厅','茶厅'],['餐厨','西缘廊'],['西缘廊','主卧'],['西缘廊','卫浴'],['茶厅','东缘廊'],['东缘廊','书房'],['东缘廊','次卧']],
   glazing:['h:3,3','h:5,3','v:3,3','v:3,4','v:3,6','v:3,7','v:6,3','v:6,4','v:6,6','v:6,7'],
   glassDoors:['h:4,3','v:3,5','v:6,5']}
 ]},
 // Glazed flower hall: no unsupported glass roof or locked material is assumed.
 {id:'orangery-garden-house',rank:4,source:'原创游戏图纸',name:'晴屿 · 玻璃花厅住宅',metric:{x:Object.fromEntries(Array.from({length:10},(_,i)=>[i,2])),z:Object.fromEntries(Array.from({length:7},(_,i)=>[i,2]))},levels:[
  {style:['limestone','pine','#a5a69a',15],roof:'shed',frame:'plain',height:3.8,entry:'h:5,0',
   rooms:[area('厨房',0,0,3,2),area('卫浴',0,2,3,2),area('开放客餐厅',3,0,4,4),
    area('主卧',7,0,3,2),area('次卧',7,2,3,2),area('观景花厅',2,4,6,3)],
   doors:[['厨房','开放客餐厅'],['卫浴','开放客餐厅'],['开放客餐厅','主卧'],['开放客餐厅','次卧'],['开放客餐厅','观景花厅']],
   glazing:['v:2,4','v:2,5','v:2,6','v:8,4','v:8,5','v:8,6','h:2,7','h:3,7','h:4,7','h:6,7','h:7,7'],
   glassDoors:['h:5,7']}
 ]},
 {id:'jiangnan-grand-court',rank:5,source:'原创游戏图纸',name:'听雨 · 新中式大宅',metric:{x:Object.fromEntries(Array.from({length:15},(_,i)=>[i,2])),z:Object.fromEntries(Array.from({length:12},(_,i)=>[i,2]))},levels:[
  {style:['limestone','limestone','#535957',20],roof:'gable',frame:'plain',height:4.2,entry:'h:7,6',stair:{x:6,z:0,dir:0},
   rooms:[area('西廊',3,0,1,12),area('西廊',4,0,1,6),
    area('楼梯厅',5,0,5,1),area('挑高客厅',5,1,5,4),area('玄关',5,5,5,1),
    area('东廊',11,0,1,12),area('东廊',10,0,1,6),
    area('厨房',0,0,3,2),area('餐厅',0,2,3,2),area('书房',0,4,3,2),area('客房套间',0,6,3,3),area('客卫',0,9,3,1),area('公共卫浴',0,10,3,2),
    area('家庭起居室',12,0,3,3),area('影音室',12,3,3,3),area('客卧',12,6,3,3),area('储物间',12,9,3,3)],
   doors:[['西廊','楼梯厅'],['西廊','挑高客厅'],['挑高客厅','玄关'],['玄关','东廊'],
    ['厨房','餐厅'],['餐厅','西廊'],['书房','西廊'],['客房套间','西廊'],['客房套间','客卫'],['公共卫浴','西廊'],
    ['家庭起居室','东廊'],['影音室','东廊'],['客卧','东廊'],['储物间','东廊']],
   glazing:['h:4,6','h:5,6','h:6,6','h:8,6','h:9,6','h:10,6',...Array.from({length:6},(_,i)=>'v:4,'+(6+i)),...Array.from({length:6},(_,i)=>'v:11,'+(6+i))].filter(e=>!['v:4,8','v:11,8'].includes(e)),
   glassDoors:['h:7,6','v:4,8','v:11,8']},
  {style:['limestone','limestone','#535957',20],roof:'gable',frame:'plain',height:4.2,
   rooms:[area('观景回廊',5,0,6,5),
    area('主卧套间',2,0,3,2),area('衣帽间',2,2,2,2),area('主卫',4,2,1,2),area('家庭书房',2,4,3,1),
    area('次卧',11,0,2,2),area('第三卧室',11,2,2,2),area('卫浴',11,4,2,1)],
   voids:[[6,2],[7,2],[8,2],[6,3],[7,3],[8,3]],
   doors:[['观景回廊','主卧套间'],['主卧套间','衣帽间'],['主卧套间','主卫'],['观景回廊','家庭书房'],['观景回廊','次卧'],['观景回廊','第三卧室'],['观景回廊','卫浴']],
   glazing:['h:5,5','h:6,5','h:7,5','h:8,5','h:9,5','h:10,5']}
 ]},
 {id:'jiangnan-courtyard',rank:4,source:'原创游戏图纸',name:'听雨 · 新中式庭院',levels:[
  {style:['limestone','limestone','#535957',26],roof:'gable',frame:'plain',height:4.2,entry:'h:5,0',stair:{x:1,z:0,dir:0},
   rooms:[area('正厅',0,0,11,3),area('正厅',2,3,1,5),area('正厅',8,3,1,5),
    area('客卧',0,3,2,3),area('公共卫浴',0,6,2,2),area('餐厨',9,3,2,3),area('书房',9,6,2,2)],
   doors:[['正厅','客卧'],['正厅','公共卫浴'],['正厅','餐厨'],['正厅','书房']],
   glazing:['h:3,3','h:4,3','h:6,3','h:7,3','v:3,4','v:3,6','v:8,4','v:8,6'],
   glassDoors:['h:5,3','v:3,5','v:8,5']},
  {style:['limestone','limestone','#535957',26],roof:'gable',frame:'plain',height:4.2,
   rooms:[area('观景连廊',1,0,10,1),area('观景连廊',2,1,1,5),area('观景连廊',8,1,1,5),
    area('观景连廊',3,1,5,2),area('主卧',0,1,2,3),area('衣帽间',0,4,2,2),
    area('次卧',9,1,2,3),area('卫浴',9,4,2,2)],
   voids:[[3,1],[4,1],[5,1],[6,1],[7,1]],
   doors:[['观景连廊','主卧'],['观景连廊','衣帽间'],['观景连廊','次卧'],['观景连廊','卫浴']],
   glazing:['h:3,3','h:4,3','h:5,3','h:6,3','h:7,3','v:3,4','v:3,5','v:8,4','v:8,5']}
 ]},
 {id:'modern-canopy-villa',rank:5,source:'原创游戏图纸',name:'绿境 · 双层现代别墅',metric:{x:{0:2,1:2,2:2,3:2,4:2,5:2,6:2,7:2},z:{0:2,1:2,2:2,3:2,4:2,5:2,6:2}},levels:[
  {style:['limestone','limestone','#e5dfd1',10],roof:'flat',height:3.8,entry:'h:4,7',stair:{x:1,z:0,dir:0},rooms:[
   area('开放客餐厨',0,0,6,5),area('开放客餐厨',2,5,4,2),area('客房',6,0,2,3),area('卫浴',6,3,2,2)
  ],doors:[['开放客餐厨','客房'],['开放客餐厨','卫浴']],
  glazing:['h:0,5','h:1,5','v:0,2','v:0,3','v:0,4','v:8,0','v:8,1'],glassDoors:['h:0,5'],slats:['h:2,7','h:5,7'],terrace:[6,0,2,3]},
  {style:['limestone','limestone','#e5dfd1',10],roof:'flat',height:3.5,rooms:[
   area('家庭厅',0,0,6,2),area('家庭厅',2,2,2,3),area('主卧',0,2,2,3),area('书房',4,2,2,2),area('次卧',4,4,2,3),area('卫浴',2,5,2,2)
  ],doors:[['家庭厅','主卧'],['家庭厅','书房'],['家庭厅','次卧'],['家庭厅','卫浴']],glazing:['v:0,2','v:0,3','v:0,4','h:0,5','h:1,5','v:6,2','v:6,3','h:4,7','h:5,7'],slats:['h:2,7','h:3,7']}
 ]},
 {id:'forest-cabin',name:'林间小屋',levels:[{style:cottage,entry:'h:2,7',rooms:[
  area('卧室',0,0,3,3),area('卫浴',3,0,2,3),area('开放客餐厨',0,3,5,4)
 ],doors:[['开放客餐厨','卧室'],['开放客餐厨','卫浴']]}]},
 {id:'country-home',name:'田园住宅',levels:[{style:stone,entry:'h:3,7',rooms:[
  area('卧室',0,0,3,3),area('卫浴',3,0,2,3),area('书房',5,0,2,3),area('开放客餐厨',0,3,7,4)
 ],doors:[['开放客餐厨','卧室'],['开放客餐厨','卫浴'],['开放客餐厨','书房']]}]},
 {id:'garden-cottage',name:'L形花园小屋',levels:[{style:green,entry:'h:2,7',rooms:[
  area('卧室',0,0,3,3),area('卫浴',3,0,2,3),area('餐厨',5,0,2,5),area('客厅',0,3,5,4)
 ],doors:[['卧室','客厅'],['卫浴','客厅'],['餐厨','客厅']]}]},
 {id:'storybook-house',name:'双层童话屋',levels:[{style:cottage,entry:'h:2,7',stair:{x:1,z:0,dir:0},rooms:[
  area('楼梯厅',0,0,6,1),area('开放客餐厨',0,1,6,4),area('卫浴',0,5,2,2),area('门厅',2,5,4,2)
 ],doors:[['楼梯厅','开放客餐厨'],['开放客餐厨','门厅'],['门厅','卫浴']]},
 {style:green,rooms:[area('楼梯厅',0,0,6,2),area('楼梯厅',2,2,2,5),area('主卧',0,2,2,3),area('次卧',4,2,2,3),area('卫浴',0,5,2,2),area('书房',4,5,2,2)],
 doors:[['楼梯厅','主卧'],['楼梯厅','次卧'],['楼梯厅','卫浴'],['楼梯厅','书房']]}]},
 {id:'woodland-loft',name:'森林阁楼',levels:[{style:green,entry:'v:0,3',stair:{x:1,z:0,dir:0},rooms:[
  area('楼梯厅',0,0,6,1),area('开放客餐厨',0,1,6,4),area('卧室',0,5,3,3),area('卫浴',3,5,3,3)
 ],doors:[['楼梯厅','开放客餐厨'],['开放客餐厨','卧室'],['开放客餐厨','卫浴']]},
 {style:cottage,attic:true,rooms:[area('楼梯厅',0,0,6,2),area('阅读阁楼',0,2,6,2)],voids:[[0,2],[1,2]],doors:[['阅读阁楼','楼梯厅']]}]},
 {id:'lakeside-villa',name:'湖畔别墅',levels:[{style:slate,entry:'h:3,8',stair:{x:2,z:0,dir:0},rooms:[
  area('楼梯厅',0,0,9,2),area('客厅',0,2,5,3),area('餐厨',5,2,4,3),area('客房',0,5,3,3),area('门厅',3,5,3,3),area('卫浴',6,5,3,3)
 ],doors:[['楼梯厅','客厅'],['楼梯厅','餐厨'],['客厅','客房'],['客厅','门厅'],['门厅','卫浴']]},
 {style:stone,rooms:[area('楼梯厅',0,0,9,2),area('楼梯厅',4,2,1,6),area('主卧',0,2,4,3),area('次卧',5,2,4,2),area('卫浴',5,4,4,2),area('书房',0,5,4,3),area('家庭厅',5,6,4,2)],
 doors:[['楼梯厅','主卧'],['楼梯厅','次卧'],['楼梯厅','卫浴'],['楼梯厅','书房'],['楼梯厅','家庭厅']]}]},

 // Historical plates are manually transcribed into the same editable room-cell format.
 {id:'pioneer-1836',rank:1,source:'LOC · Pioneer Log Cabin (1936 测绘)',name:'拓荒原木小屋',levels:[{style:['log','pine','#96704e',32],entry:'h:1,4',rooms:[area('起居室',0,0,3,3),area('前厅',0,3,3,1)],doors:[['起居室','前厅']]}]},
 {id:'pocock-labourer',rank:1,source:'Pocock 1807 · Plate 2',name:'英式劳作小屋',levels:[{style:['masonry','thatch','#a79a65',35],roof:'hip',entry:'h:1,3',rooms:[area('居住室',0,0,2,3),area('餐厨',2,0,2,3)],doors:[['居住室','餐厨']]}]},
 {id:'reed-haven',rank:1,source:'原创游戏图纸',name:'芦苇林舍',levels:[{style:green,frame:'timber',entry:'h:0,3',rooms:[area('起居室',0,0,3,3),area('储物间',1,3,2,1)],doors:[['起居室','储物间']]}]},
 {id:'pocock-double',rank:2,source:'Pocock 1807 · Plate 5',name:'双翼田园住宅',levels:[{style:['masonry','thatch','#ad955f',32],roof:'hip',entry:'h:3,4',rooms:[area('西卧室',0,0,3,2),area('东卧室',3,0,3,2),area('西客厅',0,2,2,2),area('门厅',2,2,2,2),area('东餐厨',4,2,2,2)],doors:[['西卧室','西客厅'],['东卧室','东餐厨'],['西客厅','门厅'],['东餐厨','门厅']]}]},
 {id:'pocock-offset',rank:2,source:'Pocock 1807 · Plate 6',name:'错落双翼小屋',levels:[{style:stone,roof:'hip',frame:'timber',entry:'h:2,5',rooms:[area('西卧室',0,0,3,2),area('客厅',1,2,3,3),area('东餐厨',4,2,3,2),area('储物间',4,4,2,1)],doors:[['西卧室','客厅'],['客厅','东餐厨'],['东餐厨','储物间']]}]},
 {id:'lake-porch',rank:2,source:'原创游戏图纸',name:'湖畔门厅住宅',levels:[{style:cottage,frame:'heritage',entry:'h:3,5',rooms:[area('卫浴',0,0,2,2),area('卧室',2,0,3,2),area('客餐厨',0,2,5,2),area('门厅',2,4,3,1)],doors:[['卫浴','客餐厨'],['卧室','客餐厨'],['客餐厨','门厅']]}]},
 {id:'woodland-two',rank:3,source:'原创游戏图纸',name:'双层森林寓所',levels:[{style:cottage,frame:'timber',entry:'h:2,6',stair:{x:1,z:0,dir:0},rooms:[area('楼梯厅',0,0,6,2),area('客厅',0,2,4,4),area('卫浴',4,2,2,2),area('餐厨',4,4,2,2)],doors:[['楼梯厅','客厅'],['楼梯厅','卫浴'],['客厅','餐厨']]},{style:green,roof:'hip',rooms:[area('楼梯厅',0,0,6,2),area('卧室',0,2,3,3),area('书房',3,2,3,3)],doors:[['楼梯厅','卧室'],['楼梯厅','书房']]}]},
 {id:'heritage-mansard',rank:3,source:'原创游戏图纸',name:'曼萨尔花园宅邸',levels:[{style:['masonry','pine','#687b85',30],frame:'heritage',entry:'h:3,6',stair:{x:1,z:0,dir:0},rooms:[area('楼梯厅',0,0,6,2),area('客厅',0,2,3,4),area('卫浴',3,2,3,2),area('餐厨',3,4,3,2)],doors:[['楼梯厅','客厅'],['楼梯厅','卫浴'],['客厅','餐厨']]},{style:['masonry','pine','#687b85',30],roof:'mansard',rooms:[area('楼梯厅',0,0,6,2),area('主卧',0,2,4,3),area('书房',4,2,2,3)],doors:[['楼梯厅','主卧'],['楼梯厅','书房']]}]},
 {id:'offset-loft',rank:3,source:'原创游戏图纸',name:'错层童话阁楼',levels:[{style:stone,entry:'h:2,5',stair:{x:1,z:0,dir:0},rooms:[area('楼梯厅',0,0,6,2),area('起居室',0,2,4,3),area('卫浴',4,2,2,2),area('起居室',4,4,2,1),area('侧翼厨房',6,2,2,3)],doors:[['楼梯厅','起居室'],['楼梯厅','卫浴'],['起居室','侧翼厨房']]},{style:green,frame:'timber',roof:'mansard',rooms:[area('楼梯厅',0,0,6,2),area('卧室',0,2,4,3),area('阅读阁楼',4,2,2,2)],doors:[['楼梯厅','卧室'],['楼梯厅','阅读阁楼']]}]},
 {id:'mediterranean-dxf',rank:4,source:'Innerscene · CC0 DXF 09506547',name:'地中海回廊别墅',levels:[
  {style:['masonry','pine','#ac7862',24],roof:'hip',frame:'heritage',entry:'h:4,7',stair:{x:4,z:1,dir:1},rooms:[area('中央门厅与楼梯',3,0,3,7),area('家庭厅',0,0,3,2),area('书房',0,2,3,2),area('客厅',0,4,3,3),area('早餐厅',6,0,3,2),area('厨房',6,2,3,2),area('餐厅',6,4,3,3)],doors:[['中央门厅与楼梯','家庭厅'],['中央门厅与楼梯','书房'],['中央门厅与楼梯','客厅'],['中央门厅与楼梯','早餐厅'],['中央门厅与楼梯','厨房'],['中央门厅与楼梯','餐厅']]},
  {style:['masonry','pine','#ac7862',24],roof:'hip',rooms:[area('中央楼梯廊',3,0,3,7),area('次卧',0,0,3,2),area('衣帽与卫浴',0,2,3,2),area('主卧',0,4,3,3),area('家庭起居室',6,0,3,2),area('卧室三',6,2,3,2),area('卧室四',6,4,3,3)],doors:[['中央楼梯廊','次卧'],['中央楼梯廊','衣帽与卫浴'],['中央楼梯廊','主卧'],['中央楼梯廊','家庭起居室'],['中央楼梯廊','卧室三'],['中央楼梯廊','卧室四']]}
 ]},
];

// Frozen V767 plan for exact-match safe upgrades. Not shown in the catalog.
const legacyGrandCourt={id:'jiangnan-grand-court',rank:5,source:'原创游戏图纸',name:'听雨 · 新中式大宅',metric:{x:Object.fromEntries(Array.from({length:15},(_,i)=>[i,2])),z:Object.fromEntries(Array.from({length:12},(_,i)=>[i,2]))},levels:[
  {style:['limestone','limestone','#535957',28],roof:'gable',frame:'plain',height:4.2,entry:'h:7,6',stair:{x:12,z:1,dir:1},
   rooms:[area('正厅',4,0,7,6),area('正厅',3,0,1,12),area('正厅',11,0,1,12),
    area('厨房',0,0,3,2),area('餐厅',0,2,3,3),area('书房',0,5,3,2),area('客房套间',0,7,3,3),area('客卫',0,10,3,2),
    area('楼梯厅',12,0,3,5),area('家庭起居室',12,5,3,3),area('影音室',12,8,3,2),area('公共卫浴',12,10,3,1),area('储物间',12,11,3,1)],
   doors:[['厨房','餐厅'],['餐厅','正厅'],['书房','正厅'],['客房套间','正厅'],['客房套间','客卫'],['楼梯厅','正厅'],['家庭起居室','正厅'],['影音室','正厅'],['公共卫浴','正厅'],['正厅','储物间']],
   glazing:['h:4,6','h:5,6','h:6,6','h:8,6','h:9,6','h:10,6',...Array.from({length:6},(_,i)=>'v:4,'+(6+i)),...Array.from({length:6},(_,i)=>'v:11,'+(6+i))].filter(e=>!['v:4,8','v:11,8'].includes(e)),
   glassDoors:['h:7,6','v:4,8','v:11,8']},
  {style:['limestone','limestone','#535957',28],roof:'gable',frame:'plain',height:4.2,
   rooms:[area('上层起居厅',0,4,15,2),area('上层起居厅',12,1,1,3),area('上层起居厅',4,0,4,4),
    area('主卧套间',0,0,4,2),area('衣帽间',0,2,2,2),area('主卫',2,2,2,2),
    area('次卧',8,0,4,2),area('第三卧室',8,2,4,2),area('卫浴',13,0,2,4)],
   voids:[[5,1],[6,1],[7,1],[5,2],[6,2],[7,2]],
   doors:[['上层起居厅','主卧套间'],['主卧套间','衣帽间'],['主卧套间','主卫'],['上层起居厅','次卧'],['上层起居厅','第三卧室'],['上层起居厅','卫浴']],
   glazing:['h:4,6','h:5,6','h:6,6','h:7,6','h:8,6','h:9,6','h:10,6']}
 ]};

const wall=(type='wall')=>({type,material:'',frame:''});
function makeLevel(spec,index,id,opened){
 const [material,roofMaterial,color,pitch]=spec.style;
 const level={...newLevel(),id:id+'-floor-'+index,height:spec.height??(spec.attic?2.6:3.3),attic:!!spec.attic,
  wall:material,frame:spec.frame??(material==='fieldstone'?'trim':'plain'),
  roof:{type:spec.roof??'gable',material:roofMaterial,color,pitch},
 };
 const roomByCell=new Map(),rooms=new Map();
 const stairRun=spec.stair?floorStair(spec.stair,level.height+floorSlab):null;
 const blocked=new Set([...opened,...(stairRun?.cells??[])]);
 for(const {name,x,z,w,d} of spec.rooms){
  if(!rooms.has(name))rooms.set(name,[]);
  for(let j=z;j<z+d;j++)for(let i=x;i<x+w;i++){
   const key=cellKey(i,j);
   level.cells[key]=name==='卫浴'?'fieldstone':'';
   roomByCell.set(key,name);rooms.get(name).push(key);
  }
 }
 for(const [x,z] of spec.voids??[])level.holes[cellKey(x,z)]=true;
 for(const [name,keys] of rooms){
  const listed=keys.filter(key=>!blocked.has(key)&&!level.holes[key]);
  if(listed.length)level.rooms[stairRun&&listed.includes(stairRun.enter)?stairRun.enter:listed[Math.floor((listed.length-1)/2)]]=name;
 }
 const borders=new Map(),outside=new Map();
 for(const [key,room] of roomByCell){
  const [x,z]=cellPoint(key);
  for(const edge of ['h:'+cellKey(x,z),'h:'+cellKey(x,z+1),'v:'+cellKey(x,z),'v:'+cellKey(x+1,z)]){
   const other=edgeCells(edge).find(item=>item!==key),neighbor=roomByCell.get(other);
   if(!neighbor){
    if(!outside.has(room))outside.set(room,[]);
    if(!blocked.has(key)&&!level.holes[key])outside.get(room).push(edge);
   }else if(room!==neighbor&&!borders.has(edge)){
    level.walls[edge]=wall();
    if(!opened.has(key)&&!blocked.has(other)&&!level.holes[key]&&!level.holes[other])borders.set(edge,[room,neighbor]);
   }
  }
 }
 for(const [first,second] of spec.doors){
  const options=[...borders].filter(([,names])=>names.includes(first)&&names.includes(second));
  if(!options.length)throw new Error(id+'：房间之间缺少可用门位 '+first+' / '+second);
  const landing=stairRun&&options.find(([edge])=>edgeCells(edge).includes(stairRun.enter));
  level.walls[(landing??options[Math.floor(options.length/2)])[0]]={...wall('door'),mode:'slide'};
  const far=stairRun&&options.find(([edge])=>edgeCells(edge).includes(stairRun.exit));
  if(landing&&far&&far!==landing&&spec.rooms.some(r=>r.name===first&&r.d===1||r.name===second&&r.d===1))level.walls[far[0]]={...wall('door'),mode:'slide'};
 }
 if(spec.entry)level.walls[spec.entry]=wall('door');
 for(const [name,edges] of outside){
  const available=edges.filter(edge=>edge!==spec.entry);
  const count=Math.min(available.length,rooms.get(name).length>=6?2:1);
  for(let i=0;i<count;i++)level.walls[available[Math.floor((i+.5)*available.length/count)]]=wall('window');
 }
 for(const edge of spec.glazing??[])level.walls[edge]={...wall('window'),frame:'panoramic',width:1.8,openingHeight:level.height-.24};
 for(const edge of spec.glassDoors??[])level.walls[edge]={...wall('door'),frame:'panoramic',mode:'slide',width:1.8,openingHeight:level.height-.18};
 if(id==='modern-canopy-villa')for(const [edge,w] of Object.entries(level.walls)){
  if(w.type==='window'&&!w.frame){const privacy=edgeCells(edge).some(k=>roomByCell.get(k)==='卫浴');level.walls[edge]={...w,frame:'panoramic',width:privacy?.75:1.55,openingHeight:privacy?1.45:level.height-.30};}
  if(w.type==='door'&&!w.frame)level.walls[edge]={...w,mode:'slide',material:'walnut',width:1.55,openingHeight:2.65};
 }
 for(const edge of spec.slats??[])level.walls[edge]={...wall(),frame:'slatted',material:'walnut'};
 if(id==='jiangnan-grand-court'){
  if(index===0){
   for(let z=6;z<12;z++)for(let x=4;x<11;x++){const k=cellKey(x,z);level.cells[k]='fieldstone';level.decks[k]='terrace';}
   for(let x=4;x<11;x++)level.walls['h:'+x+',12']=x===7?{type:'door',mode:'slide',material:'walnut',width:1.7,openingHeight:2.65}:{type:'wall',material:'limestone',frame:''};
   // The moon gate sits across the right-hand garden path, behind the front wall.
   level.walls['h:10,10']={type:'door',mode:'slide',material:'limestone',width:1.86,openingHeight:2.18};
   level.walls['v:10,10']={type:'wall',material:'limestone',frame:''};
   level.walls['v:10,11']={type:'wall',material:'limestone',frame:''};
  }
  for(const [k,name] of roomByCell){
   level.cells[k]=spec.legacyGrandCourt?(/卫|厨房/.test(name)?'fieldstone':'walnut'):index===0||/卫/.test(name)?'limestone':'pine';
   const [x,z]=cellPoint(k);
   level.zones[k]={...level.roof,pitch:spec.legacyGrandCourt?(index===1?22:26):index===1?(x>=5&&x<=10?20:16):18,color:'#535957'};
  }
  for(const w of Object.values(level.walls)){
   if(w.frame==='panoramic')Object.assign(w,{material:'limestone',width:1.88,openingHeight:level.height-.16});
   else if(w.type==='door'&&w.material!=='limestone')Object.assign(w,{material:'walnut',mode:'slide',width:w.width??1.55,openingHeight:w.openingHeight??2.65});
  }
  // The closet and ensuite doors occupy adjacent bays. Park the closet leaf
  // toward the left bay rather than across the bathroom entrance.
  if(index===1&&!spec.legacyGrandCourt){
   for(const edge of ['h:3,2','v:11,3'])if(level.walls[edge]?.type==='door')level.walls[edge].hinge='right';
  }
 }
 if(id==='jiangnan-courtyard'){
  if(index===0){
   for(let z=3;z<=7;z++)for(let x=3;x<=7;x++){const k=cellKey(x,z);level.cells[k]='fieldstone';level.decks[k]='terrace';}
   level.walls['h:5,8']={type:'door',mode:'slide',material:'walnut',width:1.35,openingHeight:2.65};
   for(const x of [3,4,6])level.walls['h:'+x+',8']={type:'wall',material:'limestone',frame:''};
   level.walls['h:7,8']={type:'door',mode:'slide',material:'limestone',width:1.44,openingHeight:1.85};
   // Remove the rear service entrance from the visual axis only after the front
   // gate is connected; retain it as a second accessible exit in this phase.
  }
  for(const w of Object.values(level.walls))if(w?.type==='door')Object.assign(w,{material:'walnut',mode:'slide',width:w.width??1.35,openingHeight:w.openingHeight??2.65});
  for(const [k,name] of roomByCell)level.cells[k]=/卫浴/.test(name)?'fieldstone':'walnut';
  // Distinct roof zones keep the central hall, wings and stair connector from
  // being merged into arbitrary rectangles. All roof cells remain accounted for.
  if(index===1)for(const k of Object.keys(level.cells)){
   const [x,z]=cellPoint(k);
   level.zones[k]={...level.roof,...(x>=3&&x<=7?{type:'gable',pitch:32,color:'#454b4a'}:x<=2&&z===0?{type:'flat',pitch:10,color:'#454b4a'}:{type:'gable',pitch:22,color:'#535957'})};
  }
  if(index===0)for(const k of Object.keys(level.cells)){
   if(level.decks[k])continue;
   const [x,z]=cellPoint(k);
   if(x===0&&z===0)level.zones[k]={...level.roof,type:'flat',pitch:10};
   else if(z>=6)level.zones[k]={...level.roof,type:'gable',pitch:20};
  }
 }
 // Optional supported open decks are never counted as enclosed rooms.
 for(const [x,z,w,d] of spec.decks??[])for(let j=z;j<z+d;j++)for(let i=x;i<x+w;i++){
  const k=cellKey(i,j);if(Object.hasOwn(level.cells,k))throw Error(id+'：露台与房间重叠');
  level.cells[k]='limestone';level.decks[k]='terrace';
 }
 if(spec.stair)level.stairs=[spec.stair];
 if(spec.terrace){
  const [x,z,w,d]=spec.terrace;
  for(let j=z;j<z+d;j++)for(let i=x;i<x+w;i++)level.zones[cellKey(i,j)]={...level.roof,type:'terrace'};
 }
 return level;
}
const isPrivate=name=>!/套间$/.test(name)&&/卧室|主卧|次卧|客房|卫浴|书房|储物间/.test(name);
export function auditRoomLogic(spec){
 const problems=[];
 for(const [i,level] of spec.levels.entries()){
  const degrees=new Map(level.rooms.map(r=>[r.name,0]));
  const seen=new Set();
  for(const [a,b] of level.doors){
   const pair=[a,b].sort().join('/');
   if(seen.has(pair))problems.push(i+':重复门 '+pair);
   seen.add(pair);degrees.set(a,(degrees.get(a)??0)+1);degrees.set(b,(degrees.get(b)??0)+1);
  }
  for(const [name,n] of degrees)if(isPrivate(name)&&n!==1)problems.push(i+':'+name+' 应仅有一个通道');
  if(seen.size!==degrees.size-1)problems.push(i+':房间存在多余或缺失的连接');
  if(i===0&&level.entry){
   const cells=edgeCells(level.entry);
   const room=level.rooms.find(r=>cells.some(key=>{const [x,z]=cellPoint(key);return x>=r.x&&x<r.x+r.w&&z>=r.z&&z<r.z+r.d}));
   if(!room||isPrivate(room.name))problems.push(i+':入户门不应经过私密房间');
  }
 }
 return problems;
}
function buildPreset(spec){
 if(!spec.source||spec.source==='原创游戏图纸'){
  const issues=auditRoomLogic(spec);if(issues.length)throw Error(spec.name+'：'+issues.join('，'));
 }
 let opened=new Set();
 const levels=spec.levels.map((level,index)=>{
  const next=makeLevel(spec===legacyGrandCourt?{...level,legacyGrandCourt:true}:level,index,spec.id,opened);
  // Seed the next level's labels and doors clear of the stair run.
  opened=new Set(next.stairs.flatMap(stair=>floorStair(stair,next.height+floorSlab).cells));
  return next;
 });
 const plan={id:'official:'+spec.id,name:spec.name,levels,...(spec.metric?{metric:spec.metric}:{})};
 if(spec.id==='modern-canopy-villa')upgradeVillaTerrace(plan);
 const layout=describePlan(plan);
 if(layout.errors.length)throw new Error(spec.name+'：'+layout.errors.join('，'));
 const area=layout.levels.reduce((n,l)=>n+Object.keys(l.level.cells).filter(k=>!l.holes.has(k)).reduce((sum,k)=>{const [x,z]=cellPoint(k);return sum+(layout.metric.x[x]??cellSize)*(layout.metric.z[z]??cellSize)},0),0);
 const rank=spec.rank??(area<=40?1:area<=100?2:area<=180?3:area<=350?4:5);
 if(spec.rank||!spec.source){const unreachable=auditPresetAccess(layout);if(unreachable.length)throw new Error(spec.name+'：存在不可到达的区域 '+unreachable.join(' '))}
 return {id:spec.id,rank,source:spec.source??'原有家园图纸',legacy:!spec.rank,area,plan,layout,cost:constructionCost(plan,null,layout)};
}
// Convert only the original six roof-terrace bays into supported upper-floor decking.
export function upgradeVillaTerrace(plan){
 const i=plan.basement?1:0,lower=plan.levels?.[i],upper=plan.levels?.[i+1];
 if(lower?.id!=='modern-canopy-villa-floor-0'||upper?.id!=='modern-canopy-villa-floor-1')return false;
 const keys=['6,0','7,0','6,1','7,1','6,2','7,2'];
 if(!keys.every(k=>lower.zones?.[k]?.type==='terrace'&&Object.hasOwn(lower.cells,k)&&!Object.hasOwn(upper.cells,k)&&!upper.columns?.[k]&&!upper.holes?.[k]))return false;
 if(!Object.hasOwn(upper.cells,'5,1')||upper.decks?.['5,1'])return false;
 // Public family hall opens directly to the balcony, with no private room detour.
 const edge='v:6,1',old=upper.walls[edge];
 if(old&&old.type!=='window'&&old.type!=='wall')return false;
 if(old?.width&&old.width!==1.55&&old.width!==1.8)return false;
 for(const k of keys){delete lower.zones[k];upper.cells[k]='limestone';upper.decks[k]='terrace';}
 upper.walls[edge]={type:'door',mode:'slide',frame:'panoramic',material:'limestone',width:1.8,openingHeight:upper.height-.18};
 return true;
}
export function legacyGrandCourtPlan(){return buildPreset(legacyGrandCourt).plan}
// Retired Jiangnan designs remain available only as compatibility fixtures,
// not as new construction templates or inspection choices.
export const retiredPresetIds=Object.freeze(['jiangnan-grand-court','jiangnan-courtyard']);
export function listBuildingPresets({includeRetired=false}={}){
 return specifications.filter(spec=>includeRetired||!retiredPresetIds.includes(spec.id)).map(buildPreset);
}
export function listPreviewPresets(){const original=buildPreset(specifications.find(s=>s.id==='modern-canopy-villa'));const candidate=integratedVillaCandidate(original.plan);return [{...candidate,id:'modern-canopy-villa-b1',rank:5,source:'三层住宅 · 试用施工',previewOnly:false,legacy:false}];}
export function copyBuildingPreset(preset){
 return {...structuredClone(preset.plan),id:makeId()};
}


// Closed walls/windows/holes are not a route. Doors are traversable when opened;
// the stair connects its two landings, not the hole or neighboring floor.
export function auditPresetAccess(layout){
 const graph=new Map(),seeds=[];
 const node=(i,key)=>i+'/'+key;
 const link=(a,b)=>{graph.get(a)?.add(b);graph.get(b)?.add(a)};
 for(const [i,slot] of layout.levels.entries()){
  const {level,holes,walks,walls}=slot;
  const blocked=new Set([...holes,...walks.flatMap(w=>w.cells),...Object.keys(level.columns)]);
  for(const key of Object.keys(level.cells))if(!blocked.has(key))graph.set(node(i,key),new Set());
  for(const key of Object.keys(level.cells)){
   const a=node(i,key);if(!graph.has(a))continue;
   for(const edge of cellEdges(...cellPoint(key))){
    const other=edgeCells(edge).find(k=>k!==key),b=node(i,other),wall=walls.get(edge);
    if(graph.has(b)&&(!wall||wall.type==='door'))link(a,b);
    if(i===(layout.grade??0)&&wall?.type==='door'&&(!Object.hasOwn(level.cells,other)||level.decks[other])&&!level.decks[key])seeds.push(a);
   }
  }
 }
 for(const [i,slot] of layout.levels.entries())for(const w of slot.walks)link(node(i,w.enter),node(i+1,w.exit));
 const reached=new Set(seeds),queue=[...seeds];
 for(let j=0;j<queue.length;j++)for(const k of graph.get(queue[j])??[])if(!reached.has(k)){reached.add(k);queue.push(k)}
 return [...graph.keys()].filter(k=>!reached.has(k));
}
