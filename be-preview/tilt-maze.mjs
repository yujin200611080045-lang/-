import {BALL_RADIUS,boards,makeMaze,newGame,advance,tiltGravity} from './tilt-maze-physics.mjs';

const get = id => document.getElementById(id);
const board = get('board');
const ctx = board.getContext('2d');
const center = {x:0,y:0};
const inset = .43;
const keys = new Set();
const directions = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
let level = 0, maze, ball, frame, previous, fallStart;
let mode = 'touch', pointer, tilt = center, sample, neutral, waiting, permissionAttempt = 0;
let background;

get('level').replaceChildren(...boards.map(({name},i) => new Option(name,String(i))));
function say(text) { get('hint').textContent=text; }

function pill(x,y,w,h,r) {
  ctx.beginPath();
  ctx.roundRect(x,y,w,h,r);
}
function disk(x,y,r,color) {
  ctx.beginPath();
  ctx.arc(x,y,r,0,Math.PI*2);
  ctx.fillStyle=color;
  ctx.fill();
}
function paintCase() {
  const {cols,rows} = maze;
  const gradient = ctx.createLinearGradient(0,0,cols,rows);
  gradient.addColorStop(0,'#f2f1f3');
  gradient.addColorStop(.4,'#cfd0d6');
  gradient.addColorStop(1,'#a7a9b3');
  ctx.fillStyle=gradient;
  ctx.fillRect(-inset,-inset,cols+2*inset,rows+2*inset);

  pill(.015,.015,cols-.03,rows-.03,.13);
  const bed=ctx.createLinearGradient(0,0,cols,rows);
  bed.addColorStop(0,'#c8c9cf');
  bed.addColorStop(.53,'#e0e0e4');
  bed.addColorStop(1,'#c3c5ce');
  ctx.fillStyle=bed;
  ctx.fill();

  ctx.strokeStyle='#4e515c';
  ctx.lineWidth=.012;
  for(let i=0;i<=cols*5;i++){
    const l=i%5===0?.15:i%5===2?.107:.07;
    ctx.beginPath();ctx.moveTo(i/5,-inset+.055);ctx.lineTo(i/5,-inset+.055+l);ctx.stroke();
  }
  for(let i=0;i<=rows*5;i++){
    const l=i%5===0?.15:i%5===2?.107:.07;
    ctx.beginPath();ctx.moveTo(-inset+.055,i/5);ctx.lineTo(-inset+.055+l,i/5);ctx.stroke();
  }
  ctx.font='.126px -apple-system,sans-serif';
  ctx.textAlign='center';
  ctx.fillStyle='#393b45';
  for(let i=0;i<=cols;i++) ctx.fillText(i,i,-.107);

  for (const {left,top,right,bottom,vertical} of maze.walls) {
    const w=right-left,h=bottom-top;
    ctx.fillStyle='#41455231';
    pill(left+.035,top+.055,w+.035,h+.055,.040);ctx.fill();
    const edge=vertical?ctx.createLinearGradient(left,top,right,top):ctx.createLinearGradient(left,top,left,bottom);
    edge.addColorStop(0,'#fcfcfc');
    edge.addColorStop(.28,'#e8e8ec');
    edge.addColorStop(.72,'#a8aab4');
    edge.addColorStop(1,'#747785');
    pill(left,top,w,h,.043);ctx.fillStyle=edge;ctx.fill();
  }

  const {x,y}=maze.goal;
  disk(x,y+.038,.281,'#f6f6f8');
  disk(x,y,.275,'#747784');
  const hole=ctx.createRadialGradient(x-.065,y-.085,.01,x,y,.243);
  hole.addColorStop(0,'#080a0f');
  hole.addColorStop(.73,'#161920');
  hole.addColorStop(1,'#444855');
  disk(x,y,.235,hole);
  ctx.strokeStyle='#6c6e7b';
  ctx.lineWidth=.018;
  ctx.setLineDash([.039,.049]);
  ctx.beginPath();ctx.arc(maze.start.x,maze.start.y,.268,0,Math.PI*2);ctx.stroke();
  ctx.setLineDash([]);

  const glass=ctx.createLinearGradient(0,0,cols,rows);
  glass.addColorStop(0,'#ffffff53');glass.addColorStop(.24,'#ffffff00');
  glass.addColorStop(.84,'#ffffff00');glass.addColorStop(1,'#ffffff29');
  ctx.fillStyle=glass;
  ctx.fillRect(0,0,cols,rows);
}
function resize() {
  if (!maze) return;
  const width=maze.cols+2*inset,height=maze.rows+2*inset;
  board.parentElement.style.setProperty('--ratio',String(width/height));
  const visible=board.getBoundingClientRect();
  if (!visible.width || !visible.height) return;
  const dpr=Math.min(devicePixelRatio||1,2);
  board.width=Math.round(visible.width*dpr);
  board.height=Math.round(visible.height*dpr);
  const scale=Math.min(board.width/width,board.height/height);
  ctx.setTransform(scale,0,0,scale,(board.width-maze.cols*scale)/2,(board.height-maze.rows*scale)/2);
  paintCase();
  background=document.createElement('canvas');
  background.width=board.width;background.height=board.height;
  background.getContext('2d').drawImage(board,0,0);
  draw();
}
function draw(progress=ball.won?1:0) {
  if (!background) return;
  ctx.save();ctx.resetTransform();ctx.drawImage(background,0,0);ctx.restore();
  if (progress>=1) return;
  const {x,y}=ball;
  const r=BALL_RADIUS*(1-progress*.62);
  ctx.save();
  ctx.globalAlpha=1-progress;
  disk(x+.047,y+.07,r+.006,'#33364648');
  const steel=ctx.createRadialGradient(x-r*.33,y-r*.41,r*.06,x,y,r);
  steel.addColorStop(0,'#ffffff');
  steel.addColorStop(.21,'#e4e7ed');
  steel.addColorStop(.47,'#8b93a4');
  steel.addColorStop(.75,'#3c424e');
  steel.addColorStop(.89,'#a1a5af');
  steel.addColorStop(1,'#454a58');
  disk(x,y,r,steel);
  ctx.restore();
}
function launch(index) {
  level=index;
  maze=makeMaze(boards[level]);
  ball=newGame(maze);
  previous=fallStart=undefined;
  get('level').value=String(level);
  get('next').hidden=true;
  resize();
  speakForMode();
  schedule();
}
function speakForMode() {
  say(mode==='tilt'?'轻轻倾斜手机，让滚珠进洞。':'按住迷宫面板，往想让钢珠滚动的方向拖。');
}
function activeInput() {
  if (keys.size) {
    let x=0,y=0;
    for(const key of keys) {
      const [dx,dy]=directions[key];
      x+=dx;y+=dy;
    }
    const length=Math.max(1,Math.hypot(x,y));
    return {x:x/length,y:y/length};
  }
  if (pointer) return pointer.gravity;
  return mode==='tilt'?tilt:center;
}
function schedule() {
  if (!frame && !document.hidden) frame=requestAnimationFrame(tick);
}
function tick(now) {
  frame=undefined;
  const before=previous??now;
  previous=now;
  const input=activeInput();
  if (!ball.won) advance(ball,maze,input,(now-before)/1000);
  if (ball.won) {
    fallStart??=now;
    const fraction=Math.min(1,(now-fallStart)/240);
    draw(fraction);
    if (fraction<1) schedule();
    else {
      get('next').hidden=level===boards.length-1;
      say(level===boards.length-1?'全部迷宫已通过。':'钢珠进洞了！');
    }
  } else {
    draw();
    if (input.x||input.y||Math.hypot(ball.vx,ball.vy)>.003) schedule();
    else { previous=undefined;ball.vx=ball.vy=0; }
  }
}
function modeTo(next) {
  mode=next;
  get('touch').setAttribute('aria-pressed',String(next==='touch'));
  get('tilt').setAttribute('aria-pressed',String(next==='tilt'));
  get('calibrate').hidden=next!=='tilt';
  if (!ball.won) speakForMode();
}
function orientation(event) {
  if (!Number.isFinite(event.beta)||!Number.isFinite(event.gamma)) return;
  sample={beta:event.beta,gamma:event.gamma};
  neutral??=sample;
  if (waiting) { clearTimeout(waiting);waiting=undefined;modeTo('tilt'); }
  if(mode==='tilt') {
    tilt=tiltGravity(sample.beta,sample.gamma,neutral,screen.orientation?.angle??window.orientation??0);
    if (!ball.won) schedule();
  }
}
get('touch').onclick=()=>{
  permissionAttempt++;
  clearTimeout(waiting);waiting=undefined;
  window.removeEventListener('deviceorientation',orientation);
  tilt=center;neutral=sample=undefined;
  modeTo('touch');
};
get('tilt').onclick=async()=>{
  if (mode==='tilt'||waiting) return;
  const attempt=++permissionAttempt;
  try {
    const api=window.DeviceOrientationEvent;
    if(!api) throw Error('此设备没有倾斜控制。可以继续触屏。');
    if(typeof api.requestPermission==='function'&&await api.requestPermission()!=='granted') {
      throw Error('倾斜权限未开启。可以继续触屏。');
    }
    if(attempt!==permissionAttempt)return;
    neutral=undefined;
    window.addEventListener('deviceorientation',orientation);
    say('把手机拿在舒服的角度，正在识别倾斜感应…');
    waiting=setTimeout(()=>{
      window.removeEventListener('deviceorientation',orientation);
      waiting=undefined;
      say('没有收到倾斜数据。可以继续触屏。');
    },2000);
  } catch(error) {
    if (attempt===permissionAttempt) say(error.message||'无法开启倾斜控制。可以继续触屏。');
  }
};
get('calibrate').onclick=()=>{
  if (!sample) return;
  neutral=sample;tilt=center;
  say('已校准。轻轻倾斜手机，让滚珠进洞。');
};
get('level').onchange=event=>launch(Number(event.target.value));
get('restart').onclick=()=>launch(level);
get('next').onclick=()=>launch(level+1);
get('back').onclick=()=>{
  if(parent===window) location.href='./lab.html';
  else parent.postMessage({type:'be-maze-close'},location.origin);
};
board.onpointerdown=event=>{
  if(pointer||!event.isPrimary||event.button!==0)return;
  board.setPointerCapture(event.pointerId);
  pointer={id:event.pointerId,x:event.clientX,y:event.clientY,gravity:center};
};
board.onpointermove=event=>{
  if(pointer?.id!==event.pointerId)return;
  const x=event.clientX-pointer.x,y=event.clientY-pointer.y;
  const scale=Math.max(34,Math.hypot(x,y));
  pointer.gravity={x:x/scale,y:y/scale};
  schedule();
};
board.onpointerup=board.onpointercancel=board.onlostpointercapture=event=>{
  if(pointer?.id===event.pointerId)pointer=undefined;
};
window.addEventListener('keydown',event=>{
  if(!Object.hasOwn(directions,event.key)||event.target instanceof HTMLSelectElement)return;
  event.preventDefault();keys.add(event.key);schedule();
});
window.addEventListener('keyup',event=>keys.delete(event.key));
window.addEventListener('blur',()=>{keys.clear();pointer=undefined;});
screen.orientation?.addEventListener('change',()=>{neutral=sample;tilt=center;});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(frame);frame=previous=undefined;keys.clear();pointer=undefined;}
  else schedule();
});
window.addEventListener('pagehide',()=>{
  cancelAnimationFrame(frame);
  clearTimeout(waiting);
  window.removeEventListener('deviceorientation',orientation);
});
new ResizeObserver(resize).observe(board);
launch(0);
