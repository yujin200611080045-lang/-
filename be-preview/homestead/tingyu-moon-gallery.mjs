import {circulation} from './tingyu-watercourt-plan.mjs?v=9';

// Shared by the renderer and local-space capsule tests, in metres.
const [,back,east,front]=circulation.sidePaths[1];
const start=back+1.05,end=front-.2,span=(end-start)/2;
export const gallery={x:east-.12,start,end,span,floor:.035,top:2.89,half:.105,cy:.757,rx:2.39,ry:2.08,rim:.045};
export function galleryBlocks(x,z,feet,head,radius){
 const g=gallery;
 if(Math.abs(Math.abs(x)-g.x)>g.half+radius||z<start-radius||z>end+radius||feet>=g.top||head<=g.floor)return false;
 const center=start+(z<(start+end)/2?.5:1.5)*span;
 // The narrower end of the occupied height limits clearance at the arch.
 const dy=Math.max(g.cy-Math.max(feet,g.floor),Math.min(head,g.top)-g.cy);
 return dy>=g.ry||Math.abs(z-center)+radius>=g.rx*Math.sqrt(1-(dy/g.ry)**2);
}
