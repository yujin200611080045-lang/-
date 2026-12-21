// Surface courses use world metres and preserve the existing structural envelope.
const palette={
 pine:['#c7a77f','#c3a17b','#bfa079','#cbaa86'],hardwood:['#97795e','#9c8064','#90745d'],
 twig:['#b3a080','#ab9676','#b9a584'],thatch:['#c4b483','#c0ab79','#c9b78a'],
 fieldstone:['#a5a397','#b2afa3','#a09e93','#aaa89c'],masonry:['#bd9e8b','#b79885','#c2a490'],
 ceramic:['#e0d3bd','#e6dac5','#ded0b8'],marble:['#dfdcd2','#e5e2d8','#d9d6cc']
};
const tint=(mat,i,j=0)=>palette[mat][(i*7+j*3+Math.abs(i-j))%palette[mat].length];
export function floorFinish(mat,w,d){
 if(!palette[mat]||w<.12||d<.12)return null;
 const out=[],add=(x,z,w,d,color)=>{if(w>.015&&d>.015)out.push({x,z,w,d,color})};
 if(['pine','hardwood','twig','thatch'].includes(mat)){
  const target=mat==='twig'?.14:mat==='thatch'?.20:.26,n=Math.ceil(d/target),step=d/n;
  for(let i=0;i<n;i++){
   const z=-d/2+(i+.5)*step,nseg=Math.max(1,Math.ceil(w/1.65)),len=w/nseg;
   let x=-w/2,j=0;while(x<w/2-.001){const a=Math.min(w/2-x,j===0&&i%2&&nseg>1?len/2:len);add(x+a/2,z,a-.004,step-.005,tint(mat,i,j));x+=a;j++}
  }
 }else{
  const target=mat==='fieldstone'?.46:mat==='masonry'?.40:.60,n=Math.ceil(d/target),m=Math.ceil(w/target),dx=w/m,dz=d/n;
  for(let i=0;i<n;i++)for(let j=0;j<m;j++)add(-w/2+(j+.5)*dx,-d/2+(i+.5)*dz,dx-.008,dz-.008,tint(mat,i,j));
 }
 return out;
}
export function foundationCourses(length,height){
 const out=[],n=Math.max(1,Math.ceil(height/.28)),step=height/n;
 for(let i=0;i<n;i++){
  let x=-length/2,j=0;
  while(x<length/2-.001){
   const size=Math.min(length/2-x,(j===0&&i%2?.24:.48)*(.92+((i*3+j*7)%4)*.05));
   if(size>.02)out.push({x:x+size/2,y:-height/2+(i+.5)*step,w:size-.01,h:Math.max(.012,step-.012),color:tint('fieldstone',i,j)});
   x+=size;j++;
  }
 }return out;
}
export function roofBattens(material,span,depth){
 if(!['pine','twig','thatch','tile'].includes(material)||span<.4||depth<.4)return [];
 const spacing=material==='thatch'?.31:material==='twig'?.24:material==='tile'?.39:.48,n=Math.max(1,Math.ceil(span/spacing)),step=span/n;
 return Array.from({length:n},(_,i)=>({x:-span/2+(i+.5)*step,w:Math.min(step*.92,material==='thatch'?.11:material==='tile'?.075:.045),h:material==='thatch'?.045:.027,d:depth-.018}));
}
