export const BALL_RADIUS = .185;
const WALL = .105;
const FRICTION = 2.25;
const STEP = 1 / 120;
const MAX_SPEED = 5.2;

export const boards = [
  {name:'曲径',cols:8,rows:10,seed:2288},
  {name:'岔路',cols:9,rows:11,seed:637},
  {name:'回环',cols:10,rows:12,seed:162},
];

export function makeMaze({cols,rows,seed}) {
  const passages = Array.from({length:cols*rows}, () => new Set());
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
    passages[index].add(chosen);
    passages[chosen].add(index);
    seen.add(chosen);
    trail.push(chosen);
  }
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
  return {cols,rows,passages,walls,start:{x:.5,y:.5},goal:{x:cols-.5,y:rows-.5}};
}

const clamp = (x,min,max) => Math.min(max,Math.max(min,x));
function collide(ball,wall) {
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
function rotateGravity(x,y,screenAngle) {
  const angle=screenAngle*Math.PI/180;
  return {
    x:clamp((x*Math.cos(angle)+y*Math.sin(angle))*2.3,-1,1),
    y:clamp((y*Math.cos(angle)-x*Math.sin(angle))*2.3,-1,1),
  };
}
export function tiltGravity(beta,gamma,neutral,screenAngle=0) {
  return rotateGravity(
    Math.sin((gamma-neutral.gamma)*Math.PI/180),
    Math.sin((beta-neutral.beta)*Math.PI/180),
    screenAngle,
  );
}
export function motionGravity(x,y,neutral,screenAngle=0) {
  return rotateGravity((neutral.x-x)/9.81,(y-neutral.y)/9.81,screenAngle);
}
