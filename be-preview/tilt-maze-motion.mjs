// Sensor events belong to the top-level phone page. A game embedded in it
// consumes samples via an origin-checked message instead of asking Safari itself.
export function createMotionSource(target, onSample, onStatus) {
  const {DeviceOrientationEvent:orientationAPI, DeviceMotionEvent:motionAPI}=target;
  const permissionAPI=[orientationAPI,motionAPI].find(api=>typeof api?.requestPermission==='function');
  let granted=false, token=0, timer, listening=false, kind, fallback;
  const needsPermission=()=>!!permissionAPI&&!granted;
  const angle=()=>target.screen?.orientation?.angle??target.orientation??0;
  function emit(next,values) {
    if(!listening||(kind&&kind!==next))return;
    if(!kind) {
      kind=next;
      clearTimeout(timer);
      clearTimeout(fallback);
    }
    onSample({kind:next,angle:angle(),...values});
  }
  function orientation({beta,gamma}) {
    if(Number.isFinite(beta)&&Number.isFinite(gamma))emit('orientation',{beta,gamma});
  }
  function motion(event) {
    const raw=event.accelerationIncludingGravity;
    if(kind==='orientation'||!raw||!Number.isFinite(raw.x)||!Number.isFinite(raw.y))return;
    const movement=event.acceleration;
    const x=raw.x-(Number.isFinite(movement?.x)?movement.x:0);
    const y=raw.y-(Number.isFinite(movement?.y)?movement.y:0);
    const z=Number.isFinite(raw.z)?raw.z-(Number.isFinite(movement?.z)?movement.z:0):undefined;
    const values={x,y,z};
    if(kind==='motion')emit('motion',values);
    else if(!fallback)fallback=setTimeout(()=>emit('motion',values),200);
  }
  function stop() {
    token++;
    listening=false;
    kind=undefined;
    clearTimeout(timer);
    clearTimeout(fallback);
    fallback=undefined;
    target.removeEventListener('deviceorientation',orientation);
    target.removeEventListener('devicemotion',motion);
  }
  async function start() {
    stop();
    const current=token;
    if(!orientationAPI&&!motionAPI) {
      onStatus('此设备没有传感器接口，仍可触屏操作。');
      return;
    }
    try {
      if(needsPermission()){
        const result=await permissionAPI.requestPermission();
        if(current!==token)return;
        if(result!=='granted'){
          onStatus('未获得倾斜权限，仍可触屏操作。');
          return;
        }
        granted=true;
      }
      if(current!==token)return;
      listening=true;
      onStatus('正在等待手机的倾斜数据…',true);
      timer=setTimeout(()=>{
        stop();
        onStatus('手机没有传回传感器数据，仍可触屏操作。');
      },3200);
      target.addEventListener('deviceorientation',orientation);
      target.addEventListener('devicemotion',motion);
    }catch{
      if(current===token)onStatus('无法开启倾斜权限，仍可触屏操作。');
    }
  }
  return {start,stop,needsPermission};
}
