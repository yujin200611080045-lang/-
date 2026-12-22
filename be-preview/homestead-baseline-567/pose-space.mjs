import * as T from '../park-vendor/three.module.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
// Sample the source skinned surfaces once, not the bone centers. A bounded
// supporting-plane envelope is conservative around the cheek/ear and crown.
export function makePoseSpace(root,bones){
 const head=bones.get('head'),chest=bones.get('upperChest')??bones.get('chest')??bones.get('spine');if(!head||!chest)return null;
 root.updateMatrixWorld(true);
 const vertices=[],hands={left:[],right:[]},arms={left:[],right:[]},forearms={left:[],right:[]},torso=[];
 const p=V(),world=V();const byBone=new Map([...bones].map(([k,b])=>[b,k]));
 root.traverse(n=>{
  if(!n.isSkinnedMesh||!n.geometry.attributes.position||!([].concat(n.material??[]).some(m=>/(?:Face|Body)_00_SKIN|Onepiece_00_CLOTH/i.test(m.name))))return;
  const g=n.geometry,idx=g.index,ids=new Set();if(idx)for(let i=0;i<idx.count;i++)ids.add(idx.getX(i));else for(let i=0;i<g.attributes.position.count;i++)ids.add(i);
  const body=[].concat(n.material??[]).some(m=>/Body_00_SKIN|Onepiece_00_CLOTH/i.test(m.name));
  for(const i of ids){
   n.getVertexPosition(i,p);n.localToWorld(world.copy(p));const local=root.worldToLocal(world.clone());
   if(local.y>.770&&Math.abs(local.x)<.21)vertices.push(head.worldToLocal(world.clone()));
   if(!body)continue;
   if(local.y>.43&&local.y<.72&&Math.abs(local.x)<.11)torso.push(chest.worldToLocal(world.clone()));
   const indices=g.attributes.skinIndex,weights=g.attributes.skinWeight;if(!indices||!weights)continue;const score={leftHand:0,rightHand:0,leftArm:0,rightArm:0,leftFore:0,rightFore:0};
   for(let k=0;k<4;k++){const name=byBone.get(n.skeleton.bones[indices.array[i*4+k]])??'',s=name.startsWith('left')?'left':name.startsWith('right')?'right':null;if(!s)continue;
    const suffix=name.slice(s.length);if(/Hand|Thumb|Index|Middle|Ring|Little/.test(suffix))score[s+'Hand']+=weights.array[i*4+k];else if(/UpperArm|LowerArm/.test(suffix)){score[s+'Arm']+=weights.array[i*4+k];if(/LowerArm/.test(suffix))score[s+'Fore']+=weights.array[i*4+k]}
   }
   for(const s of ['left','right']){if(score[s+'Hand']>.65)hands[s].push({n,i,local:local.clone()});else if(score[s+'Arm']+score[s+'Hand']>.65){arms[s].push({n,i,local:local.clone()});if(score[s+'Fore']>.65)forearms[s].push({n,i,local:local.clone()})}}
  }
 });
 if(vertices.length<30)return null;
 const normals=[];
 for(let i=0;i<=12;i++){const theta=i*Math.PI/12,count=i===0||i===12?1:24;for(let k=0;k<count;k++){const a=k*2*Math.PI/count;normals.push(V(Math.sin(theta)*Math.cos(a),Math.cos(theta),Math.sin(theta)*Math.sin(a)))}}
 const hull=points=>normals.map(n=>({n,d:points.reduce((m,p)=>Math.max(m,n.dot(p)),-Infinity)}));const planes=hull(vertices),bodyPlanes=hull(torso);
 // Select spatially distributed mesh vertices, not an arbitrary contiguous strip.
 const compress=rows=>{const cells=new Map();for(const r of rows){const p=r.local,key=[p.x,p.y,p.z].map(a=>Math.round(a/.016)).join(',');if(!cells.has(key))cells.set(key,r)}return [...cells.values()]};
 for(const s of ['left','right']){hands[s]=compress(hands[s]);arms[s]=compress(arms[s]);forearms[s]=compress(forearms[s])}
 const modelToHead=p=>head.worldToLocal(root.localToWorld(p.clone()));
 const jaw={},crown={};
 for(const side of ['left','right']){
  const s=side==='left'?1:-1,origin=modelToHead(V(s*.073,.64,.078)),end=modelToHead(V(s*.073,.94,.078)),dir=end.sub(origin).normalize();
  let lo=-Infinity,hi=Infinity;
  for(const {n,d} of planes){const denominator=n.dot(dir),distance=d-n.dot(origin);if(Math.abs(denominator)<1e-8){if(distance<0){lo=Infinity;break}continue}const t=distance/denominator;if(denominator<0)lo=Math.max(lo,t);else hi=Math.min(hi,t)}
  if(Number.isFinite(lo)&&lo<=hi){crown[side]=origin.clone().addScaledVector(dir,hi);jaw[side]=origin.addScaledVector(dir,lo)}
 }
 const sideBase=modelToHead(V(0,.93,0)),sideX=modelToHead(V(1,.93,0)).sub(sideBase),sideY=modelToHead(V(0,1.93,0)).sub(sideBase),sideZ=modelToHead(V(0,.93,1)).sub(sideBase);
 const sideSurface=(side,dy,dz)=>{const origin=sideBase.clone().addScaledVector(sideY,dy).addScaledVector(sideZ,dz),dir=sideX.clone().multiplyScalar(side).normalize();let hi=Infinity;for(const {n,d} of planes){const a=n.dot(dir);if(a>1e-8)hi=Math.min(hi,(d-n.dot(origin))/a)}return head.localToWorld(origin.addScaledVector(dir,hi))};
 const center=vertices.reduce((a,p)=>a.add(p),V()).divideScalar(vertices.length),radius=Math.max(...vertices.map(p=>p.distanceTo(center)));
 const localSigned=p=>{const far=p.distanceTo(center)-radius;if(far>.015)return far;let distance=-Infinity;for(const {n,d} of planes){distance=Math.max(distance,n.dot(p)-d);if(distance>.025)return distance}return distance};
 const signed=world=>localSigned(head.worldToLocal(world.clone()));
 const penetration=(points,clearance=.002)=>{head.updateWorldMatrix(true,false);const inverse=head.matrixWorld.clone().invert(),p=V();let depth=0;for(const world of points){p.copy(world).applyMatrix4(inverse);depth=Math.max(depth,clearance-localSigned(p))}return depth};
 const bodySigned=world=>{const p=chest.worldToLocal(world.clone());let d=-Infinity;for(const plane of bodyPlanes)d=Math.max(d,plane.n.dot(p)-plane.d);return d};
 const points=(side,includeArm=false)=>{root.updateMatrixWorld(true);return [...hands[side],...(includeArm==='forearm'?forearms[side]:includeArm?arms[side]:[])].map(({n,i})=>n.getVertexPosition(i,V()).applyMatrix4(n.matrixWorld))};
 const headSamples=vertices.filter((_,i)=>i%9===0);
 return {headPoints:()=>headSamples.map(p=>head.localToWorld(p.clone())),sideSurface,jaw:side=>jaw[side]?head.localToWorld(jaw[side].clone()):null,crown:side=>crown[side]?head.localToWorld(crown[side].clone()):null,signed,penetration,bodySigned,points,vertices:vertices.length,samples:hands.left.length+hands.right.length+arms.left.length+arms.right.length};
}
export function headPenetration(space,points,clearance=.002){if(!space)return 0;return space.penetration(points,clearance)}

export function bodyPenetration(space,points,clearance=.002){if(!space)return 0;let depth=0;for(const p of points)depth=Math.max(depth,clearance-space.bodySigned(p));return depth}
