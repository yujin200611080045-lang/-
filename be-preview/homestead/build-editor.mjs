import {axisAt,axisIndex,bay,pointAt,rectAt,edgeAt,cleanMetric} from './build-metric.mjs?v=1';
import {localPoint} from './island-orientation.mjs?v=3';
import {materials,roofTypes,frameStyles} from './build-materials.mjs?v=2';
import {cellSize,cellKey,cellPoint,edgePoint,describePlan,editorLevelLimit,gridLimit,openingDimensions} from './build-plan.mjs?v=8';
import {changeGrid,insertLevel,nearestEdge,rectangle,strokeWalls,wallRun} from './build-edit-model.mjs?v=10';
import {mountBuildingPreview} from './build-preview.mjs?v=18';
import {areaText,floorArea,roomAreas,wallMeasure,metricFloorArea,metricAreaText} from './build-measure.mjs?v=6';

import {snapVertex,outlineCells,applyOutline,partitionRoom,layoutWarnings} from './build-outline.mjs?v=4';
import {boundaryRuns} from './build-spatial-audit.mjs?v=2';

const toolLabels={
 measure:'测量',axisResize:'精确轴线间距',outline:'绘制建筑轮廓',partition:'划分独立房间',room:'增补地板',wall:'画墙',door:'门',window:'窗',stairs:'楼梯',moveStairs:'移动楼梯',eraseStairs:'移除楼梯',
 moveWallRun:'移动整面墙',moveWall:'移动单段墙',moveOpening:'移动门窗',floorPaint:'换地板材质',paintWall:'换墙面材质',
 balcony:'阳台',terrace:'露台',hole:'挑空',column:'立柱',roofZone:'分区屋顶',roomName:'房间命名',
 eraseCell:'擦除地板格',eraseWall:'擦除墙或门窗',restore:'恢复楼板及默认屋顶',
};
const rectangleTools=new Set(['room','partition','floorPaint','roofZone','balcony','terrace','hole','restore','eraseCell']);
const materialsFor=part=>Object.fromEntries(Object.entries(materials).filter(([,item])=>item.parts.includes(part)&&!item.locked).map(([id,item])=>[id,item.label]));
const options=entries=>Object.entries(entries).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('');
const limited=(v,min,max)=>Math.min(max,Math.max(min,v));

const icons={
 outline:'M3 3h18v9h-6v9H3z',partition:'M3 3h18v18H3z M3 13h8V3',wall:'M3 5h18v14H3z M3 12h18 M8 5v7 M16 12v7',
 door:'M5 21h15 M7 21V4h10v17 M13 13h.1',window:'M3 4h18v16H3z M12 4v16 M3 12h18',
 stairs:'M3 20h5v-5h5v-5h5V5h3',measure:'M3 14 14 3l7 7-11 11z M7 10l3 3 M11 6l3 3 M13 14l3 3',
};
const guideKey='be-home-building-guide-v1';
let guideSeen=false;
function showGuide(){
 if(guideSeen)return false;
 guideSeen=true;
 try{
  if(localStorage.getItem(guideKey))return false;
  localStorage.setItem(guideKey,'1');
 }catch{}
 return true;
}
function quickTools(){
 return Object.entries(icons).map(([tool,path])=>'<button type="button" data-use-tool="'+tool+'" aria-label="'+toolLabels[tool]+'" title="'+toolLabels[tool]+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg></button>').join('');
}

export function openBuildingEditor(root,{source,save,chooseSite,close,signal,observe=false,readOnly=observe,direct,copy}){
 const abort=new AbortController(),controller=abort.signal;
 let plan=structuredClone(source),levelIndex=0,tool=readOnly?'measure':Object.keys(source.levels[0].cells).length?'partition':'outline',preview,points=new Map(),stroke=null,pinch=false;
 let back=[],forward=[],description=describePlan(plan),mode=observe?'3d':'2d',busy=false,deleteLevel=false;
 let scale=33,pan={x:0,y:0},width=0,height=0,fitted=false,measured=null,areas=[],vertices=[],audit=layoutWarnings(description),axisSelection=null,openingSelection=null;
 const guide=!readOnly&&!Object.keys(plan.levels[0].cells).length&&showGuide();
 root.innerHTML='<header class="beBuildHead"><button type="button" data-edit-back>返回</button>'+
  '<input data-plan-name aria-label="图纸名称" maxlength="60"><div>'+
  (readOnly?'':'<button type="button" data-edit-save>保存草稿</button><button type="button" data-edit-place>选址</button>')+
  '</div></header><div class="beBuildControl" data-plan-tools>'+
  '<div class="beBuildRow"><select data-level aria-label="编辑楼层"></select>'+
  (readOnly?'':'<button type="button" data-level-add>加楼层</button><button type="button" data-level-copy>复制楼层</button><button type="button" data-level-remove>删楼层</button>')+'</div>'+
  '<div class="beBuildRow">'+
  (readOnly?'':'<button type="button" data-undo>撤销</button><button type="button" data-redo>重做</button>')+
  '<button type="button" data-layout-view>3D 预览</button><label><input type="checkbox" data-show-dim checked>尺寸</label><label><input type="checkbox" data-show-space>双人净空</label></div>'+
  (readOnly?'':'<div class="beBuildRow beBuildToolInputs">'+
  '<span data-outline-opt hidden><button type="button" data-outline-close>闭合轮廓</button><button type="button" data-outline-undo>撤销顶点</button><button type="button" data-outline-clear>清空顶点</button></span>'+
  '<label data-axis-opt hidden>轴向<select data-axis-direction><option value=x>横向</option><option value=z>纵向</option></select>间距（米）<input type=number min=0.65 max=4 step=0.05 value=1.65 data-axis-width><button type=button data-axis-apply disabled>应用尺寸</button><small data-axis-note>先选择一列或一行；所有楼层共用轴线</small></label>'+
  '<label data-label-opt>房间名称<input maxlength="30" data-room-label placeholder="可选"></label>'+
  '<label data-direction-opt hidden>楼梯方向<select data-direction>'+options({0:'向右',1:'向下',2:'向左',3:'向上'})+'</select></label>'+
  '<label data-paint-opt hidden>材质<select data-paint></select></label>'+
  '<label data-zone-opt hidden>区块屋顶<select data-zone>'+options(roofTypes)+'</select></label>'+
  '<label data-door-opt hidden>门扇<select data-door-mode><option value=swing>平开门</option><option value=slide>木质推拉门</option></select><select data-hinge><option value=left>左铰链</option><option value=right>右铰链</option></select><select data-swing><option value=normal>方向 A</option><option value=reverse>方向 B</option></select><select data-opening><option value=90>90°</option><option value=180>180°</option></select></label>'+
  '<label data-size-opt hidden>宽（米）<input type="number" data-opening-width min="0.45" max="1.45" step="0.05" value="1.4">高（米）<input type="number" data-opening-height min="0.45" max="2.8" step="0.05" value="2.5"><button type=button data-opening-apply disabled>应用门窗</button><small data-opening-note>先选择墙段</small></label>'+
  '<label data-frame-opt hidden>门窗样式<select data-local-frame>'+options(frameStyles)+'</select></label></div>')+
  '</div><div class="beBuildControl" data-preview-tools hidden><div class="beBuildRow">'+
  (observe?'':'<button type="button" data-layout-view>返回平面</button>')+
  '<select data-view-floor aria-label="观察楼层"></select>'+
  '<label><input type="checkbox" data-view-roof checked>屋顶</label><label><input type="checkbox" data-view-walls checked>墙体</label><label><input type="checkbox" data-view-cutaway checked>近侧剖切</label><label>画风 <select data-view-style><option value="natural">岛屿原生</option><option value="soft">柔和3渲2</option></select></label><label>镜头 <select data-view-projection><option value="perspective">透视</option><option value="orthographic">正交</option></select></label></div></div>'+
  (guide?'<div class="beBuildGuide" data-plan-guide>先依次点击建筑外轮廓顶点，闭合后划分房间，再放置入口门。双指可移动或缩放。<button type="button" data-hide-guide>知道了</button></div>':'')+
  '<div class="beBuildCanvasWrap"><canvas data-plan-canvas aria-label="二维建筑图纸"></canvas><canvas data-house-canvas aria-label="可旋转缩放的三维建筑" hidden></canvas></div>'+
  (readOnly?'':'<div class="beBuildDrawBar" data-draw-bar aria-label="绘图工具">'+quickTools()+
   '<select data-tool aria-label="更多绘图工具">'+options(toolLabels)+'</select></div>')+
  (copy&&direct?'<div class="beBuildPresetActions"><button type="button" data-copy-preset>编辑此图纸</button><button type="button" data-build-preset>直接建造</button></div>':'')+
  '<footer class="beBuildFooter"><span data-plan-area></span><span data-plan-message role="status"></span></footer><details data-layout-audit class="beBuildFinish"><summary>布局检查</summary><div data-layout-warnings></div></details>'+
  '<details class="beBuildFinish" data-floor-details><summary>楼层与外观</summary><div class="beBuildRow">'+
  '<label>层高（米）<input type="number" min="1.5" max="4.2" step="0.1" data-height></label>'+
  '<label><input type="checkbox" data-attic>阁楼</label>'+
  '<label>墙面<select data-wall>'+options(materialsFor('wall'))+'</select></label>'+
  '<label>地板<select data-floor>'+options(materialsFor('floor'))+'</select></label>'+
  '<label>门窗<select data-frame>'+options(frameStyles)+'</select></label>'+
  '<label>屋顶<select data-roof>'+options(roofTypes)+'</select></label>'+
  '<label>屋面材质<select data-roof-mat>'+options(materialsFor('roof'))+'</select></label>'+
  '<label>坡度（°）<input type="number" min="10" max="48" step="1" data-pitch></label>'+
  '<label>屋顶颜色<input type="color" data-roof-color></label>'+
  '</div></details>';
 const q=name=>root.querySelector('[data-'+name+']');
 const field=q('plan-name'),canvas=q('plan-canvas'),houseCanvas=q('house-canvas');
 const ctx=canvas.getContext('2d');
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 function setMessage(value){q('plan-message').textContent=value}
 function readName(){return field.value.trim().slice(0,60)||'未命名图纸'}
 function remember(next){
  measured=null;
  back.push(plan);if(back.length>48)back.shift();
  forward=[];plan=next;refresh();
 }
 function changed(next){
  if(JSON.stringify(next)===JSON.stringify(plan))return;
  remember(next);
 }
 function metricPoint(x,z){return [x/cellSize*scale+width/2+pan.x,z/cellSize*scale+height/2+pan.y]}
 function worldPoint(x,y){return metricPoint(...pointAt(plan.metric,x,y))}
 function segment(x,z,u,v){
  const [a,b]=worldPoint(x,z),[c,d]=worldPoint(u,v);
  ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();
 }
 function lineAt(edge){
  const [axis,x,z]=edgePoint(edge);
  segment(x,z,x+(axis==='h'?1:0),z+(axis==='v'?1:0));
 }
 function cellBox(key){
  const [x,z]=cellPoint(key);
  return [...worldPoint(x,z),bay(plan.metric,'x',x)/cellSize*scale,bay(plan.metric,'z',z)/cellSize*scale];
 }
 function drawFloor(slot,under=false){
  if(!slot)return;
  const {level,walls,holes,walks}=slot;
  ctx.save();
  if(under){
   ctx.lineWidth=1.2;ctx.strokeStyle='#637b6680';ctx.setLineDash([4,4]);
   for(const key of walls.keys())lineAt(key);
   for(const key of Object.keys(level.cells))ctx.strokeRect(...cellBox(key));
   ctx.restore();return;
  }
  for(const [key,material] of Object.entries(level.cells)){
   const box=cellBox(key);
   ctx.fillStyle=level.decks[key]?'#c7d5bc':holes.has(key)?'#ebe4d1':(material?materials[material]?.color??'#d9e1c9':'#dce3cc');
   ctx.globalAlpha=material?.length ? .72 : 1;
   ctx.fillRect(...box);ctx.globalAlpha=1;
   ctx.strokeStyle='#84997732';ctx.lineWidth=1;ctx.strokeRect(...box);
   if(holes.has(key)){
    const [x,z]=cellPoint(key);
    ctx.strokeStyle='#8e8e7c88';ctx.setLineDash([2,4]);
    segment(x+.08,z+.10,x+.90,z+.92);
    segment(x+.90,z+.10,x+.08,z+.92);ctx.setLineDash([]);
   }
   if(level.zones[key]){
    ctx.fillStyle='#9d7e4138';ctx.fillRect(box[0]+2,box[1]+2,box[2]-4,box[3]-4);
   }
  }
  ctx.strokeStyle='#3a5948';ctx.lineWidth=3.1;ctx.lineCap='round';
  for(const [edge,item] of walls){
   if(item.type==='wall'){lineAt(edge);continue}
   const [axis,x,z]=edgePoint(edge),dx=axis==='h'?1:0,dz=axis==='v'?1:0;
   const point=t=>[x+dx*t,z+dz*t];
   const part=(a,b)=>segment(...point(a),...point(b));
   const dim=openingDimensions(item,level.height,edgeAt(plan.metric,edge).length),lo=(1-dim.width/edgeAt(plan.metric,edge).length)/2,hi=1-lo;
   part(0,lo);part(hi,1);
   if(item.type==='window'){
    ctx.lineWidth=1.2;ctx.strokeStyle='#5d8e8b';
    for(const s of [-.063,.063])segment(x+dx*lo+dz*s,z+dz*lo+dx*s,x+dx*hi+dz*s,z+dz*hi+dx*s);
   }else{
    ctx.lineWidth=1.25;ctx.strokeStyle='#5d735d';
    const [a,b]=point(lo),[px,py]=worldPoint(a,b),open=axis==='h'?0:Math.PI/2;
    ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px-dz*dim.width/cellSize*scale,py+dx*dim.width/cellSize*scale);ctx.stroke();
    ctx.beginPath();ctx.arc(px,py,scale*dim.width/cellSize,open,open+Math.PI/2);ctx.stroke();
   }
   ctx.lineWidth=3.1;ctx.strokeStyle='#3a5948';
  }
  for(const key of Object.keys(level.columns)){
   const [a,b]=cellBox(key);
   ctx.fillStyle='#61755b';ctx.fillRect(a+scale*.35,b+scale*.35,scale*.3,scale*.3);
  }
  ctx.strokeStyle='#58755f';ctx.fillStyle='#a9bf9f80';ctx.lineWidth=1.1;
  for(const stair of walks){
   for(const key of stair.cells)ctx.fillRect(...cellBox(key));
   const ux=stair.dx,uz=stair.dz,x=stair.x+.5-ux*.5,z=stair.z+.5-uz*.5;
   for(let i=0;i<=stair.steps;i++){
    const t=i*stair.length/stair.steps;
    segment(x+ux*t+uz*.35,z+uz*t-ux*.35,x+ux*t-uz*.35,z+uz*t+ux*.35);
   }
   ctx.strokeStyle='#365643';ctx.lineWidth=2.1;
   const endX=x+ux*(stair.length-.23),endZ=z+uz*(stair.length-.23);
   segment(x+ux*.18,z+uz*.18,endX,endZ);
   segment(endX,endZ,endX-ux*.29+uz*.17,endZ-uz*.29-ux*.17);
   segment(endX,endZ,endX-ux*.29-uz*.17,endZ-uz*.29+ux*.17);
   ctx.strokeStyle='#58755f';ctx.lineWidth=1.1;
  }
  ctx.font=Math.max(8,Math.min(13,scale*.30))+'px system-ui';ctx.fillStyle='#325043';ctx.textBaseline='middle';ctx.textAlign='center';
  for(const [key,name] of Object.entries(level.rooms)){
   const [x,z]=cellPoint(key);
   const [a,b]=worldPoint(x+.5,z+.5);
   const record=slot.rooms.find(r=>r.cells.includes(key)),count=record?.area;
   ctx.fillText(name,a,b-(count?6:0),Math.max(12,scale*2.2));
   if(count){ctx.font='9px system-ui';ctx.fillText(metricAreaText(count),a,b+7);ctx.font=Math.max(8,Math.min(13,scale*.30))+'px system-ui'}

  }
  ctx.restore();
 }
 function draw(){
  if(!width||!height||mode!=='2d')return;
  ctx.fillStyle='#f5f2e6';ctx.fillRect(0,0,width,height);
  if(scale>=11){
   ctx.strokeStyle='#a1a68c42';ctx.lineWidth=.7;
   for(let i=-gridLimit;i<=gridLimit+1;i++){
    segment(i,-gridLimit,i,gridLimit+1);segment(-gridLimit,i,gridLimit+1,i);
   }
  }
  drawFloor(description.levels[levelIndex-1],true);
  drawFloor(description.levels[levelIndex]);
  const slot=description.levels[levelIndex];
  if(audit.unreachable.get(levelIndex)?.size){ctx.fillStyle='#c7776735';for(const k of audit.unreachable.get(levelIndex))ctx.fillRect(...cellBox(k))}
  if(tool==='outline'&&vertices.length){
   ctx.strokeStyle='#52766b';ctx.lineWidth=2.5;
   for(let i=1;i<vertices.length;i++)segment(vertices[i-1].x,vertices[i-1].z,vertices[i].x,vertices[i].z);
   for(const p of vertices){const [x,z]=worldPoint(p.x,p.z);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,z,4,0,Math.PI*2);ctx.fill();ctx.stroke()}
   if(vertices.length>=4){try{const cells=outlineCells(vertices);ctx.fillStyle='#7ba38d40';for(const k of cells)ctx.fillRect(...cellBox(k))}catch{}}
  }
  if(q('show-dim').checked){
   ctx.save();ctx.strokeStyle='#65776b';ctx.fillStyle='#40554a';ctx.lineWidth=.9;ctx.font='10px system-ui';ctx.textAlign='center';
   for(const run of boundaryRuns(slot)){
    const [x,z]=run.first,[u,v]=run.last,offset=.28,key=run.axis==='h'?Math.floor((x+u)/2)+','+z:x+','+Math.floor((z+v)/2);
    const sign=Object.hasOwn(slot.level.cells,key)?-1:1,dx=run.axis==='v'?offset*sign:0,dz=run.axis==='h'?offset*sign:0;
    segment(x+dx,z+dz,u+dx,v+dz);segment(x,z,x+dx*1.25,z+dz*1.25);segment(u,v,u+dx*1.25,v+dz*1.25);
    const [a,b]=worldPoint((x+u)/2+dx,(z+v)/2+dz);ctx.fillText(run.length.toFixed(2)+'m',a,b-4);
   }ctx.restore();
  }
  if(q('show-space').checked){
   ctx.save();ctx.strokeStyle='#527b6b';ctx.lineWidth=1.2;
   for(const room of slot.rooms){
    const p=audit.space.get(room.id)?.pair;if(!p)continue;
    const [a,b]=metricPoint(p.x-p.width/2,p.z-p.depth/2),w=p.width/cellSize*scale,d=p.depth/cellSize*scale;
    ctx.fillStyle='#7ca99b45';ctx.fillRect(a,b,w,d);ctx.setLineDash([3,2]);ctx.strokeRect(a,b,w,d);ctx.setLineDash([]);
    for(const side of [-1,1]){ctx.beginPath();ctx.arc(a+w/2+side*.34/cellSize*scale,b+d/2,.31/cellSize*scale,0,Math.PI*2);ctx.fillStyle='#e8efe4';ctx.fill();ctx.stroke();}
    ctx.fillStyle='#40554a';ctx.font='9px system-ui';ctx.textAlign='center';ctx.fillText('双人',a+w/2,b+d+10);
   }ctx.restore();
  }
  if(axisSelection&&tool==='axisResize'){
   const {axis,i}=axisSelection;ctx.save();ctx.fillStyle='#7ba38d35';ctx.strokeStyle='#52766b';ctx.lineWidth=2;
   const [x,z]=worldPoint(axis==='x'?i:-gridLimit,axis==='z'?i:-gridLimit),[u,v]=worldPoint(axis==='x'?i+1:gridLimit+1,axis==='z'?i+1:gridLimit+1);
   ctx.fillRect(x,z,u-x,v-z);ctx.strokeRect(x,z,u-x,v-z);ctx.restore();
  }
  if(openingSelection&&['door','window'].includes(tool)){ctx.save();ctx.strokeStyle='#b37c42';ctx.lineWidth=4;lineAt(openingSelection);ctx.restore()}
  if(measured){
   ctx.strokeStyle='#b37c42';ctx.lineWidth=4;segment(...measured.line);
  }
  const ruler=scale/cellSize*.5,x=13,y=height-13;
  ctx.strokeStyle='#48634f';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y-3);ctx.lineTo(x,y);
  ctx.lineTo(x+ruler,y);ctx.lineTo(x+ruler,y-3);ctx.stroke();
  ctx.font='10px system-ui';ctx.textAlign='left';ctx.fillStyle='#48634f';ctx.fillText('0.5 m',x+ruler+5,y+3);

  if(stroke&&tool!=='measure'&&tool!=='outline'){
   ctx.strokeStyle='#688a75';ctx.fillStyle='#78a28564';ctx.lineWidth=2;
   if(rectangleTools.has(tool)){
    const point=coord=>({x:Math.floor(coord.x),z:Math.floor(coord.z)});
    for(const key of rectangle(point(stroke.a),point(stroke.b)))ctx.fillRect(...cellBox(key));
   }else if(tool==='wall')for(const key of strokeWalls(stroke.a,stroke.b))lineAt(key);
   else if(tool==='moveWallRun'){
    const run=wallRun(plan.levels[levelIndex],nearestEdge(stroke.a));
    for(const key of run){const [axis,x,z]=edgePoint(key);const shift=axis==='h'?Math.round(stroke.b.z)-z:Math.round(stroke.b.x)-x;
     ctx.strokeStyle='#b37c42';lineAt(key);ctx.strokeStyle='#688a75';
     segment(x+(axis==='v'?shift:0),z+(axis==='h'?shift:0),x+(axis==='h'?1:shift),z+(axis==='v'?1:shift));
    }
   }else if(['door','window','paintWall','eraseWall','moveWall','moveOpening'].includes(tool))lineAt(nearestEdge(stroke.b));
   else{
    const point=stroke.b,key=cellKey(Math.floor(point.x),Math.floor(point.z));
    ctx.strokeRect(...cellBox(key));
   }
  }
 }
 function resize(){
  width=canvas.clientWidth;height=canvas.clientHeight;
  if(!width||!height)return;
  if(!fitted){
   fitted=true;
   const cells=[...description.occupied].map(cellPoint);
   if(cells.length){
    const span=cells.reduce(([left,top,right,bottom],[x,z])=>[Math.min(left,x),Math.min(top,z),Math.max(right,x+1),Math.max(bottom,z+1)],[Infinity,Infinity,-Infinity,-Infinity]);
    scale=limited(Math.min((width-32)/(span[2]-span[0]),(height-24)/(span[3]-span[1])),12,Math.min(62,width/5));
    pan={x:-(span[0]+span[2])*scale/2,y:-(span[1]+span[3])*scale/2};
   }
  }
  const ratio=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.floor(width*ratio);canvas.height=Math.floor(height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);draw();
 }
 function syncTool(){
  if(readOnly)return;
  q('tool').value=tool;
  for(const button of root.querySelectorAll('[data-use-tool]'))button.setAttribute('aria-pressed',String(button.dataset.useTool===tool));
  const paint=['floorPaint','paintWall','column','wall'].includes(tool);
  q('axis-opt').hidden=tool!=='axisResize';axisSelection=null;openingSelection=null;q('axis-apply').disabled=true;q('opening-apply').disabled=true;q('axis-note').textContent='先选择一列或一行；所有楼层共用轴线';q('opening-note').textContent='先选择墙段';
  q('label-opt').hidden=!['room','roomName','partition'].includes(tool);
  q('outline-opt').hidden=tool!=='outline';
  q('direction-opt').hidden=tool!=='stairs';
  q('zone-opt').hidden=tool!=='roofZone';
  q('door-opt').hidden=tool!=='door';
  q('frame-opt').hidden=!['door','window'].includes(tool);
  q('size-opt').hidden=!['door','window'].includes(tool);
  if(tool==='door'||tool==='window'){const door=tool==='door';q('opening-width').min=door?'0.8':'0.45';q('opening-width').max='3.8';q('opening-width').value=door?'1.4':'0.95';q('opening-height').min=door?'1.85':'0.45';q('opening-height').max=door?'2.8':'1.45';q('opening-height').value=door?'2.5':'0.9'}
  q('paint-opt').hidden=!paint;
  if(paint){
   const part=tool==='floorPaint'?'floor':tool==='column'?'column':'wall';
   q('paint').innerHTML=options(materialsFor(part));
  }
 }
 function refresh(){
  description=describePlan(plan);audit=layoutWarnings(description);
  levelIndex=limited(levelIndex,0,plan.levels.length-1);
  const level=plan.levels[levelIndex];
  q('level').innerHTML=plan.levels.map((row,i)=>'<option value="'+i+'">'+(i+1)+(row.attic?' 楼 · 阁楼':' 楼')+'</option>').join('');
  q('level').value=String(levelIndex);
  if(!readOnly){
   q('level-remove').disabled=plan.levels.length===1;
   q('level-remove').textContent=deleteLevel?'确认删除':'删楼层';
   q('level-copy').disabled=q('level-add').disabled=plan.levels.length>=editorLevelLimit;
   q('undo').disabled=!back.length;q('redo').disabled=!forward.length;
  }
  for(const key of ['height','wall','floor','frame'])q(key).value=level[key];
  q('attic').checked=level.attic;
  q('roof').value=level.roof.type;q('roof-mat').value=level.roof.material;
  q('pitch').value=level.roof.pitch;q('roof-color').value=level.roof.color;
  areas=description.levels.map(roomAreas);
  q('plan-area').textContent='本层 '+metricAreaText(metricFloorArea(description.levels[levelIndex]))+' · '+description.levels[levelIndex].rooms.length+' 个空间';
  const warnings=q('layout-warnings');warnings.replaceChildren();
  for(const message of [...description.errors,...audit.warnings]){const line=document.createElement('div');line.textContent=message;warnings.append(line)}
  if(!warnings.childElementCount)warnings.textContent='未发现布局问题（净空为未摆家具的参考值）';
  setMessage(description.errors[0]??audit.warnings[0]??'');
  q('edit-place')?.toggleAttribute('disabled',!!description.errors.length||busy);
  draw();
 }
 function doView(next){
  mode=next;
  const show=mode==='3d';
  q('plan-tools').hidden=show;
  q('preview-tools').hidden=!show;
  q('floor-details').hidden=show||readOnly;q('layout-audit').hidden=show;
  q('draw-bar')?.toggleAttribute('hidden',show);
  q('plan-guide')?.toggleAttribute('hidden',show);
  canvas.hidden=show;houseCanvas.hidden=!show;
  preview?.dispose();preview=undefined;
  if(show){
   try{
    preview=mountBuildingPreview(houseCanvas,plan);
    q('view-floor').innerHTML='<option value="-1">完整外观</option>'+plan.levels.map((_,i)=>'<option value="'+i+'">观察 '+(i+1)+' 楼</option>').join('');
    q('view-floor').value=observe?'0':'-1';renderView();
   }catch(error){setMessage('3D 预览暂不可用，'+error.message)}
  }else resize();
 }
 function renderView(){
  preview?.setView({floor:Number(q('view-floor').value),roof:q('view-roof').checked,walls:q('view-walls').checked,cutaway:q('view-cutaway').checked,style:q('view-style').value,projection:q('view-projection').value});
 }
 function settings(key){
  const next=structuredClone(plan),level=next.levels[levelIndex];
  switch(key){
   case 'height':level.height=limited(q(key).valueAsNumber||level.height,1.5,4.2);break;
   case 'attic':level.attic=q(key).checked;if(level.attic)level.height=Math.min(level.height,1.95);break;
   case 'wall':case 'floor':case 'frame':level[key]=q(key).value;break;
   case 'roof':level.roof.type=q(key).value;break;
   case 'roof-mat':level.roof.material=q(key).value;break;
   case 'pitch':level.roof.pitch=limited(q(key).valueAsNumber||level.roof.pitch,10,48);break;
   case 'roof-color':level.roof.color=q(key).value;break;
  }
  changed(next);
 }
 function coordinate(event){
  const [x,y]=localPoint(canvas,event.clientX,event.clientY);
  return {x:limited(axisIndex(plan.metric,'x',(x-width/2-pan.x)/scale*cellSize),-gridLimit,gridLimit+.999),
   z:limited(axisIndex(plan.metric,'z',(y-height/2-pan.y)/scale*cellSize),-gridLimit,gridLimit+.999)};
 }
 function midpoint(){
  const [a,b]=points.values();
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
 }
 function listen(element,type,fn,extra){element.addEventListener(type,fn,{signal:controller,...extra})}
 listen(canvas,'pointerdown',event=>{
  if(event.button!==0||busy)return;
  {const [x,y]=localPoint(canvas,event.clientX,event.clientY);points.set(event.pointerId,{x,y})}canvas.setPointerCapture(event.pointerId);
  if(points.size>1){stroke=null;pinch=true;draw();return}
  const a=coordinate(event);stroke={id:event.pointerId,a,b:a};
 });
 listen(canvas,'pointermove',event=>{
  if(!points.has(event.pointerId))return;
  if(points.size===2){
   const before=midpoint();
   {const [x,y]=localPoint(canvas,event.clientX,event.clientY);points.set(event.pointerId,{x,y})}
   const after=midpoint();
   const relativeX=before.x-width/2-pan.x,relativeY=before.y-height/2-pan.y;
   const next=limited(scale*after.d/Math.max(8,before.d),12,85),gain=next/scale;
   pan.x+=after.x-before.x+relativeX*(1-gain);
   pan.y+=after.y-before.y+relativeY*(1-gain);
   scale=next;draw();return;
  }
  {const [x,y]=localPoint(canvas,event.clientX,event.clientY);points.set(event.pointerId,{x,y})}
  if(stroke&&!pinch){stroke.b=coordinate(event);draw()}
 });
 function endStroke(event,commit){
  points.delete(event.pointerId);
  if(stroke?.id===event.pointerId){
   const {a}=stroke;stroke=null;
   if(commit&&!pinch&&!readOnly&&tool==='outline'){
    const p=snapVertex(coordinate(event)),last=vertices.at(-1);
    if(!last||p.x!==last.x||p.z!==last.z){
     if(last&&p.x!==last.x&&p.z!==last.z)setMessage('下一顶点需与上一顶点水平或垂直对齐');
     else{vertices.push(p);setMessage('已选 '+vertices.length+' 个顶点，完成后点闭合轮廓')}
    }
   }else if(commit&&!pinch&&tool==='measure'){
    const at=coordinate(event),edge=nearestEdge(at),slot=description.levels[levelIndex],key=cellKey(Math.floor(at.x),Math.floor(at.z));
    const [axis,x,z]=edgePoint(edge);
    const near=Math.abs(axis==='h'?at.z-z:at.x-x)<.22;
    measured=near?wallMeasure(slot.walls,edge,plan.metric):null;
    const count=areas[levelIndex].get(key);
    const room=slot.rooms.find(row=>row.cells.includes(key));
    const opening=slot.walls.get(edge),dim=opening&&opening.type!=='wall'?openingDimensions(opening,slot.level.height,edgeAt(plan.metric,edge).length):null;
    setMessage(measured&&dim?(opening.type==='door'?'门':'窗')+' '+dim.width.toFixed(2)+' × '+dim.height.toFixed(2)+' m':measured?'墙长 '+measured.length.toFixed(2)+' m':room?(room.name||'房间')+' '+room.area.toFixed(1)+' m² · 外接尺寸 '+room.width.toFixed(2)+' × '+room.depth.toFixed(2)+' m':count?'房间 '+areaText(count):'点墙面或室内测量');
   }else if(commit&&!pinch&&!readOnly){
    const value={label:q('room-label').value.trim().slice(0,30),direction:Number(q('direction').value),material:q('paint').value,roofType:q('zone').value,frame:q('local-frame').value,mode:q('door-mode').value,hinge:q('hinge').value,swing:q('swing').value,opening:Number(q('opening').value),width:q('opening-width').valueAsNumber,openingHeight:q('opening-height').valueAsNumber};
    try{
     if(tool==='axisResize'){
      const axis=q('axis-direction').value,at=coordinate(event),i=Math.floor(at[axis]);axisSelection={axis,i};
      q('axis-width').value=bay(plan.metric,axis,i);q('axis-apply').disabled=false;
      const affected=plan.levels.filter(l=>Object.keys(l.cells).some(k=>cellPoint(k)[axis==='x'?0:1]===i)).length;
      q('axis-note').textContent=(axis==='x'?'横向':'纵向')+'间距 '+bay(plan.metric,axis,i).toFixed(2)+' 米 · 涉及 '+affected+' 层楼板；后续轴线同步移动';
     }else if(['door','window'].includes(tool)){
      const edge=nearestEdge(coordinate(event)),slot=description.levels[levelIndex],wall=slot.walls.get(edge);
      if(!wall)throw Error('请先选择现有墙段');
      const max=Math.floor((edgeAt(plan.metric,edge).length-.20)*100+1e-6)/100,min=tool==='door'?.8:.45;
      if(max<min)throw Error('此墙段过窄，无法放置所选门窗');
      openingSelection=edge;q('opening-width').max=String(max);
      const dim=openingDimensions({...wall,type:tool},slot.level.height,edgeAt(plan.metric,edge).length);
      q('opening-width').value=Math.min(max,wall.type===tool?dim.width:value.width);
      const top=tool==='door'?Math.min(2.8,slot.level.height-.18):Math.min(1.45,slot.level.height-Math.min(.76,slot.level.height*.38)-.18);
      if(top<(tool==='door'?1.85:.45)){openingSelection=null;q('opening-apply').disabled=true;throw Error('当前层高不足以安装此门窗')}
      q('opening-height').max=String(Math.floor(top*100+1e-6)/100);q('opening-height').value=Math.min(top,wall.type===tool?dim.height:value.openingHeight);
      q('opening-apply').disabled=false;q('opening-note').textContent='墙段 '+edgeAt(plan.metric,edge).length.toFixed(2)+' 米 · 最大洞口 '+max.toFixed(2)+' 米';
     }else changed(tool==='partition'?partitionRoom(plan,levelIndex,a,coordinate(event),value.label):changeGrid(plan,levelIndex,tool,a,coordinate(event),value));
    }
    catch(err){setMessage(err.message)}
   }
   draw();
  }
  if(!points.size)pinch=false;
 }
 listen(canvas,'pointerup',event=>endStroke(event,true));
 for(const type of ['pointercancel','lostpointercapture'])listen(canvas,type,event=>endStroke(event,false));
 listen(canvas,'wheel',event=>{event.preventDefault();scale=limited(scale*Math.exp(-event.deltaY*.002),12,85);draw()},{passive:false});
 listen(canvas,'contextmenu',event=>event.preventDefault());
 function end(){
  abort.abort();observer.disconnect();preview?.dispose();preview=undefined;
 }
 signal.addEventListener('abort',end,{once:true,signal:controller});
 async function persist(pos){
  if(busy)return;
  const next={...plan,name:readName()};
  busy=true;refresh();
  try{
   await save(next);plan=next;
   if(controller.aborted)return;
   if(pos){end();chooseSite(next);return}
   setMessage('图纸已保存');
  }catch(err){if(!controller.aborted)setMessage(err.message)}
  finally{
   busy=false;
   if(!controller.aborted)q('edit-place')?.toggleAttribute('disabled',!!description.errors.length);
  }
 }
 listen(root,'click',event=>{
  const button=event.target.closest('button');
  if(!button||busy)return;
  const id=Object.keys(button.dataset)[0];
  switch(id){
   case 'hideGuide':q('plan-guide').remove();return;
   case 'axisApply':{
    if(!axisSelection)return;
    try{const {axis,i}=axisSelection,value=q('axis-width').valueAsNumber;if(!Number.isFinite(value)||value<.65||value>4)throw Error('轴线间距须在0.65至4米之间');const next=structuredClone(plan);next.metric=cleanMetric(next.metric);next.metric[axis][i]=value;changed(next);q('axis-note').textContent='当前间距 '+value.toFixed(2)+' 米 · 所有楼层共用';}catch(error){setMessage(error.message)}return;
   }
   case 'openingApply':{
    if(!openingSelection)return;
    try{const [axis,x,z]=edgePoint(openingSelection),p={x:x+(axis==='h'?.5:0),z:z+(axis==='v'?.5:0)},width=q('opening-width').valueAsNumber,openingHeight=q('opening-height').valueAsNumber;
     if(!q('opening-width').checkValidity()||!q('opening-height').checkValidity()||!Number.isFinite(width)||!Number.isFinite(openingHeight))throw Error('门窗尺寸超出当前墙段或层高限制');
     changed(changeGrid(plan,levelIndex,tool,p,p,{frame:q('local-frame').value,mode:q('door-mode').value,hinge:q('hinge').value,swing:q('swing').value,opening:Number(q('opening').value),width,openingHeight}));
     setMessage('门窗尺寸已应用');
    }catch(error){setMessage(error.message)}return;
   }
   case 'outlineClose':try{const next=applyOutline(plan,levelIndex,vertices);vertices=[];tool='partition';changed(next);syncTool();draw()}catch(err){setMessage(err.message)}return;
   case 'outlineUndo':vertices.pop();draw();return;
   case 'outlineClear':vertices=[];draw();return;
   case 'useTool':vertices=[];tool=button.dataset.useTool;measured=null;syncTool();draw();return;
   case 'buildPreset':direct();return;
   case 'copyPreset':
    busy=true;button.disabled=true;
    Promise.resolve(copy()).catch(error=>{if(!controller.aborted)setMessage(error.message)})
     .finally(()=>{busy=false;button.disabled=false});
    return;
   case 'editBack':end();close();return;
   case 'editSave':void persist(false);return;
   case 'editPlace':void persist(true);return;
   case 'layoutView':doView(mode==='2d'?'3d':'2d');return;
   case 'undo':
    axisSelection=null;openingSelection=null;q('axis-apply').disabled=true;q('opening-apply').disabled=true;
    if(back.length){forward.push(plan);plan=back.pop();refresh()}return;
   case 'redo':
    axisSelection=null;openingSelection=null;q('axis-apply').disabled=true;q('opening-apply').disabled=true;
    if(forward.length){back.push(plan);plan=forward.pop();refresh()}return;
   case 'levelRemove':
    axisSelection=null;openingSelection=null;q('axis-apply').disabled=true;q('opening-apply').disabled=true;
    vertices=[];    if(plan.levels.length<2)return;
    if(!deleteLevel){deleteLevel=true;refresh();return}
    deleteLevel=false;remember({...plan,levels:plan.levels.filter((_,index)=>index!==levelIndex)});return;
   case 'levelAdd':case 'levelCopy':
    axisSelection=null;openingSelection=null;q('axis-apply').disabled=true;q('opening-apply').disabled=true;
    vertices=[];    if(plan.levels.length>=editorLevelLimit)return;
    {const levels=insertLevel(plan,levelIndex,id==='levelCopy');levelIndex++;remember({...plan,levels});return}
  }
 });
 listen(root,'change',event=>{
  const key=Object.keys(event.target.dataset)[0];
  switch(key){
   case 'axisDirection':axisSelection=null;q('axis-apply').disabled=true;q('axis-note').textContent='请选择新的轴线间距';draw();break;
   case 'level':axisSelection=null;openingSelection=null;if(!readOnly){q('axis-apply').disabled=true;q('opening-apply').disabled=true}vertices=[];levelIndex=Number(q('level').value);deleteLevel=false;measured=null;refresh();break;
   case 'tool':vertices=[];tool=q('tool').value;measured=null;syncTool();draw();break;
   case 'showDim':case 'showSpace':draw();break;
   case 'viewFloor':case 'viewRoof':case 'viewWalls':case 'viewCutaway':case 'viewStyle':case 'viewProjection':renderView();break;
   case 'height':case 'attic':case 'wall':case 'floor':case 'frame':case 'roof':case 'pitch':settings(key);break;
   case 'roofMat':settings('roof-mat');break;
   case 'roofColor':settings('roof-color');break;
  }
 });
 field.value=plan.name;field.readOnly=readOnly;
 syncTool();refresh();doView(mode);
 return {dispose:end};
}

