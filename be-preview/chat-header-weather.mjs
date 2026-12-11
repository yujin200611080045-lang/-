const textureWidth = 448;
const textureHeight = 144;
const cloudDefinitions = [
  {seed: 17, scale: 1, density: .44, phase: .6},
  {seed: 103, scale: 1.2, density: .45, phase: 2.1},
];
let textures;

function smooth(start, end, value) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function noise(seed) {
  // Integer lattice values keep the texture repeatable without a large bitmap asset.
  const lattice = (x, y) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const top = lattice(ix, iy) * (1 - u) + lattice(ix + 1, iy) * u;
    const bottom = lattice(ix, iy + 1) * (1 - u) + lattice(ix + 1, iy + 1) * u;
    return top * (1 - v) + bottom * v;
  };
}

function makeCloudTexture({seed, scale, density, phase}) {
  const canvas = document.createElement('canvas');
  canvas.width = textureWidth;
  canvas.height = textureHeight;
  const context = canvas.getContext('2d');
  if (!context) return {canvas, alpha: new Uint8Array(textureWidth * textureHeight)};
  const fog = context.createImageData(textureWidth, textureHeight);
  const alpha = new Uint8Array(textureWidth * textureHeight);
  const sample = noise(seed);
  for (let row = 0; row < textureHeight; row++) {
    const v = row / (textureHeight - 1);
    for (let col = 0; col < textureWidth; col++) {
      const u = col / (textureWidth - 1);
      const x = u * 6.8 * scale + 3.4, y = v * 3.1 * scale + 2;
      const broad = sample(x, y);
      const folding = sample(x * 2.07 + 5, y * 2.07 + 8);
      const detail = sample(x * 4.13 + 8, y * 4.13);
      const wisps = sample(x * 8.21, y * 8.21 + 7);
      const field = broad * .56 + folding * .27 + detail * .12 + wisps * .05;
      const underside = .78 + Math.sin(u * 11 + phase) * .065 + (broad - .5) * .22;
      const envelope = smooth(-.04, .11, v) * (1 - smooth(underside - .36, underside, v));
      const volume = smooth(.31, .73, field);
      const shade = Math.round(238 + 17 * smooth(.3, .78, field + (.26 - v) * .23));
      const index = row * textureWidth + col, pixel = index * 4;
      alpha[index] = Math.round(255 * envelope * volume * density);
      fog.data[pixel] = shade;
      fog.data[pixel + 1] = shade + (shade < 255 ? 1 : 0);
      fog.data[pixel + 2] = Math.min(255, shade + 2);
      fog.data[pixel + 3] = alpha[index];
    }
  }
  context.putImageData(fog, 0, 0);
  return {canvas, alpha};
}

function cloudCoverage(texture, x, y) {
  if (x < 0 || x > 1 || y < 0 || y > 1) return 0;
  const col = Math.round(x * (textureWidth - 1)), row = Math.round(y * (textureHeight - 1));
  return texture.alpha[row * textureWidth + col] / 255;
}

export function attachChatHeaderWeather(page) {
  textures ??= cloudDefinitions.map(makeCloudTexture);
  const header = page.querySelector('.chathead');
  const layer = document.createElement('div');
  layer.className = 'chatHeaderWeather';
  layer.setAttribute('aria-hidden', 'true');
  for (const texture of textures) {
    const canvas = document.createElement('canvas');
    canvas.className = 'chatHeaderCloud';
    canvas.width = textureWidth;
    canvas.height = textureHeight;
    canvas.getContext('2d')?.drawImage(texture.canvas, 0, 0);
    layer.append(canvas);
  }
  const drizzle = document.createElement('canvas');
  drizzle.className = 'chatHeaderDrizzle';
  layer.append(drizzle);
  page.prepend(layer);

  const context = drizzle.getContext('2d');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, timer = 0, last = 0, disposed = false;
  let width = 0, height = 0, cloudHeight = 0, bounds, drops = [];
  const random = (low, high) => low + Math.random() * (high - low);

  function makeDrop(delay) {
    const length = random(5, 15);
    return {
      x: random(-9, width), y: cloudHeight * random(.49, .78),
      fall: random(46, 91), drift: random(4, 10), length,
      opacity: random(.16, .38), age: -delay, duration: random(.72, 1.34),
    };
  }

  function resize() {
    bounds = layer.getBoundingClientRect();
    const nextWidth = Math.ceil(bounds.width);
    if (!nextWidth) return;
    const nextCloudHeight = Math.max(100, Math.ceil(header.getBoundingClientRect().bottom - bounds.top + 14));
    if (width === nextWidth && cloudHeight === nextCloudHeight) return;
    width = nextWidth;
    cloudHeight = nextCloudHeight;
    height = cloudHeight + 74;
    layer.style.setProperty('--be-chat-cloud-height', cloudHeight + 'px');
    layer.style.height = height + 'px';
    const scale = Math.min(window.devicePixelRatio || 1, 1);
    drizzle.width = Math.ceil(width * scale);
    drizzle.height = Math.ceil(height * scale);
    context?.setTransform(scale, 0, 0, scale, 0, 0);
    drops = Array.from({length: Math.min(29, Math.max(11, Math.round(width / 17)))}, () => makeDrop(random(0, 1.5)));
  }

  function paused() {
    return disposed || document.hidden || motion.matches || !context;
  }
  function cancelFrame() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    timer = frame = last = 0;
  }
  function queue() {
    timer = setTimeout(() => {
      timer = 0;
      frame = requestAnimationFrame(draw);
    }, page.querySelector('#message')===document.activeElement?100:65);
  }
  function draw(now) {
    frame = 0;
    if (paused() || !page.isConnected) return;
    const elapsed = last ? Math.min(.12, (now - last) / 1000) : .05;
    last = now;
    context.clearRect(0, 0, width, height);
    context.lineCap = 'round';
    for (let i = 0; i < drops.length; i++) {
      const drop = drops[i];
      drop.age += elapsed;
      if (drop.age >= drop.duration) {
        drops[i] = makeDrop(random(.04, .78));
        continue;
      }
      if (drop.age < 0) continue;
      const fade = smooth(0, .14, drop.age) * (1 - smooth(.34, 1, drop.age / drop.duration));
      const x = drop.x + drop.age * drop.drift, y = drop.y + drop.age * drop.fall;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - drop.length * drop.drift / drop.fall, y - drop.length);
      context.lineWidth = 1.12;
      context.strokeStyle = 'rgba(92,105,120,' + (drop.opacity * fade * .22) + ')';
      context.stroke();
      context.lineWidth = .72;
      context.strokeStyle = 'rgba(241,249,255,' + (drop.opacity * fade) + ')';
      context.stroke();
    }
    queue();
  }
  function syncMotion() {
    layer.toggleAttribute('data-paused', paused());
    if (paused()) {
      cancelFrame();
      context?.clearRect(0, 0, width, height);
    } else if (!frame && !timer) {
      frame = requestAnimationFrame(draw);
    }
  }

  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(page);
  observer.observe(header);
  document.addEventListener('visibilitychange', syncMotion);
  motion.addEventListener('change', syncMotion);
  syncMotion();

  return {
    alphaAt(x, y) {
      if (!width || !bounds) return 0;
      const v = (y - bounds.top + 11) / (cloudHeight + 20);
      const u = (x - bounds.left + width * .10) / (width * 1.20);
      // Approximate the drifting layers over a few nearby points to keep ink stable.
      const opacity = textures.map(texture => (
        cloudCoverage(texture, u - .028, v) + cloudCoverage(texture, u, v) + cloudCoverage(texture, u + .028, v)
      ) / 3);
      return 1 - (1 - opacity[0] * .87) * (1 - opacity[1] * .86);
    },
    dispose() {
      disposed = true;
      cancelFrame();
      observer.disconnect();
      document.removeEventListener('visibilitychange', syncMotion);
      motion.removeEventListener('change', syncMotion);
      layer.remove();
    },
  };
}
