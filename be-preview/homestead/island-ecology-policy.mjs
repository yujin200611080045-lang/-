// Candidate-only ecology policy. Plot spacing scales independently of asset size.
// Trees remain denser than ground cover; the candidate does not allocate 4x
// procedural plots just because land area quadruples.
export function islandEcologyPolicy(horizontal=1){
 if(!Number.isFinite(horizontal)||horizontal<1||horizontal>3)throw new RangeError('Invalid ecology scale');
 const coarse=horizontal,woody=Math.sqrt(horizontal),detail=Math.pow(horizontal,.85);
 return Object.freeze({horizontal,spacing(kind){return ['tree','shrub','stone','log'].includes(kind)?woody:['grass','flower','moss','fern','mushroom'].includes(kind)?detail:coarse},shoreSpacing:woody,regionSize:15});
}
// Stable region keys independent of render quality and camera direction.
export function ecologyRegionKeys(x,z,radius,cell=15){
 if(![x,z,radius,cell].every(Number.isFinite)||radius<0||cell<=0)throw new RangeError('Invalid region query');
 const rows=[];
 for(let i=Math.floor((x-radius)/cell);i<=Math.floor((x+radius)/cell);i++)for(let j=Math.floor((z-radius)/cell);j<=Math.floor((z+radius)/cell);j++){
  const dx=Math.max(i*cell-x,0,x-(i+1)*cell),dz=Math.max(j*cell-z,0,z-(j+1)*cell);
  if(dx*dx+dz*dz<=radius*radius)rows.push(i+':'+j);
 }
 return rows;
}
