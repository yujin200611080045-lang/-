import * as T from './park-vendor/three.module.js';
import { loadAvatarModel, instantiateAvatar, applyAvatarLook, disposeAvatar } from './avatar-model.mjs?v=02';
import { normalizeLook } from './avatar-look.mjs';

const get = id => document.getElementById(id);
const preview = get('preview');
const views = { front: 0, angle: -Math.PI / 5, side: -Math.PI / 2, back: Math.PI };
const viewButtons = [...document.querySelectorAll('[data-view]')];
const outfitButtons = [...document.querySelectorAll('[data-outfit]')];
const fields = ['skin', 'topColor', 'bottomColor'];
let savedLook = normalizeLook(), look = { ...savedLook };
let model, ready = false, pending = '', draft = null, targetAngle = 0, angle = 0;

function post(type, extra = {}) {
  if (parent !== window) parent.postMessage({ type, ...extra }, location.origin);
}

function sync() {
  const disabled = !ready || Boolean(pending);
  const busy = Boolean(pending);
  for (const key of fields) {
    get(key).value = look[key];
    get(key).disabled = disabled || !model;
  }
  for (const button of outfitButtons) {
    button.disabled = disabled || !model;
    button.setAttribute('aria-pressed', String(button.dataset.outfit === look.outfit));
  }
  get('saveLook').disabled = disabled || !model ||
    ['outfit', ...fields].every(key => savedLook[key] === look[key]);
  get('back').disabled = busy;
  get('add').disabled = disabled;
  get('remove').disabled = disabled || !draft;
  get('add').textContent = draft ? '更换草稿' : '从相册添加草稿';
  if (model) applyAvatarLook(model, look);
}

function setDraft(source) {
  draft = source || null;
  const image = get('draft');
  image.hidden = !draft;
  if (draft) image.src = draft;
  else image.removeAttribute('src');
}

window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== parent) return;
  const data = event.data;
  if (data?.type === 'be-look-init') {
    get('owner').textContent = (data.kind === 'card' ? '角色' : '面具') + ' · ' + data.name;
    savedLook = normalizeLook(data.look, data.kind);
    look = { ...savedLook };
    setDraft(data.draft);
    ready = true;
  } else if (data?.type === 'be-look-saved') {
    if (pending === 'look') {
      savedLook = normalizeLook(data.look);
      look = { ...savedLook };
      get('skinStatus').textContent = '已保存，游乐场会使用这套装扮。';
    } else {
      setDraft(data.draft);
      get('status').textContent = '已保存';
    }
  } else if (data?.type === 'be-look-error') {
    get(pending === 'look' ? 'skinStatus' : 'status').textContent = data.message || '保存失败';
  } else return;
  pending = '';
  sync();
});

for (const key of fields) get(key).oninput = event => {
  look[key] = event.target.value;
  get('skinStatus').textContent = '';
  sync();
};
for (const button of outfitButtons) button.onclick = () => {
  look.outfit = button.dataset.outfit;
  get('skinStatus').textContent = '';
  sync();
};
for (const button of viewButtons) button.onclick = () => {
  targetAngle = views[button.dataset.view];
  for (const other of viewButtons) other.setAttribute('aria-pressed', String(other === button));
};

get('saveLook').onclick = () => {
  if (get('saveLook').disabled) return;
  pending = 'look';
  get('skinStatus').textContent = '正在保存…';
  sync();
  post('be-look-save', { look });
};
get('back').onclick = () => {
  if (parent === window) location.href = './lab.html';
  else if (!pending) post('be-look-close');
};
get('add').onclick = () => get('file').click();
get('remove').onclick = () => {
  if (!ready || pending || !draft) return;
  pending = 'draft';
  get('status').textContent = '正在移除…';
  sync();
  post('be-look-save', { draft: null });
};
get('file').onchange = async event => {
  const input = event.currentTarget, file = input.files[0];
  input.value = '';
  if (!file || !ready || pending) return;
  const url = URL.createObjectURL(file);
  pending = 'draft';
  sync();
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    post('be-look-save', { draft: canvas.toDataURL('image/jpeg', .82) });
  } catch {
    pending = '';
    get('status').textContent = '无法读取草稿，请选择 JPG 或 PNG 图片。';
    sync();
  } finally {
    URL.revokeObjectURL(url);
  }
};

function createPedestal(scene) {
  const pad = new T.Group();
  scene.add(pad);
  function addDisk(radius, depth, y, color, emissive = 0, intensity = 0) {
    const disk = new T.Mesh(new T.CylinderGeometry(radius, radius, depth, 96),
      new T.MeshStandardMaterial({ color, roughness: .46, metalness: .21, emissive, emissiveIntensity: intensity }));
    disk.position.y = y;
    pad.add(disk);
  }
  addDisk(.655, .135, -.102, 0x25232e);
  addDisk(.635, .029, -.032, 0xb5aaff, 0x9887f0, 1);
  addDisk(.608, .020, -.011, 0x39354d);
  const rim = new T.Mesh(new T.TorusGeometry(.54, .010, 8, 96),
    new T.MeshBasicMaterial({ color: 0xe2d9ff }));
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = .001;
  pad.add(rim);
  const spill = new T.Mesh(new T.ConeGeometry(.59, .61, 64, 1, true),
    new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending,
      vertexShader: `varying vec2 tex;
        void main() { tex = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 tex;
        void main() { gl_FragColor = vec4(.60, .46, 1., .12 * pow(1. - tex.y, 2.6)); }`,
    }));
  spill.position.y = .303;
  pad.add(spill);
  const light = new T.PointLight(0xd5c9ff, 1.55, 3.2, 2);
  light.position.set(0, .10, .31);
  scene.add(light, new T.HemisphereLight(0xfff5ef, 0xa7a2c9, 2.15));
  return pad;
}

async function showAvatar() {
  const source = await loadAvatarModel();
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  preview.append(renderer.domElement);
  const scene = new T.Scene();
  const pad = createPedestal(scene);
  model = instantiateAvatar(source, { wardrobeLight: true });
  scene.add(model);
  const bounds = new T.Box3().setFromObject(model, true);
  model.position.y = -bounds.min.y;
  const height = bounds.max.y - bounds.min.y;
  const centerY = (height - .17) / 2;
  const camera = new T.PerspectiveCamera(32, 1, .01, 40);
  function resize() {
    const width = preview.clientWidth, viewHeight = preview.clientHeight;
    camera.aspect = width / viewHeight;
    const fit = Math.min(1, camera.aspect * 1.6);
    camera.position.set(0, centerY + height * .23, height * 2.12 / fit);
    camera.lookAt(0, centerY, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(width, viewHeight, false);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(preview);
  resize();
  let pointer, down;
  const canvas = renderer.domElement;
  canvas.onpointerdown = event => {
    pointer = event.pointerId;
    down = event.clientX;
    canvas.setPointerCapture(pointer);
  };
  canvas.onpointermove = event => {
    if (pointer !== event.pointerId) return;
    targetAngle += (event.clientX - down) * .012;
    down = event.clientX;
    for (const button of viewButtons) button.setAttribute('aria-pressed', 'false');
  };
  canvas.onlostpointercapture = () => { pointer = undefined; };
  renderer.setAnimationLoop(() => {
    angle += Math.atan2(Math.sin(targetAngle - angle), Math.cos(targetAngle - angle)) * .2;
    model.rotation.y = angle;
    renderer.render(scene, camera);
  });
  window.addEventListener('pagehide', () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    disposeAvatar(model);
    pad.traverse(node => {
      if (!node.isMesh) return;
      node.geometry.dispose();
      node.material.dispose();
    });
    renderer.dispose();
  }, { once: true });
  get('hint').textContent = '拖动小人旋转';
  sync();
}

sync();
post('be-look-ready');
showAvatar().catch(error => {
  console.error(error);
  get('hint').textContent = '小人加载失败，请返回后重试。';
});
