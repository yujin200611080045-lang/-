import * as T from './park-vendor/three.module.js';
import {stand} from './park-walk.mjs?v=03';

const x=8, z=13.3, scale=.79;
const entry=[x,z-1.48];
const targets=[.78,.49,.66];
const clamp=T.MathUtils.clamp;

export const strikerFootprint=(px,pz)=>Math.abs(px-x)<1.3&&Math.abs(pz-z)<1.22;

export async function loadStriker(scene, getModel) {
  const asset=(await getModel('high-striker')).scene;
  const mallet=asset.getObjectByName('high-striker_mallet');
  const malletRest=mallet.position.clone();
  const malletRotation=mallet.quaternion.clone();
  asset.scale.setScalar(scale);
  asset.position.set(x,.045,z);
  asset.rotation.y=Math.PI;
  const puckMaterial=new T.MeshStandardMaterial({color:0xffe1a1,emissive:0xffb458,emissiveIntensity:.4});
  const puck=new T.Mesh(new T.BoxGeometry(.107,.10,.083),puckMaterial);
  puck.position.set(0,.458,-.166);
  asset.add(puck);
  scene.add(asset);

  let people=[],round=0,clock=0,turn='ready',player=0,friend=0,total=0,replyTotal=0;
  let score=0,hitBy=0;
  const pace=()=>1.34-round*.17;
  const meter=()=>1-Math.abs(1-((clock/pace()+.16)%2));
  function hit(value,index) {
    score=value;hitBy=index;clock=0;
    turn=index===0?'player':'friend';
  }
  function poseMallet(swing) {
    mallet.position.copy(malletRest).lerp(new T.Vector3(-.91,.40+.85*swing,.16),swing);
    mallet.quaternion.copy(malletRotation);
    mallet.rotateZ(swing*(.95-2.15*Math.min(1,clock/.23)));
  }
  function arrange() {
    for (let i=0;i<people.length;i++) {
      const p=people[i];
      const hitter=i===(turn==='waiting'||turn==='friend'?1:0);
      stand(p);
      p.g.position.set(x+(hitter?.22:-.93),0,z-(hitter?1.01:.94));
      p.g.rotation.y=hitter?-.27:.70;
    }
  }
  function reset() {
    round=clock=player=friend=total=replyTotal=0;
    turn='ready';score=0;hitBy=0;
    puck.position.y=.458;puckMaterial.emissiveIntensity=.4;
    poseMallet(0);arrange();
  }
  function step(dt) {
    clock+=dt;
    if(turn==='waiting'&&clock>.54){
      hit(Math.round((.71+Math.random()*.245)*100),1);
    }
    if(turn!=='player'&&turn!=='friend')return;
    const swing=Math.sin(Math.PI*clamp(clock/.47,0,1));
    people[hitBy].arms[0].rotation.x=-1.63*swing;
    poseMallet(swing);
    const flight=clamp((clock-.20)/.98,0,1);
    puck.position.y=.458+4.01*score/100*Math.sin(Math.PI*flight);
    puckMaterial.emissiveIntensity=score>=98&&Math.abs(flight-.5)<.11?2.7:.50;
    if (clock<1.24)return;
    puck.position.y=.458;
    if(turn==='player'){
      player=score;total+=score;turn='waiting';
    }else{
      friend=score;replyTotal+=score;turn='result';
    }
    clock=0;arrange();
  }
  return {
    id:'striker',entry,blocks:(px,pz)=>Math.abs(px-x)<.76&&Math.abs(pz-z)<.61,
    enter(group){people=group;reset()},
    exit(){people=[];reset()},
    step,
    activate(){
      if(turn==='ready'){
        hit(Math.round(100*clamp(1-Math.abs(meter()-targets[round])*1.12,0,1)),0);
      }else if(turn==='result'){
        if(round===targets.length-1)reset();
        else{round++;clock=0;turn='ready';arrange()}
      }
    },
    get meter(){return meter()},
    get target(){return targets[round]},
    get phase(){return turn},
    get final(){return round===targets.length-1},
    get label(){
      const header='第 '+(round+1)+'／'+targets.length+' 轮 · ';
      if(turn==='ready')return header+'你先敲';
      if(turn==='player')return header+'你的力度 '+score+(score>=98?' · 敲响了！':'');
      if(turn==='waiting')return header+'你 '+player+' · 轮到同伴';
      if(turn==='friend')return header+'你 '+player+' · 同伴 '+score+(score>=98?' · 敲响了！':'');
      if(round<targets.length-1)return header+'你 '+player+' · 同伴 '+friend;
      const result=total===replyTotal?'平局':total>replyTotal?'你赢了':'同伴赢了';
      return result+' · 三轮总分 '+total+' 比 '+replyTotal;
    },
    camera(camera){
      const distance=Math.max(4.5,2.6/camera.aspect);
      camera.position.set(x+distance*.48,2.62,z-distance);
      camera.lookAt(x-.23,1.96,z-.18);
    },
  };
}
