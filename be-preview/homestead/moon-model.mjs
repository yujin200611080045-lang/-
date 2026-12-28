import * as T from '../park-vendor/three.module.js';
import {palette,moonTops,moonSize} from './moon-style.mjs?v=3';

// Dimensions are in metres. Merge static parts by finish and moving parent.
// The view shares the immutable template; each item owns its own materials.
export function createMoon(spec){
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
 if(id==='sofa'){
  const seat=h*.46;
  block('wood',0,.068,0,w*.87,.136,d*.79,.025);
  block('wood',0,.163,0,w,.076,d,.025);
  block('fabric',0,(seat+.2)/2,.014,w*.99,seat-.2,d-.04,.054);
  arch(.193,h,-d/2+.04);
  for(const side of [-1,1]){
   add('fabric',new T.CylinderGeometry(.105,.105,d-.12,24).rotateX(pi/2),side*(w/2-.13),seat+.095,.025);
   const p=moving('pillow',side*w*.152,seat+.157,-d*.245);
   block('accent',0,0,0,w*.28,.335,.15,.065,p);p.rotation.x=-.16;p.rotation.z=side*.05;
  }
 }else if(['armchair','desk-chair','dining-chair'].includes(id)){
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
 }else if(id==='coffee-table'){
  for(const [x,z,r,delta] of moonTops){
   const top=h+delta;
   disk('wood',x,(top-.068)/2,z,r*.76,top-.068);
   disk('stone',x,top-.034,z,r,.068);
  }
 }else if(['wardrobe','nightstand','kitchen-cabinet'].includes(id)){
  const foot=h*.1,body=h-foot;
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
 }else if(id==='single-bed'||id==='double-bed'){
  const top=h*.64;
  block('wood',0,.105,0,w*.85,.21,d*.87,.04);
  block('wood',0,.229,0,w,.072,d,.027);
  block('fabric',0,(top+.265)/2,.045,w*.974,top-.265,d-.096,.05);
  arch(.23,h,-d/2+.035);
  const count=id==='double-bed'?2:1;
  for(let i=0;i<count;i++)block('accent',w*((i+.5)/count-.5),top+.062,-d*.327,w/count*.77,.135,.42,.061);
  const p=moving('moonQuilt',0,top,d/2-.035);
  block('fabric',0,.034,-d*.344,w*.99,.076,d*.688,.032,p);
 }else if(id==='floor-lamp'||id==='table-lamp'){
  const r=w*.49,cy=h-r;
  disk('wood',0,.026,0,w*.42,.052);
  disk('metal',0,cy/2,0,.012,cy);
  disk('wood',0,cy-r,.0,w*.22,.037);
  add('paper',new T.SphereGeometry(r,24,16),0,cy,0);
  for(let j=-3;j<=3;j++)add('metal',new T.TorusGeometry(Math.sqrt(1-j*j/16)*r,.0018,4,24).rotateX(pi/2),0,cy+j*r/4,0);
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
  add('wood',new T.CylinderGeometry(r,r,.037,48).rotateX(pi/2),0,cy,z);
  add('glass',new T.CircleGeometry(r-.019,48),0,cy,z+.019);
  add('metal',new T.TorusGeometry(r-.018,.005,6,48),0,cy,z+.02);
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
  block('wood',0,.37,0,w*.91,.6,d*.86,.02);
  for(let i=-6;i<=6;i++)block('wood',i*w*.064,.37,d*.44,.018,.58,.02,.006);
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
  if(pot)for(let i=0;i<13;i++){
   const a=i*2.4,b=.19+i*.086,l=.113-i*.003;
   add('leaf',new T.SphereGeometry(1,10,6).scale(.031,l,.011).rotateZ(-b).translate(l*Math.sin(b),l*Math.cos(b),0).rotateY(a),0,y*.81,0);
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
   add('accent',new T.TorusGeometry(f,pet?.082:.004,8,56).rotateX(pi/2).scale(w,pet?w:1,d),0,pet?.096:.017,0);
  }
  if(!pet)for(const sign of [-1,1])add('accent',new T.TorusGeometry(.155,.004,5,48).rotateX(pi/2),sign*.08,.017,0);
 }else if(id==='cushion'){
  block('fabric',0,h/2,0,w,h,d,.083);
  add('accent',new T.TorusGeometry(.089,.005,5,32),0,h/2,d/2);
 }else if(id==='portable-lantern'||id==='ceiling-lamp'){
  const portable=id==='portable-lantern',r=w*.47,cy=portable?h*.38:r*.78,b=r*.64;
  add('paper',new T.SphereGeometry(1,32,16).scale(r,b,r),0,cy,0);
  for(const sign of [-1,1])disk('wood',0,cy+sign*b*.91,0,r*.58,b*.24);
  for(let i=-2;i<=2;i++)add('metal',new T.TorusGeometry(r*Math.sqrt(1-i*i/9),.002,5,32).rotateX(pi/2),0,cy+i*b/3,0);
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
  material.name=k;parent.add(new T.Mesh(geo,material));
 }
 return root;
}
