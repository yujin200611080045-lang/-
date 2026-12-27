import * as T from './park-vendor/three.module.js';
export const albumDimensions=Object.freeze({half:1.10,height:1.66,face:.108});
const H=1.66,W=1.04,G=.055,N=12;
export const ALBUM_OPEN_ANGLE=24*Math.PI/180;
const ringY=i=>-.735+i*1.47/(N-1);
export function createAlbumModel(palette){
 const group=new T.Group(),body=new T.Group(),left=new T.Group(),right=new T.Group(),hinge=new T.Group();group.add(body);body.add(left,right,hinge);
 const materials=[],geometries=[],textures=new Map(),fronts={};
 const mat=(color,extra={})=>{const m=new T.MeshBasicMaterial({color,...extra});materials.push(m);return m};
 function shaded(g,hex){g.computeVertexNormals();const n=g.attributes.normal,a=new Float32Array(n.count*3),base=new T.Color(hex),v=new T.Vector3(),light=new T.Vector3(-.4,.7,1).normalize();for(let i=0;i<n.count;i++){v.fromBufferAttribute(n,i);const d=v.dot(light),k=.76+.14*T.MathUtils.smoothstep(d,.08,.32)+.10*T.MathUtils.smoothstep(d,.45,.72);a.set([base.r*k,base.g*k,base.b*k],i*3)}g.setAttribute('color',new T.BufferAttribute(a,3));return mat('#ffffff',{vertexColors:true})}
 function mesh(parent,g,m){geometries.push(g);const o=new T.Mesh(g,m);parent.add(o);return o}
 function outline(x0,y0,w,h,r){const s=new T.Shape();s.moveTo(x0+r,y0);s.lineTo(x0+w-r,y0);s.quadraticCurveTo(x0+w,y0,x0+w,y0+r);s.lineTo(x0+w,y0+h-r);s.quadraticCurveTo(x0+w,y0+h,x0+w-r,y0+h);s.lineTo(x0+r,y0+h);s.quadraticCurveTo(x0,y0+h,x0,y0+h-r);s.lineTo(x0,y0+r);s.quadraticCurveTo(x0,y0,x0+r,y0);return s}
 function sheet(parent,side,z,cover=false,depth=.008){const w=W+(cover?.075:0),h=H+(cover?.09:0),s=outline(G-(cover?.015:0),-h/2,w,h,cover?.085:.038);
  for(let i=0;i<N;i++){const hole=new T.Path();hole.absellipse(.106,ringY(i),.024,.024,0,Math.PI*2,true);s.holes.push(hole)}
  const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:cover?.012:.002,bevelSize:cover?.009:.0015,bevelSegments:cover?2:1,curveSegments:7,steps:1});const o=mesh(parent,g,shaded(g,cover?palette.cover:palette.paper));o.scale.x=side;o.position.z=z;return o}
 for(const [wing,side,key] of [[left,-1,'left'],[right,1,'right']]){
  sheet(wing,side,-.118,true,.044);
  for(let i=0;i<7;i++)sheet(wing,side,-.062+i*.022,false,.014);
  const w=.91,h=1.51,g=new T.PlaneGeometry(w,h),p=mesh(wing,g,mat('#ffffff',{transparent:true,depthWrite:false,side:T.FrontSide}));p.position.set(side*.615,0,.103);fronts[key]=p;
  const c=mesh(wing,new T.PlaneGeometry(.95,1.55),mat('#ffffff',{transparent:true,depthWrite:false,side:T.FrontSide}));c.rotation.y=Math.PI;c.position.set(side*.615,0,-.132);fronts[side<0?'front':'back']=c;
 }
 const ringGeo=new T.TorusGeometry(.139,.012,8,32);geometries.push(ringGeo);const ringMat=shaded(ringGeo,palette.edge);for(let i=0;i<N;i++){const m=new T.Mesh(ringGeo,ringMat);m.rotation.x=Math.PI/2;m.position.set(0,ringY(i),.014);body.add(m)}
 const leafGeo=new T.PlaneGeometry(W,H,32,1);leafGeo.translate(G+W/2,0,0);
 const leaf=mesh(hinge,leafGeo,mat(palette.paper,{side:T.DoubleSide}));const leafFront=mesh(hinge,leafGeo.clone(),mat('#ffffff',{side:T.FrontSide,transparent:true,depthWrite:false})),leafBack=mesh(hinge,leafGeo.clone(),mat('#ffffff',{side:T.BackSide,transparent:true,depthWrite:false}));
 hinge.visible=false;
 const originals=[leaf,leafFront,leafBack].map(o=>Float32Array.from(o.geometry.attributes.position.array));
 function texture(canvas,mirror=false){if(!canvas)return null;let pair=textures.get(canvas);if(!pair){pair=[null,null];textures.set(canvas,pair)}const i=mirror?1:0;if(!pair[i]){const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearFilter;t.generateMipmaps=false;if(mirror){t.repeat.x=-1;t.offset.x=1}pair[i]=t}return pair[i]}
 function assign(o,c,mirror=false){const t=texture(c,mirror);if(o.material.map!==t){o.material.map=t;o.material.needsUpdate=true}o.visible=!!t}
 function trim(keep){for(const [canvas,pair] of textures)if(!keep.includes(canvas)){for(const t of pair)t?.dispose();textures.delete(canvas)}}
 function setSpread(view){for(const k of ['left','right','front','back'])assign(fronts[k],view?.[k]);if(!hinge.visible)trim(Object.values(view||{}))}
 function beginTurn(direction,old,next){const forward=direction>0;assign(leafFront,forward?old.right:old.left,!forward);assign(leafBack,forward?next.left:next.right,forward);assign(fronts[forward?'right':'left'],forward?next.right:next.left);hinge.visible=true}
 function turn(direction,progress){hinge.visible=true;hinge.rotation.y=direction*(-ALBUM_OPEN_ANGLE-(Math.PI-2*ALBUM_OPEN_ANGLE)*progress);hinge.position.z=.114;const side=direction>0?1:-1,bend=Math.sin(Math.PI*progress)*.13;
  for(let j=0;j<3;j++){const o=[leaf,leafFront,leafBack][j],a=o.geometry.attributes.position,uv=o.geometry.attributes.uv,original=originals[j];for(let i=0;i<a.count;i++){const x=original[i*3],u=(x-G)/W;a.setXYZ(i,x*side,original[i*3+1],bend*u*u+(j===1?.002:j===2?-.002:0));uv.setXY(i,u,uv.getY(i))}a.needsUpdate=true;uv.needsUpdate=true;o.geometry.computeVertexNormals()}
  // A backward turn reverses winding. Front/back materials follow the paper side.
  leafFront.material.side=side>0?T.FrontSide:T.BackSide;leafBack.material.side=side>0?T.BackSide:T.FrontSide;
 }
 function stop(){hinge.visible=false;hinge.rotation.y=0;assign(leafFront,null);assign(leafBack,null)}
 function setClosed(value){const open=1-value;left.rotation.y=ALBUM_OPEN_ANGLE*open+Math.PI*value;right.rotation.y=-ALBUM_OPEN_ANGLE*open;left.position.z=.22*value;body.position.x=-.56*value;}
 function edgeWorld(side,x,y,z=.11){return (side<0?left:right).localToWorld(new T.Vector3(x,y,z))}
 function coverHit(ray,closed){const wing=left;wing.updateWorldMatrix(true,false);const inverse=wing.matrixWorld.clone().invert(),local=ray.clone().applyMatrix4(inverse);const t=(-.133-local.origin.z)/local.direction.z;if(!Number.isFinite(t)||t<0)return false;const p=local.at(t,new T.Vector3());return p.x<-.04&&p.x>-1.18&&Math.abs(p.y)<.88&&local.direction.z>0}
 function pageHit(ray){const hits=[];for(const [side,wing] of [[-1,left],[1,right]]){wing.updateWorldMatrix(true,false);const local=ray.clone().applyMatrix4(wing.matrixWorld.clone().invert()),t=(.105-local.origin.z)/local.direction.z;if(!Number.isFinite(t)||t<0||local.direction.z>=0)continue;const p=local.at(t,new T.Vector3());if(p.x*side>.055&&p.x*side<1.12&&Math.abs(p.y)<.83)hits.push({side,t,p})}return hits.sort((a,b)=>a.t-b.t)[0]||null}
 function dispose(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();trim([])}
 setClosed(1);
 return {group,hinge,turn,beginTurn,stop,setSpread,setClosed,edgeWorld,coverHit,pageHit,dispose};
}
