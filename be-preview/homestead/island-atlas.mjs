import {createOriginalTerrain} from './original-terrain.mjs?v=3';
import {createTerrain} from './terrain.mjs?v=6';
import {createWorld} from './world.mjs?v=14';
import {prepareIslandHome,originalMap} from './island-migration.mjs?v=5';
import {readIsland} from './state.mjs?v=32';
import {coveredPlants} from './build-site.mjs?v=8';
import {objectsInVolumes} from './build-space.mjs?v=9';
import {outdoorBoxes} from './outdoor-site.mjs?v=7';
import {outdoorCatalog} from './outdoor-catalog.mjs?v=1';
import {describePlan,footprint,cellSize} from './build-plan.mjs?v=5';
import {safeActorPose} from './avatar-navigation.mjs';
import {poseAngle} from './build-transform.mjs?v=1';
import {localPoint} from './island-orientation.mjs?v=3';

export function atlasState(home){return readIsland(prepareIslandHome(home,'low').home,'low')}
export function atlasTerrain(state){return state.map===originalMap?createOriginalTerrain(state.seed,state.terrainEdits):createTerrain(state.seed)}
export function atlasWorld(state){const w=createWorld(state);w.setCover(new Set([...coveredPlants(w,state.buildings),...objectsInVolumes(w,state.outdoor.objects.flatMap(outdoorBoxes),{covered:true}).map(o=>o.id)]));return w}
export function mapPoint(x,z,span,size){return [(x/span+1)*size/2,(z/span+1)*size/2]}
export function worldPointOnMap(x,y,span,size){return {x:(x/size*2-1)*span,z:(y/size*2-1)*span}}
export function mapLand(terrain,p){const s=terrain.sample(p.x,p.z);return s.shore>.5&&s.y>.18&&(terrain.experimental?s.waterLevel===null:s.wet>.27)}
export function atlasLanding(terrain,world,p){if(!mapLand(terrain,p))return null;const pose=safeActorPose(world,[p],{});return pose&&Math.hypot(pose.x-p.x,pose.z-p.z)<=2?pose:null}
const palette={ocean:'#c7c6aa',coast:'#dfc99d',lake:'#89ada6',wetland:'#aab99a',riverbank:'#b7c39a',mountain:'#b4a589',forest:'#b3c292'};
const make=(tag,cls,text)=>{const el=document.createElement(tag);el.className=cls;if(text)el.textContent=text;return el};
const btn=(text,fn)=>{const b=make('button','',text);b.type='button';b.onclick=fn;return b};
const N=176,S=720;
function color(s,t){if(s.shore<=0)return palette.ocean;if(t.experimental?s.waterLevel!==null:s.wet<0)return palette.lake;return palette[s.biome]??(s.shore<4?palette.coast:s.slope>.7?palette.mountain:palette.forest)}
function paintMap(canvas,terrain,state,world,current,detail){
 const c=canvas.getContext('2d'),span=terrain.overviewSpan??103,step=S/N;
 c.clearRect(0,0,S,S);const samples=[],colors=[];
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const p=worldPointOnMap(i+.5,j+.5,span,N),s=terrain.sample(p.x,p.z);samples.push(s);colors.push(color(s,terrain))}
 // Sample the same triangular terrain as the scene. Shade hills with contour hatching.
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const k=j*N+i,s=samples[k];c.fillStyle=colors[k];c.fillRect(i*step,j*step,step+.5,step+.5);
  if(s.shore>0&&colors[k]!==palette.lake){const shade=Math.min(.16,Math.max(0,s.y/300));c.fillStyle='rgba(83,66,42,'+shade+')';c.fillRect(i*step,j*step,step+.5,step+.5)}
 }
 c.strokeStyle='#756b49';c.lineWidth=1.6;c.beginPath();
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,a=samples[k];if(i&&((a.shore>0)!==(samples[k-1].shore>0))){c.moveTo(i*step,j*step);c.lineTo(i*step,(j+1)*step)}if(j&&((a.shore>0)!==(samples[k-N].shore>0))){c.moveTo(i*step,j*step);c.lineTo((i+1)*step,j*step)}}
 c.stroke();
 c.strokeStyle='#665b3d39';c.lineWidth=.85;c.beginPath();
 for(let j=1;j<N;j++)for(let i=1;i<N;i++){const k=j*N+i,a=samples[k];if(a.shore<3||colors[k]===palette.lake)continue;const band=Math.floor(a.y/5);if(band!==Math.floor(samples[k-1].y/5)){c.moveTo(i*step,j*step);c.lineTo(i*step,(j+1)*step)}if(band!==Math.floor(samples[k-N].y/5)){c.moveTo(i*step,j*step);c.lineTo((i+1)*step,j*step)}}c.stroke();
 const xy=p=>mapPoint(p.x,p.z,span,S),scale=S/(2*span);
 if(detail&&world){
  // Active trees are actual deterministic ecology objects, not decorative random stamps.
  for(const o of world.objects.values()){if(o.kind!=='tree'||!world.isActive(o))continue;const [x,y]=xy(o),r=Math.max(1.8,o.scale*2.3);c.fillStyle='#4c724e';c.strokeStyle='#3e5a40';c.lineWidth=.6;c.beginPath();c.moveTo(x,y-r*1.6);c.lineTo(x-r,y+r*.55);c.lineTo(x+r,y+r*.55);c.closePath();c.fill();c.stroke()}
  for(const row of state.outdoor.objects){const type=outdoorCatalog[row.kind],points=row.points.map(xy);c.strokeStyle=type.category==='bridge'?'#9b6b3d':type.category==='fence'?'#715c43':type.category==='farm'?'#976c46':'#d5b584';c.fillStyle=c.strokeStyle;c.lineWidth=Math.max(2,(row.width??1)*scale);c.lineCap='round';c.lineJoin='round';c.beginPath();for(let i=0;i<points.length;i++)i?c.lineTo(...points[i]):c.moveTo(...points[i]);if(points.length>1)c.stroke();else{c.arc(...points[0],Math.max(2,(type.size?.[0]??1)*scale/2),0,Math.PI*2);c.fill()}}
  for(const key of Object.keys(state.outdoor.farm?.plants??{})){const [x,z]=key.split(',').map(n=>Number(n)/100);if(!Number.isFinite(x+z))continue;const [a,b]=xy({x,z});c.fillStyle='#84633b';c.fillRect(a-1.5,b-1.5,3,3)}
  for(const h of state.buildings){const cells=footprint(describePlan(h.plan),h);for(const p of cells.values()){const [x,y]=xy(p);c.save();c.translate(x,y);c.rotate(-poseAngle(h));c.fillStyle='#a76546';c.strokeStyle='#704b31';c.lineWidth=.7;c.fillRect(-cellSize*scale/2,-cellSize*scale/2,cellSize*scale,cellSize*scale);c.strokeRect(-cellSize*scale/2,-cellSize*scale/2,cellSize*scale,cellSize*scale);c.restore()}const [x,y]=xy(h);c.font='bold 13px serif';c.textAlign='center';c.strokeStyle='#f5e7bf';c.lineWidth=3;const name=h.plan.name||'住宅';c.strokeText(name,x,y-8);c.fillStyle='#593e2b';c.fillText(name,x,y-8)}
  if(current){const [x,y]=xy(current);c.fillStyle='#f5f3dc';c.strokeStyle='#344f48';c.lineWidth=2.6;c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.fill();c.stroke();c.fillStyle='#344f48';c.beginPath();c.arc(x,y,2.6,0,Math.PI*2);c.fill()}
 }
 // Hand-inked wave marks only in the sampled sea, and a dashed unexplored route.
 c.strokeStyle='#897d5c77';c.lineWidth=1.1;
 for(let j=10;j<N-9;j+=13)for(let i=10;i<N-9;i+=15){const k=j*N+i;if(samples[k].shore>-8)continue;const x=i*step,y=j*step;c.beginPath();c.moveTo(x-5,y);c.quadraticCurveTo(x-2,y-4,x,y);c.quadraticCurveTo(x+2,y+4,x+5,y);c.stroke()}
 if(!detail){c.save();c.strokeStyle='#94734b';c.setLineDash([4,8]);c.lineWidth=2;c.beginPath();c.moveTo(20,S*.67);c.bezierCurveTo(40,S*.62,35,S*.85,105,S*.86);c.stroke();c.restore();c.fillStyle='#806947';c.font='italic 16px serif';c.textAlign='left';c.fillText('？',34,S*.64);c.fillText('待探索海域',20,S*.91)}
 // Compass and survey scale are map ornaments, kept outside the actual island.
 c.save();c.translate(S-59,65);c.strokeStyle='#746248';c.fillStyle='#746248';c.lineWidth=1.6;c.beginPath();c.arc(0,0,27,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(0,-29);c.lineTo(6,5);c.lineTo(0,0);c.lineTo(-6,5);c.closePath();c.fill();c.beginPath();c.moveTo(0,29);c.lineTo(6,-5);c.lineTo(0,0);c.lineTo(-6,-5);c.closePath();c.stroke();c.font='13px serif';c.textAlign='center';c.fillText('N',0,-35);c.restore();
 c.strokeStyle='#73664e';c.lineWidth=2;c.beginPath();c.moveTo(22,S-24);c.lineTo(22+20*scale,S-24);c.stroke();c.fillStyle='#73664e';c.font='13px serif';c.textAlign='left';c.fillText('20 m',22,S-30);
 return span;
}
export function showIslandAtlas(stage,{state,world=null,current=null,signal,initial='sea',onExit,onSeaExit,onTravel,onEnter}){
 const panel=make('section','beIslandAtlas');panel.setAttribute('aria-label','岛屿寻宝图');stage.append(panel);
 let terrain=world?.terrain??atlasTerrain(state),page=initial,closed=false;
 const close=()=>{if(closed)return;closed=true;panel.remove();onExit?.()};
 signal.addEventListener('abort',()=>{closed=true;panel.remove()},{once:true});
 const title=make('div','beAtlasHeader'),body=make('div','beAtlasBody'),footer=make('div','beAtlasFooter');panel.append(title,body,footer);
 function draw(){
  if(closed)return;title.replaceChildren();body.replaceChildren();footer.replaceChildren();
  const detailed=page==='detail',heading=make('div','beAtlasHeading');heading.append(make('small','','家园 · 海岛图鉴'),make('h2','',detailed?(state.name||'温带森林岛'):'未知海域'));title.append(btn(detailed?'‹ 海域图':'‹ 返回',()=>{if(detailed){page='sea';draw()}else if(onSeaExit){close();onSeaExit()}else close()}),heading);
  const canvas=make('canvas','beAtlasMap');canvas.width=canvas.height=S;canvas.setAttribute('aria-label',detailed?'真实岛屿地图，点击陆地传送':'已有岛屿的真实轮廓');
  if(detailed&&!world)world=atlasWorld(state);
  terrain=world?.terrain??terrain;
  const span=paintMap(canvas,terrain,state,world,current,detailed);
  const chart=make('div','beAtlasChart');chart.append(canvas);body.append(chart);
  const info=make('div','beAtlasInfo');body.append(info);
  if(!detailed){
   const islandLabel=btn(state.name||'温带森林岛',()=>{page='detail';draw()});islandLabel.className='beAtlasIslandLabel';chart.append(islandLabel);
   canvas.onclick=e=>{const [x,y]=localPoint(canvas,e.clientX,e.clientY),p=worldPointOnMap(x,y,span,canvas.clientWidth);if(terrain.sample(p.x,p.z).shore>0){page='detail';draw()}};
   info.append(make('p','','沿着海图，探索属于你的岛屿。'),btn('查看岛屿地图',()=>{page='detail';draw()}),make('p','beAtlasUnknown','··· 未知群岛 · 待开发'),make('small','','其余岛屿尚未开放'));
  }else{
   info.append(make('p','','点击陆地，直接前往安全落点。'),make('div','beAtlasLegend','▲ 森林　▧ 山地　● 河湖　▰ 建筑　━ 道路'),make('small','',state.buildings.length+' 栋建筑 · '+state.outdoor.objects.length+' 处户外设施'));
   const status=make('p','beAtlasStatus','地图随建设、地形修改及开荒记录更新。');status.setAttribute('role','status');info.append(status);
   canvas.onclick=e=>{const [x,y]=localPoint(canvas,e.clientX,e.clientY),p=worldPointOnMap(x,y,span,canvas.clientWidth);if(!mapLand(terrain,p)){status.textContent='请选择陆地，不能传送到水中。';return}if(!atlasLanding(terrain,world,p)||onTravel(p)===false){status.textContent='附近没有安全落点，换个位置试试。';return}close()};
   const enter=btn(current?'返回当前位置':'进入上次位置',()=>{if(onEnter?.()!==false)close()});info.append(enter);
  }
  footer.append(make('small','','手绘航海图 · 北 ↑　 /　 地形与家园存档同步'));
 }
 draw();return {close};
}
