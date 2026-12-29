import {BALL_RADIUS,boards,makeMaze,newGame,advance,tiltGravity,motionGravity,filterTilt} from './tilt-maze-physics.mjs?v=07';
import {createMotionSource} from './tilt-maze-motion.mjs?v=04';

const get = id => document.getElementById(id);
const board = get('board');
const ctx = board.getContext('2d');
const center = {x:0,y:0};
const orientation = matchMedia('(orientation: portrait)');
const inset = .19;
const keys = new Set();
const directions = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
let round,reported=false;
let level = 0, maze, ball, frame, previous, fallStart;
let mode = 'touch', pointer, tilt = center, sample, neutral, waiting=false;
let background;
let theme='metal',collected=new Set();const letterDialog=get('letterDialog');const palette={metal:['#e5e7e9','#cfd0d6','#a7a9b3','#c8c9cf','#d8dcdf','#c3c5ce','#fcfcfc','#e8e8ec','#b7bdc3','#747785'],paper:['#f4f0e9','#ded9d0','#bab2a5','#eeeae2','#f5f2eb','#e1dbd0','#faf8f4','#ebe6dd','#c5bcad','#9b9181'],wood:['#d3b69a','#ab886c','#86674e','#b99576','#cfad8d','#a8886c','#ead3b9','#c9a98c','#a48061','#785b46']};
try{const v=localStorage.getItem('be-maze-theme-v1');if(palette[v])theme=v}catch{}get('theme').value=theme;document.documentElement.dataset.theme=theme;
get('theme').onchange=()=>{theme=get('theme').value;document.documentElement.dataset.theme=theme;try{localStorage.setItem('be-maze-theme-v1',theme)}catch{}resize()};
const builtinLetters=['这里藏着一张空白信纸。你可以把它留给下一次想写的话。','你走到了地图上一个不必经过的角落。','这是一枚留在岔路上的小小书签。'];
function updateLetters(){get('letters').textContent='信件 '+collected.size+'/'+maze.letters.length}
function showLetters(id){pointer=undefined;keys.clear();ball.vx=ball.vy=0;get('letterList').replaceChildren();get('letterTitle').textContent='拾取的信件';get('letterBody').textContent=id?builtinLetters[id-1]:'选择一封已经拾取的信件。';for(const n of [...collected].sort()){const b=document.createElement('button');b.type='button';b.textContent='信件 '+n;b.onclick=()=>{get('letterBody').textContent=builtinLetters[n-1]};get('letterList').append(b)}if(!collected.size)get('letterBody').textContent='还没有拾取信件。';if(!letterDialog.open)letterDialog.showModal()}
get('letters').onclick=()=>showLetters();get('letterClose').onclick=()=>letterDialog.close();letterDialog.addEventListener('close',()=>{previous=undefined;pointer=undefined;keys.clear();tilt=center;schedule()});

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
  gradient.addColorStop(0,palette[theme][0]);
  gradient.addColorStop(.4,palette[theme][1]);
  gradient.addColorStop(1,palette[theme][2]);
  ctx.fillStyle=gradient;
  ctx.fillRect(-inset,-inset,cols+2*inset,rows+2*inset);

  pill(.015,.015,cols-.03,rows-.03,.13);
  const bed=ctx.createLinearGradient(0,0,cols,rows);
  bed.addColorStop(0,palette[theme][3]);
  bed.addColorStop(.53,palette[theme][4]);
  bed.addColorStop(1,palette[theme][5]);
  ctx.fillStyle=bed;
  ctx.fill();

  for (const {left,top,right,bottom,vertical} of maze.walls) {
    const w=right-left,h=bottom-top;
    ctx.fillStyle='#41455231';
    pill(left+.035,top+.055,w+.035,h+.055,.040);ctx.fill();
    const edge=vertical?ctx.createLinearGradient(left,top,right,top):ctx.createLinearGradient(left,top,left,bottom);
    edge.addColorStop(0,palette[theme][6]);
    edge.addColorStop(.28,palette[theme][7]);
    edge.addColorStop(.72,palette[theme][8]);
    edge.addColorStop(1,palette[theme][9]);
    pill(left,top,w,h,.043);ctx.fillStyle=edge;ctx.fill();
  }

  function paintHole({x,y},rim,inner) {
    disk(x,y+.038,.281,'#f6f6f8');
    disk(x,y,.275,rim);
    const hole=ctx.createRadialGradient(x-.065,y-.085,.01,x,y,.243);
    hole.addColorStop(0,'#080a0f');
    hole.addColorStop(.73,'#161920');
    hole.addColorStop(1,inner);
    disk(x,y,.235,hole);
  }
  paintHole(maze.goal,'#445b8b','#394663');
  for(const pit of maze.holes){
    paintHole(pit,'#ab6648','#623d2d');
    ctx.beginPath();ctx.arc(pit.x,pit.y,.344,0,Math.PI*2);
    ctx.strokeStyle='#8b4934';ctx.lineWidth=.049;ctx.setLineDash([.11,.085]);ctx.stroke();
    ctx.setLineDash([]);
  }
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
  const cssWidth=board.clientWidth,cssHeight=board.clientHeight;
  if (!cssWidth || !cssHeight) return;
  const dpr=Math.min(devicePixelRatio||1,2);
  board.width=Math.round(cssWidth*dpr);
  board.height=Math.round(cssHeight*dpr);
  const scale=Math.min(board.width/width,board.height/height);
  ctx.setTransform(scale,0,0,scale,(board.width-maze.cols*scale)/2,(board.height-maze.rows*scale)/2);
  paintCase();
  background=document.createElement('canvas');
  background.width=board.width;background.height=board.height;
  background.getContext('2d').drawImage(board,0,0);
  draw();
}
function draw(progress=ball.won||ball.fell?1:0) {
  if (!background) return;
  ctx.save();ctx.resetTransform();ctx.drawImage(background,0,0);ctx.restore();
  for(const p of maze.letters){if(collected.has(p.id))continue;ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle='#fffaf2';ctx.strokeStyle='#71685c';ctx.lineWidth=.035;ctx.beginPath();ctx.roundRect(-.27,-.18,.54,.36,.035);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-.25,-.16);ctx.lineTo(0,.035);ctx.lineTo(.25,-.16);ctx.stroke();ctx.restore()}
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
function launch(index,keep=false) {
  if(!keep)collected=new Set();level=index;
  maze=makeMaze(boards[level]);
  round=crypto.randomUUID?.()??String(Date.now())+Math.random();reported=false;ball=newGame(maze);updateLetters();
  previous=fallStart=undefined;
  get('level').value=String(level);
  get('next').hidden=true;
  get('rule').textContent=maze.holes.length?'蓝色实线圈是终点，棕色虚线圈是陷阱。':'滚进蓝圈就过关。';
  resize();
  speakForMode();
  schedule();
}
function speakForMode() {
  say(mode==='tilt'?'往后倾向上滚，往前倾向下滚。':'按住迷宫面板，往想让钢珠滚动的方向拖。');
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
  if (!frame && !document.hidden&&!letterDialog.open) frame=requestAnimationFrame(tick);
}
function tick(now) {
  frame=undefined;
  const before=previous??now;
  previous=now;
  const input=activeInput();
  if(letterDialog.open){previous=undefined;return}
  if (!ball.won&&!ball.fell) advance(ball,maze,input,(now-before)/1000);
  if(!ball.won&&!ball.fell){const found=maze.letters.find(p=>!collected.has(p.id)&&Math.hypot(ball.x-p.x,ball.y-p.y)<.34);if(found){collected.add(found.id);updateLetters();draw();showLetters(found.id);return}}
  if (ball.won||ball.fell) {
    fallStart??=now;
    const fraction=Math.min(1,(now-fallStart)/240);
    draw(fraction);
    if (fraction<1) schedule();
    else if (ball.fell) {
      pointer=undefined;
      keys.clear();
      launch(level,true);
      say('掉进陷阱，已回到起点。');
    } else {
      if(!reported&&parent!==window){reported=true;parent.postMessage({type:'be-maze-win',round},location.origin)}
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
  get('tilt-meter').hidden=next!=='tilt';
  if (!ball.won) speakForMode();
}
function showTilt(){
  get('tilt-dot').style.transform='translate('+tilt.x*8+'px,'+tilt.y*8+'px)';
}
function status(message,pending=false) {
  waiting=pending;
  get('tilt').disabled=waiting;
  if(!pending)modeTo('touch');
  say(message);
}
function receiveSample(input) {
  const next={...input,angle:(input.angle+360)%360};
  const changed = !sample || sample.kind!==next.kind || sample.angle!==next.angle;
  sample=next;
  if(changed||!neutral)neutral=sample;
  waiting=false;
  get('tilt').disabled=false;
  if(mode!=='tilt')modeTo('tilt');
  const projected=next.kind==='orientation'
    ? tiltGravity(next.beta,next.gamma,neutral,next.angle)
    : motionGravity(next.x,next.y,neutral,next.angle,next.z);
  tilt=filterTilt(changed?center:tilt,projected);
  showTilt();
  if(!ball.won)schedule();
}
const embedded=parent!==window;
const localSensor=embedded?null:createMotionSource(window,receiveSample,status);
function post(type) { parent.postMessage({type},location.origin); }
if(embedded)window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==parent)return;
  const data=event.data;
  if(data?.type==='be-maze-motion'&&(waiting||mode==='tilt'))receiveSample(data.sample);
  else if(data?.type==='be-maze-motion-status'&&(waiting||mode==='tilt'))status(data.message,data.pending);
});
get('touch').onclick=()=>{
  if(embedded)post('be-maze-motion-stop');
  else localSensor.stop();
  waiting=false;
  get('tilt').disabled=false;
  tilt=center;neutral=sample=undefined;
  modeTo('touch');
};
get('tilt').onclick=()=>{
  if(mode==='tilt'||waiting)return;
  status('正在开启倾斜控制…',true);
  if(embedded)post('be-maze-motion-start');
  else localSensor.start();
};
get('calibrate').onclick=()=>{
  if (!sample) return;
  neutral=sample;tilt=center;showTilt();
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
  const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y;
  const x=dx,y=dy;
  const scale=Math.max(34,Math.hypot(x,y));
  pointer.gravity={x:x/scale,y:y/scale};
  schedule();
};
board.onpointerup=board.onpointercancel=board.onlostpointercapture=event=>{
  if(pointer?.id===event.pointerId)pointer=undefined;
};
window.addEventListener('keydown',event=>{
  if(letterDialog.open||!Object.hasOwn(directions,event.key)||event.target instanceof HTMLSelectElement)return;
  event.preventDefault();keys.add(event.key);schedule();
});
window.addEventListener('keyup',event=>keys.delete(event.key));
window.addEventListener('blur',()=>{keys.clear();pointer=undefined;});
orientation.addEventListener('change',()=>{pointer=undefined;tilt=center;neutral=sample=undefined;showTilt();resize();});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(frame);frame=previous=undefined;keys.clear();pointer=undefined;}
  else schedule();
});
window.addEventListener('pagehide',()=>{
  cancelAnimationFrame(frame);
  localSensor?.stop();
});
new ResizeObserver(resize).observe(board);
launch(0);
