import {eyeShapeScale} from '../face-look.mjs?v=2';
// Match the geometry transform exactly, including the special heart atlas.
export function eyeNeedsGeometry(e){if(e.style==='original')return false;const {x,y}=eyeShapeScale(e);return x!==1||y!==1||e.spacing!==0||e.tilt!==0||(e.style==='local'&&e.source==='heart')}
export function disposeGeneratedCanvasTexture(t){const image=t?.image;try{t?.dispose()}finally{if(image?.tagName==='CANVAS')image.width=image.height=1}}
