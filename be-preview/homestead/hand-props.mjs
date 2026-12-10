// Original small, metre-scaled action props. They are not replacements for the
// existing furniture, avatar or inventory models. One shared palm mount.
import * as T from '../park-vendor/three.module.js';
import {ease} from './motion-rig.mjs?v=9';
const reading=new Set(['阅读','学习']),drink=new Set(['喝水']),food=new Set(['用餐','共同用餐']);
const toolNames={砍树:'axe',挖掘:'pick',除草:'sickle',锄地:'shovel',拾取:null};
export function propKind(name){
 if(reading.has(name))return 'book';if(drink.has(name))return 'cup';if(food.has(name))return 'fork';if(name==='烹饪')return 'spatula';if(name==='撑伞')return 'umbrella';if(name==='浇水'||name==='浇花')return 'water';if(name==='钓鱼')return 'rod';return toolNames[name]??null;
}
export function createHandProp(kind){
 const root=new T.Group(),parts=[],mat=c=>new T.MeshStandardMaterial({color:c,roughness:.85});
 function mesh(g,c,x=0,y=0,z=0,parent=root){const m=new T.Mesh(g,mat(c));m.position.set(x,y,z);parent.add(m);parts.push(m);return m}
 const box=(w,h,d,c,x,y,z,parent=root)=>mesh(new T.BoxGeometry(w,h,d),c,x,y,z,parent);
 const cyl=(a,b,h,c,x,y,z,parent=root)=>mesh(new T.CylinderGeometry(a,b,h,12),c,x,y,z,parent);
 const wood=0xa77f52,metal=0xc8cbd0,white=0xf7efd8;
 let page=null;
 if(kind==='book'){
  box(.19,.015,.135,0x94705b,0,0,0);for(const s of [-1,1]){box(.09,.013,.125,white,s*.045,.014,0);for(let i=0;i<4;i++)box(.052,.001,.002,0xd5c8aa,s*.045,.022,-.04+i*.02)}
  page=new T.Group();root.add(page);box(.09,.0015,.125,white,.045,.023,0,page);
 }else if(kind==='cup'){
  cyl(.048,.038,.075,0xc4d8d5,0,.035,0);cyl(.040,.040,.002,0x8fb8bd,0,.073,0);const ring=mesh(new T.TorusGeometry(.028,.006,6,16),0xc4d8d5,.051,.037,0);ring.rotation.y=Math.PI/2;
 }else if(kind==='fork'){
  box(.012,.008,.14,metal,0,0,.03);for(const k of [-1,0,1])box(.0027,.006,.033,metal,k*.006,0,.108);
 }else if(kind==='spatula'){box(.018,.015,.13,wood,0,0,.04);box(.053,.007,.065,0xcfb898,0,0,.13)}
 else if(kind==='umbrella'){
  cyl(.008,.008,.5,wood,0,.26,0);const canopy=mesh(new T.ConeGeometry(.34,.13,16,1),0xdcb1bf,0,.54,0);canopy.material.side=T.DoubleSide;
  for(let i=0;i<8;i++){const a=i*Math.PI/4;const rib=box(.003,.003,.34,0xe9c6cc,Math.sin(a)*.17,.50,Math.cos(a)*.17);rib.rotation.y=a}
 }else if(kind==='water'){
  cyl(.068,.063,.11,0x93b7a0,0,-.045,0);const spout=cyl(.012,.017,.15,0x93b7a0,0,-.036,.104);spout.rotation.x=Math.PI/2.8;const ring=mesh(new T.TorusGeometry(.054,.008,6,16),0x729784,0,.04,-.01);ring.rotation.y=Math.PI/2;
 }else if(kind==='rod'){const rod=cyl(.003,.009,.77,wood,0,.27,.035);rod.rotation.x=Math.PI/5;const line=box(.001,.48,.001,0xddd8cc,0,.25,.26);box(.013,.03,.013,0xce806b,0,.007,.26)}
 else if(kind==='axe'||kind==='pick'||kind==='sickle'||kind==='shovel'){
  cyl(.012,.012,.27,wood,0,.045,0);if(kind==='axe')box(.10,.077,.024,metal,.036,.17,0);
  if(kind==='pick')box(.19,.026,.028,metal,0,.17,0);
  if(kind==='sickle'){const blade=mesh(new T.TorusGeometry(.063,.009,6,14,Math.PI*1.35),metal,.042,.145,0);blade.rotation.z=-.7}
  if(kind==='shovel')box(.078,.10,.026,metal,0,.19,0)
 }
 root.userData.flip=t=>{if(page){const f=t%5;page.rotation.z=f>3.8?-Math.PI*ease((f-3.8)/1.05):0}};
 root.userData.dispose=()=>{for(const o of parts){o.geometry.dispose();o.material.dispose()}root.removeFromParent()};
 return root;
}
export function propPose(rig,root,name,time,weight=1){
 const kind=propKind(name);if(!kind)return null;
 let right=[-.15,.53,.18],left=null,tilt=0;
 if(kind==='book'){right=[-.09,.52,.20];left=[.09,.52,.20];tilt=-.34}
 if(kind==='cup'){const drink=ease(Math.min(1,time%5/1.3))*ease(Math.min(1,(5-time%5)/1.1));right=[-.13,.51+drink*.18,.19];tilt=-drink*.35}
 if(kind==='fork'){const eat=(1+Math.sin(time*2.5))*.5;right=[-.13,.48+eat*.17,.19];tilt=-eat*.6}
 if(kind==='spatula'){right=[-.17,.49,.20+Math.sin(time*5)*.045];tilt=.25*Math.sin(time*5)}
 if(kind==='umbrella')right=[-.19,.66,.12];
 if(kind==='water'){right=[-.16,.43,.21];tilt=-.7*(.5+.5*Math.sin(time*2))}
 if(kind==='rod'){right=[-.17,.55,.16];tilt=.45}
 if(['axe','pick','shovel','sickle'].includes(kind)){const swing=(1+Math.sin(time*5))*.5;right=[-.16,.43+swing*.31,.20];tilt=-.6+swing*1.45}
 rig.localHand('right',...right,weight);if(left)rig.localHand('left',...left,weight);
 const a=rig.hand('right')?.palm,b=left?rig.hand('left')?.palm:null;if(!a)return null;
 const p=b?a.clone().lerp(b,.5):a;
 return {kind,position:root.worldToLocal(p),tilt};
}
