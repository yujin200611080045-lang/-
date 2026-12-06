const wallpaperCache = new Map();
const darkInk = [13, 15, 18];
const lightInk = [255, 255, 255];
const ambient = [0, 0, 0];
const samplesAcross = [.14, .32, .5, .68, .86];
const samplesDown = [.2, .5, .8];
const linear = Array.from({length: 256}, (_, value) => {
  const channel = value / 255;
  return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
});

export const defaultChatBubble = Object.freeze({color: '#ffffff', opacity: .22, adaptive: true});

export function chatBubbleAppearance(value) {
  return {
    color: /^#[\da-f]{6}$/i.test(value?.color) ? value.color : defaultChatBubble.color,
    opacity: Number.isFinite(value?.opacity) ? Math.min(1, Math.max(0, value.opacity)) : defaultChatBubble.opacity,
    adaptive: value?.adaptive !== false,
  };
}

function loadWallpaper(source) {
  if (wallpaperCache.has(source)) return wallpaperCache.get(source);
  const raster = new Promise(resolve => {
    const image = new Image();
    image.onload = () => {
      try {
        // Cache a small color map once. Scrolling never reads canvas pixels.
        const scale = 144 / Math.max(image.naturalWidth, image.naturalHeight);
        const canvas = document.createElement('canvas');
        const width = canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        const height = canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d', {willReadFrequently: true});
        context.drawImage(image, 0, 0, width, height);
        resolve({width, height, ratio: image.naturalWidth / image.naturalHeight, pixels: context.getImageData(0, 0, width, height).data});
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = source;
  });
  wallpaperCache.set(source, raster);
  if (wallpaperCache.size > 3) wallpaperCache.delete(wallpaperCache.keys().next().value);
  return raster;
}

function wallpaperSampler(raster, frame) {
  if (!raster || !frame.width || !frame.height) return () => ambient;
  // Match the centered background-size: cover on the document canvas.
  const width = Math.max(frame.width, frame.height * raster.ratio);
  const height = width / raster.ratio;
  const left = frame.left + (frame.width - width) / 2;
  const top = frame.top + (frame.height - height) / 2;
  return (x, y) => {
    const col = Math.min(raster.width - 1, Math.max(0, Math.floor((x - left) / width * raster.width)));
    const row = Math.min(raster.height - 1, Math.max(0, Math.floor((y - top) / height * raster.height)));
    const offset = (row * raster.width + col) * 4;
    return [
      raster.pixels[offset], raster.pixels[offset + 1], raster.pixels[offset + 2],
    ].map(value => value * raster.pixels[offset + 3] / 255);
  };
}

function mix(background, foreground, alpha) {
  return background.map((value, channel) => value + (foreground[channel] - value) * alpha);
}

function luminance([red, green, blue]) {
  return .2126 * linear[Math.round(red)] + .7152 * linear[Math.round(green)] + .0722 * linear[Math.round(blue)];
}

function ratio(ink, background) {
  const a = luminance(ink), b = luminance(background);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}

function chooseInk(colors, previous, allowVeil) {
  const options = [
    {name: 'dark', fill: darkInk, veil: lightInk},
    {name: 'light', fill: lightInk, veil: darkInk},
  ].map(ink => {
    // One stray sample should not drive the entire label on patterned wallpaper.
    const scores = alpha => colors.map(color => ratio(ink.fill, mix(color, ink.veil, alpha))).sort((a, b) => a - b);
    const initial = scores(0);
    const percentile = Math.floor(initial.length * .14);
    let opacity = 0;
    if (allowVeil && initial[percentile] < 4.5) {
      let low = 0, high = .36;
      for (let i = 0; i < 5; i++) {
        const middle = (low + high) / 2;
        if (scores(middle)[percentile] < 4.5) low = middle;
        else high = middle;
      }
      opacity = high;
    }
    const score = scores(opacity)[percentile];
    return {name: ink.name, opacity, score, merit: Math.min(score, 7) - opacity * 7,
      softEdge: initial[0] < 4.5};
  }).sort((a, b) => b.merit - a.merit);
  const [best, alternate] = options;
  // Keep an already legible color until there is a meaningful advantage.
  return alternate.name === previous && best.merit - alternate.merit < .65 &&
    (alternate.score >= 4.5 || best.score < 4.5) ? alternate : best;
}

// A clean light/dark boundary can run straight through a single-line title or timestamp.
function splitInk(rect, sample) {
  const point = (fraction, row) => luminance(sample(rect.left + rect.width * fraction, rect.top + rect.height * row));
  const columns = Array.from({length: 9}, (_, index) => {
    const values = samplesDown.map(row => point(index / 8, row));
    return values.every(value => value >= .32) ? 'dark' : values.every(value => value <= .10) ? 'light' : '';
  });
  const first = columns[0], last = columns[8];
  if (!first || !last || first === last) return null;
  const left = columns.lastIndexOf(first), right = columns.indexOf(last);
  if (left < 1 || right > 7 || left >= right || right - left > 2 || columns.filter(value => !value).length > 1) return null;
  let low = left / 8, high = right / 8;
  for (let i = 0; i < 5; i++) {
    const middle = (low + high) / 2;
    if ((point(middle, .5) >= .18 ? 'dark' : 'light') === first) low = middle;
    else high = middle;
  }
  return {first, position: Math.round(50 * (low + high))};
}

function bubbleSurface(wallpaper, {rect, self}, tint, opacity, previous) {
  const colors = samplesAcross.flatMap(across => [.04, .22].map(depth =>
    wallpaper(rect.left + rect.width * across, rect.top + rect.height * (self ? depth : 1 - depth))));
  const luminances = colors.map(luminance).sort((a, b) => a - b);
  const mixed = luminances[2] < .18 && luminances[7] > .47;
  const edgeOpacity = Math.min(1, opacity * 2.2);
  const contrast = color => colors.map(background =>
    ratio(mix(background, color, edgeOpacity), background)).sort((a, b) => a - b)[2];
  const target = 1.52;
  if (contrast(tint) >= target || !opacity) return {color: tint, tone: 'tint', mixed};

  // Adapt a tint only as far as needed. Mixing toward its lighter or darker
  // shade preserves its hue without rewriting the saved appearance.
  const alternatives = [
    {tone: 'dark', shade: mix(darkInk, tint, .12)},
    {tone: 'light', shade: mix(lightInk, tint, .12)},
  ].map(option => ({
    ...option,
    score: contrast(option.shade) + (option.tone === previous ? .07 : 0),
  })).sort((a, b) => b.score - a.score);
  const {tone, shade} = alternatives[0];
  if (contrast(shade) <= contrast(tint)) return {color: tint, tone: 'tint', mixed};
  let low = 0, high = 1;
  for (let i = 0; i < 5; i++) {
    const amount = (low + high) / 2;
    if (contrast(mix(tint, shade, amount)) < target) low = amount;
    else high = amount;
  }
  return {color: mix(tint, shade, high).map(Math.round), tone, mixed};
}

function bubbleAlpha(bubble, x, y, opacity) {
  const {rect, self} = bubble;
  const dx = (x - rect.left - rect.width / 2) / (Math.max(1, rect.width - 6) * .69);
  const dy = (self ? y - rect.top : rect.bottom - y) / (rect.height * 1.02);
  const distance = Math.hypot(dx, dy);
  // Match the three stops of the original directional glow.
  if (distance <= .16) return opacity;
  if (distance <= .52) return opacity * (1 - (distance - .16) / .36 * .38);
  return opacity * .62 * Math.max(0, 1 - (distance - .52) / .36);
}

export function attachChatContrast(page, wallpaper, appearance, cloudAlpha) {
  const scroller = page.querySelector('#messages');
  const root = document.documentElement;
  const liquid = getComputedStyle(page).getPropertyValue('--be-bubble-optics').trim() === 'liquid';
  const bubbleColor = appearance.color.slice(1).match(/../g).map(value => parseInt(value, 16));
  page.style.setProperty('--be-bubble-rgb', bubbleColor.join(' '));
  page.style.setProperty('--be-bubble-opacity', appearance.opacity);
  let raster = null, samplingReady = !wallpaper, timer = 0, frame = 0, lastUpdate = -Infinity, disposed = false;
  const visible = new Set();
  const controls = [...page.querySelectorAll('.chathead button, .chathead strong, .chathead #status, #memoryWarningArea, .composer textarea, .composer button')];
  let transcript = [], fixedBubbleInk;

  function update() {
    frame = 0;
    if (disposed || !page.isConnected || !samplingReady) return;
    lastUpdate = performance.now();
    const area = scroller.getBoundingClientRect();
    const viewport = root.getBoundingClientRect();
    const sampleWallpaper = wallpaperSampler(raster, viewport);
    if (!appearance.adaptive && !fixedBubbleInk) {
      const colors = samplesAcross.flatMap(across => samplesDown.map(down =>
        sampleWallpaper(viewport.left + viewport.width * across, viewport.top + viewport.height * down)));
      const background = colors.reduce((average, color) =>
        average.map((channel, index) => channel + color[index] / colors.length), [0, 0, 0]);
      fixedBubbleInk = chooseInk([mix(background, bubbleColor, appearance.opacity * .38)], null, false);
    }
    const bubbles = new Map();
    const items = [...visible].filter(element => element.isConnected);
    for (const element of items) {
      if (!element.matches('.chatBubbleInk')) continue;
      const box = element.parentElement;
      const bubble = {box, rect: box.getBoundingClientRect(), self: !!box.closest('.self')};
      const surface = appearance.adaptive
        ? bubbleSurface(sampleWallpaper, bubble, bubbleColor, appearance.opacity, box.dataset.bubbleTone)
        : {color: bubbleColor, tone: 'tint', mixed: false};
      bubbles.set(element, {...bubble, ...surface});
    }
    const paintedBubbles = [...bubbles.values()];
    const results = [...controls, ...items].map(element => {
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const bubble = bubbles.get(element);
      if (fixedBubbleInk && (bubble || element.matches('.chatGiftCard, .chatTimeInk'))) return {element, result: fixedBubbleInk};
      const isTranscript = visible.has(element);
      const top = isTranscript ? Math.max(rect.top, area.top) : rect.top;
      const bottom = isTranscript ? Math.min(rect.bottom, area.bottom) : rect.bottom;
      if (bottom <= top) return;
      const headerEffect = cloudAlpha && element.closest('.chathead');
      const sample = (x, y) => {
        const wallpaperColor = sampleWallpaper(x, y);
        const color = headerEffect ? mix(wallpaperColor, lightInk, cloudAlpha(x, y)) : wallpaperColor;
        const behind = bubble || (!isTranscript && paintedBubbles.find(({rect: box}) =>
          x >= box.left && x <= box.right && y >= box.top && y <= box.bottom));
        if (!behind) return color;
        return liquid
          ? mix(color, bubbleColor, appearance.opacity * .38)
          : mix(color, behind.color, bubbleAlpha(behind, x, y, appearance.opacity));
      };
      const colors = samplesAcross.flatMap(across => samplesDown.map(down =>
        sample(rect.left + rect.width * across, top + (bottom - top) * down)));
      const canSplit = top === rect.top && bottom === rect.bottom && element.matches('.chathead strong, .chatTimeInk');
      const split = canSplit && splitInk(rect, sample);
      const allowVeil = bubble ? !liquid : element.matches('.chatTimeInk, .chathead strong, .chathead #status');
      const result = chooseInk(colors, element.dataset.chatInk, allowVeil);
      return {element, result, split};
    });
    for (const {box, color, tone, mixed} of paintedBubbles) {
      const value = color.join(' ');
      if (box.style.getPropertyValue('--be-bubble-surface-rgb') !== value) {
        box.style.setProperty('--be-bubble-surface-rgb', value);
      }
      if (box.dataset.bubbleTone !== tone) box.dataset.bubbleTone = tone;
      box.toggleAttribute('data-bubble-mixed', mixed);
    }
    for (const entry of results) {
      if (!entry) continue;
      const {element, result, split} = entry;
      if (element.dataset.chatInk !== result.name) element.dataset.chatInk = result.name;
      element.toggleAttribute('data-chat-soft-edge', result.softEdge && !split);
      if (split) {
        element.dataset.chatSplit = split.first;
        element.style.setProperty('--be-chat-split-at', split.position + '%');
      } else if (element.hasAttribute('data-chat-split')) {
        delete element.dataset.chatSplit;
        element.style.removeProperty('--be-chat-split-at');
      }
      const opacity = result.opacity.toFixed(2);
      if (element.style.getPropertyValue('--be-chat-veil') !== opacity) element.style.setProperty('--be-chat-veil', opacity);
    }
  }

  function schedule() {
    if (disposed || timer || frame) return;
    timer = setTimeout(() => {
      timer = 0;
      frame = requestAnimationFrame(update);
    }, Math.max(0, 140 - (performance.now() - lastUpdate)));
  }

  const intersection = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.target.isConnected || !entry.isIntersecting) visible.delete(entry.target);
      else visible.add(entry.target);
    }
    schedule();
  }, {root: scroller, rootMargin: '56px 0px'});

  const header = page.querySelector('.chatTop');
  // The header remains outside the scroller so a pull at the top cannot move it.
  let headerHeight = 0;
  function reserveHeaderSpace() {
    const height = Math.ceil(header.getBoundingClientRect().height);
    if (height === headerHeight) return;
    const atEnd = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 3;
    headerHeight = height;
    page.style.setProperty('--be-chat-top-height', height + 'px');
    if (atEnd) scroller.scrollTop = scroller.scrollHeight;
  }
  function syncScrollability() {
    scroller.toggleAttribute('data-chat-fits', scroller.scrollHeight <= scroller.clientHeight + 1);
  }
  reserveHeaderSpace();
  const resize = new ResizeObserver(() => {
    reserveHeaderSpace();
    syncScrollability();
    schedule();
  });
  for (const element of [root, page, header, scroller, page.querySelector('#chatRows'), page.querySelector('.composer')]) {
    resize.observe(element);
  }
  scroller.addEventListener('scroll', schedule, {passive: true});
  if (wallpaper) loadWallpaper(wallpaper).then(map => {
    raster = map;
    samplingReady = true;
    schedule();
  });

  function refresh() {
    for (const element of transcript) intersection.unobserve(element);
    visible.clear();
    transcript = [...page.querySelectorAll('.chatBubbleInk, .chatTimeInk, .chatGiftCard')];
    for (const element of transcript) intersection.observe(element);
    syncScrollability();
    schedule();
  }

  refresh();
  return {
    refresh,
    dispose() {
      disposed = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      scroller.removeEventListener('scroll', schedule);
    },
  };
}
