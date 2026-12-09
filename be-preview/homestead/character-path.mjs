import {walkingContact} from './walk-contact.mjs?v=5';
// A small, bounded A* search in world metres, with vertical contact carried in each node.
export function characterPath(world,start,target,{step=.16,maxNodes=18000,height=1.2,radius=.18}={}){
 const key=(i,j,feet)=>i+','+j+','+Math.round(feet*20);
 const options={height,radius};
 const goal=(n)=>Math.hypot(n.x-target.x,n.z-target.z)<step*1.5&&(!Number.isFinite(target.feet)||Math.abs(n.feet-target.feet)<.26);
 const estimate=n=>Math.hypot(n.x-target.x,n.z-target.z)+(Number.isFinite(target.feet)?Math.abs(n.feet-target.feet):0);
 const first={i:0,j:0,x:start.x,z:start.z,feet:start.feet,g:0,parent:null};
 const queue=[first],costs=new Map([[key(0,0,start.feet),0]]);
 for(let count=0;queue.length&&count<maxNodes;count++){
  let best=0;for(let i=1;i<queue.length;i++)if(queue[i].g+estimate(queue[i])<queue[best].g+estimate(queue[best]))best=i;
  const n=queue.splice(best,1)[0];if(n.g!==costs.get(key(n.i,n.j,n.feet)))continue;
  if(goal(n)){const path=[];for(let p=n;p.parent;p=p.parent)path.push({x:p.x,z:p.z,feet:p.feet});path.reverse();const last=path.at(-1)??start;const gap=Math.hypot(target.x-last.x,target.z-last.z);if(gap>.002){const mid=walkingContact(world,(last.x+target.x)/2,(last.z+target.z)/2,last.feet,options),end=mid&&walkingContact(world,target.x,target.z,mid.feet,options);if(end&&(!Number.isFinite(target.feet)||Math.abs(end.feet-target.feet)<.26))path.push({x:target.x,z:target.z,feet:end.feet})}return path}
  for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const i=n.i+di,j=n.j+dj,x=start.x+i*step,z=start.z+j*step;
   const c=walkingContact(world,x,z,n.feet,options);if(!c)continue;
   const id=key(i,j,c.feet),g=n.g+step+Math.abs(c.feet-n.feet)*.15;
   if(g>=(costs.get(id)??Infinity))continue;
   costs.set(id,g);queue.push({i,j,x,z,feet:c.feet,g,parent:n});
  }
 }
 return null;
}
