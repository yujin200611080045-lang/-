import {gridLimit,cellKey,cellPoint,edgeKey,edgePoint,edgeCells,floorWalls,newLevel,makeId,refreshRoomRecords,openingSizeFields} from './build-plan.mjs?v=8';

const within=(x,z)=>Math.abs(x)<=gridLimit&&Math.abs(z)<=gridLimit;
const exists=(map,key)=>Object.hasOwn(map,key);
export function rectangle(a,b){
 const cells=[];
 for(let z=Math.min(a.z,b.z);z<=Math.max(a.z,b.z);z++){
  for(let x=Math.min(a.x,b.x);x<=Math.max(a.x,b.x);x++){
   if(within(x,z))cells.push(cellKey(x,z));
  }
 }
 return cells;
}
export function nearestEdge(point){
 const x=Math.floor(point.x),z=Math.floor(point.z);
 const dx=point.x-x,dz=point.z-z;
 if(Math.min(dx,1-dx)<Math.min(dz,1-dz))return edgeKey('v',Math.round(point.x),z);
 return edgeKey('h',x,Math.round(point.z));
}
export function strokeWalls(a,b){
 const edges=[];
 const dx=Math.abs(b.x-a.x),dz=Math.abs(b.z-a.z);
 if(dx+dz<.2)return [nearestEdge(a)];
 if(dx>=dz){
  const z=Math.round(a.z);
  for(let x=Math.floor(Math.min(a.x,b.x));x<=Math.floor(Math.max(a.x,b.x));x++)edges.push(edgeKey('h',x,z));
 }else{
  const x=Math.round(a.x);
  for(let z=Math.floor(Math.min(a.z,b.z));z<=Math.floor(Math.max(a.z,b.z));z++)edges.push(edgeKey('v',x,z));
 }
 return edges.filter(key=>{const [,x,z]=edgePoint(key);return within(x,z)});
}
function eraseCell(level,key){
 for(const map of [level.cells,level.holes,level.decks,level.rooms,level.columns,level.zones])delete map[key];
 level.stairs=level.stairs.filter(stair=>cellKey(stair.x,stair.z)!==key);
 const [x,z]=cellPoint(key);
 for(const edge of [edgeKey('h',x,z),edgeKey('h',x,z+1),edgeKey('v',x,z),edgeKey('v',x+1,z)]){
  if(!edgeCells(edge).some(cell=>exists(level.cells,cell)))delete level.walls[edge];
 }
}
function moveEdge(level,from,to){
 const walls=floorWalls(level);
 if(!walls.has(from))throw new Error('请从一条墙线上开始拖动');
 const [axis,x,z]=edgePoint(from);
 const shift=axis==='h'?Math.round(to.z)-z:Math.round(to.x)-x;
 if(!shift)return;
 const destination=edgeKey(axis,x+(axis==='v'?shift:0),z+(axis==='h'?shift:0));
 const [,ex,ez]=edgePoint(destination);
 const cells=edgeCells(from),inside=cells.filter(key=>exists(level.cells,key));
 if(inside.length===2){
  if(!edgeCells(destination).every(key=>exists(level.cells,key)))throw new Error('室内墙只能移动到房间内');
  if(floorWalls(level).has(destination))throw new Error('目标位置已有墙体');
  level.walls[from]=null;
  level.walls[destination]=walls.get(from);
  return;
 }
 if(inside.length!==1||!within(ex,ez))throw new Error('墙体不能移到此处');
 const outside=cells.find(key=>key!==inside[0]),[ix,iz]=cellPoint(inside[0]),[ox,oz]=cellPoint(outside);
 const nx=ox-ix,nz=oz-iz,outward=shift*(nx+nz)>0;
 const nextKeys=[];
 for(let i=0;i<Math.abs(shift);i++)nextKeys.push(cellKey(ix+nx*(outward?i+1:-i),iz+nz*(outward?i+1:-i)));
 if(outward){
  if(nextKeys.some(key=>{const [a,b]=cellPoint(key);return !within(a,b)||exists(level.cells,key)}))throw new Error('这个方向不能继续拉伸');
  for(const key of nextKeys)level.cells[key]=level.cells[inside[0]];
 }else{
  const final=cellKey(ix-nx*Math.abs(shift),iz-nz*Math.abs(shift));
  if(!exists(level.cells,final)||nextKeys.some(key=>!exists(level.cells,key)))throw new Error('至少留一格地板');
  for(const key of nextKeys)eraseCell(level,key);
 }
 delete level.walls[from];
 if(walls.get(from).type!=='wall'||walls.get(from).material)level.walls[destination]=walls.get(from);
}

 // Select a continuous straight run with the same interior/exterior relation.
 // Stop at junctions so dragging one wall cannot silently move a different room.
 export function wallRun(level,from){
 const walls=floorWalls(level);if(!walls.has(from))return [];
 const [axis,x,z]=edgePoint(from),dx=axis==='h'?1:0,dz=1-dx;
 const side=key=>edgeCells(key).map(k=>exists(level.cells,k)&&!level.decks[k]).join('/');
 const signature=side(from),result=[from];
 for(const dir of [-1,1])for(let i=1;i<=gridLimit*2+2;i++){
  const a=x+dx*dir*i,b=z+dz*dir*i,key=edgeKey(axis,a,b);
  const vx=dir>0?a:a+dx,vz=dir>0?b:b+dz;
  const cross=axis==='h'?[edgeKey('v',vx,vz-1),edgeKey('v',vx,vz)]:[edgeKey('h',vx-1,vz),edgeKey('h',vx,vz)];
  if(cross.some(k=>walls.has(k))||!walls.has(key)||side(key)!==signature)break;
  if(dir<0)result.unshift(key);else result.push(key);
 }
 return result;
}
function moveWallRun(level,from,to){
 const run=wallRun(level,from);if(!run.length)throw Error('请从墙面开始拖动');
 const [axis,x,z]=edgePoint(from),shift=axis==='h'?Math.round(to.z)-z:Math.round(to.x)-x;
 if(!shift)return;
 const walls=floorWalls(level),inside=edgeCells(from).filter(k=>exists(level.cells,k));
 if(inside.length!==1&&inside.length!==2)throw Error('请选择普通室内墙或外墙');
 // A straight partition may move only between parallel boundary walls. Reject
 // crossings rather than silently erase perpendicular walls or their openings.
 if(inside.length===2){
  for(const key of run){
   const [,a,b]=edgePoint(key);
   for(let i=1;i<=Math.abs(shift);i++){
    const d=Math.sign(shift)*i,target=edgeKey(axis,a+(axis==='v'?d:0),b+(axis==='h'?d:0));
    if(walls.has(target)||!edgeCells(target).every(k=>exists(level.cells,k)&&!level.decks[k]&&!level.holes[k]))throw Error('移动范围与其他墙体或楼板边界冲突');
    const crossed=edgeCells(target);if(crossed.some(k=>level.columns[k]||level.stairs.some(t=>cellKey(t.x,t.z)===k)))throw Error('移动范围内有立柱或楼梯');
   }
  }
  const [,a,b]=edgePoint(run[0]),[,u,v]=edgePoint(run.at(-1)),crossAt=(x,z)=>axis==='h'?[edgeKey('v',x,z-1),edgeKey('v',x,z)]:[edgeKey('h',x-1,z),edgeKey('h',x,z)];
  const endpoints=[[a,b],[u+(axis==='h'?1:0),v+(axis==='v'?1:0)]];
  for(const [ex,ez] of endpoints){
   for(let i=0;i<=Math.abs(shift);i++){
    const d=Math.sign(shift)*i,edges=crossAt(ex+(axis==='v'?d:0),ez+(axis==='h'?d:0));
    if(!edges.some(k=>walls.has(k)))throw Error('整面隔墙移动需要连续的两侧墙体');
   }
  }
 }else{
  // Exterior shifts with attached interior partitions need topology editing.
  // Keep those cases on the original single-segment tool.
  for(const key of run){
   const [,a,b]=edgePoint(key),cells=edgeCells(key),inner=cells.find(k=>exists(level.cells,k)),outer=cells.find(k=>!exists(level.cells,k));
   if(!inner||!outer)throw Error('外墙边缘不连续');
   const [ix,iz]=cellPoint(inner),[ox,oz]=cellPoint(outer),nx=ox-ix,nz=oz-iz,outward=shift*(nx+nz)>0;
   for(let i=0;i<Math.abs(shift);i++){
    const k=cellKey(ix+nx*(outward?i+1:-i),iz+nz*(outward?i+1:-i));
    if(level.columns[k]||level.holes[k]||level.decks[k]||level.rooms[k]||level.zones[k]||level.stairs.some(t=>cellKey(t.x,t.z)===k))throw Error('移动会影响楼梯、立柱、命名或特殊地板，请先调整这些构件');
    if(!outward){const [cx,cz]=cellPoint(k);for(const e of [edgeKey('h',cx,cz),edgeKey('h',cx,cz+1),edgeKey('v',cx,cz),edgeKey('v',cx+1,cz)])if(!run.includes(e)&&Object.hasOwn(level.walls,e)&&level.walls[e])throw Error('缩小房间会移除已有墙体或门窗')}
   }
  }
 }
 for(const key of run){
  const [,a,b]=edgePoint(key);
  moveEdge(level,key,{x:a+(axis==='v'?shift:0),z:b+(axis==='h'?shift:0)});
 }
}

export function changeGrid(plan,index,tool,start,end,value){
 const next=structuredClone(plan),level=next.levels[index],a={x:Math.floor(start.x),z:Math.floor(start.z)},b={x:Math.floor(end.x),z:Math.floor(end.z)};
 const selected=cellKey(b.x,b.z),edge=nearestEdge(end);
 const wall=floorWalls(level).get(edge);
 function each(fn){for(const key of rectangle(a,b))fn(key)}
 switch(tool){
  case 'room':
   each(key=>{if(!exists(level.cells,key))level.cells[key]=''});
   if(value.label&&exists(level.cells,cellKey(a.x,a.z)))level.rooms[cellKey(a.x,a.z)]=value.label;
   break;
  case 'floorPaint':each(key=>{if(exists(level.cells,key))level.cells[key]=value.material});break;
  case 'roofZone':each(key=>{if(exists(level.cells,key))level.zones[key]={...level.roof,type:value.roofType}});break;
  case 'balcony':case 'terrace':
   each(key=>{if(!exists(level.cells,key))level.cells[key]='';level.decks[key]=tool;delete level.holes[key]});
   break;
  case 'hole':
   if(index===0)throw new Error('挑空从二楼开始设置');
   each(key=>{if(exists(level.cells,key)&&!level.decks[key])level.holes[key]=true});
   break;
  case 'restore':
   each(key=>{delete level.holes[key];delete level.decks[key];delete level.zones[key]});
   break;
  case 'eraseCell':each(key=>eraseCell(level,key));break;
  case 'wall':
   for(const key of strokeWalls(start,end))if(edgeCells(key).some(k=>exists(level.cells,k)))level.walls[key]={type:'wall',material:value.material,frame:''};
   break;
  case 'door':case 'window':
   if(!wall)throw new Error('门窗须贴在现有墙线上');
   level.walls[edge]={type:tool,material:wall.material,frame:value.frame,...openingSizeFields({type:tool,frame:value.frame,width:value.width,openingHeight:value.openingHeight}),...(tool==='door'?{mode:value.mode,hinge:value.hinge,swing:value.swing,opening:value.opening}:{})};
   break;
  case 'paintWall':
   if(!wall)throw new Error('请点选要换材质的墙');
   level.walls[edge]={...wall,material:value.material};
   break;
  case 'eraseWall':
   if(wall?.type==='door'||wall?.type==='window')level.walls[edge]={type:'wall',material:wall.material,frame:''};
   else if(wall)level.walls[edge]=null;
   break;
  case 'moveWallRun':moveWallRun(level,nearestEdge(start),end);break;
  case 'moveWall':moveEdge(level,nearestEdge(start),end);break;
  case 'moveOpening':{
   const from=nearestEdge(start),opening=floorWalls(level).get(from);
   if(!opening||opening.type==='wall'||!wall||wall.type!=='wall')throw new Error('从门窗拖到另一条完整墙线');
   level.walls[from]={type:'wall',material:opening.material,frame:''};
   level.walls[edge]={...opening,material:wall.material};
   break;
  }
  case 'column':
   if(!within(b.x,b.z))break;
   if(level.columns[selected])delete level.columns[selected];else level.columns[selected]=value.material;
   break;
  case 'stairs':{
   if(!within(b.x,b.z))break;
   const at=level.stairs.findIndex(stair=>cellKey(stair.x,stair.z)===selected);
   if(at>=0)level.stairs[at].dir=value.direction;
   else level.stairs.push({x:b.x,z:b.z,dir:value.direction});
   break;
  }
  case 'moveStairs':{
   const stair=level.stairs.find(row=>row.x===a.x&&row.z===a.z);
   if(!stair||!within(b.x,b.z))throw new Error('从楼梯起点拖到新位置');
   Object.assign(stair,b);
   break;
  }
  case 'eraseStairs':level.stairs=level.stairs.filter(s=>cellKey(s.x,s.z)!==selected);break;
  case 'roomName':
   if(!exists(level.cells,selected))throw new Error('请点选房间地板');
   if(value.label)level.rooms[selected]=value.label;else delete level.rooms[selected];
   break;
 }
 next.levels[index]=refreshRoomRecords(level);
 return next;
}
export function insertLevel(plan,index,copy=false){
 const previous=plan.levels[index];
 const level=copy?refreshRoomRecords({...structuredClone(previous),id:makeId(),roomRecords:[]}):newLevel();
 return [...plan.levels.slice(0,index+1),level,...plan.levels.slice(index+1)];
}

