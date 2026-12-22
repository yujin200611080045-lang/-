// Conservative source-texture bounds, padded 40 texels for filtered mip levels.
// Only trim isolated rectangular two-triangle cards with affine UV-to-position maps.
const bounds={
 Leaves_NormalTree:[73,93,678,697],
 Leaves_TwistedTree:[101,78,662,677],
 Leaves_Pine:[150,21,606,733],
};
export function trimLeafCards(geometry,materialName){
 const box=Object.entries(bounds).find(([key])=>materialName.includes(key))?.[1];
 const uv=geometry.attributes.uv,pos=geometry.attributes.position,index=geometry.index?.array;
 if(!box||!uv||!pos||!index)return {cards:0,areaBefore:0,areaAfter:0};
 const safe=[Math.max(0,(box[0]-40)/768),Math.max(0,Math.min(box[1],768-box[3])-40)/768,Math.min(1,(box[2]+40)/768),Math.min(768,Math.max(box[3],768-box[1])+40)/768];
 const parent=Int32Array.from({length:pos.count},(_,i)=>i);
 function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
 for(let i=0;i<index.length;i+=3){const a=root(index[i]);parent[root(index[i+1])]=a;parent[root(index[i+2])]=a}
 const groups=new Map(),faces=new Map();
 for(let i=0;i<pos.count;i++){const r=root(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(i)}
 for(let i=0;i<index.length;i+=3){const r=root(index[i]);faces.set(r,(faces.get(r)||0)+1)}
 let cards=0,areaBefore=0,areaAfter=0;
 const eps=.0002;
 for(const [r,ids] of groups){
  if(ids.length!==4||faces.get(r)!==2)continue;
  const us=ids.map(i=>uv.getX(i)),vs=ids.map(i=>uv.getY(i)),u0=Math.min(...us),u1=Math.max(...us),v0=Math.min(...vs),v1=Math.max(...vs);
  if(u1-u0<eps||v1-v0<eps)continue;
  const tx=Math.floor((u0+u1)/2),ty=Math.floor((v0+v1)/2);
  if(u0<tx-eps||u1>tx+1+eps||v0<ty-eps||v1>ty+1+eps)continue;
  const corners=[];
  for(let j=0;j<4;j++){
   const u=us[j],v=vs[j],a=Math.abs(u-u0)<eps?0:Math.abs(u-u1)<eps?1:-1,b=Math.abs(v-v0)<eps?0:Math.abs(v-v1)<eps?1:-1;
   if(a<0||b<0||corners[a+2*b]!==undefined)break;corners[a+2*b]=ids[j];
  }
  if(corners.filter(i=>i!==undefined).length!==4)continue;
  const p=corners.map(i=>[pos.getX(i),pos.getY(i),pos.getZ(i)]);
  const diag=Math.hypot(...p[3].map((x,k)=>x-p[0][k]));
  if(diag<eps||Math.hypot(...p[0].map((x,k)=>x+p[3][k]-p[1][k]-p[2][k]))>diag*.001)continue;
  const left=Math.max(u0,safe[0]+tx),right=Math.min(u1,safe[2]+tx),bottom=Math.max(v0,safe[1]+ty),top=Math.min(v1,safe[3]+ty);
  if(right-left<eps||top-bottom<eps||(right-left)*(top-bottom)>(u1-u0)*(v1-v0)*.98)continue;
  for(const attr of Object.values(geometry.attributes)){
   if(attr.isInterleavedBufferAttribute||attr===uv)continue;
   const n=attr.itemSize,values=corners.map(i=>Array.from(attr.array.subarray(i*n,(i+1)*n)));
   for(let j=0;j<4;j++){
    const x=((j%2?right:left)-u0)/(u1-u0),y=((j>=2?top:bottom)-v0)/(v1-v0);
    for(let k=0;k<n;k++)attr.array[corners[j]*n+k]=values[0][k]*(1-x)*(1-y)+values[1][k]*x*(1-y)+values[2][k]*(1-x)*y+values[3][k]*x*y;
   }
   attr.needsUpdate=true;
  }
  for(let j=0;j<4;j++)uv.setXY(corners[j],j%2?right:left,j>=2?top:bottom);
  uv.needsUpdate=true;cards++;areaBefore+=(u1-u0)*(v1-v0);areaAfter+=(right-left)*(top-bottom);
 }
 if(cards){geometry.computeBoundingBox();geometry.computeBoundingSphere()}
 return {cards,areaBefore,areaAfter};
}
