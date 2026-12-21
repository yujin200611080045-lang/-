// Structural detail stays inside the existing collision envelope. These
// deterministic courses are shared by preview, construction and built houses.
const palettes={
 log:['#a98260','#af8965','#b28c68'],
 pine:['#c5a47c','#c1a078','#bd9b74'],
 twig:['#aa8964','#b39a73','#9d805d'],
 thatch:['#c0ac79','#bca471','#c7b483'],
 fieldstone:['#a5a398','#b0ada0','#97998f','#aaa99e'],
 masonry:['#bb9985','#b79480','#c2a18b']
};
const tone=(mat,i,j)=>{const p=palettes[mat];return p[(i*7+j*3+Math.abs(i-j))%p.length]};
export function wallCourses(mat,w,h,depth){
 if(!palettes[mat]||w<.16||h<.12)return null;
 const parts=[];
 const add=(x,y,w,h,d,shape,color,z=0)=>{if(w>.015&&h>.015)parts.push({x,y,w,h,d,shape,color,z})};
 if(mat==='log'){
  const n=Math.max(1,Math.ceil(h/.28)),step=h/n;
  for(let i=0;i<n;i++)add(0,-h/2+(i+.5)*step,w,step*.985,depth,'roundCourse',tone(mat,i,0));
 }else if(mat==='pine'){
  const n=Math.max(1,Math.ceil(h/.23)),step=h/n;
  for(let i=0;i<n;i++)add(0,-h/2+(i+.5)*step,w,step-.009,depth,'bevelCourse',tone(mat,i,0));
 }else if(mat==='twig'||mat==='thatch'){
  const n=Math.max(1,Math.ceil(w/(mat==='twig'?.11:.17))),step=w/n;
  for(let i=0;i<n;i++)add(-w/2+(i+.5)*step,0,step*.96,h,depth*.83,mat==='twig'?'roundPost':'bevelCourse',tone(mat,i,0));
  for(const y of [-h*.35,h*.35])add(0,y,w,.045,depth,'bevelCourse',mat==='twig'?'#8f7355':'#a28c61');
 }else{
  const n=Math.max(1,Math.ceil(h/(mat==='fieldstone'?.31:.19))),step=h/n;
  for(let i=0;i<n;i++){
   const length=mat==='fieldstone'?.46:.40;
   let x=-w/2,j=0;
   while(x<w/2-.001){
    const span=Math.min(w/2-x,(j===0&&i%2?length/2:length)*(mat==='fieldstone'?(0.88+((i*11+j*7)%5)*.06):1));
    const gap=Math.min(.014,span*.12);
    add(x+span/2,-h/2+(i+.5)*step,span-gap,step-.012,depth,'bevelCourse',tone(mat,i,j));x+=span;j++;
   }
  }
 }
 return parts;
}
