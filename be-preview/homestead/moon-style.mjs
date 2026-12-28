// Separate finish overrides allow switching back to the original imported piece.
export const palette={
 glass:['镜面','#adbfbd'],china:['瓷釉','#a5bcb1'],leaf:['青绿','#526e61'],
 wood:['木框','#342b29'],fabric:['软包','#eadfcf'],accent:['靠枕','#c4ae98'],
 stone:['石面','#d9cabb'],moon:['月纹','#f1dfbb'],metal:['金属','#a88860'],paper:['灯罩','#fff0d1']
};
export const moonNames={'retro-fridge':'嵌入式冰箱',monstera:'迎客松','snake-plant':'马醉木',plant:'文竹',tapestry:'山水挂画','study-cabinet':'博古架',curtains:'素纱帘','shower-unit':'玻璃淋浴间'};
export const moonAlternates={piano:'古琴与琴案',bookcase:'月洞格栅屏风'};
const groups=[
 [['retro-fridge','sink'],'wood stone metal'],[['stove'],'wood stone glass metal'],
 [['piano'],'wood paper metal'],[['monstera','snake-plant'],'wood leaf china'],
 [['shower-unit'],'stone glass metal'],[['toilet'],'china stone metal'],[['bathtub'],'china metal'],
 [['curtains'],'metal fabric'],[['plate'],'china metal'],[['folded-towels'],'fabric accent'],
 [['vanity'],'wood metal glass stone'],[['mirror'],'wood metal glass'],
 [['shelf','study-cabinet'],'wood metal'],[['bench'],'wood fabric accent'],
 [['washbasin'],'wood metal stone china'],[['books','ceiling-lamp','portable-lantern'],'wood paper metal'],
 [['vase'],'china metal'],[['plant'],'china metal leaf'],
 [['frame','tapestry'],'wood paper metal stone leaf'],
 [['rug','pet-bed','cushion'],'fabric accent'],
 [['sofa','double-bed'],'wood fabric accent metal'],[['single-bed'],'wood fabric accent'],
 [['armchair','desk-chair','dining-chair'],'wood fabric accent'],
 [['coffee-table'],'wood stone metal china'],[['dining-table','desk'],'wood stone'],
 [['nightstand','wardrobe'],'wood moon'],
 [['kitchen-cabinet'],'wood moon stone'],[['bookcase'],'wood metal'],
 [['floor-lamp','table-lamp'],'wood paper metal']
];
export const moonParts=Object.fromEntries(groups.flatMap(([ids,s])=>ids.map(id=>[id,s.split(' ')])));
export function readMoon(row){
 const keys=moonParts[row.modelId];
 if(!Array.isArray(keys)||!row.moon||typeof row.moon!=='object')return {};
 return {moon:{enabled:row.moon.enabled===true,...(moonAlternates[row.modelId]&&row.moon.alternate===true?{alternate:true}:{}),...(row.modelId==='coffee-table'?{tea:row.moon.tea===true}:{}),...Object.fromEntries(keys.filter(k=>/^#[0-9a-f]{6}$/i.test(row.moon[k])).map(k=>[k,row.moon[k]]))}};
}
export const moonTops=[[-.181,.027,.29,0],[.312,-.092,.211,-.092]];
export const roundTable=row=>row?.modelId==='coffee-table'&&row.moon?.enabled;
export const topAt=(x,z)=>moonTops.find(([u,v,r])=>Math.hypot(x-u,z-v)<=r);

// Keep the original catalogue immutable. The same dimensions drive mesh,
// surface anchors, editor snapping, seat coordinates and walking collisions.
const sizes={bench:{height:.95},sofa:{width:2.2},'dining-chair':{width:.48,depth:.46},'dining-table':{height:.75},desk:{height:.73}};
export function moonSize(spec){
 const size=sizes[spec?.id];
 return size?{...spec,...size}:spec;
}
