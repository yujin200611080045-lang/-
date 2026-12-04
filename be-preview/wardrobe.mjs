import * as T from './park-vendor/three.module.js';
import { loadAvatarModel, instantiateAvatar, applyAvatarLook, disposeAvatar } from './avatar-model.mjs';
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

async function showAvatar() {
  const source = await loadAvatarModel();
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  preview.append(renderer.domElement);
  const scene = new T.Scene();
  model = instantiateAvatar(source);
  scene.add(model);
  const bounds = new T.Box3().setFromObject(model, true);
  const center = bounds.getCenter(new T.Vector3());
  const height = bounds.max.y - bounds.min.y;
  const camera = new T.PerspectiveCamera(32, 1, .01, 40);
  function resize() {
    const width = preview.clientWidth, viewHeight = preview.clientHeight;
    camera.aspect = width / viewHeight;
    const fit = Math.min(1, camera.aspect * 1.6);
    camera.position.set(0, center.y + height * .03, height * 2.03 / fit);
    camera.lookAt(0, center.y, 0);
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
