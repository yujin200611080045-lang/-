import {createRefinedMoon} from './moon-refined.mjs?v=2';
import * as T from '../park-vendor/three.module.js';
import {palette,moonSize} from './moon-style.mjs?v=6';

// Dimensions are in metres. Merge static parts by finish and moving parent.
// The view shares the immutable template; each item owns its own materials.
export function createMoon(spec,tea=true,alternate=false){
 if(['sofa','armchair','double-bed','coffee-table'].includes(spec.id))return createRefinedMoon(spec,tea);
 spec=moonSize(spec);
 const {id,width:w,height:h,depth:d}=spec,root=new T.Group(),groups=new Map();
 const pi=Math.PI;
 function add(k,g,x,y,z,parent=root){
  g.translate(x,y,z);
  if(!groups.has(parent))groups.set(parent,new Map());
  const set=groups.get(parent);
  if(!set.has(k))set.set(k,[]);
  set.get(k).push(g);
 }
 function block(k,x,y,z,a,b,c,r=0,parent=root){
  if(!r)return add(k,new T.BoxGeometry(a,b,c),x,y,z,parent);
  r=Math.min(r,a*.49,b*.49,c*.49);
  const s=new T.Shape(),u=a/2-r,v=b/2-r;
  s.moveTo(-u,-v);s.lineTo(u,-v);s.lineTo(u,v);s.lineTo(-u,v);s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:c-2*r,bevelSegments:3,bevelThickness:r,bevelSize:r,curveSegments:4});
  g.translate(0,0,-c/2+r);add(k,g,x,y,z,parent);
 }
 function disk(k,x,y,z,r,b){add(k,new T.CylinderGeometry(r,r,b,28),x,y,z)}
 function moving(name,x,y,z){
  const p=new T.Group();p.name=name;p.position.set(x,y,z);root.add(p);return p;
 }
 function arch(base,top,z){
  const r=w*.46,ry=top-base-.024;
  const curve=new T.EllipseCurve(0,base,r,ry,0,pi);
  const pts=curve.getPoints(22).map(p=>new T.Vector3(p.x,p.y,z));
  add('wood',new T.TubeGeometry(new T.CatmullRomCurve3(pts),32,.023,8,false),0,0,0);
  for(const side of [-1,1])for(const f of [.62,.74,.85]){
   const b=ry*Math.sqrt(1-f*f);
   block('wood',side*r*f,base+b/2,z,.014,b,.016);
  }
 }
 // Keep the catalogue footprint and the existing switch / door pivots.
 function rod(k,a,b,r,tip=r){
  const p=new T.Vector3(...a),q=new T.Vector3(...b),v=q.clone().sub(p),mid=p.lerp(q,.5);
  const g=new T.CylinderGeometry(tip,r,v.length(),6).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
  add(k,g,mid.x,mid.y,mid.z);
 }
 function oval(k,x,y,z,a,b,c){
  add(k,new T.SphereGeometry(1,12,7).scale(a,b,c),x,y,z);
 }
 function vessel(k,x,y,z,a,b,c,profile){
  const g=new T.LatheGeometry(profile.map(([u,v])=>new T.Vector2(u,v)),20).scale(a,b,c);
  add(k,g,x,y,z);
 }
 if(id==='retro-fridge'){
  block('wood',0,h/2,-.033,w,h,d-.066,.018);
  for(const [y,H] of [[.208,.324],[.679,.615]]){
   block('stone',0,h*y,d/2-.034,w-.039,h*H,.063,.016);
   block('metal',-w*.315,h*y,d/2-.001,.013,H*h*.49,.009);
  }
  for(let i=-4;i<=4;i++)block('metal',i*.063,.038,d/2-.065,.041,.007,.004);
 }else if(id==='stove'||id==='sink'){
  const basin=id==='sink',top=.91;
  block('wood',0,.047,0,w*.91,.094,d*.87);
  block('wood',0,.465,-d*.46,w,.75,.045);
  for(const side of [-1,1]){
   block('wood',side*(w/2-.019),.465,0,.038,.75,d-.085);
   const door=moving(side<0?'doorLeft':'doorRight',side*(w/2-.012),.465,d/2-.037);
   block('wood',-side*(w*.25-.008),0,0,w*.5-.016,.746,.038,.009,door);
   block('metal',-side*(w*.5-.068),.218,.025,.012,.19,.012,0,door);
  }
  block('wood',0,.105,0,w,.03,d-.055);
  if(basin){
   for(const side of [-1,1]){
    block('stone',side*w*.415,top-.035,0,w*.17,.07,d);
    block('stone',0,top-.035,side*d*.392,w*.66,.07,d*.216);
    block('metal',side*w*.32,.806,0,.018,.19,d*.57);
    block('metal',0,.806,side*d*.275,w*.64,.19,.018);
   }
   block('metal',0,.712,0,w*.66,.02,d*.58);
   disk('wood',0,.725,0,.036,.005);
   // Low deck-mounted mixer stays below the rear window sightline.
   block('metal',0,.923,-d*.263,.052,.032,.243,.01);
  }else{
   block('stone',0,top-.04,0,w,.06,d,.012);
   block('glass',0,top-.013,0,w*.86,.01,d*.73);
   for(const side of [-1,1]){
    add('metal',new T.TorusGeometry(.132,.004,4,20).rotateX(pi/2),side*.187,.906,-.04);
    disk('metal',side*.065,.906,.205,.021,.008);
   }
  }
 }else if(id==='shower-unit'){
  block('stone',0,.035,0,w,.07,d,.02);
  block('stone',0,h/2,-d/2+.027,w,h,.052);
  for(const side of [-1,1]){
   const x=side*(w/2-.018);
   block('glass',x,.985,0,.009,1.83,d-.046);
   for(const z of [-d/2+.048,d/2-.02])block('metal',x,.986,z,.025,1.84,.026);
   block('metal',x,1.91,0,.024,.022,d);
  }
  block('glass',-w*.267,.985,d/2-.022,w*.425,1.83,.01);
  block('metal',-w*.049,.985,d/2-.022,.016,1.84,.025);
  block('metal',0,1.91,d/2-.02,w,.022,.03);
  disk('metal',0,1.448,-.48,.014,.985);
  block('metal',0,1.94,-.301,.028,.026,.387);
  disk('metal',0,1.912,-.12,.136,.037);
  block('metal',0,.965,-.48,.27,.055,.068,.012);
  block('metal',0,.073,-.38,.62,.006,.046);
 }else if(id==='toilet'){
  block('china',0,h*.5,-d*.37,w*.94,h,d*.26,.085);
  block('metal',0,h-.09,-d*.237,.13,.043,.009,.004);
  vessel('china',0,0,.076,w*.49,.425,d*.39,[[0,0],[.65,0],[.68,.35],[.99,.74],[1,.94],[.9,1],[0,1]]);
  oval('stone',0,.438,.077,w*.478,.027,d*.37);
 }else if(id==='bathtub'){
  vessel('china',0,0,0,w*.47,h*.82,d*.475,[[0,0],[.65,0],[.78,.09],[.92,.42],[1,.97],[.985,1],[.922,1],[.83,.5],[.72,.22],[.57,.17],[0,.17]]);
  disk('metal',w*.19,.176,0,.048,.012);
  disk('metal',-w*.477,h*.485,0,.028,h*.97);
  block('metal',-w*.408,h*.971,0,w*.157,.053,.054,.012);
 }else if(id==='piano'){
  if(alternate){
   // Seven silk strings over a tapered soundboard and a separate trestle.
   for(const side of [-1,1]){
    const x=side*.553;
    block('wood',x,.347,0,.084,.694,.39,.016);
    block('wood',x,.04,0,.12,.08,.59,.018);
    block('metal',x,.608,0,.091,.015,.406);
   }
   block('wood',0,.675,0,w,.07,.61,.021);
   block('wood',0,.74,0,1.31,.066,.224,.03);
   for(const x of [-.586,.586])block('metal',x,.781,0,.015,.021,.177);
   for(let i=-3;i<=3;i++)block('paper',0,.793,i*.019,1.224,.002,.002);
   for(let i=0;i<13;i++)disk('paper',-.52+i*.086,.774,-.083,.005,.003);
  }else{
   block('wood',0,h*.5,-d*.285,w*.98,h,d*.4,.024);
   block('wood',0,h-.023,-d*.285,w,.046,d*.43,.015);
   block('wood',0,.68,.029,w,.102,.51,.022);
   block('metal',0,.977,-.093,w*.87,.009,.018);
   for(const side of [-1,1]){
    block('wood',side*w*.461,.338,.177,.088,.676,.112,.018);
    block('wood',side*w*.461,.054,.01,.117,.108,.61,.02);
   }
   for(let i=0;i<36;i++){
    const x=(i-17.5)*.037;
    block('paper',x,.752,.167,.035,.044,.22);
    if(i<35&&![2,6].includes(i%7))block('wood',x+.0185,.785,.126,.021,.023,.134);
   }
   for(const x of [-.076,0,.076])block('metal',x,.08,-.037,.037,.018,.15);
  }
 }else if(id==='monstera'||id==='snake-plant'){
  const pine=id==='monstera',r=w*(pine?.32:.4),base=pine?.207:.335;
  vessel('china',0,0,0,r,base,r*.87,[[0,0],[.59,0],[.62,.15],[.83,.31],[1,.91],[.98,1],[.88,1],[.85,.84],[0,.84]]);
  oval('leaf',0,base*.88,0,r*.87,.039,r*.71);
  if(pine){
   const stem=[[0,.17,0],[-.09,.34,0],[.025,.526,0],[.061,.648,0],[-.055,.83,0]];
   for(let i=1;i<stem.length;i++)rod('wood',stem[i-1],stem[i],.042-i*.006,.038-i*.006);
   for(const [n,x,y,z,R] of [[1,.24,.422,-.02,.195],[2,-.258,.58,.02,.193],[3,.223,.68,.044,.16],[3,-.13,.70,-.14,.13],[4,-.055,.839,0,.191]]){
    const knot=[x*.75,y-.058,z];
    rod('wood',stem[n],knot,.016,.01);rod('wood',knot,[x,y,z],.011,.007);
    oval('leaf',x,y,z,R,.058,R*.76);
    oval('leaf',x*.92,y+.026,z+.021,R*.73,.051,R*.59);
   }
  }else for(let i=0;i<5;i++){
   const a=i*2.4,x=.147*Math.cos(a),z=.161*Math.sin(a),y=h-.074-i*.09;
   rod('wood',[0,.29,0],[x,y,z],.009,.004);
   for(let j=0;j<8;j++){
    const b=j*2.4;
    add('leaf',new T.OctahedronGeometry(1).scale(.028,.067,.014).rotateZ(-.97).translate(.047,.032,0).rotateY(b),x,y-j*.036,z);
   }
  }
 }else if(id==='plate'){
  vessel('china',0,0,0,w/2,h,d/2,[[0,0],[.68,0],[1,.83],[.99,1],[.68,.27],[0,.27]]);
  add('metal',new T.TorusGeometry(w*.489,.0016,3,24).rotateX(pi/2),0,h*.93,0);
 }else if(id==='folded-towels'){
  for(let i=0;i<3;i++)block(i===1?'accent':'fabric',0,h*(i+.5)/3,0,w-i*.013,h/3,d-i*.012,.018);
 }else if(id==='curtains'){
  rod('metal',[-w/2,h-.018,0],[w/2,h-.018,0],.012);
  for(const side of [-1,1]){
   const pos=[],index=[];
   for(let i=0;i<=36;i++){
    const x=side*(.012+(w*.48-.012)*i/36),z=.041*Math.cos(i*pi/3);
    pos.push(x,.013+.006*Math.sin(i*pi/3),z,x,h-.023,z*.77);
    const n=2*i;if(i)index.push(n-2,n-1,n,n,n-1,n+1);
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(index);g.computeVertexNormals();add('fabric',g,0,0,0);
  }
 }else if(id==='bookcase'&&alternate){
  for(const side of [-1,1]){
   block('wood',side*(w/2-.021),h/2,0,.042,h,.045);
   block('wood',side*(w/2-.061),.041,0,.11,.082,d,.014);
   block('wood',0,h/2+side*(h/2-.097),0,w,.039,.048);
  }
  block('metal',0,h*.49,0,.012,h*.84,.018);
  for(let i=-5;i<=5;i++)if(i)block('wood',i*w*.077,h*.49,0,.016,h*.84,.021);
  add('metal',new T.TorusGeometry(.267,.013,5,36),0,h*.57,.026);
 }else if(['desk-chair','dining-chair'].includes(id)){
  const r=w*.5,t=Math.min(.046,w*.078),seat=spec.profile.spots[0][1]*h;
  const s=new T.Shape();
  s.moveTo(-r,d*.34);s.lineTo(-r,0);s.absellipse(0,0,r,d*.5,pi,2*pi,false,0);
  s.lineTo(r,d*.34);s.lineTo(r-t,d*.34);s.lineTo(r-t,0);
  s.absellipse(0,0,r-t,d*.5-t,2*pi,pi,true,0);s.lineTo(-r+t,d*.34);s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false,curveSegments:14}).rotateX(pi/2).translate(0,1,0);
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)*h*(.80-.38*pos.getZ(i)/d));
  g.computeVertexNormals();add('wood',g,0,0,0);
  disk('wood',0,seat*.35,.02,w*.36,seat*.7);
  add('fabric',new T.CylinderGeometry(1,1,seat*.32,28).scale(r-t-.006,1,d*.39),0,seat*.84,d*.102);
  block('accent',0,seat+(h-seat)*.42,-d*.278,w*.62,(h-seat)*.83,d*.17,.05);
 }else if(['wardrobe','nightstand','kitchen-cabinet'].includes(id)){
  const foot=h*.1,body=h-foot-(id==='kitchen-cabinet'?.065:0);
  if(id==='kitchen-cabinet')block('stone',0,h-.0325,0,w,.065,d,.011);
  block('wood',0,foot/2,0,w*.83,foot,d*.81,.012);
  block('wood',0,foot+body/2,-d*.46,w,body,d*.08,.025);
  for(const side of [-1,1]){
   block('wood',side*(w/2-.021),foot+body/2,-.021,.042,body,d-.045,.012);
   block('wood',0,foot+body/2+side*(body/2-.019),-.021,w-.08,.038,d-.045);
   const p=moving(side<0?'doorLeft':'doorRight',side*(w/2-.008),foot+body/2,d/2-.022);
   const a=w/2-.012;
   block('wood',-side*a/2,0,0,a,body-.006,.043,.018,p);
   const disc=new T.CircleGeometry(Math.min(w,body)*.39,24,side<0?pi/2:-pi/2,pi);
   add('moon',disc,-side*a,0,.0225,p);
  }
  block('wood',0,foot+body*.5,-.02,w-.08,.025,d-.08);
 }else if(id==='single-bed'){
  const top=h*.64;
  block('wood',0,.105,0,w*.85,.21,d*.87,.04);
  block('wood',0,.229,0,w,.072,d,.027);
  block('fabric',0,(top+.265)/2,.045,w*.974,top-.265,d-.096,.05);
  arch(.23,h,-d/2+.035);
  const count=1;
  for(let i=0;i<count;i++)block('accent',w*((i+.5)/count-.5),top+.062,-d*.327,w/count*.77,.135,.42,.061);
  const p=moving('moonQuilt',0,top,d/2-.035);
  block('fabric',0,.034,-d*.344,w*.99,.076,d*.688,.032,p);
 }else if(id==='floor-lamp'||id==='table-lamp'){
  const r=w*.49,cy=h-r;
  disk('wood',0,.026,0,w*.42,.052);
  disk('metal',0,cy/2,0,.012,cy);
  disk('wood',0,cy-r,.0,w*.22,.037);
  add('paper',new T.SphereGeometry(r,16,10),0,cy,0);
  for(let j=-3;j<=3;j++)add('metal',new T.TorusGeometry(Math.sqrt(1-j*j/16)*r,.0018,3,16).rotateX(pi/2),0,cy+j*r/4,0);
 }else if(id==='bookcase'){
  for(const sign of [-1,1])block('wood',sign*(w/2-.024),h/2,0,.048,h,d,.015);
  for(let i=0;i<5;i++)block('wood',0,.07+i*(h-.093)/4,0,w-.08,.045,d);
  for(let i=0;i<4;i++)block('metal',(i%2?1:-1)*w*.19,.07+(i+.5)*(h-.093)/4,0,.016,(h-.093)/4,d*.92);
 }else if(id==='desk'||id==='dining-table'){
  block('stone',0,h-.03,0,w,.06,d,.024);
  for(const side of [-1,1])block('wood',side*w*.38,(h-.06)/2,0,w*.09,h-.06,d*.79,.04);
  if(id==='desk')block('wood',0,0,0,w*.6,.082,d*.7,.014,moving('drawer',0,h-.105,.015));
 }else if(id==='vanity'||id==='mirror'){
  const standalone=id==='mirror',r=standalone?w*.48:.305,cy=standalone?h*.5:h-r,z=standalone?0:-d/2+.04;
  if(!standalone){
   for(const side of [-1,1]){
    block('wood',side*w*.415,.37,0,.052,.74,d*.82,.019);
    block('wood',side*w*.24,.677,0,w*.47,.11,d*.93,.012);
    block('metal',side*w*.24,.68,d*.47,.09,.009,.012);
   }
   block('stone',0,.757,0,w,.046,d,.016);
   block('wood',0,.824,z,.072,.1,.032);
  }else block('wood',0,cy,-.043,w*.24,h,.046,.018);
  add('wood',new T.CylinderGeometry(r,r,.037,28).rotateX(pi/2),0,cy,z);
  add('glass',new T.CircleGeometry(r-.019,28),0,cy,z+.019);
  add('metal',new T.TorusGeometry(r-.018,.005,4,28),0,cy,z+.02);
 }else if(id==='bench'){
  const y=h*.46;
  for(const side of [-1,1]){
   for(const end of [-1,1])block('wood',side*w*.43,(y-.1)/2,end*d*.38,.06,y-.1,.06,.012);
   block('wood',side*w*.48,y+.015,0,.05,.25,d,.02);
   add('accent',new T.CylinderGeometry(.09,.09,d*.83,20).rotateX(pi/2),side*w*.39,y+.09,0);
  }
  block('wood',0,y-.117,0,w,.054,d,.015);
  block('fabric',0,y-.045,0,w*.92,.09,d*.98,.034);
  arch(y-.11,h,-d*.45);
 }else if(id==='study-cabinet'||id==='shelf'){
  const tall=id==='study-cabinet',lift=tall?.48:.065;
  for(const side of [-1,1]){
   block('wood',side*(w/2-.023),h/2,0,.046,h,d*.94,.014);
   if(tall){
    block('wood',side*w*.233,.26,0,w*.459,.407,d*.96,.014);
    block('metal',side*.032,.277,d*.49,.009,.13,.018);
   }
  }
  for(let i=0;i<4;i++){
   const y=lift+(h-.021-lift)*i/3;
   block('wood',0,y,0,w,.042,d,.012);
   if(i<3)block('metal',w*(i===1?.18:-.18),y+(h-.021-lift)/6,0,.014,(h-.021-lift)/3,d*.86);
  }
 }else if(id==='washbasin'){
  block('wood',0,.465,0,w*.91,.4,d*.86,.02);
  for(let i=-6;i<=6;i++)block('wood',i*w*.064,.465,d*.44,.018,.386,.02);
  block('stone',0,.69,0,w,.052,d,.013);
  add('china',new T.LatheGeometry([[0,0],[.108,0],[.17,.096],[.17,.108],[.158,.108],[.098,.018],[0,.018]].map(a=>new T.Vector2(...a)),32),0,.716,.043);
  disk('metal',0,.796,-.17,.012,.168);
  block('metal',0,.866,-.107,.024,.023,.144,.007);
 }else if(id==='books'){
  for(let i=0;i<5;i++){
   const x=(i-2)*w*.192,y=h*(1-(i%3)*.087);
   block(i%2?'wood':'paper',x,y/2,0,w*.179,y,d,.005);
   for(const f of [.14,.81])block('metal',x,y*f,d/2,.049,.004,.003);
  }
 }else if(id==='vase'||id==='plant'){
  const pot=id==='plant',y=pot?h*.38:h,r=pot?w*.32:w*.46;
  const path=pot?[[0,0],[.72,0],[1,1],[.89,1],[.85,.8],[0,.8]]:[[0,0],[.55,0],[.94,.24],[1,.45],[.88,.63],[.36,.79],[.28,.95],[.35,1],[.24,1],[.18,.82],[0,.76]];
  add('china',new T.LatheGeometry(path.map(([a,b])=>new T.Vector2(a*r,b*y)),32),0,0,0);
  add('metal',new T.TorusGeometry(r*(pot?.984:.31),.004,5,32).rotateX(pi/2),0,y-.004,0);
  if(pot)for(let i=0;i<5;i++){
   const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a),l=.092+.023*(i%3),top=.342-i*.031;
   rod('leaf',[0,y*.84,0],[l*dx,top,l*dz],.003,.0015);
   for(let j=1;j<=5;j++){
    const t=.42+j*.11;
    for(const sign of [-1,1])add('leaf',new T.OctahedronGeometry(1).scale(.033,.004,.011).rotateY(-a+sign*1.09),l*t*dx-sign*.023*dz,y*.84+(top-y*.84)*t,l*t*dz+sign*.023*dx);
   }
  }
 }else if(id==='tapestry'||id==='frame'){
  block('wood',0,h/2,0,w,h,d*.6);
  block('paper',0,h/2,d*.31,w*.91,h*.94,.007);
  add('metal',new T.CircleGeometry(w*.105,32),w*.159,h*.69,d*.31+.004);
  for(let i=0;i<3;i++){
   const s=new T.Shape();s.moveTo(-.45*w,.04*h);
   for(let j=0;j<=32;j++){
    const f=j/32;
    s.lineTo((f-.5)*.9*w,h*(.49-.12*i+.095*Math.cos(f*7+i*2)+.016*Math.sin(f*22+i)));
   }
   s.lineTo(.45*w,.04*h);s.closePath();add(['stone','leaf','wood'][i],new T.ShapeGeometry(s),0,0,d*.31+.005+i*.001);
  }
 }else if(id==='rug'||id==='pet-bed'){
  const pet=id==='pet-bed';
  add('fabric',new T.CylinderGeometry(1,1,pet?.045:.016,56).scale(w/2,1,d/2),0,pet?.0225:.008,0);
  for(const f of pet?[.415]:[.43,.46]){
   add('accent',new T.TorusGeometry(f,pet?.082:.004,pet?8:3,pet?56:36).rotateX(pi/2).scale(w,pet?w:1,d),0,pet?.096:.017,0);
  }
  if(!pet)for(const sign of [-1,1])add('accent',new T.TorusGeometry(.155,.004,3,24).rotateX(pi/2),sign*.08,.017,0);
 }else if(id==='cushion'){
  block('fabric',0,h/2,0,w,h,d,.083);
  add('accent',new T.TorusGeometry(.089,.005,5,32),0,h/2,d/2);
 }else if(id==='portable-lantern'||id==='ceiling-lamp'){
  const portable=id==='portable-lantern',r=w*.47,cy=portable?h*.38:r*.78,b=r*.64;
  add('paper',new T.SphereGeometry(1,18,10).scale(r,b,r),0,cy,0);
  for(const sign of [-1,1])disk('wood',0,cy+sign*b*.91,0,r*.58,b*.24);
  for(let i=-2;i<=2;i++)add('metal',new T.TorusGeometry(r*Math.sqrt(1-i*i/9),.002,3,18).rotateX(pi/2),0,cy+i*b/3,0);
  if(portable){
   disk('wood',0,(cy-b)/2,0,r*.67,cy-b);
   add('metal',new T.TorusGeometry(.094,.006,6,32,pi),0,h-.1,0);
   for(const sign of [-1,1])disk('metal',sign*.094,(h-.1+cy)/2,0,.006,h-.1-cy);
  }else{
   disk('metal',0,(h+cy)/2,0,.006,h-cy);
   disk('wood',0,h-.012,0,r*.31,.024);
  }
 }else throw Error('Unknown moon furniture '+id);
 for(const [parent,set] of groups)for(const [k,parts] of set){
  const vertices=[],normals=[];
  for(const part of parts){
   const flat=part.index?part.toNonIndexed():part;
   vertices.push(...flat.attributes.position.array);normals.push(...flat.attributes.normal.array);
   flat.dispose();if(flat!==part)part.dispose();
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  const material=new T.MeshStandardMaterial({color:palette[k][1],roughness:k==='fabric'?.89:k==='stone'?.38:.58,metalness:k==='metal'?.46:0});
  if(k==='glass'&&id==='shower-unit'||k==='fabric'&&id==='curtains'){
   material.transparent=true;material.opacity=id==='curtains'?.62:.19;material.depthWrite=false;material.side=T.DoubleSide;
  }
  if(id==='stove'&&k==='glass')material.color.set('#393c3a');
  material.userData.moonDefault=material.color.getHex();
  material.name=k;parent.add(new T.Mesh(geo,material));
 }
 return root;
}
