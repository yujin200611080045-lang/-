// Low-detail memory models, ported from the approved natural-layout prototype.
// Each room is one opaque batch and, for the crystal, one translucent batch.
export const memoryPositions=Object.freeze([[-0.10545,0.00958,0.09822],[-8.92539,1.62702,-3.54785],[-14.48806,1.79519,-18.98783],[0.1109,-6.58608,-4.8103],[-10.73997,-14.84357,-3.78935],[-6.60616,-21.79774,-9.08104]].map(Object.freeze));
export const memorySizes=Object.freeze([1,.82,.85,.83,.87,.86]);
export const memoryIds=Object.freeze(['living','dining','study','pet','collection','games']);
export const memoryNames=Object.freeze(['客厅','餐厅','书房','宠物房','收藏室','游戏室']);
export const memoryActions=Object.freeze([
 [['纪念日','future'],['照片册','daily'],['共同片单','films'],['一起养花','plant'],['语音留言','voicemail'],['听音乐','music']],
 [['餐桌','meals'],['冰箱留言','fridge'],['食谱','recipes'],['口味备忘录','tastes'],['美食收藏','food-favorites'],['共同厨房','kitchen']],
 [['信箱','letters'],['恋爱手记','love-notes'],['共同计划','plans'],['共同书架','books'],['专属创作','works']],
 [['宠物','pets'],['成长记录','growth'],['外出探索','explore'],['用品商店','shop']],
 [['收藏柜','gifts'],['成就柜','achievements'],['旅行墙','travel'],['纪念册','album']],
 [['游戏机','games'],['惊喜扭蛋','capsules']]
]);
// Local attachment points are shared by the model layout and projected buttons.
export const diningAnchors=Object.freeze([[-.27,.87,.72],[-1.63,.94,-.63],[-.78,1.12,-1.34],[.17,1.70,-1.63],[1.68,.78,.22],[1.30,.83,-1.12]].map(Object.freeze));
export const diningBounds=Object.freeze({x:2.64,z:2.24,y:2.66});
const add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s),sub=(a,b)=>a.map((x,i)=>x-b[i]),norm=a=>mul(a,1/(Math.hypot(...a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function buildMemoryMeshes(theme=null){
const base={white:'#fff9f7',floor:'#f9f2f0',trim:'#e1c9d4',pink:'#edc4d0',rose:'#dba6b9',blue:'#b8d6ed',deep:'#85b0d5',mint:'#d8e6db',leaf:'#a1b9a7',sand:'#e5d5c9',cream:'#f7eae0',ink:'#9b899c',lav:'#dcd9e9',gold:'#efd5a4'};
const P=theme?{...base,white:theme.rug,floor:theme.floor,trim:theme.trim,pink:theme.cabinet,rose:theme.heart,blue:theme.window,deep:theme.blue,mint:theme.mint,leaf:theme.plant,sand:theme.trim,cream:theme.wall,ink:theme.ink,lav:theme.wallOther,gold:theme.yellow}:base;
const substitutions=theme?{'#ead8df':theme.wall,'#eedcdd':theme.wall,'#e5e2e9':theme.wall,'#dce5ee':theme.wallOther,'#c9cee5':theme.wallOther,'#b5c9de':theme.window,'#e4d1dc':theme.trim,'#d4c6db':theme.trim,'#e2d8e8':theme.trim,'#e5d2e5':theme.cabinet,'#d0e1ef':theme.window}:null;
const col=h=>(substitutions?.[h]||h).replace('#','').match(/../g).map(x=>parseInt(x,16)/255);
let V=[],glass=[],feature=[],tableDecor=[];function vert(p,n,c,a=1){V.push(...p,...n,...c,a)}function tri(a,b,c,na,nb,nc,color,alpha=1){vert(a,na,color,alpha);vert(b,nb,color,alpha);vert(c,nc,color,alpha)}
function rounded(x,y,z,w,h,d,r,hex,segments=3,rot=0){let c=col(hex),half=[w/2,h/2,d/2],R=Math.min(r,...half),center=[x,y,z];const rotate=p=>[p[0]*Math.cos(rot)+p[2]*Math.sin(rot),p[1],-p[0]*Math.sin(rot)+p[2]*Math.cos(rot)];for(let a=0;a<3;a++)for(const side of [-1,1]){let b=(a+1)%3,k=(a+2)%3;const samples=H=>[-H,...Array.from({length:segments},(_,i)=>-H+R*(i+1)/segments),...Array.from({length:segments},(_,i)=>H-R+R*i/segments),H].filter((v,i,A)=>i===0||Math.abs(v-A[i-1])>1e-7);let bs=samples(half[b]),ks=samples(half[k]);const point=(u,v)=>{let p=[0,0,0];p[a]=side*half[a];p[b]=u;p[k]=v;const core=p.map((q,i)=>Math.max(-half[i]+R,Math.min(half[i]-R,q)));let n=norm(sub(p,core));return [add(rotate(add(core,mul(n,R))),center),rotate(n)]};for(let i=0;i<bs.length-1;i++)for(let j=0;j<ks.length-1;j++){let A=point(bs[i],ks[j]),B=point(bs[i+1],ks[j]),C=point(bs[i+1],ks[j+1]),D=point(bs[i],ks[j+1]);tri(A[0],B[0],C[0],A[1],B[1],C[1],c);tri(A[0],C[0],D[0],A[1],C[1],D[1],c)}}}
function box(x,y,z,w,h,d,c,r=.025,rot=0){if(r>.018){rounded(x,y,z,w,h,d,r,c,r>.05?2:1,rot);return}const C=col(c),half=[w/2,h/2,d/2],center=[x,y,z],rotate=p=>[p[0]*Math.cos(rot)+p[2]*Math.sin(rot),p[1],-p[0]*Math.sin(rot)+p[2]*Math.cos(rot)];for(let a=0;a<3;a++)for(const side of [-1,1]){let b=(a+1)%3,k=(a+2)%3,n=[0,0,0];n[a]=side;n=rotate(n);const f=(u,v)=>{let p=[0,0,0];p[a]=side*half[a];p[b]=u*half[b];p[k]=v*half[k];return add(rotate(p),center)};let A=f(-1,-1),B=f(1,-1),D=f(-1,1),E=f(1,1);tri(A,B,E,n,n,n,C);tri(A,E,D,n,n,n,C)}}
function ball(x,y,z,rx,ry,rz,hex,n=16,m=10){const c=col(hex),p=(i,j)=>{let t=i/n*Math.PI*2,f=j/m*Math.PI;let q=[Math.sin(f)*Math.cos(t),Math.cos(f),Math.sin(f)*Math.sin(t)];return [[x+rx*q[0],y+ry*q[1],z+rz*q[2]],norm([q[0]/rx,q[1]/ry,q[2]/rz])]};for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=p(i,j),b=p(i+1,j),c1=p(i+1,j+1),d=p(i,j+1);tri(a[0],b[0],c1[0],a[1],b[1],c1[1],c);tri(a[0],c1[0],d[0],a[1],c1[1],d[1],c)}}
function tube(x,y,z,r,h,hex,n=16,rt=r){const c=col(hex);for(let i=0;i<n;i++){let t=i/n*2*Math.PI,s=(i+1)/n*2*Math.PI;let a=[x+r*Math.cos(t),y-h/2,z+r*Math.sin(t)],b=[x+r*Math.cos(s),y-h/2,z+r*Math.sin(s)],d=[x+rt*Math.cos(t),y+h/2,z+rt*Math.sin(t)],e=[x+rt*Math.cos(s),y+h/2,z+rt*Math.sin(s)],na=norm([Math.cos(t),(r-rt)/h,Math.sin(t)]),nb=norm([Math.cos(s),(r-rt)/h,Math.sin(s)]);tri(a,b,e,na,nb,nb,c);tri(a,e,d,na,nb,na,c);tri(d,e,[x,y+h/2,z],[0,1,0],[0,1,0],[0,1,0],c);tri(a,b,[x,y-h/2,z],[0,-1,0],[0,-1,0],[0,-1,0],c)}}
function heart(x,y,z,s,hex){let c=col(hex),N=40;const pt=(i,t)=>{let a=i/N*2*Math.PI;let X=16*Math.sin(a)**3/17,Y=(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/17;let a1=s*X*Math.sin(t),b1=s*.32*Math.cos(t);return [x+(a1+b1)*.70710678,y+s*Y*Math.sin(t),z+(-a1+b1)*.70710678]};for(let j=0;j<12;j++)for(let i=0;i<N;i++){let a=pt(i,j/12*Math.PI),b=pt(i+1,j/12*Math.PI),d=pt(i,(j+1)/12*Math.PI),e=pt(i+1,(j+1)/12*Math.PI),n=p=>norm(sub(p,[x,y,z]));tri(a,b,e,n(a),n(b),n(e),c);tri(a,e,d,n(a),n(e),n(d),c)}}
function plant(x,y,z,s=1){tube(x,y+.13*s,z,.13*s,.26*s,P.white,16,.17*s);for(let i=0;i<7;i++){let t=i*2.4;ball(x+Math.cos(t)*.12*s,y+(.35+(i%3)*.07)*s,z+Math.sin(t)*.12*s,.095*s,.17*s,.075*s,i%2?P.leaf:'#bfd2be',10,7)}}
function frame(x,y,z,w,h,c){box(x,y,z,w,h,.055,P.trim,.015);box(x,y,z+.033,w-.07,h-.07,.015,P.white,.005);ball(x,y,z+.043,w*.19,h*.18,.012,c,12,8)}
function books(x,y,z,count=5){for(let i=0;i<count;i++){let h=.19+(i%3)*.055;box(x+i*.09,y+h/2,z,.075,h,.18,[P.blue,P.pink,P.white,P.lav,P.mint][i%5],.006)}}
function windowLeft(z=0){box(-1.435,1.48,z,.05,1.1,1.04,P.trim);box(-1.398,1.48,z,.025,.98,.92,'#b5c9de');for(let q of [-.46,0,.46])box(-1.373,1.48,z+q,.045,1.02,.028,P.white,.006);for(let q of [-.49,0,.49])box(-1.37,1.48+q,z,.04,.026,.94,P.white,.006);box(-1.36,.94,z,.24,.06,1.13,P.white);for(let side of [-1,1])for(let j=0;j<4;j++)box(-1.30,1.49,z+side*(.44+j*.065),.12,1.22,.09,P.pink,.04);box(-1.30,2.15,z,.07,.055,1.48,P.rose,.022)}
function quad(a,b,c,d,h,n=null,alpha=1){let C=col(h),N=n||norm(cross(sub(b,a),sub(d,a)));tri(a,b,c,N,N,N,C,alpha);tri(a,c,d,N,N,N,C,alpha)}
function ring(n,rx,rz,f=()=>1){return Array.from({length:n},(_,i)=>{let t=i/n*Math.PI*2;return [rx*Math.cos(t)*f(t),rz*Math.sin(t)*f(t)]})}
function platform(p,edge=P.trim){for(let i=0;i<p.length;i++){let a=p[i],b=p[(i+1)%p.length],N=norm([a[0]+b[0],0,a[1]+b[1]]),q=(v,y,r)=>[v[0]*r,y,v[1]*r];tri([0,.047,0],q(a,.047,.96),q(b,.047,.96),[0,1,0],[0,1,0],[0,1,0],col(P.floor));quad(q(a,-.20,.92),q(b,-.20,.92),q(b,-.13,1),q(a,-.13,1),edge,N);quad(q(a,-.13,1),q(b,-.13,1),q(b,.01,1),q(a,.01,1),edge,N);quad(q(a,.01,1),q(b,.01,1),q(b,.047,.96),q(a,.047,.96),edge,norm(add(N,[0,.8,0])))}}
function wall(path,height,color,thick=.13,featureFrom=Infinity){for(let i=0;i<path.length-1;i++){const prev=V;if(i>=featureFrom)V=feature;let a=path[i],b=path[i+1],t=i/(path.length-1),h=height(t),k=height((i+1)/(path.length-1)),n=norm([a[1]-b[1],0,b[0]-a[0]]),c=color(t),q=(v,y,r=0)=>[v[0]+n[0]*r,y,v[1]+n[2]*r];quad(q(a,.047),q(b,.047),q(b,k),q(a,h),c,n);quad(q(a,.055,.004),q(b,.055,.004),q(b,Math.min(k,.65),.004),q(a,Math.min(h,.65),.004),P.mint,n);quad(q(a,Math.min(h,.65),.008),q(b,Math.min(k,.65),.008),q(b,Math.min(k,.70),.008),q(a,Math.min(h,.70),.008),P.white,n);quad(q(a,h),q(b,k),q(b,k,-thick),q(a,h,-thick),P.trim,[0,1,0]);quad(q(a,h-.065,.006),q(b,k-.065,.006),q(b,k,.006),q(a,h,.006),P.trim,n);quad(q(a,.047,-thick),q(b,.047,-thick),q(b,k,-thick),q(a,h,-thick),c,mul(n,-1));if(i===0||i===path.length-2){let v=i===0?a:b,H=i===0?h:k;quad(q(v,.047),q(v,.047,-thick),q(v,H,-thick),q(v,H),P.trim)}if(i===featureFrom){quad(q(a,.047),q(a,.047,-thick),q(a,h,-thick),q(a,h),P.trim)}V=prev}}
function arc(n,rx,rz){return Array.from({length:n+1},(_,i)=>{let a=-Math.PI+i/n*Math.PI;return [rx*Math.cos(a),rz*Math.sin(a)]})}
function ovalRug(x,z,rx,rz){let p=ring(48,rx,rz),N=[0,1,0];for(let i=0;i<p.length;i++){let a=p[i],b=p[(i+1)%p.length];tri([x,.068,z],[x+a[0],.068,z+a[1]],[x+b[0],.068,z+b[1]],N,N,N,col(P.white))}}
function livingShell(){platform(ring(64,2.06,1.94));let path=[[-1.47,1.25],[-1.47,.75],[-1.47,.25],[-1.47,-.25],[-1.47,-.72]];for(let i=1;i<=14;i++){let t=i/14*Math.PI/2;path.push([-.72-.75*Math.cos(t),-.72-.75*Math.sin(t)])}for(let i=1;i<=14;i++)path.push([-.72+2.1*i/14,-1.47]);wall(path,t=>2.24-.32*Math.pow(Math.abs(t-.5)*2,3),t=>t<.49?(theme?theme.wall:'#ead8df'):P.blue,.13)}
function diningShell(){platform(ring(72,diningBounds.x,diningBounds.z));let p=Array.from({length:48},(_,i)=>{let t=i/47;return [-2.12+4.24*t,-1.70+.51*Math.pow(Math.abs(t-.5)*2,4)]});wall(p,t=>1.04+1.42*Math.pow(Math.sin(t*Math.PI),.52),()=> '#eedcdd');}
function bookShell(){let p=[[-1.85,-1.55],[-1.10,-1.61],[-.40,-1.48],[0,-1.32],[.40,-1.48],[1.10,-1.61],[1.85,-1.55],[1.85,1.38],[1.05,1.45],[.42,1.33],[0,1.16],[-.42,1.33],[-1.05,1.45],[-1.85,1.38]];platform(p,P.rose);for(let layer=0;layer<3;layer++)for(let i=0;i<p.length;i++){let a=p[i],b=p[(i+1)%p.length],y=-.12+layer*.036;quad([a[0]*1.001,y,a[1]*1.001],[b[0]*1.001,y,b[1]*1.001],[b[0]*1.001,y+.021,b[1]*1.001],[a[0]*1.001,y+.021,a[1]*1.001],P.cream)}let path=Array.from({length:49},(_,i)=>{let x=-1.7+3.4*i/48;return [x,-1.47+.12*Math.exp(-x*x*10)]});wall(path,t=>1.84+.48*Math.sin((t<.5?t*2:(t-.5)*2)*Math.PI),t=>t<.5?'#e5e2e9':P.blue,.16);box(0,1.01,-1.33,.045,1.9,.045,P.trim,.012);box(.10,-.03,1.44,.16,.03,.54,P.rose,.008,-.1)}
function petShell(){platform(ring(96,1.96,1.85,t=>1+.095*Math.cos(6*t+.3)+.022*Math.sin(3*t)),'#e4d1dc');wall(arc(60,1.63,1.52),t=>.70+1.45*Math.pow(Math.sin(t*Math.PI),.6)+.18*Math.sin(t*5*Math.PI)**2,()=> '#dce5ee',.15)}
function beam(a,b,r,h){let axis=norm(sub(b,a)),u=norm(cross(axis,Math.abs(axis[1])>.95?[1,0,0]:[0,1,0])),v=cross(axis,u),C=col(h);for(let i=0;i<7;i++){let t=i/7*Math.PI*2,q=(i+1)/7*Math.PI*2,n=add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),m=add(mul(u,Math.cos(q)),mul(v,Math.sin(q)));tri(add(a,mul(n,r)),add(b,mul(n,r)),add(b,mul(m,r)),n,n,m,C);tri(add(a,mul(n,r)),add(b,mul(m,r)),add(a,mul(m,r)),n,m,m,C)}}
function crystalShell(){platform(ring(10,2.02,1.9));let L=[[-.02,1],[.45,1.02],[1.85,.90],[2.42,.58],[2.62,.25]],p=L.map(([y,r])=>ring(10,2.02*r,1.9*r).map(([x,z])=>[x,y,z]));let old=V;V=glass;for(let j=0;j<L.length-1;j++)for(let i=0;i<10;i++){let k=(i+1)%10;quad(p[j][i],p[j][k],p[j+1][k],p[j+1][i],i%2?'#e5d2e5':'#d0e1ef',null,j===3?.15:.065)}V=old;for(let j=0;j<L.length;j++)for(let i=0;i<10;i++){let k=(i+1)%10;beam(p[j][i],p[j][k],.015,'#e0cedd');if(j<L.length-1)beam(p[j][i],p[j+1][i],.016,'#dbcbdc')}}
function gameShell(){platform(ring(64,1.98,1.9),'#d4c6db');wall(arc(48,1.66,1.48),t=>.86+1.47*Math.sin(t*Math.PI),()=> '#c9cee5',.16);let p=(t,z)=>[1.68*Math.cos(t),.16+2.32*Math.sin(t),z];for(let i=0;i<40;i++){let a=i/40*Math.PI,b=(i+1)/40*Math.PI,A=p(a,-.70),B=p(b,-.70);quad(A,B,p(b,-1.30),p(a,-1.30),'#e2d8e8',norm([Math.cos((a+b)/2),Math.sin((a+b)/2),0]));beam(A,B,.025,'#fff1e3')}}
function cabinet(x,z,w=1.1){box(x,.34,z,w,.55,.48,P.pink,.05);box(x,.65,z,w+.08,.085,.54,P.white,.025);for(let i of [-1,1]){box(x+i*w*.24,.34,z+.25,w*.45,.43,.07,P.rose,.035);ball(x+i*w*.15,.35,z+.30,.034,.034,.023,P.white,10,6);for(let j of [-1,1])tube(x+i*w*.40,.06,z+j*.17,.043,.12,P.rose,10)}}
function shelf(x,y,z,w=1.1){box(x,y,z,w,.065,.35,P.trim,.015)}
function rug(x,z,w,d,c=P.white){box(x,.064,z,w,.023,d,c,.011)}
function chair(x,z,rot=0,c=P.pink){const pt=(a,b)=>[x+a*Math.cos(rot)+b*Math.sin(rot),z-a*Math.sin(rot)+b*Math.cos(rot)];for(let a of [-.18,.18])for(let b of [-.16,.16]){let q=pt(a,b);tube(q[0],.20,q[1],.035,.32,P.sand,10,.045)}box(x,.40,z,.48,.14,.48,c,.065,rot);let q=pt(0,-.19);box(q[0],.72,q[1],.46,.55,.14,c,.068,rot)}
const livingCuts=[];
function living(){
 livingShell();windowLeft(.16);
 const wood='#c28f7d',dark='#66566a',brass='#d39767';
 ovalRug(.13,.44,1.27,1.03);rug(.14,.44,1.47,1.3,P.cream);
 // Two upholstered seats along the curtained window.
 for(const z of [-.41,.98])for(const x of [-1.12,-.59])tube(x,.13,z,.048,.19,wood,8);
 box(-.88,.27,.29,.87,.24,1.76,P.deep,.105);
 for(const z of [-.065,.645]){
  box(-1.19,.63,z,.24,.71,.7,P.deep,.11);
  box(-.78,.44,z,.68,.22,.7,P.blue,.095);
 }
 for(const z of [-.51,1.09])box(-.87,.54,z,.86,.48,.20,P.deep,.095);
 box(-.97,.71,.83,.22,.36,.35,P.pink,.095,-.18);
 box(-.99,.68,-.3,.21,.33,.32,P.white,.09,.17);
 // Stepped lowboard and a sky-coloured landscape television.
 cabinet(.20,-1.08,1.61);
 for(const x of [-.18,.58])box(x,.745,-1.10,.085,.13,.21,dark,.012);
 box(.20,1.20,-1.13,1.40,.82,.11,dark,.05);
 box(.20,1.21,-1.063,1.30,.70,.035,'#91abc9',.015);
 ball(.52,1.34,-1.036,.119,.119,.01,'#ffe6ad',16,8);
 for(const [x,y,w,h,c,z] of [[.02,1.05,.46,.13,'#c7cede',-1.03],[.45,1.01,.39,.12,P.mint,-1.014],[.2,.95,.65,.09,'#779693',-.996]])ball(x,y,z,w,h,.014,c,16,6);
 box(.2,.84,-1.06,.10,.016,.014,P.gold,0);
 // Wall calendar with twin brass rings.
 frame(-.66,1.62,-1.375,.46,.5,P.white);
 box(-.66,1.79,-1.308,.39,.09,.025,P.rose,0);
 for(const x of [-.76,-.56])tube(x,1.84,-1.30,.016,.09,brass,8);
 for(let i=0;i<12;i++)box(-.78+i%4*.08,1.68-Math.floor(i/4)*.08,-1.296,.043,.04,.012,i===6?P.rose:P.sand,0);
 // Reading lamp and a low table with a bound album.
 tube(-.96,.09,-.86,.19,.06,wood);tube(-.96,.85,-.86,.024,1.5,brass,10);
 tube(-.96,1.53,-.86,.30,.37,'#fff0c4',24,.17);
 tube(-.96,1.35,-.86,.305,.03,P.gold,24);
 for(const x of [-.03,.52])for(const z of [.25,.75])tube(x,.26,z,.038,.43,wood,8);
 box(.245,.49,.5,.89,.095,.76,P.sand,.046);
 box(.245,.55,.5,.87,.04,.74,P.white,.019);
 for(const [y,h,c] of [[.59,.04,P.rose],[.63,.045,P.cream],[.665,.026,P.pink]])box(.24,y,.51,.46,h,.48,c,.01,-.18);
 box(.24,.687,.51,.26,.016,.25,P.white,0,-.18);box(.24,.701,.51,.21,.014,.16,P.blue,0,-.18);
 // Record deck on a side console, receiver on the front stool.
 box(1.33,.38,-.39,.58,.65,.71,P.sand,.04);
 box(1.33,.74,-.39,.60,.09,.73,wood,.025);
 tube(1.33,.8,-.42,.235,.028,dark,24);tube(1.33,.822,-.42,.084,.025,P.gold);
 box(1.52,.85,-.34,.027,.038,.32,P.white,.01,.34);
 tube(-.16,.26,1.43,.19,.4,wood);tube(-.16,.48,1.43,.31,.06,P.cream,24);
 box(-.16,.60,1.43,.39,.18,.33,P.rose,.05);tube(-.16,.70,1.49,.10,.023,P.white,16);
 box(-.16,.76,1.34,.48,.09,.11,dark,.04);
 for(const x of [-.35,.03])ball(x,.735,1.34,.085,.086,.083,dark,10,6);
 plant(1.32,.06,.66,1.44);
 livingCuts.push(V.length/10);
 tube(1.32,.87,.66,.018,.55,P.leaf,8);
 ball(1.32,1.15,.66,.076,.1,.076,P.rose,10,6);
 livingCuts.push(V.length/10);
 for(let i=0;i<6;i++){const a=i*Math.PI/3;ball(1.32+.113*Math.cos(a),1.19+.113*Math.sin(a),.70,.098,.098,.062,P.pink,10,6)}
 ball(1.32,1.19,.77,.084,.084,.052,P.gold,10,6);
}
function dining(){
 diningShell();ovalRug(-.27,.70,1.35,1.03);
 // Tall two-door fridge, with small paper notes on the front.
 box(-1.63,.79,-.95,.73,1.44,.65,P.cream,.065);
 box(-1.63,1.11,-.60,.67,.72,.08,P.white,.026);box(-1.63,.40,-.60,.67,.61,.08,P.cream,.026);
 box(-1.39,1.10,-.535,.045,.29,.045,P.rose,.009);box(-1.39,.41,-.535,.045,.23,.045,P.rose,.009);
 for(let j=0;j<3;j++){box(-1.86+j*.16,1.03-(j%2)*.19,-.545,.13,.17,.012,[P.blue,P.rose,P.mint][j],.002);ball(-1.86+j*.16,1.10-(j%2)*.19,-.535,.018,.018,.01,P.rose,8,5)}
 plant(-1.66,1.53,-.98,.52);
 // Freestanding cookbook rack with shelves, actual books and open recipe card.
 box(-.78,.66,-1.38,.69,1.18,.36,P.trim,.022);box(-.78,.66,-1.17,.62,1.08,.045,P.cream,.006);
 for(let j=0;j<3;j++){const y=.19+j*.38;shelf(-.78,y,-1.17,.70);books(-1.03,y+.033,-1.14,5)}
 box(-.79,1.30,-1.30,.48,.065,.27,P.white,.009);box(-.79,1.35,-1.30,.40,.035,.22,P.blue,.005);
 // Cork memo board, rather than a decorative wall picture.
 box(.17,1.70,-1.65,.83,.64,.075,P.trim,.016);box(.17,1.70,-1.605,.73,.54,.024,'#d9c7b9',.006);
 for(let j=0;j<4;j++){const x=-.09+(j%2)*.38,y=1.82-Math.floor(j/2)*.25;box(x,y,-1.583,.25,.19,.014,[P.white,P.mint,P.blue,P.cream][j],.002);ball(x,y+.074,-1.57,.018,.018,.012,P.rose,8,5);for(let k=0;k<2;k++)box(x-.015,y-.015-k*.045,-1.574,.15,.009,.006,P.sand,.001)}
 // Standalone stove and oven unit, no longer a prop on the sideboard.
 cabinet(1.30,-1.20,.96);box(1.30,.40,-.91,.72,.42,.065,P.cream,.025);box(1.30,.42,-.872,.51,.25,.015,P.ink,.008);box(1.30,.59,-.85,.46,.04,.04,P.white,.008);
 box(1.30,.72,-1.20,.89,.065,.49,P.cream,.012);
 for(const x of [1.10,1.49]){tube(x,.765,-1.20,.12,.025,P.ink,14);tube(x,.783,-1.20,.087,.012,P.rose,12)}
 tube(1.10,.86,-1.20,.105,.13,P.white,16);tube(1.10,.94,-1.20,.113,.025,P.pink,16);ball(1.10,.972,-1.20,.035,.025,.035,P.rose,10,6);
 for(let j=0;j<3;j++)ball(1.07+j*.22,.68,-.925,.026,.026,.018,P.rose,8,5);
 // Separate low glass-front food collection cabinet, with a cake and jars.
 cabinet(1.68,.10,.73);box(1.68,.91,.10,.72,.47,.43,P.trim,.022);box(1.68,.91,.335,.63,.38,.025,P.cream,.006);
 shelf(1.68,.75,.28,.63);shelf(1.68,1.05,.28,.63);
 for(let j=0;j<3;j++){tube(1.47+j*.20,.87,.29,.06,.16,[P.mint,P.rose,P.blue][j],10);tube(1.47+j*.20,.962,.29,.067,.025,P.white,10)}
 tube(1.68,1.105,.15,.22,.03,P.white,16);tube(1.68,1.19,.15,.16,.14,P.cream,18);tube(1.68,1.27,.15,.162,.025,P.pink,18);ball(1.68,1.31,.15,.04,.038,.04,P.rose,10,6);
 let x=-.27,z=.72,rest=V;V=feature;for(let a of [-.51,.51])for(let b of [-.34,.34])tube(x+a,.38,z+b,.055,.66,P.sand,12,.068);tube(x,.75,z,.74,.12,P.white,48,.74);box(x,.816,z,.16,.012,1.32,P.pink,.006);V=tableDecor;for(let a of [-.34,.34]){tube(x+a,.842,z,.18,.03,P.white);tube(x+a,.865,z,.12,.022,'#efd7a4');ball(x+a,.884,z,.08,.025,.073,'#d5a87d',12,6);for(let j=0;j<3;j++)ball(x+a-.07+j*.06,.89,z+.07,.035,.024,.032,P.leaf,8,6);tube(x+a,.89,z-.27,.063,.12,P.pink);ball(x+a,.91,z-.27,.045,.009,.045,'#d6b8a0',10,5)}tube(x,.97,z,.09,.28,P.cream,16,.12);for(let i=0;i<4;i++){let t=i*Math.PI/2;box(x+Math.cos(t)*.06,1.14,z+Math.sin(t)*.06,.02,.30,.02,P.leaf,.008);ball(x+Math.cos(t)*.075,1.31,z+Math.sin(t)*.075,.07,.115,.06,P.rose,12,8)}for(const side of [-1,1]){
  const center=x+side*.34;
  for(const sign of [-1,1]){
   const px=center+sign*.215;
   box(px,.835,z,.022,.017,.27,P.sand,.004);
   box(px,.84,z-.11,.052,.019,.095,P.trim,.004);
  }
  box(center,.837,z+.245,.29,.022,.105,P.mint,.005);
  box(center,.852,z+.245,.057,.013,.11,P.cream,.003);
 }
 V=rest;chair(x-.99,z,Math.PI/2);chair(x+.99,z,-Math.PI/2);
}
function study(){bookShell();rug(.32,.45,1.8,1.65,P.white);box(-.98,.89,-1.13,.88,1.64,.43,P.trim,.03);box(-.98,.89,-.89,.79,1.54,.04,P.cream,.008);for(let i=0;i<4;i++){let y=.20+i*.43;box(-.98,y,-.87,.83,.07,.45,P.white,.01);books(-1.29,y+.04,-.84,7)}for(let a of [-.55,.55])for(let b of [-.17,.17])tube(.63+a,.42,-.93+b,.045,.75,P.sand,10);box(.63,.83,-.92,1.32,.105,.63,P.pink,.035);box(.51,.899,-.90,.43,.035,.33,P.white,.012);box(.51,1.07,-1.05,.43,.32,.035,P.ink,.018);box(.51,1.07,-1.027,.385,.276,.009,'#d6e2ef',.008);tube(1.05,.91,-.95,.12,.035,P.white);tube(1.05,1.12,-.95,.025,.38,P.rose);ball(1.05,1.32,-.95,.14,.10,.14,P.white);box(.13,.91,-.83,.20,.05,.23,P.cream,.008,-.15);chair(.64,-.04,Math.PI,P.cream);frame(.57,1.66,-1.40,.44,.54,P.blue);shelf(-.12,1.78,-1.24,.49);plant(-.12,1.83,-1.25,.70)
 // Reading nook, diary with ribbon, and a sealed letter on the writing desk.
 box(-1.07,.29,.24,.84,.42,.82,P.mint,.12);
 box(-1.07,.68,-.08,.84,.66,.21,P.mint,.12);
 for(const x of [-1.42,-.72])box(x,.53,.25,.16,.39,.72,P.mint,.065);
 box(-1.07,.67,.09,.41,.34,.18,P.cream,.07,.15);
 tube(-.30,.28,.72,.065,.46,P.sand,12);
 tube(-.30,.08,.72,.18,.045,P.sand,16);
 tube(-.30,.53,.72,.36,.065,P.trim,20);
 for(const sign of [-1,1]){
  box(-.30+sign*.119,.59,.72,.23,.04,.32,P.rose,.007);
  box(-.30+sign*.115,.62,.72,.22,.035,.29,P.cream,.007);
  for(let k=0;k<4;k++)box(-.30+sign*.115,.64,.64+k*.048,.155,.005,.009,P.sand,.001);
 }
 box(-.29,.646,.82,.025,.009,.27,P.rose,.001);
 box(.13,.947,-.83,.29,.02,.18,P.white,.004,-.15);
 tube(.13,.966,-.83,.035,.02,P.rose,10);
 for(let i=0;i<3;i++)box(.48,1.12-i*.055,-1.017,.22,.014,.005,P.white,.001);
}
function pet(){petShell();ovalRug(.20,.34,1.12,.90);box(-.75,.34,-.74,.87,.62,.87,P.pink,.24);ball(-.75,.51,-.74,.43,.49,.42,P.cream,20,12);ball(-.75,.43,-.337,.27,.28,.027,'#bda7ab',20,12);ball(-.75,.25,-.30,.24,.08,.19,P.rose);for(let a of [-.26,.26])ball(-.75+a,.91,-.75,.13,.16,.11,P.cream,12,9);let x=.83,z=-.83;box(x,.10,z,.80,.10,.68,P.sand,.035);tube(x-.15,.43,z,.092,.64,P.sand);tube(x+.19,.70,z-.06,.091,1.16,P.sand);box(x-.15,.78,z,.52,.10,.49,P.pink,.035);box(x+.19,1.31,z-.06,.52,.10,.48,P.pink,.035);for(let a of [-.18,.18]){tube(a,.14,.76,.17,.13,a<0?P.blue:P.pink,20,.21);tube(a,.21,.76,.16,.017,a<0?'#a9c8dd':'#c7a47e',20)}ball(.81,.18,.43,.13,.13,.13,P.gold,14,9);ball(.48,.11,.76,.22,.07,.07,P.cream);for(let a of [-.18,.18])for(let b of [-.05,.05])ball(.48+a,.11,.76+b,.075,.075,.07,P.cream,8,5);ball(.25,1.66,-1.39,.17,.13,.04,P.rose,12,7);for(let i=0;i<4;i++)ball(.04+i*.14,1.86+(i===1||i===2?.07:0),-1.39,.065,.09,.035,P.rose,8,5);plant(-1.12,.05,.84,.67)
 // Woven scratching post, suspended toy, feeding mat and a basket of toys.
 for(let i=0;i<8;i++)tube(1.02,.30+i*.112,-.89,.098,.018,P.cream,10);
 tube(1.17,.99,-.75,.012,.54,P.trim,6);
 ball(1.17,.70,-.75,.094,.10,.094,P.rose,10,6);
 box(0,.068,.76,.89,.026,.54,P.mint,.012);
 tube(-.95,.22,.22,.24,.3,P.sand,16,.29);
 tube(-.95,.37,.22,.30,.045,P.trim,16);
 for(let i=0;i<3;i++)ball(-1.08+i*.13,.43+(i%2)*.08,.21+i*.035,.115,.115,.115,[P.blue,P.gold,P.rose][i],10,6);
}
function gift(x,y,z,s,c){box(x,y+s/2,z,s,s,s,c,.025);box(x,y+s*.53,z,s*.16,s*1.03,s*1.03,P.white,.008);box(x,y+s*.53,z,s*1.03,s*1.03,s*.15,P.white,.008);for(let a of [-.10,.10])ball(x+a*s,y+s*1.08,z,s*.17,s*.08,s*.09,P.rose,8,5)}
function collection(){crystalShell();ovalRug(.24,.39,1.10,.92);const cabinetStart=V.length;box(.69,1.03,-1.13,1.18,1.90,.55,P.trim,.04);box(.69,1.03,-.84,1.08,1.77,.04,P.lav,.008);for(let i=0;i<4;i++){let y=.17+i*.52;box(.69,y,-.81,1.1,.07,.53,P.white,.018);if(i<3){gift(.39,y+.04,-.79,.25,i%2?P.blue:P.pink);ball(.85,y+.23,-.79,.14,.18,.14,P.cream,10,7);ball(.85,y+.40,-.79,.13,.13,.13,P.white,10,7);for(let a of [-.07,.07])ball(.85+a,y+.53,-.79,.045,.12,.05,P.white,8,5)}}
 // Pull the upper display case inside the sloping crystal facets.
 for(let j=cabinetStart;j<V.length;j+=10){V[j]-=.23;V[j+2]+=.32}
 tube(-.62,.45,-1.02,.31,.80,P.cream,24);gift(-.62,.85,-1.02,.35,P.pink);gift(-.79,.06,-.79,.45,P.blue);gift(-.38,.06,-.45,.35,P.rose);box(-.75,.27,.46,.64,.42,.43,P.cream,.03);tube(-.75,.49,.46,.18,.09,P.trim);plant(-1.0,.05,.95,.64)
 // Trophy plinth and open keepsake box with a pearl necklace.
 tube(-.75,.57,.46,.095,.12,P.gold,12);
 tube(-.75,.77,.46,.075,.29,P.gold,18,.211);
 tube(-.75,.922,.46,.22,.035,P.gold,18);
 tube(-.75,.942,.46,.18,.01,P.sand,18);
 for(const side of [-1,1]){
  box(-.75+side*.238,.80,.46,.035,.17,.035,P.gold,.006);
  for(const y of [.72,.88])box(-.75+side*.18,y,.46,.14,.032,.035,P.gold,.005);
 }
 box(-.75,.28,.685,.31,.13,.03,P.gold,.006);
 box(.65,.21,.48,.88,.31,.59,P.pink,.04);
 box(.65,.37,.48,.78,.03,.49,P.rose,.008);
 box(.65,.59,.20,.88,.53,.08,P.pink,.028);
 box(.65,.60,.25,.74,.40,.03,P.cream,.009);
 box(.65,.24,.79,.115,.12,.04,P.gold,.01);
 for(let i=0;i<14;i++){
  const t=i*Math.PI/7;
  ball(.65+.235*Math.cos(t),.42,.49+.145*Math.sin(t),.042,.042,.042,P.white,6,4);
 }
}
function games(){gameShell();ovalRug(.25,.36,1.10,.88);cabinet(.66,-1.10,1.35);box(.58,1.12,-1.30,1.13,.68,.095,'#6f7688',.035);box(.58,1.12,-1.242,1.02,.57,.017,'#bccdde',.014);box(.58,.91,-1.22,.55,.032,.012,P.white,.004);for(let i=0;i<5;i++)box(.29+i*.14,1.03,-1.22,.08,.13+(i%2)*.08,.014,[P.rose,P.white,P.gold,P.leaf,P.pink][i],.005);box(.58,.77,-1.13,.33,.09,.25,P.cream,.015);for(let a of [-.47,.47]){box(.38+a,.26,.25,.64,.29,.64,a<0?P.blue:P.pink,.14);box(.38+a,.47,.40,.64,.45,.25,a<0?P.blue:P.pink,.11);box(.38+a,.43,.10,.25,.07,.15,P.cream,.03);for(let i=0;i<3;i++)ball(.38+a+.07+(i%2)*.045,.48,.1+(i%2)*.045,.024,.016,.024,P.rose,8,5)}box(-.94,.69,-.65,.60,1.24,.48,P.lav,.035);box(-.94,.98,-.40,.46,.37,.03,P.ink,.012);box(-.94,.98,-.38,.37,.28,.01,P.blue,.004);box(-.94,.65,-.32,.53,.09,.18,P.pink,.025);tube(-.99,.72,-.29,.018,.11,P.ink,8);ball(-.99,.79,-.29,.055,.055,.055,P.rose,10,6);frame(.8,1.94,-1.40,.33,.34,P.blue);plant(-1.1,.05,.85,.65)
 // Low board table and a miniature five-in-a-row position.
 for(const x of [-.63,.11])for(const z of [.80,1.32])tube(x,.21,z,.042,.30,P.sand,8);
 box(-.26,.392,1.06,.91,.075,.71,P.trim,.03);
 box(-.26,.44,1.06,.65,.035,.65,'#e6bd89',.009);
 for(let i=-3;i<=3;i++){
  box(-.26+i*.09,.46,1.06,.008,.006,.55,P.ink,.001);
  box(-.26,.46,1.06+i*.09,.55,.006,.008,P.ink,.001);
 }
 for(const [i,j,a] of [[0,0,1],[1,0,0],[-1,1,1],[0,1,0],[1,-1,1],[-1,0,0],[2,-2,1]]){
  tube(-.26+i*.09,.478,1.06+j*.09,.039,.028,a?P.ink:P.white,10);
 }
 for(let i=0;i<3;i++)tube(-.87+i*.06,.714,-.29,.022,.035,[P.rose,P.gold,P.blue][i],8);
}
return [living,dining,study,pet,collection,games].map((build,i)=>{V=[];glass=[];feature=[];tableDecor=[];build();const angle=[0,-.19,.13,.20,-.25,.07][i],ca=Math.cos(angle),sa=Math.sin(angle);for(const list of [V,glass,feature,tableDecor])for(let j=0;j<list.length;j+=10){let x=list[j],z=list[j+2],nx=list[j+3],nz=list[j+5];list[j]=x*ca+z*sa;list[j+2]=-x*sa+z*ca;list[j+3]=nx*ca+nz*sa;list[j+5]=-nx*sa+nz*ca;}return {id:memoryIds[i],...(i===0?{livingCuts}:{}),opaque:new Float32Array(V),glass:new Float32Array(glass),feature:new Float32Array(feature),tableDecor:new Float32Array(tableDecor)}});
}
