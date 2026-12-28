import * as T from '../park-vendor/three.module.js';
import {createMoon} from './moon-model.mjs?v=5';
import {moonAlternates,moonNames,moonParts,moonSize,palette} from './moon-style.mjs?v=5';
import {furnitureCatalog as catalog} from './furniture-catalog.mjs?v=8';
const suites=[
 ['松石餐厨',[['retro-fridge',-1.43],['sink',-.459],['kitchen-cabinet',.395],['stove',1.27],['plant',.32,.05,.91]]],
 ['水墨浴室',[['shower-unit',-1.03],['washbasin',.04,-.34],['mirror',.04,-.52,1],['toilet',.84,-.16]]],
 ['青瓷与松',[['monstera',-.56],['snake-plant',.42],['shelf',1.15],['plant',1.16,0,.73]]],
 ['琴室',[['piano'],['bookcase',-1.31,-.35,0,.39,true],['monstera',1.33]]],
 ['听弦 · 古琴与琴案',[['piano',0,0,0,0,true],['bookcase',-1.28,-.35,0,.47,true],['tapestry',.14,-.52,.92],['snake-plant',1.13]]],
 ['窗下博古',[['curtains',-.82,-.37,.66],['study-cabinet',.5],['vase',.76,0,.5],['plant',.23,0,1.39]]],
 ['临窗小坐',[['sofa'],['floor-lamp',-1.39,-.1],['rug',0,.89],['coffee-table',0,.93,.024],['portable-lantern',-.18,.96,.389],['armchair',1.53,.74,0,-1.04],['tapestry',-.22,-.49,1.01]]],
 ['妆台晨光',[['vanity'],['desk-chair',.26,.68,0,-2.48],['vase',-.36,.03,.78],['shelf',-.99,0],['plant',-1,0,.73],['books',-1.1,0,.301]]],
 ['书房一角',[['study-cabinet',-.88,-.56],['desk',.52,.47],['desk-chair',.84,-.16,0,-.23],['books',-.91,-.56,.797],['books',-.7,-.56,1.094],['table-lamp',1,.43,.73],['plant',.06,.48,.73],['frame',.69,-.72,.99]]],
 ['月下安眠',[['double-bed'],['nightstand',-1.24,-.72],['table-lamp',-1.24,-.72,.545],['nightstand',1.24,-.72],['plant',1.24,-.72,.545],['pet-bed',1.38,.58],['frame',0,-1.15,.91]]],
 ['茶室午后',[['bench'],['cushion',.22,-.12,.437],['coffee-table',0,.96],['vase',-.18,.98,.365],['ceiling-lamp',-.92,.16,1.32],['shelf',1.14,0],['plant',1.15,0,.73]]],
 ['盥洗区',[['washbasin'],['mirror',0,-.2,1],['shelf',.72,0],['plant',.76,0,.73]]],
 ['围桌晚餐',[['dining-table'],['dining-chair',-1.02,0,0,1.57],['dining-chair',1.02,0,0,-1.57],['ceiling-lamp',0,0,1.35],['vase',0,0,.75]]]
];
const ids=Object.keys(moonParts),items=[...suites,...ids.map(id=>[moonNames[id]??catalog[id].name,[[id]]]),...Object.entries(moonAlternates).map(([id,label])=>[label,[[id,0,0,0,0,true]]])];
const $=selector=>document.querySelector(selector),menu=$('#menu'),canvas=$('canvas'),hint=$('#hint');
for(const [i,[name]] of items.entries())menu.add(new Option((i<suites.length?'搭配 · ':'单件 · ')+name,i));
let renderer;
try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})}catch(e){hint.textContent='当前无法启动三维预览，请在支持 WebGL 的浏览器中打开';throw e}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,80),stage=new T.Group();
const key=new T.DirectionalLight(0xfff4e9,2.05);key.position.set(4,6,3);
const rim=new T.DirectionalLight(0xfffafa,1.25);rim.position.set(-3,2,-4);
scene.add(stage,key,rim,new T.HemisphereLight(0xfffbf7,0xe3dcd7,1.62));
const shade=document.createElement('canvas');shade.width=shade.height=128;
const ctx=shade.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64);
gradient.addColorStop(0,'#34282052');gradient.addColorStop(.55,'#34282024');gradient.addColorStop(1,'#34282000');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
const map=new T.CanvasTexture(shade);
let index=0,yaw,pitch,size,zoom=1,lastSuite=0,drag,frame=0;
const colors={};
let tea=true;
function draw(){
 frame=0;
 const w=canvas.clientWidth,h=canvas.clientHeight,a=w/h;
 if(!size||!w||!h)return;
 const extent=Math.max(size.y*Math.cos(pitch)+Math.hypot(size.z,size.x)*Math.abs(Math.sin(pitch)),Math.hypot(size.x,size.z)/a)*.57/zoom;
 Object.assign(camera,{left:-extent*a,right:extent*a,top:extent,bottom:-extent});
 camera.position.setFromSphericalCoords(10,Math.PI/2-pitch,yaw);camera.lookAt(0,0,0);camera.updateProjectionMatrix();renderer.render(scene,camera);
}
function refresh(){if(!frame)frame=requestAnimationFrame(draw)}
function resize(){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);refresh()}
function tint(){stage.traverse(o=>{const k=o.material?.name;if(k&&palette[k])o.material.color.set(colors[k]??o.material.userData.moonDefault??palette[k][1])});refresh()}
function show(i){
 index=(i+items.length)%items.length;menu.value=String(index);
 const [name,layout]=items[index],group=index<suites.length;
 if(group)lastSuite=index;
 stage.traverse(o=>{if(o.isMesh){o.material.dispose();o.geometry.dispose()}});stage.clear();stage.position.set(0,0,0);
 const finishes=new Set(),keys=new Set(),bounds=new T.Box3(),parts=$('#parts');parts.replaceChildren();
 function button(text,to){const b=document.createElement('button');b.textContent=text;b.onclick=()=>show(to);parts.append(b)}
 if(!group)button('回到搭配',lastSuite);
 if(!group&&layout[0][0]==='coffee-table'){
  const b=document.createElement('button');b.textContent=tea?'收起茶具':'摆上茶具';
  b.onclick=()=>{const pose=[yaw,pitch,zoom];tea=!tea;show(index);[yaw,pitch,zoom]=pose;refresh()};parts.append(b);
 }
 for(const [id,x=0,z=0,y=0,angle=0,alternate=false] of layout){
  const spec=moonSize(catalog[id]),model=createMoon(spec,!group&&tea,alternate);
  model.position.set(x,y,z);model.rotation.y=angle;stage.add(model);bounds.expandByObject(model);model.traverse(o=>{if(o.isMesh)finishes.add(o.material.name)});
  if(group&&!keys.has(id))button(alternate?moonAlternates[id]:moonNames[id]??spec.name,suites.length+(alternate?ids.length+Object.keys(moonAlternates).indexOf(id):ids.indexOf(id)));keys.add(id);
  if(['floor','surface'].includes(spec.placement)){
   const shadow=new T.Mesh(new T.PlaneGeometry(spec.width*1.64,spec.depth*1.58),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
   shadow.rotation.order='YXZ';shadow.rotation.set(-Math.PI/2,angle,0);shadow.position.set(x,y+.001,z);stage.add(shadow);
  }
 }
 size=bounds.getSize(new T.Vector3());stage.position.copy(bounds.getCenter(new T.Vector3())).negate();
 yaw=.35;pitch=.24;zoom=1;
 $('h2').textContent=name;
 $('small').textContent=group?keys.size+' 件不同款式 · 点下方单件细看':'宽 × 深 × 高  '+[size.x,size.z,layout[0][0]==='coffee-table'?catalog['coffee-table'].height:size.y].map(v=>Math.round(v*100)).join(' × ')+' cm';
 const panel=$('#colors');panel.replaceChildren();
 for(const k of finishes){
  const label=document.createElement('label'),input=document.createElement('input');input.type='color';input.value=colors[k]??palette[k][1];
  input.oninput=()=>{colors[k]=input.value;tint()};label.append(input,({paper:'纸面',accent:'配色',fabric:'织物'})[k]??palette[k][0]);panel.append(label);
 }
 hint.textContent='拖动旋转 · 轻点放大或缩小';tint();
}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]};
canvas.onpointermove=e=>{if(!drag)return;yaw=drag[2]-(e.clientX-drag[0])*.012;pitch=Math.min(1.48,Math.max(-.32,drag[3]+(e.clientY-drag[1])*.009));refresh()};
canvas.onpointerup=e=>{if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5)zoom=zoom===1?1.5:1;drag=null;refresh()};
canvas.onpointercancel=()=>{drag=null};
menu.onchange=()=>show(+menu.value);$('#prev').onclick=()=>show(index-1);$('#next').onclick=()=>show(index+1);
$('#reset').onclick=()=>{for(const k in colors)delete colors[k];show(index)};
new ResizeObserver(resize).observe(canvas);resize();show(0);
