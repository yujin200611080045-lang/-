// Legacy grid keys remain stable. Axis intervals carry actual world metres.
export const legacyBay=1.65;
export function cleanMetric(raw){
 const out={x:{},z:{}};
 for(const axis of ['x','z'])for(const [key,value] of Object.entries(raw?.[axis]??{})){
  const i=Number(key);if(!Number.isInteger(i)||i< -18||i>18||!Number.isFinite(value))continue;
  const w=Math.round(Math.max(.65,Math.min(4,value))*100)/100;if(Math.abs(w-legacyBay)>.00001)out[axis][i]=w;
 }return out;
}
export const bay=(metric,axis,i)=>metric?.[axis]?.[Math.floor(i)]??legacyBay;
export function axisAt(metric,axis,n){
 const i=Math.floor(n);let a=0;
 if(i>=0)for(let k=0;k<i;k++)a+=bay(metric,axis,k);else for(let k=i;k<0;k++)a-=bay(metric,axis,k);
 return a+(n-i)*bay(metric,axis,i);
}
export function axisIndex(metric,axis,n){
 let i=0,a=0;if(n>=0){while(a+bay(metric,axis,i)<=n&&i<1000){a+=bay(metric,axis,i);i++}}
 else while(a>n&&i> -1000){i--;a-=bay(metric,axis,i)}
 return i+(n-a)/bay(metric,axis,i);
}
export const pointAt=(m,x,z)=>[axisAt(m,'x',x),axisAt(m,'z',z)];
export const cellAt=(m,x,z)=>Math.floor(axisIndex(m,'x',x))+','+Math.floor(axisIndex(m,'z',z));
export function rectAt(m,x,z){const [x0,z0]=pointAt(m,x,z),w=bay(m,'x',x),d=bay(m,'z',z);return {x0,z0,w,d,x:x0+w/2,z:z0+d/2}}
export function edgeAt(m,edge){const [axis,coord]=edge.split(':'),[i,j]=coord.split(',').map(Number),h=axis==='h';const [x,z]=pointAt(m,i+(h?.5:0),j+(h?0:.5));return {x,z,length:bay(m,h?'x':'z',h?i:j),h};}
export function stairAt(m,s){const [x,z]=pointAt(m,s.x+.5-s.dx*.5,s.z+.5-s.dz*.5),[ex,ez]=pointAt(m,s.x+.5+s.dx*(s.length-.5),s.z+.5+s.dz*(s.length-.5));return {x,z,run:Math.hypot(ex-x,ez-z)}}
