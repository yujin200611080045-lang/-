const wallpaperCache = new Map();
const wallpaperCacheChars = 2*1024*1024;
let wallpaperChars=0;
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

export function loadWallpaper(source) {
  if (wallpaperCache.has(source)) {const cached=wallpaperCache.get(source);wallpaperCache.delete(source);wallpaperCache.set(source,cached);return cached}
  const raster = new Promise(resolve => {
    const image = new Image();
    image.onload = () => {
      let canvas;
      try {
        // Cache a small color map once. Scrolling never reads canvas pixels.
        const scale = 144 / Math.max(image.naturalWidth, image.naturalHeight);
        canvas = document.createElement('canvas');
        const width = canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        const height = canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d', {willReadFrequently: true});
        context.drawImage(image, 0, 0, width, height);
        resolve({width, height, ratio: image.naturalWidth / image.naturalHeight, pixels: context.getImageData(0, 0, width, height).data});
      } catch {
        resolve(null);
      } finally {
        if(canvas)canvas.width=canvas.height=1;
        image.onload=image.onerror=null;
      }
    };
    image.onerror = () => {image.onload=image.onerror=null;resolve(null)};
    image.src = source;
  });
  if(source.length<=wallpaperCacheChars){
    while(wallpaperCache.size&&(wallpaperCache.size>=3||wallpaperChars+source.length>wallpaperCacheChars)){
      const oldest=wallpaperCache.keys().next().value;wallpaperCache.delete(oldest);wallpaperChars-=oldest.length;
    }
    wallpaperCache.set(source,raster);wallpaperChars+=source.length;
    // Failed images should not be retained or prevent a later successful retry.
    raster.then(map=>{if(!map&&wallpaperCache.get(source)===raster){wallpaperCache.delete(source);wallpaperChars-=source.length}});
  }
  return raster;
}

export function wallpaperSampler(raster, frame) {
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

export function mix(background, foreground, alpha) {
  return background.map((value, channel) => value + (foreground[channel] - value) * alpha);
}

function luminance([red, green, blue]) {
  return .2126 * linear[Math.round(red)] + .7152 * linear[Math.round(green)] + .0722 * linear[Math.round(blue)];
}

function ratio(ink, background) {
  const a = luminance(ink), b = luminance(background);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}

export function chooseInk(colors, previous, allowVeil, whiteOnly = false) {
  const light = {name: 'light', fill: lightInk, veil: darkInk};
  const candidates = whiteOnly ? [light] : [{name: 'dark', fill: darkInk, veil: lightInk}, light];
  const options = candidates.map(ink => {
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
  return alternate && alternate.name === previous && best.merit - alternate.merit < .65 &&
    (alternate.score >= 4.5 || best.score < 4.5) ? alternate : best;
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

function glassFade({rect}, x, y) {
  const distance = Math.hypot(2 * (x - rect.left) / rect.width - 1, 2 * (y - rect.top) / rect.height - 1);
  // Match the background mask without sampling or blurring glyphs.
  if (distance <= .3) return 1;
  if (distance <= .64) return 1 - (distance - .3) / .34 * .32;
  if (distance <= .88) return .68 - (distance - .64) / .24 * .5;
  return .18 * Math.max(0, (1 - distance) / .12);
}

export function attachChatContrast(page, wallpaper, appearance, cloudAlpha) {
  const scroller = page.querySelector('#messages');
  const root = document.documentElement;
  const optics = getComputedStyle(page).getPropertyValue('--be-bubble-optics').trim();
  const feathered = optics === 'feathered-liquid';
  const liquid = feathered || optics === 'liquid';
  const bubbleColor = appearance.color.slice(1).match(/../g).map(value => parseInt(value, 16));
  const glassContrast = 1 - appearance.opacity * .36;
  const glassTint = bubbleColor.every(channel => channel === 255) ? 0 : appearance.opacity * .18;
  const glassBackdrop = color => mix(color.map(channel => 127.5 + (channel - 127.5) * glassContrast), bubbleColor, glassTint);
  page.style.setProperty('--be-bubble-rgb', bubbleColor.join(' '));
  page.style.setProperty('--be-bubble-opacity', appearance.opacity);
  if (liquid) {
    page.style.setProperty('--be-bubble-glass-contrast', glassContrast);
    if (glassTint) page.style.setProperty('--be-bubble-glass-color', 'rgb(' + bubbleColor.join(' ') + ' / ' + glassTint + ')');
    else page.style.removeProperty('--be-bubble-glass-color');
  }
  let raster = null, samplingReady = !wallpaper, timer = 0, frame = 0, lastUpdate = -Infinity, disposed = false;
  const visible = new Set();
  const controls = [...page.querySelectorAll('.chathead button, .chathead strong, .chathead #status, #memoryWarningArea, .composer textarea, .composer button')];
  let transcript = [], fixedBubbleInk, fixedCardEdge;

  function update() {
    frame = 0;
    if (disposed || document.hidden || !page.isConnected || !samplingReady) return;
    lastUpdate = performance.now();
    const area = scroller.getBoundingClientRect();
    const viewport = root.getBoundingClientRect();
    const sampleWallpaper = wallpaperSampler(raster, viewport);
    if (!appearance.adaptive && !fixedBubbleInk) {
      const colors = samplesAcross.flatMap(across => samplesDown.map(down =>
        sampleWallpaper(viewport.left + viewport.width * across, viewport.top + viewport.height * down)));
      const background = colors.reduce((average, color) =>
        average.map((channel, index) => channel + color[index] / colors.length), [0, 0, 0]);
      fixedBubbleInk = chooseInk([liquid ? glassBackdrop(background) : mix(background, bubbleColor, appearance.opacity * .38)], null, false, true);
      fixedCardEdge = chooseInk([background], null, false).name;
    }
    const bubbles = new Map();
    const items = [...visible].filter(element => element.isConnected);
    for (const element of items) {
      if (!element.matches('.chatBubbleInk')) continue;
      const box = element.parentElement;
      const bubble = {box, rect: box.getBoundingClientRect(), self: !!box.closest('.self')};
      if (liquid) {
        bubbles.set(element, bubble);
      } else {
        const surface = appearance.adaptive
          ? bubbleSurface(sampleWallpaper, bubble, bubbleColor, appearance.opacity, box.dataset.bubbleTone)
          : {color: bubbleColor, tone: 'tint', mixed: false};
        bubbles.set(element, {...bubble, ...surface});
      }
    }
    const paintedBubbles = [...bubbles.values()];
    const results = [...controls, ...items].map(element => {
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const bubble = bubbles.get(element);
      const gift = element.matches('.chatGiftCard');
      if (fixedBubbleInk && (bubble || gift || element.matches('.chatTimeInk'))) {
        return {element, result: fixedBubbleInk, cardEdge: gift ? fixedCardEdge : undefined};
      }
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
          ? mix(color, glassBackdrop(color), feathered ? glassFade(behind, x, y) : 1)
          : mix(color, behind.color, bubbleAlpha(behind, x, y, appearance.opacity));
      };
      const colors = samplesAcross.flatMap(across => samplesDown.map(down =>
        sample(rect.left + rect.width * across, top + (bottom - top) * down)));
      const allowVeil = !!bubble && !liquid;
      const whiteOnly = !element.matches('.composer button');
      const result = chooseInk(colors, element.dataset.chatInk, allowVeil, whiteOnly);
      const cardEdge = gift ? chooseInk(colors, element.dataset.chatCardEdge, false).name : undefined;
      return {element, result, cardEdge};
    });
    if (!liquid) {
      for (const {box, color, tone, mixed} of paintedBubbles) {
        const value = color.join(' ');
        if (box.style.getPropertyValue('--be-bubble-surface-rgb') !== value) {
          box.style.setProperty('--be-bubble-surface-rgb', value);
        }
        if (box.dataset.bubbleTone !== tone) box.dataset.bubbleTone = tone;
        box.toggleAttribute('data-bubble-mixed', mixed);
      }
    }
    for (const entry of results) {
      if (!entry) continue;
      const {element, result, cardEdge} = entry;
      if (element.dataset.chatInk !== result.name) element.dataset.chatInk = result.name;
      if (cardEdge && element.dataset.chatCardEdge !== cardEdge) element.dataset.chatCardEdge = cardEdge;
      element.toggleAttribute('data-chat-soft-edge', result.softEdge);
      const opacity = result.opacity.toFixed(2);
      if (element.style.getPropertyValue('--be-chat-veil') !== opacity) element.style.setProperty('--be-chat-veil', opacity);
    }
  }

  function schedule() {
    if (disposed || document.hidden || timer || frame) return;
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
    if (element instanceof Element) resize.observe(element);
  }
  scroller.addEventListener('scroll', schedule, {passive: true});
  if (wallpaper) loadWallpaper(wallpaper).then(map => {
    if(disposed)return;
    raster = map;
    samplingReady = true;
    schedule();
  });

  function refresh() {
    const next = new Set(page.querySelectorAll('.chatBubbleInk, .chatTimeInk, .chatGiftCard'));
    const old = new Set(transcript);
    for (const element of old) if (!next.has(element)) { intersection.unobserve(element); visible.delete(element); }
    for (const element of next) if (!old.has(element)) intersection.observe(element);
    transcript = [...next];
    syncScrollability();
    schedule();
  }

  function visibilityChanged(){
    if(document.hidden){clearTimeout(timer);cancelAnimationFrame(frame);timer=frame=0}
    else schedule();
  }
  document.addEventListener('visibilitychange', visibilityChanged);
  refresh();
  return {
    refresh,
    dispose() {
      if(disposed)return;
      disposed = true;
      raster=null;visible.clear();transcript=[];
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      scroller.removeEventListener('scroll', schedule);
      document.removeEventListener('visibilitychange', visibilityChanged);
    },
  };
}
