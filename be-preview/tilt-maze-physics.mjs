export const BALL_RADIUS = .185;
const WALL = .105;
const FRICTION = 2.25;
const STEP = 1 / 120;
const MAX_SPEED = 5.2;

export const boards = [
  {name:'曲径',cols:11,rows:13,seed:3568,sight:3,goalCell:105,loops:[[120,131],[20,21],[23,24]]},
  {name:'岔路',cols:12,rows:15,seed:2860,sight:3,goalCell:79,loops:[[22,34],[4,16]]},
  {name:'回环',cols:14,rows:17,seed:2655,sight:2,goalCell:214,loops:[[203,204],[182,183],[3,4],[103,104]]},
];

export function makeMaze({cols,rows,seed,goalCell=cols*rows-1,loops=[]}) {
  let passages = Array.from({length:cols*rows}, () => new Set());
  function open(a,b) {
    passages[a].add(b);
    passages[b].add(a);
  }
  const seen = new Set([0]);
  const trail = [0];
  const next = () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  while (trail.length) {
    const index = trail.at(-1);
    const x = index % cols, y = Math.floor(index / cols);
    const candidates = [x>0?index-1:-1, x+1<cols?index+1:-1, y>0?index-cols:-1, y+1<rows?index+cols:-1]
      .filter(n => n >= 0 && !seen.has(n));
    if (!candidates.length) { trail.pop(); continue; }
    const chosen = candidates[Math.floor(next()*candidates.length)];
    open(index,chosen);
    seen.add(chosen);
    trail.push(chosen);
  }
  // The first two-by-two space lets the player feel both axes before entering a corridor.
  open(0,1);
  open(0,cols);
  open(1,cols+1);
  open(cols,cols+1);
  for(const [a,b] of loops)open(a,b);
  // Transpose the board into a wide playfield, keeping every junction and loop.
  const across=cell=>cell%cols*rows+Math.floor(cell/cols);
  const turned=Array.from({length:cols*rows},()=>new Set());
  for(let i=0;i<passages.length;i++){
    for(const cell of passages[i])turned[across(i)].add(across(cell));
  }
  goalCell=across(goalCell);
  passages=turned;
  [cols,rows]=[rows,cols];
  const walls = [];
  function addWall(x,y,vertical) {
    const w = WALL / 2;
    walls.push({left:x-w,top:y-w,right:x+(vertical?w:1+w),bottom:y+(vertical?1+w:w),vertical});
  }
  for (let y=0;y<rows;y++) for (let x=0;x<cols;x++) {
    const cell = y*cols+x;
    if (y === 0 || !passages[cell].has(cell-cols)) addWall(x,y,false);
    if (x === 0 || !passages[cell].has(cell-1)) addWall(x,y,true);
    if (y === rows-1) addWall(x,y+1,false);
    if (x === cols-1) addWall(x+1,y,true);
  }
  return {
    cols,rows,passages,walls,start:{x:1,y:1},
    goal:{x:goalCell%cols+.5,y:Math.floor(goalCell/cols)+.5},
  };
}

export function nearbyCells({cols,rows,passages},x,y,range) {
  const row=clamp(Math.floor(y),0,rows-1),col=clamp(Math.floor(x),0,cols-1);
  const queue=[row*cols+col],seen=new Set(queue);
  let frontier=0;
  for(let distance=0;distance<range&&frontier<queue.length;distance++){
    const end=queue.length;
    for(;frontier<end;frontier++){
      for(const cell of passages[queue[frontier]]){
        if(seen.has(cell))continue;
        seen.add(cell);queue.push(cell);
      }
    }
  }
  return queue;
}

const clamp = (x,min,max) => Math.min(max,Math.max(min,x));
function collide(ball,wall) {
  if(ball.x<wall.left-BALL_RADIUS||ball.x>wall.right+BALL_RADIUS||
     ball.y<wall.top-BALL_RADIUS||ball.y>wall.bottom+BALL_RADIUS)return;
  const x = clamp(ball.x,wall.left,wall.right);
  const y = clamp(ball.y,wall.top,wall.bottom);
  let nx = ball.x-x, ny = ball.y-y;
  const distance = Math.hypot(nx,ny);
  if (distance >= BALL_RADIUS || distance === 0) return;
  nx /= distance;
  ny /= distance;
  const push = BALL_RADIUS-distance;
  ball.x += nx*push;
  ball.y += ny*push;
  const approach = ball.vx*nx+ball.vy*ny;
  if (approach < 0) {
    const impulse = approach*(Math.abs(approach)>.45?1.16:1);
    ball.vx -= impulse*nx;
    ball.vy -= impulse*ny;
  }
}
export function newGame(maze) {
  return {...maze.start,vx:0,vy:0,bank:0,won:false};
}
export function advance(ball,maze,gravity,dt) {
  ball.bank += clamp(dt,0,.05);
  while (ball.bank >= STEP && !ball.won) {
    ball.bank -= STEP;
    const drag = Math.exp(-FRICTION*STEP);
    ball.vx = (ball.vx+gravity.x*15*STEP)*drag;
    ball.vy = (ball.vy+gravity.y*15*STEP)*drag;
    const speed = Math.hypot(ball.vx,ball.vy);
    if (speed > MAX_SPEED) {
      ball.vx *= MAX_SPEED/speed;
      ball.vy *= MAX_SPEED/speed;
    }
    ball.x += ball.vx*STEP;
    ball.y += ball.vy*STEP;
    for (const wall of maze.walls) collide(ball,wall);
    if (Math.hypot(ball.x-maze.goal.x,ball.y-maze.goal.y)<.205) {
      ball.x=maze.goal.x;
      ball.y=maze.goal.y;
      ball.vx=ball.vy=0;
      ball.won=true;
    }
  }
}
const RAD = Math.PI/180;
function screenVector(x,y,angle) {
  const cos=Math.cos(angle*RAD),sin=Math.sin(angle*RAD);
  return {x:x*cos+y*sin,y:y*cos-x*sin};
}
function screenSlopes({x,y,z},angle) {
  const projected=screenVector(x,y,angle);
  return {
    roll:Math.atan2(projected.x,Math.hypot(projected.y,z)),
    pitch:Math.atan2(projected.y,z),
  };
}
function relativeTilt(sample,neutral,screenAngle) {
  const a=screenSlopes(sample,screenAngle),b=screenSlopes(neutral,screenAngle);
  return {
    x:clamp(Math.sin(a.roll-b.roll)*2.3,-1,1),
    y:clamp(Math.sin(a.pitch-b.pitch)*4.6,-1,1),
  };
}
function orientationVector(beta,gamma) {
  const pitch=beta*RAD,roll=gamma*RAD,cos=Math.cos(pitch);
  return {x:cos*Math.sin(roll),y:Math.sin(pitch),z:cos*Math.cos(roll)};
}
export function tiltGravity(beta,gamma,neutral,screenAngle=0) {
  return relativeTilt(
    orientationVector(beta,gamma),
    orientationVector(neutral.beta,neutral.gamma),
    screenAngle,
  );
}
export function motionGravity(x,y,neutral,screenAngle=0,z) {
  if(Number.isFinite(z)&&Number.isFinite(neutral.z)){
    return relativeTilt({x:-x,y,z},{x:-neutral.x,y:neutral.y,z:neutral.z},screenAngle);
  }
  const projected=screenVector((neutral.x-x)/9.81,(y-neutral.y)/9.81,screenAngle);
  return {x:clamp(projected.x*2.3,-1,1),y:clamp(projected.y*4.6,-1,1)};
}

export function filterTilt(prior,next) {
  function axis(previous,value,deadZone,mix) {
    const filtered=previous*(1-mix)+(Math.abs(value)<deadZone?0:value)*mix;
    return Math.abs(filtered)<.018?0:filtered;
  }
  return {
    x:axis(prior.x,next.x,.055,.45),
    y:axis(prior.y,next.y,.024,.72),
  };
}
