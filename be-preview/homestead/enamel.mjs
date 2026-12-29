// The collector thumbnails and the raised metal inlays share the same drawn contours.
// Coordinates are absolute, in a 120-unit square. The first path is the die line.
const ink='#373e42',paper='#fff9e9',cream='#efdec2',rose='#df796e',wine='#9c4c48',pink='#f5b7aa',sea='#85b7b5',pine='#38695e',leaf='#8ea978',blue='#526e86',sky='#bcd7de',honey='#e6ab62',night='#344759';
function oval(x,y,w,h=w){
 const a=w*.5523,b=h*.5523;
 return 'M'+(x-w)+' '+y+' C'+[x-w,y-b,x-a,y-h,x,y-h,x+a,y-h,x+w,y-b,x+w,y,x+w,y+b,x+a,y+h,x,y+h,x-a,y+h,x-w,y+b,x-w,y].join(' ')+' Z';
}
export function enamel(kind){
 const layers=[];
 const add=(color,path,width=1.65,stroke=ink)=>layers.push({color,path,width,stroke});
 const dot=(x,y,w,h,c,width=0)=>add(c,oval(x,y,w,h),width);
 const line=(d,width=1.5,c=ink)=>add(null,d,width,c);
 const star=(x,y,r,c=honey)=>add(c,'M'+x+' '+(y-r)+' Q'+[x+.08*r,y-.08*r,x+.78*r,y,x+.08*r,y+.08*r,x,y+r,x-.08*r,y+.08*r,x-.78*r,y,x-.08*r,y-.08*r,x,y-r].join(' ')+' Z',0);
 function flower(x,y,r,c=paper){
  for(let n=0;n<5;n++)dot(x+Math.sin(n*1.257)*r,y-Math.cos(n*1.257)*r,r*.77,r*.77,c);
  dot(x,y,r*.62,r*.62,honey);
 }
 function cheeks(x,y,g){
  for(const i of [-1,1]){dot(x+i*g,y,1.65,2.1,ink);dot(x+i*(g+3),y+4,3,1.55,pink)}
 }
 if(kind==='book'){
  add(blue,'M10 51 Q20 45 34 47 C29 33 38 20 43 18 L53 25 Q62 22 69 26 L80 19 Q85 29 83 40 L81 48 Q97 44 110 51 L111 96 Q89 93 74 100 Q60 108 46 100 Q27 94 9 96 Z');
  add(paper,'M36 56 Q31 38 40 23 L51 31 Q61 27 70 31 L79 24 C85 43 80 56 72 61 Z');
  add('#9c8976','M38 41 L41 26 L52 32 Q46 41 38 41 Z',0);
  add('#9c8976','M64 31 L70 32 L78 26 L79 43 Q69 42 64 31 Z',0);
  line('M45 43 Q48 47 51 43 M67 43 Q70 47 73 43 M56 48 Q58 51 60 48 Q62 51 64 48');
  dot(44,48,3,1.6,pink);dot(74,48,3,1.6,pink);
  add(cream,'M13 54 Q36 48 60 60 Q85 48 107 54 L105 91 Q78 88 60 99 Q41 88 14 91 Z');
  add(paper,'M17 49 Q38 46 60 59 Q83 45 103 49 L102 86 Q78 84 60 95 Q42 84 17 86 Z');
  line('M60 59 L60 94 M24 63 Q36 62 51 69 M24 69 Q38 68 51 75 M24 75 Q36 74 46 79',1.2,'#b39779');
  add(rose,'M87 50 L95 49 L94 75 L90 71 L86 76 Z',1.1);
  add(honey,'M79 60 C60 64 70 86 84 76 Q71 75 79 60 Z',0);star(81,67,3);
  for(const x of [38,81]){dot(x,53,6,5,paper,1.5);line('M'+(x-2)+' 55 L'+(x-2)+' 57 M'+(x+2)+' 55 L'+(x+2)+' 57',.9)}
 }else if(kind==='owl'){
  add(night,oval(60,60,48),2.2);
  add(honey,'M47 20 C18 23 13 57 34 68 Q27 37 47 20 Z',0);
  for(const a of [[65,22,5],[28,43,3],[90,47,6],[96,63,3],[49,29,3]])star(...a,paper);
  line('M25 83 Q60 92 97 79 M78 85 Q96 73 92 69',3,cream);
  add('#ad775a','M37 38 L49 43 Q59 38 70 42 L82 35 Q79 49 83 59 C93 93 34 98 36 63 Q40 50 37 38 Z');
  dot(60,70,14,15,cream);
  for(const x of [50,70]){dot(x,55,12,12,paper,1.3);dot(x,55,6.4,7,ink);dot(x-2,52,2,2,paper);dot(x+1,58,1,1,paper)}
  add(honey,'M56 61 L64 61 L60 67 Z',1);
  line('M50 71 Q53 76 56 71 M64 71 Q67 76 70 71 M57 77 Q60 82 63 77',1.7,'#a26b52');
  for(const x of [49,70])dot(x,86,4,2.5,honey,1);
  flower(85,82,3.6,pink);flower(38,85,2.8);
 }else if(kind==='board'){
  add(rose,'M17 16 Q60 10 103 16 Q109 60 103 104 Q60 111 17 104 Q10 60 17 16 Z');
  add(cream,'M22 21 L98 21 L98 98 L22 98 Z');
  for(let n=0;n<5;n++){
   const v=29+n*15;
   line('M29 '+v+' L89 '+v+' M'+v+' 29 L'+v+' 89',1,'#9f7855');
  }
  for(const [x,y] of [[44,29],[74,44],[44,59],[59,74],[89,74],[29,74]]){
   dot(x,y,6.4,6.4,paper,1.15);dot(x,y+3,3,1,cream);
  }
  for(let n=0;n<5;n++){const v=29+n*15;dot(v,v,7,7,night,1);star(v,v,4,paper)}
  flower(87,31,5,rose);flower(78,27,2.2,paper);flower(29,89,4,pine);
 }else if(kind==='fish'){
  add(sky,'M11 61 C10 17 68 -3 95 32 Q113 47 107 73 C99 116 28 124 11 61 Z');
  add(blue,'M15 65 Q26 52 39 65 Q51 78 63 65 Q76 52 87 65 Q96 73 106 66 C102 110 30 127 15 65 Z',1.5);
  for(const [x,y,r] of [[36,44,4],[46,34,2],[80,30,3],[89,44,2]])dot(x,y,r,r,paper);
  add(rose,'M48 57 C40 48 27 47 21 51 Q28 58 27 63 L21 74 Q40 78 49 65 Z');
  line('M30 55 L39 60 M30 70 L39 65',1.2,wine);
  add(rose,'M40 63 C47 31 87 38 98 59 Q100 66 88 71 C71 82 52 78 40 63 Z');
  add(paper,'M68 43 Q59 59 70 76 L60 75 Q49 62 58 46 Z',1.1);
  dot(84,56,3,3,ink);dot(83,55,1,1,paper);
  line('M88 64 Q92 67 96 63 M71 57 Q66 60 72 64');
  line('M36 84 Q43 89 50 84 Q57 79 64 84 Q71 89 78 84 Q85 79 90 84 M52 94 Q59 89 66 94',2,paper);
  star(60,27,6,paper);
 }else if(kind==='sheep'){
  add(leaf,'M13 80 Q19 71 28 71 C6 46 32 19 48 25 Q66 6 84 27 Q104 26 102 56 L96 71 Q116 83 99 94 Q59 111 21 96 Q7 91 13 80 Z');
  for(const x of [43,75])dot(x,81,4.3,9,ink);
  add(paper,'M27 52 C16 39 34 25 45 32 C50 16 73 15 78 30 Q102 27 96 49 C110 62 94 78 84 76 Q75 87 64 80 Q44 91 38 78 C22 80 14 62 27 52 Z');
  for(const x of [35,85])dot(x,51,9,6,'#795c52',1.4);
  dot(60,56,20,18,'#966f58',1.6);
  add(cream,'M38 44 Q34 33 47 34 Q51 25 60 32 Q74 26 77 35 Q90 38 80 47 Q69 52 63 46 Q53 52 48 46 Q42 49 38 44 Z',1.35);
  cheeks(60,56,9);dot(60,64,7,5,cream);line('M58 63 L60 65 L62 63');
  flower(26,85,3);flower(88,87,4);flower(58,92,2.5,pink);
 }else if(kind==='house'){
  add(sky,'M15 93 L15 54 C14 0 106 0 105 54 L105 93 Q64 115 15 93 Z');
  dot(42,37,11,11,paper);
  add(leaf,'M16 64 Q32 42 70 66 L96 47 L104 60 L104 92 Q61 113 16 92 Z',1);
  add(pine,'M20 80 L29 65 L23 65 L32 47 L42 65 L37 65 L46 80 Z');
  add(wine,'M75 53 L75 32 L83 32 L83 56 Z');
  add(paper,'M39 62 L64 39 L88 62 L88 86 L39 86 Z');
  add(rose,'M32 63 L64 32 L96 63 L89 66 L64 43 L39 66 Z');
  dot(64,56,4,4,honey,1.2);
  add(pine,'M57 86 L57 73 Q64 63 71 73 L71 86 Z');
  for(const x of [48,79]){dot(x,74,4,5,honey,1.2);line('M'+x+' 70 L'+x+' 78',1)}
  add(cream,'M58 87 Q67 93 50 101 L72 101 Q78 93 69 87 Z',.8);
  flower(32,87,3);flower(89,91,3,pink);flower(42,94,2.5);
  dot(78,26,3,3,paper);dot(70,21,2,2,paper);
 }else if(kind==='berry'){
  add(pine,'M57 108 C34 96 4 51 30 35 Q13 9 54 25 Q58 4 71 14 L68 26 Q103 12 92 39 Q117 57 68 106 Q63 110 57 108 Z');
  add(rose,'M61 103 C43 98 22 60 27 46 Q35 29 61 39 Q88 29 95 48 C98 66 73 100 61 103 Z');
  add(leaf,'M29 37 Q42 30 52 34 L41 23 L59 32 L67 18 L69 32 L88 28 L77 37 L91 44 L69 42 L63 53 L54 43 L37 48 L44 40 Z');
  for(const [x,y] of [[37,55],[50,58],[72,56],[85,52],[42,69],[56,72],[67,70],[80,68],[53,84],[69,84],[61,94]])dot(x,y,1.7,3,paper);
  flower(78,32,6);flower(87,39,3.2,pink);
 }else{
  add(pine,'M13 93 Q8 76 21 58 L32 39 L40 43 L56 15 Q60 9 65 15 L79 40 L87 33 L105 67 Q114 82 104 97 Q55 112 13 93 Z');
  add(sea,'M16 79 L32 44 L49 79 Z M66 80 L87 39 L104 80 Z',1);
  add(leaf,'M34 80 L47 58 L40 58 L51 40 L47 40 L60 17 L74 40 L69 40 L81 58 L74 58 L87 80 Z');
  line('M60 34 L60 89 M49 51 L60 57 L71 51 M45 67 L60 74 L75 66',2,pine);
  add(cream,'M15 84 Q42 76 62 85 Q86 76 105 84 L102 94 Q61 108 18 92 Z',1);
  for(const [x,y] of [[75,82],[39,88]]){
   dot(x,y,4,8,paper,1.2);
   add(rose,'M'+(x-10)+' '+(y-3)+' Q'+[x,y-26,x+10,y-3,x,y+2,x-10,y-3].join(' ')+' Z',1.3);
   dot(x-2,y-9,1.4,1.4,paper);dot(x+4,y-6,1.5,1.5,paper);
  }
  flower(55,93,2.6);star(60,30,6,paper);
 }
 return layers;
}
export function badgeArt(kind){
 const layers=enamel(kind);
 const shape=l=>'<path d="'+l.path+'" fill="'+(l.color||'none')+'" stroke="'+l.stroke+'" stroke-width="'+l.width+'"/>';
 return '<svg viewBox="0 0 120 120" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round"><path d="'+layers[0].path+'" fill="#b2a694" stroke="#b2a694" stroke-width="7" transform="translate(0 2)"/><path d="'+layers[0].path+'" fill="#fffdf6" stroke="#fffdf6" stroke-width="7"/>'+layers.map(shape).join('')+'</svg>';
}
