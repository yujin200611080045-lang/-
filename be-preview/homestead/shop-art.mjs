// Small catalogue drawings use the same muted palette as the enamel series.
const material={
 stone:`<path fill="#b9bdc1" d="M18 59 26 36 49 25 72 30 81 53 60 71 35 70Z"/><path fill="#e5e6e3" d="M26 36 49 25 72 30 53 46 35 45Z"/><path fill="#8e959a" d="M53 46 72 30 81 53 60 71Z"/><path fill="#cbd0cf" d="M51 72 57 56 76 48 91 57 87 71 70 79Z"/><path fill="#e9ebe9" d="M57 56 76 48 91 57 71 64Z"/><path fill="#9da5a7" d="M71 64 91 57 87 71 70 79Z"/><path fill="#c9cbcd" d="M9 70 15 58 29 56 38 68 26 76Z"/>`,
 plank:[0,1,2].map((n)=>`<g transform="translate(${n===1?-4:2} ${15-n*13})"><path fill="#c99874" d="M12 51 64 29 89 40 89 49 37 72 12 61Z"/><path fill="#efd3ad" d="M12 51 64 29 89 40 37 63Z"/><path fill="#b88560" d="M12 51 37 63 37 72 12 61Z"/><path stroke="#ab7655" stroke-width="1" fill="none" d="M27 53 Q53 45 68 35 M35 57 78 39 M16 57 31 64"/></g>`).join(''),
 brick:[[0,15],[25,5],[5,-10]].map(([x,y])=>`<g transform="translate(${x} ${y})"><path fill="#b5816c" d="M12 44 45 29 68 39 68 57 35 72 12 62Z"/><path fill="#e0b29d" d="M12 44 45 29 68 39 35 54Z"/><path fill="#956653" d="M12 44 35 54 35 72 12 62Z"/><path d="M28 43 44 36 M36 47 52 40" stroke="#a47867" stroke-width="3"/></g>`).join(''),
 rope:`<g fill="none" transform="rotate(-18 50 50)">`+[0,1,2,3].map(i=>`<ellipse cx="50" cy="${59-i*7}" rx="29" ry="16" stroke="#896c4b" stroke-width="10"/><ellipse cx="50" cy="${59-i*7}" rx="29" ry="16" stroke="#e0bf92" stroke-width="7"/><ellipse cx="50" cy="${59-i*7}" rx="29" ry="16" stroke="#a98b66" stroke-width="5" stroke-dasharray="1 5"/>`).join('')+`<path d="M40 52Q39 82 11 72" stroke="#b9966f" stroke-width="8"/></g>`,
 firewood:[[43,59],[62,62],[53,44]].map(([x,y])=>`<g transform="translate(${x} ${y}) rotate(-24)"><rect x="-32" y="-13" width="58" height="26" rx="11" fill="#996e4f"/><path d="M-21 -7H18 M-17 5H8" stroke="#d7a97a"/><circle cx="20" r="13" fill="#e5bd8d"/><circle cx="20" r="7" fill="none" stroke="#b2835a"/><circle cx="20" r="2" fill="#bb875a"/></g>`).join(''),
 cloth:[['#8b9f99',15],['#ddd0bc',3],['#9cacbe',-9]].map(([color,y])=>`<g transform="translate(0 ${y})"><path fill="${color}" d="M16 46 56 33 85 45 Q90 55 82 58 L44 73 16 60 Q10 53 16 46Z"/><path fill="none" d="M16 46 44 59 85 45 M44 59 Q38 66 44 73 M47 67 81 54"/><path d="M31 42 60 53 M41 38 70 50" stroke="white" stroke-dasharray="2 3"/></g>`).join(''),
 metal:[[-12,7,1],[18,-14,.72]].map(([x,y,s])=>`<g transform="translate(${50+x} ${50+y}) scale(${s})"><circle r="25" cy="5" fill="#6b777f"/>`+Array.from({length:8},(_,i)=>`<rect x="-6" y="-31" width="12" height="15" fill="#b5bec3" transform="rotate(${i*45})"/>`).join('')+`<circle r="24" fill="#c6cdd0"/><circle r="12" fill="#748086"/><circle cy="3" r="9" fill="#eff0ef"/></g>`).join(''),
 glass:[0,1].map(i=>`<g transform="translate(${i*14-6} ${i*6-2})"><path fill="#b2d8dc" fill-opacity=".72" stroke="#779da5" d="M25 29 69 17 69 69 25 81Z"/><path stroke="white" stroke-width="4" d="M32 50 49 28 M32 62 60 26"/><path stroke="#76979b" d="M25 81 28 84 72 72 72 20 69 17" fill="none"/></g>`).join(''),
 china:`<path fill="#b6c9cc" d="M32 22H68 Q55 45 73 52 C86 70 64 82 50 81 C36 82 14 70 27 52 Q45 45 32 22Z"/><ellipse cx="50" cy="22" rx="18" ry="5" fill="#77989e"/><path fill="none" stroke="#fdfcfa" stroke-width="4" d="M38 31Q50 34 62 31 M29 55 Q50 62 71 55 M29 70 Q50 79 71 70"/>`,
 motor:`<path fill="#8e9eaa" d="M21 34 59 24 Q84 27 87 54 L51 72 23 57Z"/><path d="M34 39 71 29 M42 46 79 35 M46 54 83 44" stroke="#556975" stroke-width="3"/><ellipse cx="35" cy="53" rx="19" ry="22" fill="#c0ced0"/><ellipse cx="35" cy="53" rx="11" ry="13" fill="#698189"/><path d="M10 57 34 49 36 57 10 65Z" fill="#d1aa86"/>`
};
const farm=`<path d="M35 29 30 15 Q50 21 70 15 L65 29 C92 68 81 81 50 81 C19 81 8 68 35 29Z" fill="#e0c6a2"/><path d="M35 29H65" stroke-width="5"/><path d="M49 69 Q49 53 62 40 Q46 40 49 59 Q31 42 33 52 Q35 62 49 62" fill="#6b926c"/>`;
export function stockArt(p){
 const icon=material[p.id]??(['log','root','branch'].includes(p.id)?material.firewood:p.kind==='animal'?ranch(p.id):farm);
 return '<svg class="merch" aria-hidden="true" viewBox="0 0 100 100" stroke="#514d49" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round"><ellipse cx="50" cy="78" rx="35" ry="6" stroke="none" fill="#dfded8"/>'+icon+'</svg>';
}
function ranch(id){
 const bird=id==='duck'||id==='chicken',wool=id==='sheep'||id==='alpaca';
 const ear=['horse','whiteHorse','donkey','fox','pig'].includes(id);
 const coat=({whiteHorse:'#fefbf4',pig:'#edb4ac',fox:'#d08a5e',donkey:'#aaa9ae',cow:'#fefaf4',sheep:'#c8a285',alpaca:'#fff2dc',chicken:'#fff8ee',duck:'#80a99d',deer:'#c49772'})[id]||'#ac7255';
 let s='';
 if(bird){
  if(id==='chicken')s='<path fill="#cb786d" d="M38 33 Q26 13 40 20 Q50 2 57 20 Q74 12 63 34Z"/>';
 }else for(const flip of ['','translate(100 0) scale(-1 1)']){
  s+='<g transform="'+flip+'">';
  if(id==='deer')s+='<path d="M36 38 Q22 22 32 11 M29 28 19 19 M29 22 37 17" stroke-width="5" fill="none"/>';
  if(id==='cow')s+='<path d="M28 32 Q13 27 24 13 Q28 25 37 23Z" fill="#ddbf91"/>';
  s+=ear?'<path d="M23 46 18 13 Q38 15 44 30Z" fill="'+coat+'"/><path d="M26 35 24 21 36 31" fill="#f1b3a7" stroke="none"/>':'<path d="M32 35 Q-1 21 13 44 Q26 52 36 42Z" fill="'+coat+'"/>';
  s+='</g>';
 }
 if(wool)for(let j=0;j<10;j++)s+='<circle cx="'+(50+26*Math.cos(.628*j))+'" cy="'+(49+26*Math.sin(.628*j))+'" r="10" fill="#fff9ed"/>';
 s+='<rect x="23" y="24" width="54" height="56" rx="25" fill="'+coat+'"/>';
 if(id==='cow')s+='<path d="M26 38 Q32 22 53 24 L48 43 Q39 61 24 51Z" fill="#605654" stroke="none"/>';
 if(id==='fox')s+='<path d="M23 53 Q45 51 50 66 Q56 51 77 53 Q70 77 50 80 Q29 79 23 53Z" fill="#fff7ea" stroke="none"/>';
 if(wool)s+='<path d="M27 32 Q26 17 42 22 Q51 11 61 23 Q73 17 75 34 Q66 45 58 37 Q46 48 41 37 Q31 43 27 32Z" fill="#fffaf0"/>';
 if(['horse','donkey','whiteHorse'].includes(id))s+='<path fill="#675145" d="M29 37 Q32 18 62 21 L53 28 56 34 44 31 Q40 38 29 37Z"/>';
 s+='<g fill="#342f2c"><circle cx="38" cy="49" r="2.5"/><circle cx="62" cy="49" r="2.5"/></g>';
 if(bird)return s+'<path fill="#e5a352" d="M34 61 Q50 48 66 61 Q50 76 34 61Z"/><path d="M36 61H64"/>';
 const snout=id==='cow'||id==='pig';
 return s+'<ellipse cx="50" cy="66" rx="16" ry="10" fill="'+(snout?'#e8a59a':'#ffefdc')+'"/>'+(snout?'<g fill="#664947"><circle cx="44" cy="66" r="2"/><circle cx="56" cy="66" r="2"/></g>':'<path d="M46 63H54L50 68Z" fill="#443735"/>');
}
