import * as T from './park-vendor/three.module.js';
import { GLTFLoader } from './park-vendor/GLTFLoader.js';
import { avatarOutfits, normalizeLook } from './avatar-look.mjs';

let pending;
export function loadAvatarModel() {
  pending ??= new GLTFLoader().loadAsync(new URL('./avatar-assets/hand-painted.glb?v=02', import.meta.url).href)
    .then(({ scene }) => {
      const materials = new Map();
      scene.traverse(node => {
        if (!node.isMesh) return;
        const source = node.material;
        if (!materials.has(source)) materials.set(source, avatarMaterial(source, node.geometry));
        node.material = materials.get(source);
      });
      return scene;
    }).catch(error => {
      pending = undefined;
      throw error;
    });
  return pending;
}

function avatarMaterial(source, geometry) {
  const name = source.name;
  if (name === 'AvatarSkin' || name.startsWith('Outfit')) {
    const material = new T.MeshToonMaterial({ name, toneMapped: false });
    useCelLighting(material, false);
    return material;
  }

  const material = new T.MeshBasicMaterial({
    name, map: source.map, toneMapped: false, side: T.DoubleSide,
    color: name === 'AvatarFaceInk' ? 0x000000 : 0xffffff,
    alphaTest: source.map ? 0.48 : 0,
    alphaToCoverage: Boolean(source.map),
    vertexColors: geometry.hasAttribute('color'),
  });
  if (name !== 'AvatarFaceInk') useHairInk(material, name.startsWith('AvatarMiddleInk'));
  return material;
}

function useHairInk(material, middle) {
  material.onBeforeCompile = shader => {
    if (middle) {
      // The Blender transition is exported as RGB target and alpha blend weight.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        'diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb, vColor.a);'
      );
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 ink = outgoingLight;
      float value = dot(ink, vec3(.2126, .7152, .0722));
      float chroma = max(max(ink.r, ink.g), ink.b) - min(min(ink.r, ink.g), ink.b);
      // Match the dark base across cards while retaining the white art and red tie.
      float baseInk = (1.0 - smoothstep(.019, .050, value)) * (1.0 - smoothstep(.013, .051, chroma));
      outgoingLight = mix(ink, vec3(.0088) + (ink - vec3(.0088)) * .12, baseInk);
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey = () => middle ? 'avatar-middle-matched-ink' : 'avatar-matched-ink';
}

// Keep one hard shadow band. The wardrobe's pedestal fills the shadow from below.
function useCelLighting(material, wardrobeLight) {
  const direction = wardrobeLight ? '-0.22, 0.24, 0.95' : '-0.35, 0.71, 0.60';
  const shade = wardrobeLight && material.name === 'AvatarSkin' ? '0.84' : '0.65';
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 avatarKey = normalize(mat3(viewMatrix) * vec3(${direction}));
      float avatarLight = dot(normal, avatarKey);
      float edgeWidth = max(.001, .55 * fwidth(avatarLight));
      float avatarShade = mix(${shade}, 1.0, smoothstep(.21 - edgeWidth, .21 + edgeWidth, avatarLight));
      outgoingLight = diffuseColor.rgb * avatarShade;
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey = () => `avatar-one-shadow:${direction}:${shade}`;
}

export function instantiateAvatar(source, { wardrobeLight = false } = {}) {
  const model = source.clone(true);
  const originals = [], copies = [];
  source.traverse(node => originals.push(node));
  model.traverse(node => copies.push(node));
  const nodes = new Map(originals.map((node, i) => [node, copies[i]]));
  const skeletons = new Map();
  const materials = new Map();
  for (const original of originals) {
    if (!original.isMesh) continue;
    const copy = nodes.get(original);
    if (!materials.has(original.material)) {
      const material = original.material.clone();
      material.onBeforeCompile = original.material.onBeforeCompile;
      material.customProgramCacheKey = original.material.customProgramCacheKey;
      if (wardrobeLight && material.isMeshToonMaterial) useCelLighting(material, true);
      materials.set(original.material, material);
    }
    copy.material = materials.get(original.material);
    if (!original.isSkinnedMesh) continue;
    if (!skeletons.has(original.skeleton)) {
      const skeleton = original.skeleton.clone();
      skeleton.bones = original.skeleton.bones.map(bone => nodes.get(bone));
      skeletons.set(original.skeleton, skeleton);
    }
    copy.bind(skeletons.get(original.skeleton), original.bindMatrix);
    copy.frustumCulled = false;
  }
  return model;
}

export function applyAvatarLook(model, value) {
  const look = normalizeLook(value);
  const outfit = avatarOutfits[look.outfit];
  model.traverse(node => {
    if (!node.isMesh) return;
    const material = node.material;
    if (material.name === 'AvatarSkin') material.color.set(look.skin);
    if (material.name.startsWith('OutfitTop')) {
      node.visible = material.name === outfit.top;
      material.color.set(look.topColor);
    }
    if (material.name.startsWith('OutfitBottom')) {
      node.visible = material.name === outfit.bottom;
      material.color.set(look.bottomColor);
    }
    if (material.name === 'OutfitShoes') material.color.set(look.shoes);
  });
}

export function disposeAvatar(model) {
  model.removeFromParent();
  const materials = new Set(), skeletons = new Set();
  model.traverse(node => {
    if (node.isMesh) materials.add(node.material);
    if (node.isSkinnedMesh) skeletons.add(node.skeleton);
  });
  for (const material of materials) material.dispose();
  for (const skeleton of skeletons) skeleton.dispose();
}
