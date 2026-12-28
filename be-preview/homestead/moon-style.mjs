// Separate finish overrides allow switching back to the original imported piece.
export const palette={
 wood:['木框','#342b29'],fabric:['软包','#eadfcf'],accent:['靠枕','#c4ae98'],
 stone:['石面','#d9cabb'],moon:['月纹','#f1dfbb'],metal:['金属','#a88860'],paper:['灯罩','#fff0d1']
};
const groups=[
 [['sofa','double-bed','single-bed'],'wood fabric accent'],
 [['armchair','desk-chair','dining-chair'],'wood fabric accent'],
 [['coffee-table','dining-table','desk'],'wood stone'],
 [['nightstand','wardrobe','kitchen-cabinet'],'wood moon'],
 [['bookcase'],'wood metal'],
 [['floor-lamp','table-lamp'],'wood paper metal']
];
export const moonParts=Object.fromEntries(groups.flatMap(([ids,s])=>ids.map(id=>[id,s.split(' ')])));
export function readMoon(row){
 const keys=moonParts[row.modelId];
 if(!Array.isArray(keys)||!row.moon||typeof row.moon!=='object')return {};
 return {moon:{enabled:row.moon.enabled===true,...Object.fromEntries(keys.filter(k=>/^#[0-9a-f]{6}$/i.test(row.moon[k])).map(k=>[k,row.moon[k]]))}};
}
export const moonTops=[[-.181,.027,.29,0],[.312,-.092,.211,-.092]];
export const roundTable=row=>row?.modelId==='coffee-table'&&row.moon?.enabled;
export const topAt=(x,z)=>moonTops.find(([u,v,r])=>Math.hypot(x-u,z-v)<=r);

// Keep the original catalogue immutable. The same dimensions drive mesh,
// surface anchors, editor snapping, seat coordinates and walking collisions.
const sizes={sofa:{width:2.2},'dining-chair':{width:.48,depth:.46},'dining-table':{height:.75},desk:{height:.73}};
export function moonSize(spec){
 const size=sizes[spec?.id];
 return size?{...spec,...size}:spec;
}
