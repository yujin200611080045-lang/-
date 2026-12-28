import * as T from '../park-vendor/three.module.js';
import {palette,moonTops,moonSize} from './moon-style.mjs?v=6';
const {PI:P,sin,cos,abs,pow}=Math;
const V=(...a)=>new T.Vector3(...a),sp=(x,p)=>Math.sign(x)*pow(abs(x),p);
export function createRefinedMoon(source,tea=true){
 const {id,width:w,height:h,depth:d}=moonSize(source);
 const root=new T.Group(),bins=new Map();
 function parent(name,x=0,y=0,z=0){
  const obj=new T.Group();root.add(obj);obj.name=name;obj.position.set(x,y,z);return obj;
 }
 function put(k,g,x=0,y=0,z=0,group=root){
  g.translate(x,y,z);
  if(!bins.has(group))bins.set(group,{});
  const b=bins.get(group);(b[k]??=[]).push(g);
 }
 function lathe(k,x,y,z,path,n=32,group=root){
  put(k,new T.LatheGeometry(path.map(([r,v])=>new T.Vector2(r,v)),n),x,y,z,group);
 }
 function line(k,pts,r,n=18,closed=false,group=root){
  put(k,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a)),closed),n,r,5,closed),0,0,0,group);
 }
 function pole(k,a,b,lo,hi=lo,group=root){
  const start=V(...a),end=V(...b),v=end.clone().sub(start),mid=start.lerp(end,.5);
  put(k,new T.CylinderGeometry(hi,lo,v.length(),8).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize())),...mid.toArray(),group);
 }
 function grid(k,n,m,f,group=root,reverse=false){
  let pos=[],idx=[];
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   pos.push(...f(i/n,j/m));
   if(i<n&&j<m){let a=j*(n+1)+i,b=a+n+1;idx.push(a,b,a+1,b,b+1,a+1)}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(reverse?idx.reverse():idx);geo.computeVertexNormals();put(k,geo,0,0,0,group);
 }
 function soft(k,x,y,z,W,H,D,tilt=0,turn=0,roll=0,plump=false,round=.29,grp=root){
  const rot=new T.Euler(tilt,turn,roll,'YXZ');
  const point=(u,v)=>{
   const a=2*P*u,b=P*(v-.5),s=sp(cos(b),plump?.52:.34),X=sp(cos(a),round)*s,Z=sp(sin(a),round)*s;
   const pinch=plump?.09*pow(abs(X*Z),3):0;
   const Y=sp(sin(b),plump?.78:.44)*(1-pinch+(plump?.028*sin(14*X+Z)*Z*Z:.0));
   return V(W*.5*X,H*.5*Y,D*.5*Z).applyEuler(rot).add(V(x,y,z)).toArray();
  };
  grid(k,id==='armchair'?20:16,id==='armchair'?10:8,point,grp);
  if(plump)line(k,Array.from({length:32},(_,i)=>point(i/32,.5)), .004,id==='armchair'?24:18,true,grp);
 }
 function legs(W,D,H){
  for(const i of [-1,1])for(const j of [-1,1]){
   const a=[i*W/2,0,j*D/2],b=[i*W*.46,H,j*D*.46];pole('wood',a,b,.019,.034);pole('metal',a,[a[0],.021,a[2]],.020);
  }
 }
 function arch(base,top,z){
  const pt=a=>[w*.463*cos(a),base+(top-base-.022)*sin(a),z-.024*sin(a)];
  line('wood',Array.from({length:17},(_,j)=>pt(j*P/16)),.021,40);
  for(const side of [-1,1])for(let j=0;j<6;j++){
   const b=pt(Math.acos(side*(.51+.079*j)));pole('wood',[b[0],base,z],b,.007);
  }
 }
 if(id==='sofa'){
  legs(1.94,.57,.19);soft('wood',0,.18,0,w,.067,d,0,0,0,false,.14);
  arch(.18,h,-.326);
  for(const side of [-1,1]){
   soft('fabric',side*.536,.299,.012,1.082,.188,.71,0,0,0,true,.22);
   soft('fabric',side*.376,.546,-.198,.785,.235,.407,1.29,side*-.072,side*-.052,true);
   soft('accent',side*.732,.526,-.026,.362,.191,.341,1.27,-side*.36,-side*.21,true);
   const x=side*.975;
   line('wood',[[x,.185,.263],[x,.436,.257],[x,.52,.186],[x,.537,-.173],[x,.49,-.292],[x,.19,-.302]],.023,20);
   soft('accent',x,.552,-.011,.111,.087,.476,.026,0,0,false,.52);
  }
 }else if(id==='armchair'){
  const pi=P;
  const r=w*.5,t=Math.min(.046,w*.078),seat=source.profile.spots[0][1]*h;
  const s=new T.Shape();
  s.moveTo(-r,d*.34);s.lineTo(-r,0);s.absellipse(0,0,r,d*.5,pi,2*pi,false,0);
  s.lineTo(r,d*.34);s.lineTo(r-t,d*.34);s.lineTo(r-t,0);
  s.absellipse(0,0,r-t,d*.5-t,2*pi,pi,true,0);s.lineTo(-r+t,d*.34);s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false,curveSegments:14}).rotateX(pi/2).translate(0,1,0);
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)*h*(.80-.38*pos.getZ(i)/d));
  g.computeVertexNormals();put('wood',g,0,0,0);
  put('wood',new T.CylinderGeometry(w*.36,w*.36,seat*.7,28),0,seat*.35,.02);
  soft('fabric',0,seat*.837,d*.102,2*(r-t-.006),seat*.352,d*.78,0,0,0,false,1);
  soft('accent',0,seat+(h-seat)*.42,-d*.265,w*.62,(h-seat)*.36,(h-seat)*.83,1.45,0,0,true,.32);
 }else if(id==='double-bed'){
  legs(1.53,1.84,.223);
  soft('wood',0,.219,0,w,.076,d,0,0,0,false,.14);
  soft('fabric',0,.352,0,w*.974,.205,d*.978,0,0,0,false,.15);
  arch(.225,h,-.998);
  for(const side of [-1,1]){
   soft('accent',side*.419,.522,-.763,.772,.182,.448,.11,side*.061,0,true);
   soft('fabric',side*.395,.604,-.709,.672,.186,.378,.17,side*-.049,0,true);
  }
  const quilt=parent('moonQuilt',0,.448,1.043);
  function drape(k,front,len,drop,raise,fold){
   const point=(u,v)=>{
    const a=u*2-1,t=Math.max(0,(abs(a)-.83)/.17),q=t*P*.5;
    const x=.802*Math.min(1,abs(a)/.83)+.083*sin(q);
    const phase=(front+len*v+1.522)/1.47;
    const y=.095+raise-.072*(1-cos(q))-drop*t*t+.01*cos(10*a+2*phase)+.009*cos(16*a-4*phase)+.006*sin(27*a+4*phase)+.013*sin(phase*P)+fold*.023*cos(v*P);
    return [Math.sign(a)*(x+t*.008*sin(phase*13)+(k==='accent'?.006*t:0)),y,front+len*v+.018*sin(a*5+v)+.009*cos(a*10)];
   };
   grid(k,24,6,point,quilt);
   for(const end of [0,1]){
    grid(k,24,2,(u,v)=>{const [x,y,z]=point(u,end);const thick=k==='accent'?.014:fold?.046:.081;
     return [x,y-v*thick,z+(end?1:-1)*thick*.22*sin(P*v)]},quilt,!end);
   }
   for(const side of [0,1])grid(k,6,1,(u,v)=>{const [x,y,z]=point(side,u);return [x+(side?-1:1)*v*.023,y-.009*sin(v*P),z]},quilt,!side);
  }
  drape('fabric',-1.522,1.47,.195,0,0);
  drape('fabric',-1.527,.22,.199,.047,1);
  drape('accent',-.593,.365,.209,.013,0);
 }else if(id==='coffee-table'){
  for(const [x,z,r,delta] of moonTops){
   const top=h+delta;
   put('wood',new T.CylinderGeometry(r*.76,r*.76,top-.068,32),x,(top-.068)/2,z);
   const R=r*.76;
   for(const [a,b] of [[.018,.027],[.034,.0365]])lathe('metal',x,0,z,[[R+.0006,a],[R+.0006,b]],32);
   lathe('metal',x,top,z,[[r-.023,.0004],[r-.020,.0004]],36);
   const radius=r*.114;
   grid('metal',22,1,(u,v)=>{
    const angle=(u-.5)*P,t=(delta===0?.12:.28)+radius*cos(angle)*(v*.72-.94)/R;
    return [x+(R+.001)*sin(t),(top-.068)*.57+radius*sin(angle),z+(R+.001)*cos(t)];
   },root,false);
   lathe('stone',x,top,z,[[0,-.068],[r-.009,-.068],[r-.003,-.065],[r,-.059],[r,-.009],[r-.003,-.003],[r-.009,0],[0,0]],36);
  }
  if(tea){
   const p=parent('tea',moonTops[0][0],h,moonTops[0][1]);
   lathe('wood',0,0,0,[[0,0],[.164,0],[.18,.012],[.18,.022],[.173,.022],[.165,.012],[0,.012]],32,p);
   lathe('metal',0,0,0,[[.1804,.014],[.1804,.018]],32,p);
   for(const side of [-1,1]){
    lathe('metal',side*.075,.012,.085,[[.0382,.040],[.0382,.042],[.034,.042]],20,p);
    lathe('china',side*.075,.012,.085,[[0,0],[.023,0],[.038,.042],[.034,.042],[.021,.007],[0,.007]],20,p);
   }
   lathe('metal',0,.012,-.045,[[.0795,.076],[.0795,.079],[.071,.079]],28,p);
   lathe('metal',0,.012,-.045,[[.0194,.106],[.0194,.109],[0,.109]],20,p);
   lathe('china',0,.012,-.045,[[0,0],[.036,0],[.079,.073],[.079,.079],[.07,.079],[.056,.086],[.014,.091],[.019,.108],[0,.108]],28,p);
  }
 }else throw Error(id);
 for(const [group,b] of bins)for(const [k,parts] of Object.entries(b)){
  const xyz=[],norm=[],indices=[];
  for(const g of parts){
   const base=xyz.length/3;
   xyz.push(...g.attributes.position.array);norm.push(...g.attributes.normal.array);
   if(g.index)for(const i of g.index.array)indices.push(base+i);
   else for(let i=0;i<g.attributes.position.count;i++)indices.push(base+i);
   g.dispose();
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));geo.setIndex(indices);
  const mat=new T.MeshStandardMaterial({color:palette[k][1],roughness:k==='stone'?.39:.79,side:group.name==='moonQuilt'?T.DoubleSide:T.FrontSide});mat.name=k;
  group.add(new T.Mesh(geo,mat));
 }
 return root;
}
