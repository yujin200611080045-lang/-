import * as T from '../park-vendor/three.module.js';
import {palette,moonTops,moonSize} from './moon-style.mjs?v=2';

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
 }else if(id.endsWith('-bed')){
  const top=h*.64;
  block('wood',0,.105,0,w*.85,.21,d*.87,.04);
  block('wood',0,.229,0,w,.072,d,.027);
  block('fabric',0,(top+.265)/2,.045,w*.974,top-.265,d-.096,.05);
  arch(.23,h,-d/2+.035);
  const count=id==='double-bed'?2:1;
  for(let i=0;i<count;i++)block('accent',w*((i+.5)/count-.5),top+.062,-d*.327,w/count*.77,.135,.42,.061);
  const p=moving('moonQuilt',0,top,d/2-.035);
  block('fabric',0,.034,-d*.344,w*.99,.076,d*.688,.032,p);
 }else if(id.endsWith('-lamp')){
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
