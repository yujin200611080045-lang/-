const get = id => document.getElementById(id);
const files = './avatar-assets/';
const views = {front:0, angle:-Math.atan2(3,6), side:-Math.PI/2, back:Math.PI};
const viewButtons = [...document.querySelectorAll('[data-view]')];
let selected = 'front', ready = false, saving = false, draft = null;
let orient = () => {};

function post(type, extra = {}) {
  if (parent !== window) parent.postMessage({type, ...extra}, location.origin);
}
function displayDraft(src) {
  draft = src || null;
  const image = get('draft');
  image.hidden = !draft;
  if (draft) image.src = draft;
  else image.removeAttribute('src');
}
function setSaving(active, message) {
  saving = active;
  get('back').disabled = active;
  get('add').disabled = active || !ready;
  get('add').textContent = draft ? '更换草稿' : '从相册添加草稿';
  get('remove').disabled = active || !ready || !draft;
  get('status').textContent = message;
}
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== parent) return;
  const data = event.data;
  if (data?.type === 'be-look-init') {
    get('owner').textContent = (data.kind === 'card' ? '角色' : '面具') + ' · ' + data.name;
    ready = true;
    displayDraft(data.draft);
    setSaving(false, '');
  } else if (data?.type === 'be-look-saved') {
    displayDraft(data.draft);
    setSaving(false, '已保存到当前形象');
  } else if (data?.type === 'be-look-error') {
    setSaving(false, data.message || '保存失败');
  }
});
get('back').onclick = () => { if (!saving) post('be-look-close'); };
get('add').onclick = () => get('file').click();
get('remove').onclick = () => {
  if (!ready || saving || !draft) return;
  setSaving(true, '正在移除草稿…');
  post('be-look-save', {draft:null});
};
get('file').onchange = async event => {
  const input = event.currentTarget;
  const file = input.files[0];
  input.value = '';
  if (!file || !ready || saving) return;
  const url = URL.createObjectURL(file);
  setSaving(true, '正在保存草稿…');
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('图片无法读取');
    const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    post('be-look-save', {draft:canvas.toDataURL('image/jpeg', .82)});
  } catch {
    setSaving(false, '无法读取草稿，请选择 JPG 或 PNG 图片。');
  } finally {
    URL.revokeObjectURL(url);
  }
};
post('be-look-ready');

for (const button of viewButtons) {
  button.onclick = () => {
    selected = button.dataset.view;
    for (const view of viewButtons) view.setAttribute('aria-pressed', String(view === button));
    const still = get('still');
    still.src = files + selected + '.webp';
    still.alt = '三头身空白素体' + button.textContent;
    orient(views[selected]);
  };
}

async function startViewer() {
  const [T, {GLTFLoader}] = await Promise.all([
    import('./park-vendor/three.module.js'),
    import('./park-vendor/GLTFLoader.js'),
  ]);
  const preview = get('preview');
  const query = matchMedia('(min-resolution: 2dppx)');
  const renderer = new T.WebGLRenderer({antialias:true});
  let person, observer;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1.65, 1.65, 1.65, -1.65, .1, 20);
  const ramp = new T.DataTexture(new Uint8Array([165, 217, 249]), 3, 1, T.RedFormat);
  const material = new T.MeshToonMaterial({color:0x8173ab, gradientMap:ramp, emissive:0xc9bfdf, emissiveIntensity:.42});
  function dispose() {
    observer?.disconnect();
    person?.traverse(object => {
      object.geometry?.dispose();
      object.skeleton?.dispose();
    });
    ramp.dispose();
    material.dispose();
    renderer.dispose();
  }
  window.addEventListener('pagehide', dispose, {once:true});
  try {
    scene.background = new T.Color(0xeeeaf4);
    scene.add(new T.AmbientLight(0xffffff, 1.05));
    const key = new T.DirectionalLight(0xffffff, .32);
    key.position.set(-3, 5, 4);
    scene.add(key);
    camera.position.set(0, 1.5, 6);
    camera.lookAt(0, 1.5, 0);
    ramp.needsUpdate = true;
    ({scene:person} = await new GLTFLoader().loadAsync(files + 'base.glb'));
    person.traverse(object => {
      if (!object.isMesh) return;
      object.material.dispose();
      object.material = material;
    });
    scene.add(person);
    const draw = () => renderer.render(scene, camera);
    orient = rotation => { person.rotation.y = rotation; draw(); };
    function resize() {
      const {width, height} = preview.getBoundingClientRect();
      if (!width || !height) return;
      const halfHeight = Math.max(1.67, 1 / (width / height));
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.right = halfHeight * width / height;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(query.matches ? 1.5 : 1);
      renderer.setSize(width, height, false);
      draw();
    }
    const canvas = renderer.domElement;
    let drag;
    canvas.onpointerdown = event => {
      if (drag || !event.isPrimary || event.button !== 0) return;
      drag = {id:event.pointerId, x:event.clientX};
      canvas.setPointerCapture(event.pointerId);
    };
    canvas.onpointermove = event => {
      if (drag?.id !== event.pointerId) return;
      const change = event.clientX - drag.x;
      if (!change) return;
      drag.x = event.clientX;
      for (const view of viewButtons) view.setAttribute('aria-pressed', 'false');
      orient(person.rotation.y + change * .013);
    };
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = event => {
      if (drag?.id === event.pointerId) drag = null;
    };
    canvas.addEventListener('webglcontextlost', () => {
      orient = () => {};
      canvas.remove();
      get('still').hidden = false;
      get('hint').textContent = '用视角按钮查看空白素体';
    }, {once:true});
    resize();
    orient(views[selected]);
    observer = new ResizeObserver(resize);
    observer.observe(preview);
    preview.append(canvas);
    get('still').hidden = true;
    get('hint').textContent = '拖动素体旋转查看';
  } catch (error) {
    window.removeEventListener('pagehide', dispose);
    dispose();
    throw error;
  }
}
startViewer().catch(() => { get('hint').textContent = '用视角按钮查看空白素体'; });
