export function attachHarvestTap(canvas,signal,onTap){
 let candidate;
 const contacts=new Set();
 function clear(){candidate=undefined;contacts.clear()}
 function listen(target,type,callback){target.addEventListener(type,callback,{signal})}
 listen(canvas,'pointerdown',event=>{
  if(event.button!==0)return;
  contacts.add(event.pointerId);
  candidate=contacts.size===1&&event.isPrimary
   ?{id:event.pointerId,x:event.clientX,y:event.clientY,time:performance.now()}:undefined;
 });
 listen(canvas,'pointermove',event=>{
  if(candidate?.id!==event.pointerId)return;
  if(Math.hypot(candidate.x-event.clientX,candidate.y-event.clientY)>8)candidate=undefined;
 });
 listen(canvas,'pointerup',event=>{
  contacts.delete(event.pointerId);
  if(candidate?.id!==event.pointerId)return;
  const {x,y,time}=candidate;
  candidate=undefined;
  if(Math.hypot(x-event.clientX,y-event.clientY)<=8&&performance.now()-time<650)onTap(event.clientX,event.clientY);
 });
 for(const type of ['pointercancel','lostpointercapture'])listen(canvas,type,event=>{
  contacts.delete(event.pointerId);
  if(candidate?.id===event.pointerId)candidate=undefined;
 });
 listen(canvas,'wheel',()=>{candidate=undefined});
 listen(window,'blur',clear);
 return {clear};
}
