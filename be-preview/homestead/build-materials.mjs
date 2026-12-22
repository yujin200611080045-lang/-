export const materials={
 limestone:{label:'暖白精饰石材',stock:'stone',color:'#e5dfd1',texture:'smooth',parts:['wall','floor','roof','column'],rates:{wall:1.25,floor:1.1,roof:1.1,column:1.2}},
 walnut:{label:'深色精饰木材',stock:'plank',color:'#654b3d',texture:'grain',parts:['wall','floor','column'],rates:{wall:1.3,floor:1.25,column:1.2}},
 log:{label:'原木墙材',stock:'log',color:'#ae7951',texture:'logs',parts:['wall','column'],rates:{wall:.65,column:.65}},
 pine:{label:'普通木板',stock:'plank',color:'#c59764',texture:'grain',parts:['wall','floor','roof','column'],rates:{wall:.52,floor:.6,roof:.6,column:.48}},
 fieldstone:{label:'天然石料',stock:'stone',color:'#9b9b89',texture:'stone',parts:['wall','floor','roof','column'],rates:{wall:.68,floor:.6,roof:.72,column:.65}},
 thatch:{label:'植物纤维',stock:'fiber',color:'#c4ae72',texture:'weave',parts:['wall','floor','roof'],rates:{wall:.64,floor:.6,roof:.72}},
 twig:{label:'树枝',stock:'branch',color:'#aa825a',texture:'grain',parts:['wall','floor','roof','column'],rates:{wall:.57,floor:.55,roof:.66,column:.58}},
 marble:{label:'大理石',stock:'marble',color:'#e4e0d5',texture:'stone',parts:['wall','floor','column'],rates:{wall:1,floor:1,column:1},locked:true},
 hardwood:{label:'高级实木',stock:'hardwood',color:'#91644d',texture:'grain',parts:['wall','floor','column'],rates:{wall:1,floor:1,column:1},locked:true},
 masonry:{label:'石砖',stock:'brick',color:'#b38e7a',texture:'brick',parts:['wall','floor'],rates:{wall:1,floor:1}},
 glass:{label:'玻璃',stock:'glass',color:'#c5dddd',texture:'glass',parts:['wall','window'],rates:{wall:1,window:1},locked:true},
 stained:{label:'彩绘玻璃',stock:'stainedGlass',color:'#9cbdc2',texture:'glass',parts:['window'],rates:{window:1},locked:true},
 ceramic:{label:'陶瓷砖',stock:'ceramic',color:'#e1cba7',texture:'stone',parts:['floor','wall'],rates:{floor:1,wall:1},locked:true},
 metal:{label:'金属',stock:'metal',color:'#a4a7a6',texture:'metal',parts:['roof','column'],rates:{roof:1,column:1},locked:true},
 tile:{label:'高级屋顶瓦片',stock:'roofTile',color:'#a56650',texture:'weave',parts:['roof'],rates:{roof:1},locked:true},
};
export function materialFor(id,part,fallback='pine'){
 const candidate=Object.hasOwn(materials,id)?materials[id]:null;
 return candidate&&!candidate.locked&&candidate.parts.includes(part)?id:fallback;
}
export const roofTypes={flat:'平屋顶',gable:'双坡屋顶',shed:'单坡屋顶',hip:'四坡屋顶',mansard:'曼萨尔屋顶',terrace:'露台'};
export const frameStyles={plain:'简木框',trim:'加厚框',lattice:'格栅框',timber:'半木构架',heritage:'哥特窗框（外部组件）',panoramic:'现代落地窗',slatted:'现代木格栅'};
