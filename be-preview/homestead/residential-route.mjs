// Shared live entrance list includes legacy grid homes and fixed estates.
export function startHomeRoute(scene,key,{maxAttempts=2}={}){
 const actor=scene.actorSnapshot(key),at=actor?.at;
 if(!actor?.ready||!at||![at.x,at.z,at.feet].every(Number.isFinite))return 'not-ready';
 const entries=(scene.world.homeEntrances?.()??[]).filter(p=>p&&[p.x,p.z,p.feet].every(Number.isFinite));
 if(!entries.length)return 'no-home';
 const score=p=>Math.hypot(p.x-at.x,p.z-at.z)+Math.abs(p.feet-at.feet);
 entries.sort((a,b)=>score(a)-score(b));
 for(const entry of entries.slice(0,maxAttempts))if(scene.actorGo(key,entry))return 'started';
 return 'unreachable';
}
export function strollTarget(scene,key,at,x,z){
 const target=scene.actorPoint(key,{x,z,feet:at.feet});
 if(!target||![target.x,target.z,target.feet].every(Number.isFinite)||Math.hypot(target.x-x,target.z-z)>.8)return null;
 return target;
}
