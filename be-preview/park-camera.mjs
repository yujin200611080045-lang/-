import * as T from './park-vendor/three.module.js';

const UP=new T.Vector3(0,1,0);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const range=T.MathUtils.clamp;

export function createParkCamera(camera){
  const orbit={
    walk:{yaw:0,pitch:.26,distance:5.8},
    outside:{yaw:.40,pitch:.31,distance:4.3},
    first:{yaw:0,pitch:0,distance:1},
    selfie:{yaw:.05,pitch:.10,distance:2.15},
  };
  const offsets={yaw:0,pitch:.26,distance:5.8};
  const primary=new T.Vector3();
  const companion=new T.Vector3();
  const target=new T.Vector3();
  const pose=new T.Vector3();
  const face=new T.Vector3();
  const vertical=new T.Vector3();
  const side=new T.Vector3();
  const frame=new T.Quaternion();
  const direction=new T.Vector3();
  let mode='walk';
  let fresh=true;
  let lookAtMate=true;

  function select(next){
    mode=next;
    const value=orbit[next];
    Object.assign(offsets,value);
    fresh=true;
  }

  function drag(x,y,span){
    const o=orbit[mode];
    // Drag toward the direction the lens should look.
    o.yaw=wrap(o.yaw-x*2.7/span);
    const sign=mode==='first'?-1:1;
    o.pitch=range(o.pitch+sign*y*2.3/span,mode==='first'?-1.16:-.18,mode==='first'?1.16:1.03);
  }

  function zoom(amount){
    const o=orbit[mode];
    if(mode!=='first')o.distance=range(o.distance*Math.exp(amount),mode==='selfie'?1.55:2.55,mode==='selfie'?3.6:10);
  }

  function pointWalk(x,z){
    orbit.walk.yaw=Math.atan2(-x,-z);
  }

  function setMate(active){
    lookAtMate=active;
    orbit.first.yaw=orbit.first.pitch=0;
    offsets.yaw=offsets.pitch=0;
  }

  function update(dt,you,friend,{isBoarding=false,onRide=false}={}){
    const wanted=orbit[mode];
    const blend=1-Math.exp(-dt*17);
    offsets.yaw=wrap(offsets.yaw+wrap(wanted.yaw-offsets.yaw)*blend);
    offsets.pitch+=(wanted.pitch-offsets.pitch)*blend;
    offsets.distance+=(wanted.distance-offsets.distance)*blend;
    you.head.getWorldPosition(primary);
    friend.head.getWorldPosition(companion);
    if(!onRide){
      target.copy(primary);
      target.y-=.30;
      if(isBoarding){target.lerp(companion,.28);target.y-=.10}
      pose.set(Math.sin(offsets.yaw)*Math.cos(offsets.pitch),Math.sin(offsets.pitch),Math.cos(offsets.yaw)*Math.cos(offsets.pitch))
        .multiplyScalar(offsets.distance).add(target);
      pose.y=Math.max(.40,pose.y);
      if(fresh)camera.position.copy(pose);
      else camera.position.lerp(pose,1-Math.exp(-dt*12));
      camera.up.copy(UP);
      camera.lookAt(target);
    }else{
      you.g.getWorldQuaternion(frame);
      const tilted=vertical.copy(UP).applyQuaternion(frame);
      if(mode==='first'){
        // Place the lens immediately ahead of the eyes. Keep the other rider in the scene.
        pose.set(0,.022,.229);
        camera.position.copy(you.head.localToWorld(pose));
        camera.up.copy(tilted);
        face.set(0,-.05,1).applyQuaternion(frame);
        if(lookAtMate){
          direction.copy(companion).sub(camera.position).normalize();
          face.multiplyScalar(.16).addScaledVector(direction,.84).normalize();
        }
        face.applyAxisAngle(camera.up,offsets.yaw);
        side.crossVectors(face,camera.up).normalize();
        if(side.lengthSq()>.01)face.applyAxisAngle(side,offsets.pitch);
        camera.lookAt(target.copy(camera.position).add(face));
      }else{
        target.copy(primary).lerp(companion,.5).addScaledVector(tilted,-.21);
        face.set(Math.sin(offsets.yaw)*Math.cos(offsets.pitch),Math.sin(offsets.pitch),Math.cos(offsets.yaw)*Math.cos(offsets.pitch));
        if(mode==='selfie')face.applyQuaternion(frame);
        else{
          // An outside view stays upright through a coaster loop.
          side.set(1,0,0).applyQuaternion(frame);
          face.applyAxisAngle(UP,Math.atan2(-side.z,side.x));
        }
        const width=Math.tan(T.MathUtils.degToRad(camera.fov/2))*camera.aspect;
        const minFit=mode==='selfie'?(primary.distanceTo(companion)*.54+.27)/Math.max(.18,width):0;
        pose.copy(target).addScaledVector(face,Math.max(minFit,offsets.distance));
        pose.y=Math.max(.40,pose.y);
        camera.up.copy(mode==='selfie'?tilted:UP);
        camera.position.copy(pose);
        camera.lookAt(target);
      }
    }
    fresh=false;
    return offsets.yaw;
  }

  return {select, drag, zoom, pointWalk, setMate, update, get mode(){return mode},get walkingYaw(){return offsets.yaw}};
}
