// Original procedural avatar kit. Shared between wardrobe and park.
export const defaultLook=(kind='mask')=>({hair:'short',hairColor:kind==='card'?'#dedbd7':'#49373d',skin:'#e4bca3',eyes:'#403d49',top:'coat',topColor:kind==='card'?'#e9e2d5':'#7693aa',bottom:'pants',bottomColor:'#474650',shoes:'#e9e2d5',accessory:'none',height:100});
export function normalizeLook(value,kind='mask'){
 const d=defaultLook(kind),v=value||{};
 for(const k of ['hairColor','skin','eyes','topColor','bottomColor','shoes'])if(typeof v[k]==='string'&&/^#[0-9a-f]{6}$/i.test(v[k]))d[k]=v[k];
 for(const [k,opts] of Object.entries({hair:['short','bob','long','ponytail','bun'],top:['coat','sweater','shirt'],bottom:['pants','skirt','shorts'],accessory:['none','glasses','earring','scarf']}))if(opts.includes(v[k]))d[k]=v[k];
 if(Number.isFinite(Number(v.height))&&v.height!=null)d.height=Math.min(112,Math.max(88,Math.round(Number(v.height))));return d;
}
export function buildPerson(T,parent,value,kind='mask',{seatJoints=false}={}){
 const d=normalizeLook(value,kind),g=new T.Group();parent.add(g);g.scale.setScalar(d.height/100);
 const hips=new T.Group();hips.position.y=.63;g.add(hips);
 const geo={box:new T.BoxGeometry(1,1,1),ball:new T.SphereGeometry(1,16,12),cyl:new T.CylinderGeometry(1,1,1,12),skirt:new T.CylinderGeometry(.69,1,1,18),torus:new T.TorusGeometry(1,.075,6,16)};
 const mats={};const m=c=>mats[c]??=(new T.MeshStandardMaterial({color:c,roughness:.9}));
 function mesh(p,shape,c,x,y,z,a,b=a,e=a){let o=new T.Mesh(geo[shape],m(c));o.position.set(x,y,z);o.scale.set(a,b,e);p.add(o);return o}
 const ball=(p,c,x,y,z,a,b,e)=>mesh(p,'ball',c,x,y,z,a,b,e);
 const box=(p,c,x,y,z,a,b,e)=>mesh(p,'box',c,x,y,z,a,b,e);
 const cyl=(p,c,x,y,z,a,b,e=a)=>mesh(p,'cyl',c,x,y,z,a,b,e);
 const skin=d.skin,hair=d.hairColor,top=d.topColor,bottom=d.bottomColor;
 const head=new T.Group();head.position.set(0,.83,0);hips.add(head);
 cyl(hips,skin,0,.61,0,.09,.18);
 ball(head,skin,0,0,0,.235,.255,.218);
 for(const x of [-.225,.225])ball(head,skin,x,-.012,0,.045,.078,.039);
 for(const x of [-.078,.078]){ball(head,d.eyes,x,.014,.204,.026,.034,.018);ball(head,'#f7f5ef',x-.006,.025,.220,.008,.009,.004)}
 ball(head,'#ad7773',0,-.086,.203,.033,.009,.008);ball(head,skin,0,-.038,.219,.027,.028,.023);
 ball(head,hair,0,.107,-.045,.25,.177,.229);
 for(const x of [-.17,-.055,.062,.16]){let q=ball(head,hair,x,.123,.14,.086,.12,.085);q.rotation.z=x*1.3}
 if(d.hair==='short'){ball(head,hair,0,-.022,-.154,.218,.168,.104);for(const x of [-.208,.208])ball(head,hair,x,.035,-.02,.049,.116,.125)}
 if(d.hair==='bob'||d.hair==='long'){const long=d.hair==='long';ball(head,hair,0,long?-.23:-.09,-.167,.242,long?.39:.24,.145);for(const x of [-.207,.207])ball(head,hair,x,long?-.19:-.09,.005,.061,long?.34:.20,.13)}
 if(d.hair==='ponytail'){ball(head,hair,0,-.03,-.175,.215,.16,.095);ball(head,hair,0,-.2,-.28,.105,.27,.095);ball(head,'#27252c',0,.005,-.25,.085,.045,.075)}
 if(d.hair==='bun'){ball(head,hair,0,-.02,-.15,.22,.16,.11);ball(head,hair,0,.22,-.17,.13)}
 ball(hips,top,0,.28,0,.267,.32,.162);
 if(d.top==='coat'){box(hips,top,0,.13,0,.49,.31,.30);box(hips,'#e7e3de',0,.35,.156,.105,.31,.02);for(const x of [-.095,.095]){let q=box(hips,top,x,.43,.169,.09,.23,.025);q.rotation.z=x>0?-.25:.25}for(const y of [.16,.27])ball(hips,'#484047',0,y,.168,.019)}
 if(d.top==='sweater'){cyl(hips,top,0,.55,0,.16,.09,.13);box(hips,top,0,.025,0,.45,.08,.29)}
 if(d.top==='shirt'){box(hips,'#f0eee8',0,.51,.13,.22,.10,.065);for(const y of [.14,.27,.38])ball(hips,'#f0eee8',0,y,.164,.018)}
 if(d.bottom==='skirt')mesh(g,'skirt',bottom,0,.39,0,.33,.44,.25);
 const arms=[],elbows=[],hands=[],legs=[],knees=[];
 for(const x of [-.14,.14]){
  const l=new T.Group();l.position.set(x,.62,0);g.add(l);
  const shorts=d.bottom==='shorts',skirt=d.bottom==='skirt',legColor=shorts||skirt?skin:bottom;
  if(seatJoints){
   cyl(l,legColor,0,-.123,0,.074,.255,.085);
   const knee=new T.Group();knee.position.y=-.25;l.add(knee);
   ball(knee,legColor,0,0,0,.073,.072,.083);cyl(knee,legColor,0,-.125,0,.072,.25,.082);
   ball(knee,d.shoes,0,-.30,.038,.103,.077,.152);knees.push(knee);
  }else{cyl(l,legColor,0,-.25,0,.074,.5,.085);ball(l,d.shoes,0,-.55,.038,.103,.077,.152)}
  if(shorts)cyl(l,bottom,0,-.095,0,.092,.23,.1);
  legs.push(l);
  const a=new T.Group();a.position.set(x*2,.46,0);hips.add(a);arms.push(a);
  const sleeve=d.top==='shirt'?skin:top;
  if(seatJoints){
   cyl(a,sleeve,0,-.10,0,.077,.21,.083);
   const elbow=new T.Group();elbow.position.y=-.20;a.add(elbow);elbows.push(elbow);
   ball(elbow,sleeve,0,0,0,.077,.075,.083);
   cyl(elbow,sleeve,0,-.10,0,.071,.21,.075);
   hands.push(ball(elbow,skin,0,-.225,0,.075,.09,.07));
  }else{
   cyl(a,sleeve,0,-.20,0,.077,.40,.083);
   ball(a,skin,0,-.425,0,.075,.09,.07);
  }
  if(d.top==='shirt')cyl(a,top,0,-.07,0,.093,.18,.097);
 }
 if(d.accessory==='glasses'){for(const x of [-.084,.084])mesh(head,'torus','#3c3439',x,.016,.225,.067,.052,.035);box(head,'#3c3439',0,.018,.239,.044,.011,.011)}
 if(d.accessory==='earring')mesh(head,'torus','#c6a56a',-.24,-.084,.036,.036,.043,.04);
 if(d.accessory==='scarf'){cyl(hips,'#b76d74',0,.60,0,.15,.11,.13);box(hips,'#b76d74',-.08,.35,.176,.11,.38,.035)}
 return{g,head,hips,legs,arms,elbows,hands,knees,phase:0,look:d,dispose(){g.removeFromParent();Object.values(geo).forEach(x=>x.dispose());Object.values(mats).forEach(x=>x.dispose())}};
}
