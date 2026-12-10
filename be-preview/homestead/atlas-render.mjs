// A cached software-rendered terrain atlas. No second WebGL context or 3D frame loop.
import {describePlan,footprint,cellSize} from './build-plan.mjs?v=5';
import {poseAngle} from './build-transform.mjs?v=1';
import {outdoorCatalog} from './outdoor-catalog.mjs?v=3';

const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const rgb=(v,k=1)=>'rgb('+v.map(n=>Math.round(clamp(n*k,0,255))).join(',')+')';
const ocean=[100,158,163], sand=[202,193,145], grass=[140,170,111], high=[152,161,122], rock=[153,147,122], water=[86,155,161];
const wet=(s,t)=>t.experimental?s.waterLevel!=null:s.wet<0;
function surface(s,t){return wet(s,t)?s.waterLevel??s.y+1:Math.max(0,s.y)}
function terrainColor(s,t,light=1){
 if(s.shore<=0)return mix(ocean,[153,196,184],clamp(1+s.shore/14));
 if(wet(s,t))return mix(water,[153,197,177],clamp(1-(surface(s,t)-s.y)/3));
 const green=mix(grass,high,clamp((s.y-13)/30));
 const base=mix(mix(green,rock,clamp((s.slope??s.ridge??0)*.52)),sand,clamp(1-s.shore/5));
 return base.map(v=>v*light);
}
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const point=(p,span,size)=>[(p.x/span+1)*size/2,(p.z/span+1)*size/2];
const lightAt=(t,x,z,d)=>{const h=surface(t.sample(x,z),t),n=surface(t.sample(x-d,z-d),t);return clamp(1+(h-n)*-.08,.68,1.18)};
const activeTrees=w=>[...w.objects.values()].filter(o=>o.kind==='tree'&&w.isActive(o));
function canopy(c,x,y,r,seed=0,mini=false){
 const a=seed%3;const colors=[['#365743','#698b57','#8fac70'],['#42634c','#7d995d','#a6b77a'],['#325948','#628b71','#80a389']][a];
 c.fillStyle='#263e3b32';c.beginPath();c.ellipse(x+r*.34,y+r*.45,r*1.15,r*.72,0,0,Math.PI*2);c.fill();
 if(mini){c.fillStyle='#735a40';c.fillRect(x-r*.13,y-r*.25,r*.26,r);y-=r*.65}
 c.fillStyle=colors[0];c.beginPath();c.ellipse(x,y,r,r*.87,0,0,Math.PI*2);c.fill();
 c.fillStyle=colors[1];c.beginPath();c.ellipse(x-r*.15,y-r*.22,r*.82,r*.68,0,0,Math.PI*2);c.fill();
 c.fillStyle=colors[2];c.beginPath();c.ellipse(x-r*.28,y-r*.38,r*.43,r*.30,-.5,0,Math.PI*2);c.fill();
}
function roof(c,x,y,w,h,angle,color='#ad7350'){
 c.save();c.translate(x,y);c.rotate(angle);c.fillStyle='#253a3045';c.fillRect(-w/2+2,-h/2+3,w,h);
 c.fillStyle=color;c.fillRect(-w/2,-h/2,w,h);c.fillStyle='#e4b98c';c.fillRect(-w/2,-h/2,w,h*.47);
 c.strokeStyle='#754f3b';c.lineWidth=.8;c.strokeRect(-w/2,-h/2,w,h);c.beginPath();c.moveTo(-w/2,0);c.lineTo(w/2,0);c.stroke();c.restore();
}
function buildings(state){return state.buildings.map(h=>({h,cells:[...footprint(describePlan(h.plan),h).values()]}))}
export function renderDetailedAtlas(world,state){
 const t=world.terrain,span=t.overviewSpan??103,S=1792,N=704,base=canvas(N,N),b=base.getContext('2d'),img=b.createImageData(N,N),d=span*2/N;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=-span+(i+.5)*d,z=-span+(j+.5)*d,s=t.sample(x,z),k=(i+j*N)*4;
  const v=terrainColor(s,t,s.shore>0&&!wet(s,t)?lightAt(t,x,z,d):1);
  const grain=s.shore>0&&!wet(s,t)?((i*17+j*31)%11-5)*.45:0;
  img.data[k]=v[0]+grain;img.data[k+1]=v[1]+grain;img.data[k+2]=v[2]+grain;img.data[k+3]=255;
 }
 b.putImageData(img,0,0);const result=canvas(S,S),c=result.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(base,0,0,S,S);const xy=p=>point(p,span,S),scale=S/(2*span);
 // Real facilities, buildings and vegetation use world coordinates, not a painted fixed image.
 for(const row of state.outdoor.objects){const type=outdoorCatalog[row.kind],points=row.points.map(xy);c.strokeStyle=type.category==='bridge'?'#a57550':type.category==='fence'?'#776348':type.category==='farm'?'#99754f':'#d6bf92';c.fillStyle=c.strokeStyle;c.lineWidth=Math.max(2,(row.width??1)*scale);c.lineCap='round';c.lineJoin='round';c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));if(points.length>1)c.stroke();else{c.arc(...points[0],Math.max(2,(type.size?.[0]??1)*scale/2),0,Math.PI*2);c.fill()}}
 for(const key of Object.keys(state.outdoor.farm?.plants??{})){const [x,z]=key.split(',').map(n=>Number(n)/100);if(!Number.isFinite(x+z))continue;const [a,b]=xy({x,z});c.fillStyle='#916747';c.fillRect(a-2,b-2,4,4);c.fillStyle='#71924d';c.fillRect(a-1,b-2,2,3)}
 for(const o of world.objects.values()){if(!world.isActive(o))continue;const [x,y]=xy(o);if(o.kind==='stone'){c.fillStyle='#8d8e7d';c.beginPath();c.ellipse(x,y,Math.max(1,o.scale*scale*.42),Math.max(1,o.scale*scale*.32),-.3,0,Math.PI*2);c.fill()}else if(o.kind==='shrub'){c.fillStyle='#6b915d';c.beginPath();c.arc(x,y,Math.max(.8,o.scale*scale*.32),0,Math.PI*2);c.fill()}}
 const trees=activeTrees(world).sort((a,b)=>a.z-b.z);
 trees.forEach((o,i)=>{const [x,y]=xy(o);canopy(c,x,y,Math.max(2.2,o.scale*scale*1.5),i)});
 const houses=buildings(state);
 for(const {h,cells} of houses)for(const p of cells){const [x,y]=xy(p);roof(c,x,y,cellSize*scale+.35,cellSize*scale+.35,-poseAngle(h))}
 base.width=base.height=1;return {image:result,span,houses:houses.map(({h})=>({x:h.x,z:h.z,name:h.plan.name||'住宅'}))};
}
export function renderMiniature(world,state){
 const t=world.terrain,span=t.overviewSpan??103,S=1100,H=840,im=canvas(S,H),c=im.getContext('2d'),N=180,step=span*2/N,scale=S/(span*2.18);
 const project=(x,z,y)=>[S/2+x*scale,H*.56+z*scale*.54-y*scale*.74];
 const shadow=c.createRadialGradient(S*.51,H*.60,20,S*.51,H*.60,S*.49);shadow.addColorStop(0,'#244b4a45');shadow.addColorStop(1,'#244b4a00');c.fillStyle=shadow;c.fillRect(0,0,S,H);
 const samples=[];for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const x=-span+i*step,z=-span+j*step,s=t.sample(x,z);samples.push({x,z,s,y:surface(s,t)})}
 const get=(i,j)=>samples[j*(N+1)+i],trees=Array.from({length:N},()=>[]),houses=Array.from({length:N},()=>[]);
 activeTrees(world).forEach((o,i)=>{const j=clamp(Math.floor((o.z+span)/step),0,N-1);trees[j].push({o,i})});
 for(const {h,cells} of buildings(state))for(const p of cells)houses[clamp(Math.floor((p.z+span)/step),0,N-1)].push({p,h});
 function polygon(points,fill){c.fillStyle=fill;c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.fill()}
 // Orthographic lifted relief, back-to-front, with a sandy shoreline and water plane.
 for(let j=0;j<N;j++){
  for(let i=0;i<N;i++){
   const corners=[get(i,j),get(i+1,j),get(i+1,j+1),get(i,j+1)],x=-span+(i+.5)*step,z=-span+(j+.5)*step,s=t.sample(x,z);
   // Interpolate the zero-shore contour inside each cell instead of leaving stair-step edges.
   const clipped=[];
   for(let k=0;k<4;k++){const a=corners[k],b=corners[(k+1)%4];if(a.s.shore>=0)clipped.push(a);if((a.s.shore>=0)!==(b.s.shore>=0)){const f=a.s.shore/(a.s.shore-b.s.shore);clipped.push({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,y:0})}}
   if(clipped.length<3)continue;
   const points=clipped.map(p=>project(p.x,p.z,p.y));
   const v=terrainColor(s.shore<0?{...s,shore:.01,y:0,waterLevel:null,wet:1}:s,t,wet(s,t)?1:lightAt(t,x,z,step));
   polygon(points,rgb(v));c.strokeStyle=rgb(v);c.lineWidth=.55;c.stroke();
  }
  for(const {o,i} of trees[j]){const [x,y]=project(o.x,o.z,surface(t.sample(o.x,o.z),t));canopy(c,x,y-Math.max(3,o.scale*4),Math.max(2.7,o.scale*scale*1.26),i,true)}
  for(const {p,h} of houses[j]){const [x,y]=project(p.x,p.z,h.y??t.sample(p.x,p.z).y);c.fillStyle='#d0ab78';c.fillRect(x-3,y-6,6,7);roof(c,x,y-5,cellSize*scale,cellSize*scale*.62,-poseAngle(h))}
 }
 return im;
}
