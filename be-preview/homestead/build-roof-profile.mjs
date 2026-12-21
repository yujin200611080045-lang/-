import {pointAt} from './build-metric.mjs?v=1';
export function roofProfile(rect,metric){
 const [x0,z0]=pointAt(metric,rect.x,rect.z),[x1,z1]=pointAt(metric,rect.x+rect.w,rect.z+rect.d);
 const width=x1-x0,depth=z1-z0,rotate=depth<width,short=Math.min(width,depth),long=Math.max(width,depth);
 const {type,pitch}=rect.spec,slope=Math.tan(pitch*Math.PI/180);
 const across=(x,z)=>rotate?z-z0:x-x0,along=(x,z)=>rotate?x-x0:z-z0;
 const rise=type==='hip'||type==='mansard'?Math.max(.32,short*.5*slope*(type==='mansard'?1.18:1)):short*slope*(type==='gable'?.5:1);
 function heightAt(x,z){
  const u=Math.max(0,Math.min(1,across(x,z)/short)),v=Math.max(0,Math.min(1,along(x,z)/long));
  if(type==='flat'||type==='terrace')return 0;
  if(type==='gable')return Math.min(u,1-u)*2*rise;
  if(type==='shed')return u*rise;
  if(type==='hip')return Math.max(0,Math.min(1,Math.min(u,1-u)/.499,Math.min(v,1-v)/.28))*rise;
  if(type==='mansard'){
   const a=Math.min(u,1-u),b=Math.min(v,1-v);
   const level=(t,upper)=>t<=.14?t/.14*.68:.68+(t-.14)/(upper-.14)*.32;
   return Math.max(0,Math.min(1,level(a,.40),level(b,.28)))*rise;
  }
  return 0;
 }
 return {x0,z0,x1,z1,width,depth,short,long,rotate,rise,slope,heightAt};
}
