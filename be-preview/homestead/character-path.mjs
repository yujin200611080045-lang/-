import {walkingContact} from './walk-contact.mjs?v=5';
// A small, bounded A* search in world metres, with vertical contact carried in each node.
export function characterPath(world,start,target,{step=.16,maxNodes=18000,height=1.2,radius=.18,blocked=()=>false,routeDoors=false}={}){
 const key=(i,j,feet)=>i+','+j+','+Math.round(feet*20);
 const options={height,radius,routeDoors};
 // Validate short swept contacts as well as endpoints, so a narrow obstacle cannot be skipped.
 const advance=(from,x,z)=>{const span=Math.hypot(x-from.x,z-from.z),count=Math.max(1,Math.ceil(span/.08));let feet=from.feet;for(let i=1;i<=count;i++){const t=i/count,px=from.x+(x-from.x)*t,pz=from.z+(z-from.z)*t,c=walkingContact(world,px,pz,feet,options);if(!c||blocked(px,pz,c.feet))return null;feet=c.feet;}return {feet};};
 const goal=(n)=>Math.hypot(n.x-target.x,n.z-target.z)<step*1.5&&(!Number.isFinite(target.feet)||Math.abs(n.feet-target.feet)<.26);
 const estimate=n=>Math.hypot(n.x-target.x,n.z-target.z)+(Number.isFinite(target.feet)?Math.abs(n.feet-target.feet):0);
 const first={i:0,j:0,x:start.x,z:start.z,feet:start.feet,g:0,parent:null};
 // Fast straight routes (the common case) still validate every contact.
 const direct=[];let previous=start.feet;const segments=Math.max(1,Math.ceil(Math.hypot(target.x-start.x,target.z-start.z)/step));
 if(segments<=160){for(let i=1;i<=segments;i++){const t=i/segments,x=start.x+(target.x-start.x)*t,z=start.z+(target.z-start.z)*t,c=advance(direct.at(-1)??start,x,z);if(!c)break;previous=c.feet;direct.push({x,z,feet:previous})}
 if(direct.length===segments&&(!Number.isFinite(target.feet)||Math.abs(previous-target.feet)<.26))return direct}
 const queue=[first],priority=n=>n.g+estimate(n),push=n=>{let i=queue.length;queue.push(n);while(i){const p=(i-1)>>1;if(priority(queue[p])<=priority(n))break;queue[i]=queue[p];i=p;queue[i]=n}},pop=()=>{const n=queue[0],tail=queue.pop();if(queue.length){let i=0;queue[0]=tail;while(true){let c=i*2+1;if(c>=queue.length)break;if(c+1<queue.length&&priority(queue[c+1])<priority(queue[c]))c++;if(priority(queue[c])>=priority(tail))break;queue[i]=queue[c];i=c;queue[i]=tail}}return n},costs=new Map([[key(0,0,start.feet),0]]);
 for(let count=0;queue.length&&count<maxNodes;count++){
  const n=pop();if(n.g!==costs.get(key(n.i,n.j,n.feet)))continue;
  if(goal(n)){const path=[];for(let p=n;p.parent;p=p.parent)path.push({x:p.x,z:p.z,feet:p.feet});path.reverse();const last=path.at(-1)??start;const gap=Math.hypot(target.x-last.x,target.z-last.z);if(gap>.002){const end=advance(last,target.x,target.z);if(end&&(!Number.isFinite(target.feet)||Math.abs(end.feet-target.feet)<.26)){path.push({x:target.x,z:target.z,feet:end.feet});return path}}else return path}
  for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const i=n.i+di,j=n.j+dj,x=start.x+i*step,z=start.z+j*step;
   const c=advance(n,x,z);if(!c)continue;
   const id=key(i,j,c.feet),g=n.g+step+Math.abs(c.feet-n.feet)*.15;
   if(g>=(costs.get(id)??Infinity))continue;
   costs.set(id,g);push({i,j,x,z,feet:c.feet,g,parent:n});
  }
 }
 return null;
}
