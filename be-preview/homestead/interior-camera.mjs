// Match the scale at the orbit target when switching projections.
export function orthographicBounds(distance,fov,aspect){
 const half=Math.max(.25,distance)*Math.tan(Math.max(1,Math.min(120,fov))*Math.PI/360),a=Math.max(.01,aspect);
 return {left:-half*a,right:half*a,top:half,bottom:-half};
}
export function floorFrame(slot){
 const cells=Object.keys(slot.level.cells).map(key=>key.split(',').map(Number));
 if(!cells.length)return null;
 const minX=Math.min(...cells.map(p=>p[0])),maxX=Math.max(...cells.map(p=>p[0]))+1,minZ=Math.min(...cells.map(p=>p[1])),maxZ=Math.max(...cells.map(p=>p[1]))+1;
 return {minX,maxX,minZ,maxZ};
}
