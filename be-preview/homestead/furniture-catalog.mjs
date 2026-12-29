import {kits} from './gold.mjs?v=2';
import {furnitureAssets} from './furniture-assets.mjs?v=2';

export const furnitureCategories=['卧室','客厅','厨房与餐厅','浴室','书房','装饰','庭院','休闲','照明'];
export const furnitureMaterials={
 wood:{name:'木材',textures:['原材质','细木纹']},fabric:{name:'布料',textures:['原材质','细织纹']},
 metal:{name:'金属',textures:['原材质']},ceramic:{name:'陶瓷',textures:['原材质']},
};
const basic=(plank,fiber=0,stone=0)=>({...plank&&{plank},...fiber&&{fiber},...stone&&{stone}});
const interact=(actions,spots,durationSeconds)=>({actions,spots,durationSeconds,capacity:spots.length});
const bed=wide=>interact(['睡觉','躺下','休息','向后摊倒'],wide?[[-.22,.64,0],[.22,.64,0]]:[[0,.64,0]],480);
const seats=count=>interact(['坐下','休息','聊天',...(count>1?['双人互动']:[])],count>1?[[-.23,.46,.11],[.23,.46,.11]]:[[0,.46,.09]],60);
const chair=interact(['坐下','用餐'],[[0,.49,.03]],60);
const specs={
 'retro-fridge':["复古冰箱",2,'floor',0,[1.6,'height'],basic(2,1,1),{}],
 'toaster':["面包机",2,'surface',0,[0.28,'width'],basic(1,1,1),{}],
 'tea-kettle':["烧水壶",2,'surface',0,[0.25,'height'],basic(1,1,1),{}],
 'frying-pan':["平底锅",2,'surface',0,[0.35,'width'],basic(1,1,1),{}],
 'hanging-cabinet':["墙面吊柜",2,'wall',0,[0.9,'width'],basic(2,1,1),{}],
 'folded-towels':["叠放毛巾",3,'surface',0,[0.28,'width'],basic(1,1,1),{}],
 'toothbrush-set':["洗漱杯",3,'surface',0,[0.2,'height'],basic(1,1,1),{}],
 'soap-dish':["肥皂盒",3,'surface',0,[0.15,'width'],basic(1,1,1),{}],
 'shower-unit':["淋浴间",3,'floor',0,[2.0,'height'],basic(2,1,1),{}],
 'coffee-machine':["咖啡机",2,'surface',0,[0.46,'width'],basic(1,1,1),{profile:interact(["制作咖啡"],[[0,0,.9]],60)}],
 'bread-oven':["烘焙烤箱",2,'floor',0,[1.5,'height'],basic(2,1,1),{profile:interact(["烘焙"],[[0,0,.9]],60)}],
 'stand-mixer':["厨师机",2,'surface',0,[0.4,'height'],basic(1,1,1),{}],
 'pastry-stand':["甜点架",2,'surface',0,[0.3,'height'],basic(1,1,1),{}],
 'monstera':["龟背竹",5,'floor',0,[0.92,'height'],basic(2,1,1),{profile:interact(["浇水"],[[0,0,.9]],60)}],
 'snake-plant':["虎尾兰",5,'floor',0,[1.15,'height'],basic(2,1,1),{profile:interact(["浇水"],[[0,0,.9]],60)}],
 'picnic-blanket':["野餐垫",7,'rug',0,[1.8,'width'],basic(1,1,1),{}],
 'picnic-basket':["野餐篮",7,'surface',0,[0.42,'width'],basic(1,1,1),{}],
 'cushion':["软抱枕",1,'surface',0,[0.38,'width'],basic(1,1,1),{}],
 'picnic-teapot':["野餐茶壶",7,'surface',0,[0.24,'height'],basic(1,1,1),{}],
 'soup-bowl':["汤碗",2,'surface',0,[0.22,'width'],basic(1,1,1),{}],
 'dinner-plate':["家常餐盘",2,'surface',0,[0.27,'width'],basic(1,1,1),{}],
 'cutting-board':["砧板",2,'surface',0,[0.33,'width'],basic(1,1,1),{}],
 'coffee-grinder':["手磨咖啡机",2,'surface',0,[0.24,'height'],basic(1,1,1),{}],
 'drip-coffee':["复古滴滤壶",2,'surface',0,[0.36,'height'],basic(1,1,1),{}],
 'tapestry':["复古织物挂画",5,'wall',0,[0.75,'width'],basic(2,1,1),{}],
 'park-bench':["公园长椅",6,'floor',0,[1.55,'width'],basic(2,1,1),{profile:interact(['坐下','休息','聊天'],[[-.235,.355,.08],[.235,.355,.08]],90)}],
 'park-fountain':["花园喷泉",6,'floor',0,[1.5,'width'],basic(2,1,1),{}],
 'portable-lantern':["便携提灯",8,'surface',0,[0.32,'height'],basic(1,1,1),{"switch": "lamp"}],
 'hanging-lantern':["复古悬挂灯笼",8,'ceiling',0,[0.45,'height'],basic(1,1,1),{"switch": "lamp"}],
 'pendant-light':["室内吊灯",8,'ceiling',0,[0.42,'width'],basic(1,1,1),{"switch": "lamp"}],
 'standing-light':["高脚落地灯",8,'floor',0,[1.55,'height'],basic(2,1,1),{"switch": "lamp"}],
 'shade-lamp':["灯罩台灯",8,'surface',0,[0.45,'height'],basic(1,1,1),{"switch": "lamp"}],
 'single-bed':['单人床',0,'floor',1,[2,'depth'],basic(5,3),{profile:bed(false)}],
 'double-bed':['双人床',0,'floor',1,[2.1,'depth'],basic(7,5),{profile:bed(true)}],
 nightstand:['床头柜',0,'floor',2,[.45,'depth'],basic(2),{surface:'cabinet',doors:true}],
 wardrobe:['衣柜',0,'floor',2,[2.04,'height'],basic(7),{doors:true,profile:interact(['换装','保存穿搭'],[[0,0,.9]],30)}],
 vanity:['梳妆台',0,'floor',2,[1.43,'height'],basic(5),{surface:'cabinet',surfaceHeight:.78,profile:interact(['整理发型与饰品'],[[0,0,.9]],30)}],
 'table-lamp':['台灯',8,'surface',0,[.41,'height'],basic(1,1,1),{switch:'lamp'}],
 rug:['椭圆地毯',0,'rug',0,[1.6,'width'],basic(0,4)],
 armchair:['单人沙发',1,'floor',1,[.82,'height'],basic(4,3),{profile:seats(1)}],
 sofa:['双人沙发',1,'floor',1,[1.8,'width'],basic(6,5),{profile:{...seats(2),actions:[...seats(2).actions,'躺下']}}],
 'coffee-table':['茶几',1,'floor',2,[1.05,'width'],basic(3),{surface:'table'}],
 bench:['木质长椅',1,'floor',2,[1.32,'width'],basic(3),{profile:seats(2)}],
 bookcase:['书架',1,'floor',2,[1.62,'height'],basic(5)],
 fireplace:['壁炉',1,'floor',0,[1.37,'width'],basic(0,0,9),{switch:'fire',rear:true,surface:'cabinet'}],
 'floor-lamp':['落地灯',8,'floor',0,[1.52,'height'],basic(2,1,2),{switch:'lamp'}],
 stove:['炉灶',2,'floor',0,[.91,'height'],basic(2,0,6),{profile:interact(['烹饪'],[[0,0,.9]],90)}],
 'kitchen-cabinet':['橱柜',2,'floor',2,[.91,'height'],basic(4),{surface:'cabinet',doors:true}],
 sink:['水槽',2,'floor',2,[.94,'height'],basic(3,0,3),{doors:true}],
 'dining-table':['餐桌',2,'floor',2,[1.4,'width'],basic(5),{surface:'table',profile:interact(['用餐','共同用餐','喝水'],[[0,0,.9]],90)}],
 'dining-chair':['餐椅',2,'floor',1,[.89,'height'],basic(2,1),{profile:chair}],
 plate:['餐盘',2,'surface',0,[.26,'width'],basic(0,0,1)],
 bathtub:['浴缸',3,'floor',3,[1.64,'depth'],basic(1,0,7),{profile:interact(['洗澡'],[[0,.49,0]],120)}],
 washbasin:['洗手台',3,'floor',3,[.88,'height'],basic(2,0,3)],
 toilet:['马桶',3,'floor',3,[.73,'height'],basic(0,0,5)],
 mirror:['镜子',3,'wall',2,[.59,'width'],basic(1,0,1),{profile:interact(['查看外观','调整姿势'],[[0,0,.9]],30)}],
 shelf:['低置物架',3,'floor',2,[.73,'height'],basic(3),{surface:'cabinet'}],
 desk:['书桌',4,'floor',2,[1.31,'width'],basic(5),{surface:'table',doors:true,profile:interact(['阅读','学习','工作','喝水'],[[0,0,.8]],120)}],
 'desk-chair':['椅子',4,'floor',1,[.88,'height'],basic(2,1),{profile:chair}],
 'study-cabinet':['书柜',4,'floor',2,[1.39,'height'],basic(6),{doors:true}],
 books:['书籍',4,'surface',0,[.30,'width'],basic(1,1)],
 piano:['钢琴',4,'floor',2,[1.53,'width'],basic(7,2,2),{profile:interact(['弹奏'],[[0,0,.86]],150)}],
 vase:['花瓶',5,'surface',3,[.29,'height'],basic(0,0,1)],
 plant:['盆栽',5,'surface',0,[.35,'height'],{stone:1,flower:1}],
 frame:['画框',5,'wall',2,[.53,'width'],basic(1,1)],
 curtains:['双幅窗帘',5,'window',1,[1.01,'width'],basic(1,4),{switch:'curtains'}],
 candle:['蜡烛',8,'surface',0,[.25,'height'],basic(0,1,1),{switch:'flame'}],
 clock:['挂钟',5,'wall',2,[.42,'width'],basic(1,0,1)],
 'ceiling-lamp':['吊灯',8,'ceiling',0,[.46,'width'],basic(1,1,2),{switch:'lamp'}],
 'wall-lamp':['壁灯',8,'wall',0,[.29,'width'],basic(1,0,1),{switch:'lamp'}],
 'pet-bed':['宠物窝',5,'floor',1,[.76,'width'],basic(1,4),{profile:interact(['宠物休息'],[[0,0,0]],120),petBed:true}],
};
export function materialChannel(name,spec){
 if(spec.placement==='rug'||spec.switch==='curtains'&&/couch/.test(name))return 'fabric';
 if(spec.id==='vase')return 'ceramic';
 if(/wood|oak|timber/.test(name))return 'wood';
 if(/carpet|cloth|fabric|linen|velvet|upholstery|cushion/.test(name))return spec.palette===3?'ceramic':'fabric';
 if(/metal|iron|brass|steel/.test(name))return 'metal';
 if(/ceramic|porcelain/.test(name))return 'ceramic';
 return null;
}
export const furnitureCatalog=Object.fromEntries(Object.entries(specs).flatMap(([id,[name,category,placement,palette,[measure,axis],cost,options]])=>{
 const asset=furnitureAssets[id];
 if(!asset)return [];
 const [x,y,z,X,Y,Z]=asset.bounds,raw=[X-x,Y-y,Z-z],scale=measure/raw[['width','height','depth'].indexOf(axis)];
 const [width,height,depth]=raw.map(value=>value*scale);
 const data={id,name,category:furnitureCategories[category],placement,asset,palette,cost:kits[id]??cost,scale,width,height,depth,...options};
 return [[id,{...data,channels:[...new Set(asset.materials.map(material=>materialChannel(material.toLowerCase(),data)).filter(Boolean))]}]];
}));
export const furniturePresets=[
 {id:'bedroom',name:'简约木屋卧室',items:[['single-bed',.22,.3,0],['nightstand',.48,.22,0],['table-lamp',0,0,0,1],['rug',.62,.66,0]]},
 {id:'living',name:'温馨田园客厅',items:[['sofa',.48,.18,0],['coffee-table',.48,.56,0],['rug',.48,.54,0],['floor-lamp',.83,.22,0],['plant',0,0,0,1]]},
 {id:'kitchen',name:'原木厨房',items:[['kitchen-cabinet',.25,.12,0],['stove',.73,.12,0],['dining-table',.48,.62,0],['dining-chair',.5,.93,Math.PI],['plate',0,0,0,2]]},
 {id:'study',name:'森林书房',items:[['desk',.54,.22,0],['desk-chair',.52,.51,Math.PI],['bookcase',.82,.77,Math.PI],['books',0,0,0,0]]},
];
export const modelUrl=id=>new URL('./assets/furniture/'+id+'.glb',import.meta.url).href;
export const thumbUrl=id=>new URL('./assets/furniture/'+id+'.webp',import.meta.url).href;

