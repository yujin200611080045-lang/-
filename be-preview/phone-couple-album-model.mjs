import * as T from './park-vendor/three.module.js';
// A real bound book, rendered in the existing memory scene. No canvas or CSS book substitute.
export const albumDimensions=Object.freeze({half:1.10,height:1.66,face:.108});
export function createAlbumModel(palette){
 const group=new T.Group(),materials=[],geometries=[];
 const color=(hex)=>{const m=new T.MeshBasicMaterial({color:hex});materials.push(m);return m};
 const shade=(hex,k)=>new T.Color(hex).multiplyScalar(k);
 const solid=(hex)=>[color(shade(hex,.78)),color(shade(hex,.70)),color(shade(hex,.96)),color(shade(hex,.80)),color(hex),color(shade(hex,.84))];
 const cover=palette.cover,edge=palette.edge,paper=palette.paper;
 const coverMat=solid(cover),pageMat=solid(paper),edgeMat=solid(edge);
 function box(parent,w,h,d,x,y,z,mat){const g=new T.BoxGeometry(w,h,d);geometries.push(g);const m=new T.Mesh(g,mat);m.position.set(x,y,z);parent.add(m);return m}
 box(group,2.38,1.82,.10,0,0,-.105,coverMat);
 box(group,.15,1.83,.21,0,0,-.035,edgeMat);
 for(const side of [-1,1]){
  box(group,1.105,1.68,.13,side*.56,0,.025,pageMat);
  for(let i=0;i<3;i++)box(group,1.10,.006,.006,side*.56,-.836+i*.009,.011+i*.021,edgeMat);
  box(group,1.10,1.66,.010,side*.55,0,.10,pageMat);
 }
 const hinge=new T.Group();hinge.position.z=.113;group.add(hinge);
 const leaf=box(hinge,1.10,1.66,.012,.55,0,0,pageMat);hinge.visible=false;
 function turn(direction,progress){hinge.visible=true;leaf.position.x=direction>0?.55:-.55;hinge.rotation.y=direction>0?-Math.PI*progress:Math.PI*progress;}
 function stop(){hinge.visible=false;hinge.rotation.y=0}
 function dispose(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose()}
 return {group,hinge,turn,stop,dispose};
}
