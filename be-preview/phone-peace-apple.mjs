// Original vector glass ornament; no external textures or continuous render loop.
const num=(v,d,min,max)=>Number.isFinite(v)?Math.min(max,Math.max(min,v)):d;
const hex=(v,d)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:d;
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function normalizePeaceApple(value={}){
 const a=value||{};
 // Legacy tint and leaf colors are intentionally ignored: every apple is clear glass.
 return {snow:hex(a.snow,'#ffffff')==='#fff4f6'?'#ffffff':hex(a.snow,'#ffffff'),
  glass:num(a.glass,.32,.05,.85),photo:typeof a.photo==='string'&&/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(a.photo)?a.photo:'',
  photoOpacity:num(a.photoOpacity,.7,0,1),zoom:num(a.zoom,1,1,3),x:num(a.x,50,0,100),y:num(a.y,50,0,100),
  density:num(a.density,.65,0,1),inscription:typeof a.inscription==='string'?Array.from(a.inscription).slice(0,12).join(''):'',shadow:a.shadow!==false};
}
// A broad, softly sculpted apple with two shoulders and a subtle lower cleft.
export const appleBody='M100 47 C83 31 60 31 43 42 C19 57 19 88 29 116 C38 145 57 162 76 159 C87 157 94 151 101 154 C112 162 128 161 142 151 C162 137 177 105 177 80 C177 55 162 36 140 35 C124 34 111 39 100 47Z';
let serial=0;
export function peaceAppleMarkup(value){
 const a=normalizePeaceApple(value),id='bpa'+(++serial).toString(36),ref=k=>'url(#'+id+k+')',g=(k,attrs,stops)=>'<'+attrs[0]+' id="'+id+k+'" '+attrs[1]+'>'+stops.map(([o,c,p])=>'<stop offset="'+o+'" stop-color="'+c+'" stop-opacity="'+p+'"/>').join('')+'</'+attrs[0]+'>';
 const r=(k,attrs,stops)=>g(k,['radialGradient',attrs],stops),l=(k,attrs,stops)=>g(k,['linearGradient',attrs],stops),body='<path d="'+appleBody+'"/>';
 const defs='<clipPath id="'+id+'clip">'+body+'</clipPath>'+
 r('volume','cx="40%" cy="29%" r="75%"',[[0,'#fff',a.glass*.27],[.41,'#fff',a.glass*.11],[.8,'#fff',a.glass*.32],[1,'#fff',a.glass*.75]])+
 r('rim','cx="50%" cy="47%" r="68%"',[[0,'#fff',0],[.72,'#fff',0],[.87,'#fff',.08],[.95,'#fff',.25],[1,'#fff',.43]])+
 r('light','cx="25%" cy="13%" r="79%"',[[0,'#fff',.33],[.34,'#fff',.05],[.68,'#fff',0],[1,'#fff',.04]])+
 l('edge','x1="0" y1="0" x2=".9" y2="1"',[[0,'#fff',.6],[.25,'#fff',.06],[.56,'#fff',.12],[.82,'#fff',.28],[1,'#fff',.42]])+
 l('leaf','x1="0" y1="0" x2=".7" y2="1"',[[0,'#fff',.5],[.19,'#fff',a.glass*.6],[.54,'#fff',a.glass*.18],[.86,'#fff',a.glass*.65],[1,'#fff',.42]])+
 l('stem','x1="0" y1="0" x2="1" y2=".4"',[[0,'#fff',.48],[.45,'#fff',a.glass*.18],[1,'#fff',.26]])+
 l('glint','x1="0" y1="0" x2="1" y2=".8"',[[0,'#fff',.72],[.55,'#fff',.23],[1,'#fff',0]]);
 const width=158*a.zoom,height=132*a.zoom,x=21-(width-158)*a.x/100,y=30-(height-132)*a.y/100;
 const align='x'+(a.x<34?'Min':a.x>66?'Max':'Mid')+'Y'+(a.y<34?'Min':a.y>66?'Max':'Mid')+' slice';
 const photo=a.photo?'<image href="'+a.photo+'" x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" opacity="'+a.photoOpacity+'" preserveAspectRatio="'+align+'"/>':'';
 return '<div class="beAppleStage"><svg class="beAppleGlass" viewBox="0 0 200 184" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="color:'+a.snow+';'+(a.shadow?'filter:drop-shadow(0 4px 5px #0002)':'')+'"><defs>'+defs+'</defs>'+
 '<path d="M99 48 Q96 28 107 13 Q111 9 114 13 Q114 16 109 23 Q103 33 105 46" fill="'+ref('stem')+'" stroke="#ffffff" stroke-opacity=".25" stroke-width=".7"/>'+
 '<path d="M107 30 C114 8 135 4 153 10 C143 31 126 40 107 30Z" fill="'+ref('leaf')+'" stroke="#fff" stroke-width=".75" stroke-opacity=".34"/><path d="M109 29 Q130 18 149 12" stroke="#fff" stroke-opacity=".27" stroke-width=".85" fill="none"/>'+
 '<g clip-path="'+ref('clip')+'"><path d="'+appleBody+'" fill="'+ref('volume')+'"/>'+photo+
 '<path d="'+appleBody+'" fill="'+ref('rim')+'"/><path d="'+appleBody+'" fill="'+ref('light')+'"/>'+
 (a.density>0?'<g fill="currentColor" opacity=".45">'+[[53,120,.8],[66,136,1.15],[80,143,1.5],[98,137,.7],[116,145,1.1],[136,136,1.4],[151,118,.9]].slice(0,Math.max(1,Math.round(a.density*7))).map(([x,y,r])=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>').join('')+'</g>':'')+
 '<g class="beAppleSnow"></g>'+
 '<path d="M40 70 C43 53 55 47 70 46 C77 46 78 49 72 51 C59 54 50 63 48 78 Q47 84 43 82 Q39 80 40 70Z" fill="'+ref('glint')+'"/>'+
 '<path d="M49 55 Q37 63 34 82 M127 40 Q157 38 169 64 M45 127 Q59 152 83 150 M117 152 Q150 148 165 112" stroke="#fff" stroke-width="1.1" stroke-opacity=".30" stroke-linecap="round" fill="none"/>'+
 '<path d="M46 111 Q57 144 83 148 M127 150 Q153 141 162 121" stroke="#fff" stroke-opacity=".14" stroke-width="1.4" stroke-linecap="round" fill="none"/>'+
 (a.inscription?'<text x="100" y="112" fill="#ffffff" paint-order="stroke" stroke="#000000" stroke-opacity=".18" stroke-width=".55" font-size="12" font-family="serif" text-anchor="middle" letter-spacing="1.1">'+esc(a.inscription)+'</text>':'')+
 '</g><path d="'+appleBody+'" fill="none" stroke="'+ref('edge')+'" stroke-width=".9"/>'+
 '<path d="M70 40 Q89 39 100 48 Q116 39 135 39" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1" stroke-linecap="round"/>'+
 '</svg></div>';
}
const SVG='http://www.w3.org/2000/svg';
// The shake is event-driven, and clears all particles after a short burst.
export function mountPeaceApple(tile,value){
 const a=normalizePeaceApple(value),stage=tile.querySelector('.beAppleStage'),glass=stage.querySelector('.beAppleGlass'),snow=stage.querySelector('.beAppleSnow');
 let timer=0;
 function stop(){clearTimeout(timer);timer=0;stage.classList.remove('beAppleShake');snow.replaceChildren()}
 function shake(){
  if(!stage.isConnected||document.hidden||tile.closest('[inert]')||tile.closest('[data-dragging="true"]')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  stop();void glass.getBoundingClientRect();stage.classList.add('beAppleShake');
  const count=Math.round(a.density*30);
  for(let i=0;i<count;i++){
   const e=document.createElementNS(SVG,i%5===0?'path':'circle'),x=36+Math.random()*128,y=49+Math.random()*98;
   if(i%5===0){e.setAttribute('d','M'+(x-2)+' '+y+'h4 M'+(x-1)+' '+(y-1.73)+'l2 3.46 M'+(x-1)+' '+(y+1.73)+'l2 -3.46');e.setAttribute('stroke','currentColor');e.setAttribute('stroke-width','.65')}
   else{e.setAttribute('cx',x);e.setAttribute('cy',y);e.setAttribute('r',.65+Math.random()*1.75);e.setAttribute('fill','currentColor')}
   e.setAttribute('class','beAppleFlake');const drift=-18+Math.random()*36;e.style.setProperty('--apple-dx',drift+'px');e.style.setProperty('--apple-up-dx',(-drift*.3)+'px');e.style.setProperty('--apple-dy',(22+Math.random()*50)+'px');e.style.setProperty('--apple-duration',(1100+Math.random()*950)+'ms');e.style.setProperty('--apple-delay',(Math.random()*130)+'ms');snow.append(e);
  }
  timer=setTimeout(stop,2300);
 }
 const target=tile.classList.contains('beAppleTile')?tile:stage;
 target.addEventListener('click',shake);
 target.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();shake()}});
 return {shake,stop};
}
