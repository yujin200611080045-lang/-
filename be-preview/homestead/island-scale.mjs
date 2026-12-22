// Stage 05: isolated, opt-in terrain candidate. Existing saves still use V137.
export const islandScaleTarget=Object.freeze({horizontal:2,vertical:1.25});
export function scaledIslandDimensions(size,{horizontal,vertical}=islandScaleTarget){
 if(!Number.isFinite(horizontal)||horizontal<1||!Number.isFinite(vertical)||vertical<=0||vertical>horizontal)throw new RangeError('Invalid island scale');
 return {...size,extent:size.extent*horizontal,overviewSpan:size.overviewSpan*horizontal,exploreRadius:size.exploreRadius*horizontal,segments:size.segments,horizontal,vertical};
}
// Measure continuous dry, gentle ground on the actual triangulated surface.
// Fixed-size samples avoid counting water and make results comparable in metres.
export function surveyBuildableGround(terrain,{step=4,maxSlope=.25,shoreBuffer=4,waterBuffer=4}={}){
 if(!Number.isFinite(step)||step<=0)throw new RangeError('Invalid survey step');
 const side=Math.ceil(terrain.extent*2/step),cells=new Uint8Array(side*side);let dry=0,flat=0,largest=0;
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){
  const x=-terrain.extent+(i+.5)*step,z=-terrain.extent+(j+.5)*step,s=terrain.sample(x,z);
  if(s.shore<=shoreBuffer||s.waterLevel!=null||s.wet<waterBuffer)continue;dry++;
  if(s.slope<=maxSlope){cells[j*side+i]=1;flat++}
 }
 for(let k=0;k<cells.length;k++)if(cells[k]===1){let count=0;const stack=[k];cells[k]=2;while(stack.length){const n=stack.pop();count++;const i=n%side,j=Math.floor(n/side);for(const m of [i>0?n-1:-1,i+1<side?n+1:-1,j>0?n-side:-1,j+1<side?n+side:-1])if(m>=0&&cells[m]===1){cells[m]=2;stack.push(m)}}largest=Math.max(largest,count)}
 return {step,dryArea:dry*step*step,buildableArea:flat*step*step,largestConnectedArea:largest*step*step,buildableRatio:dry?flat/dry:0};
}
