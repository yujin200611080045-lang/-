const get = id => document.getElementById(id);
const files = './avatar-assets/';
const views = {front:0, angle:-Math.atan2(3,6), side:-Math.PI/2, back:Math.PI};
const headScale = .66;
const headPivotY = 2.02;
const headPivotZ = -.017;
const viewButtons = [...document.querySelectorAll('[data-view]')];
const outfitButtons = [...document.querySelectorAll('[data-outfit]')];
let selectedOutfit = 'base';
let selected = 'front', ready = false, saving = false, draft = null;
const initialSkin = '#e4bca3';
const skin = get('skin');
let savedSkin = initialSkin, viewerReady = false, savingKind;
let orient = () => {}, applySkin = () => {}, showOutfit = async () => {};
const isSkin = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

function showSkin(value) {
  savedSkin = isSkin(value) ? value.toLowerCase() : initialSkin;
  skin.value = savedSkin;
  applySkin(savedSkin);
}
function syncSkinButtons() {
  skin.disabled = saving || !viewerReady;
  get('saveSkin').disabled = skin.disabled || !ready || skin.value === savedSkin;
}
skin.oninput = () => {
  applySkin(skin.value);
  get('skinStatus').textContent = '';
  syncSkinButtons();
};
get('saveSkin').onclick = () => {
  if (get('saveSkin').disabled) return;
  savingKind = 'skin';
  setSaving(true, '');
  get('skinStatus').textContent = '正在保存肤色…';
  post('be-look-save', {skin:skin.value});
};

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
  syncSkinButtons();
}
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== parent) return;
  const data = event.data;
  if (data?.type === 'be-look-init') {
    get('owner').textContent = (data.kind === 'card' ? '角色' : '面具') + ' · ' + data.name;
    ready = true;
    displayDraft(data.draft);
    showSkin(data.skin);
    setSaving(false, '');
  } else if (data?.type === 'be-look-saved') {
    if (isSkin(data.skin)) {
      showSkin(data.skin);
      get('skinStatus').textContent = '已保存到当前形象';
      setSaving(false, '');
    } else {
      displayDraft(data.draft);
      setSaving(false, '已保存到当前形象');
    }
    savingKind = undefined;
  } else if (data?.type === 'be-look-error') {
    const message = data.message || '保存失败';
    if (savingKind === 'skin') {
      get('skinStatus').textContent = message;
      setSaving(false, '');
    } else setSaving(false, message);
    savingKind = undefined;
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

function showStill() {
  const still = get('still');
  const dressed = selectedOutfit === 'teal';
  still.src = files + (dressed ? 'cartoon-teal-stand-' : 'stand-') + selected + '.webp';
  still.alt = (dressed ? '青色挑染装扮' : '空白素体') + viewButtons.find(button => button.dataset.view === selected).textContent;
}

function useStill(visible) {
  get('still').hidden = !visible;
  get('preview').classList.toggle('still-active', visible);
}

for (const button of outfitButtons) {
  button.onclick = async () => {
    if (selectedOutfit === button.dataset.outfit) return;
    selectedOutfit = button.dataset.outfit;
    const requested = selectedOutfit;
    const status = get('outfitStatus');
    for (const choice of outfitButtons) choice.setAttribute('aria-pressed', String(choice === button));
    showStill();
    status.hidden = !viewerReady || requested === 'base';
    status.textContent = status.hidden ? '' : '正在加载装扮…';
    try {
      await showOutfit(requested);
      if (selectedOutfit === requested) {
        status.hidden = true;
        if (viewerReady) useStill(false);
      }
    } catch (error) {
      if (selectedOutfit !== requested) return;
      console.error(error);
      useStill(true);
      status.hidden = false;
      status.textContent = '3D 装扮暂未加载，请用视角按钮看预览。';
    }
  };
}

for (const button of viewButtons) {
  button.onclick = () => {
    selected = button.dataset.view;
    for (const view of viewButtons) view.setAttribute('aria-pressed', String(view === button));
    showStill();
    orient(views[selected]);
  };
}

function resizePreviewHead(T, model, outfit = false) {
  model.updateMatrixWorld(true);
  const size = new T.Vector3();
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry;
    const unit = size.setFromMatrixScale(mesh.matrixWorld).y;
    geometry.computeBoundingBox();
    // The exported clothing ends below the neck. Leave its vertices and normals intact.
    if (outfit && geometry.boundingBox.max.y * unit < headPivotY) return;
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const points = new T.Float32BufferAttribute(position.count * 3, 3);
    const normals = new T.Float32BufferAttribute(position.count * 3, 3);
    const transitionStart = outfit ? 1.44 : 1.975;
    const transitionEnd = outfit ? 2.02 : 2.03;
    const transition = transitionEnd - transitionStart;
    const pivotY = headPivotY / unit, pivotZ = headPivotZ / unit;
    const direction = new T.Vector3();
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      const t = T.MathUtils.clamp((y * unit - transitionStart) / transition, 0, 1);
      const scale = 1 + (headScale - 1) * t * t * (3 - 2 * t);
      const slope = (headScale - 1) * 6 * t * (1 - t) * unit / transition;
      points.setXYZ(i, x * scale, pivotY + (y - pivotY) * scale, pivotZ + (z - pivotZ) * scale);
      direction.fromBufferAttribute(normal, i);
      // Transform the normal through the blend at the neck and hanging hair.
      if (slope) {
        direction.y = (scale * direction.y - slope * (x * direction.x + (z - pivotZ) * direction.z))
          / (scale + (y - pivotY) * slope);
        direction.normalize();
      }
      normals.setXYZ(i, direction.x, direction.y, direction.z);
    }
    geometry.setAttribute('position', points);
    geometry.setAttribute('normal', normals);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  });
}

async function startViewer() {
  const [T, {GLTFLoader}] = await Promise.all([
    import('./park-vendor/three.module.js'),
    import('./park-vendor/GLTFLoader.js'),
  ]);
  const preview = get('preview');
  const query = matchMedia('(min-resolution: 2dppx)');
  const renderer = new T.WebGLRenderer({antialias:true, alpha:true, powerPreference:'low-power'});
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  let person, outfit, outfitLoad, observer, disposed = false;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1.65, 1.65, 1.65, -1.65, .1, 20);
  const material = new T.MeshStandardMaterial({color:skin.value, roughness:.83});
  const pad = new T.Group();
  scene.add(pad);
  function addDisk(radius, depth, y, color, emissive = 0, intensity = 0) {
    const disk = new T.Mesh(new T.CylinderGeometry(radius, radius, depth, 96),
      new T.MeshStandardMaterial({color, roughness:.46, metalness:.21, emissive, emissiveIntensity:intensity}));
    disk.position.y = y;
    pad.add(disk);
  }
  addDisk(.655, .135, -.102, 0x25232e);
  addDisk(.635, .029, -.032, 0xb5aaff, 0x9887f0, 1);
  addDisk(.608, .020, -.011, 0x39354d);
  const rim = new T.Mesh(new T.TorusGeometry(.54,.010,8,96),
    new T.MeshBasicMaterial({color:0xe2d9ff}));
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = .001;
  pad.add(rim);
  const spill = new T.Mesh(new T.ConeGeometry(.59,.61,64,1,true),
    new T.ShaderMaterial({
      transparent:true, depthWrite:false, side:T.BackSide, blending:T.AdditiveBlending,
      vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader:`varying vec2 tex;void main(){float glow=.12*pow(1.0-tex.y,2.6);gl_FragColor=vec4(.60,.46,1.,glow);}`,
    }));
  spill.position.y = .303;
  pad.add(spill);
  const light = new T.PointLight(0xd5c9ff, 1.55, 3.2, 2);
  light.position.set(0,.10,.31);
  scene.add(light, new T.HemisphereLight(0xfff5ef, 0xa7a2c9, 2.15));
  const key = new T.DirectionalLight(0xfff4eb, 1.75);
  key.position.set(-3, 5, 4);
  scene.add(key);
  const fill = new T.DirectionalLight(0xb7a9ff, 1.25);
  fill.position.set(2, 3, -4);
  scene.add(fill);

  function dispose() {
    if (disposed) return;
    disposed = true;
    observer?.disconnect();
    scene.traverse(object => {
      object.geometry?.dispose();
      object.material?.dispose();
    });
    material.dispose();
    renderer.dispose();
  }
  window.addEventListener('pagehide', dispose, {once:true});
  try {
    camera.position.set(0, 2.17, 6);
    camera.lookAt(0, 1.43, 0);
    const loader = new GLTFLoader();
    ({scene:person} = await loader.loadAsync(files + 'base.glb?v=10'));
    const skinMesh = person.getObjectByName('QQ_Skin');
    if (!skinMesh?.isMesh) throw new Error('Missing skin mesh');
    resizePreviewHead(T, person);
    skinMesh.material.dispose();
    skinMesh.material = material;
    scene.add(person);
    if (disposed) return;

    const draw = () => renderer.render(scene, camera);
    orient = rotation => { person.rotation.y = rotation; draw(); };
    applySkin = value => { material.color.set(value); draw(); };
    showOutfit = async requested => {
      if (requested === 'teal' && !outfit) {
        outfitLoad ??= loader.loadAsync(files + 'cartoon-teal-v10.glb').then(({scene:loaded}) => {
          if (disposed) {
            loaded.traverse(object => {
              object.geometry?.dispose();
              object.material?.dispose();
            });
            return;
          }
          resizePreviewHead(T, loaded, true);
          outfit = loaded;
          person.add(outfit);
        }).finally(() => { outfitLoad = undefined; });
        await outfitLoad;
      }
      if (disposed) return;
      if (outfit) outfit.visible = selectedOutfit === 'teal';
      resize();
    };
    material.color.set(skin.value);
    function resize() {
      const {width, height} = preview.getBoundingClientRect();
      if (!width || !height) return;
      const halfWidth = selectedOutfit === 'teal' ? .94 : .76;
      const halfHeight = Math.max(1.68, halfWidth / (width / height));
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
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', '人物 3D 预览，左右方向键可旋转');
    function turn(amount) {
      for (const view of viewButtons) view.setAttribute('aria-pressed', 'false');
      orient((person.rotation.y + amount) % (2 * Math.PI));
    }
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
      turn(change * .014);
    };
    canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = event => {
      if (drag?.id === event.pointerId) drag = null;
    };
    canvas.onkeydown = event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      turn(event.key === 'ArrowLeft' ? -.16 : .16);
    };
    canvas.addEventListener('webglcontextlost', () => {
      orient = applySkin = () => {};
      showOutfit = async () => {};
      viewerReady = false;
      syncSkinButtons();
      canvas.remove();
      useStill(true);
      get('hint').textContent = '用视角按钮查看预览';
      dispose();
    }, {once:true});
    resize();
    orient(views[selected]);
    observer = new ResizeObserver(resize);
    observer.observe(preview);
    preview.append(canvas);
    if (selectedOutfit === 'teal') {
      useStill(true);
      showOutfit('teal').then(() => {
        if (!disposed) useStill(false);
      }).catch(error => {
        console.error(error);
        if (selectedOutfit !== 'teal' || disposed) return;
        get('outfitStatus').hidden = false;
        get('outfitStatus').textContent = '3D 装扮暂未加载，请用视角按钮看预览。';
      });
    } else useStill(false);
    get('hint').textContent = '左右拖动，可旋转 360°';
    viewerReady = true;
    syncSkinButtons();
  } catch (error) {
    window.removeEventListener('pagehide', dispose);
    dispose();
    throw error;
  }
}
startViewer().catch(error => {
  console.error(error);
  get('hint').textContent = '用视角按钮查看预览';
});
