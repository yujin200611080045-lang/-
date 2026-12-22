// Read-only GLB inventory: no GPU, image decode, asset export or network.
const MiB=n=>Math.round(n/1048576*1000)/1000;
const components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};
const sizes={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
function read(d,o,t){switch(t){case 5120:return d.getInt8(o);case 5121:return d.getUint8(o);case 5122:return d.getInt16(o,true);case 5123:return d.getUint16(o,true);case 5125:return d.getUint32(o,true);case 5126:return d.getFloat32(o,true);default:throw Error('Unsupported component '+t)}}
function imageSize(d){
 const n=d.byteLength;
 if(n>=24&&d.getUint32(0)===0x89504e47&&d.getUint32(4)===0x0d0a1a0a)return {format:'PNG',width:d.getUint32(16),height:d.getUint32(20)};
 if(n>=4&&d.getUint16(0)===0xffd8){let p=2;while(p+4<=n){if(d.getUint8(p++)!==255)break;while(p<n&&d.getUint8(p)===255)p++;if(p>=n)break;const m=d.getUint8(p++);if(m===0xda||m===0xd9)break;if(m===0x01||m>=0xd0&&m<=0xd7)continue;if(p+2>n)break;const len=d.getUint16(p);if(len<2||p+len>n)break;if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(m)&&len>=7)return {format:'JPEG',width:d.getUint16(p+5),height:d.getUint16(p+3)};p+=len}}
 if(n>=30&&d.getUint32(0)===0x52494646&&d.getUint32(8)===0x57454250){const k=d.getUint32(12);if(k===0x56503858)return {format:'WebP',width:1+d.getUint8(24)+256*d.getUint8(25)+65536*d.getUint8(26),height:1+d.getUint8(27)+256*d.getUint8(28)+65536*d.getUint8(29)};if(k===0x5650384c&&d.getUint8(20)===47){const b=d.getUint32(21,true);return {format:'WebP',width:1+(b&16383),height:1+((b>>>14)&16383)}}if(k===0x56503820&&d.getUint8(23)===157&&d.getUint8(24)===1&&d.getUint8(25)===42)return {format:'WebP',width:d.getUint16(26,true)&16383,height:d.getUint16(28,true)&16383}}
 return {format:'unknown'};
}
export function analyzeGlb(buffer,{maxTextureSize=4096}={}){
 const d=new DataView(buffer);if(d.byteLength<20||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==d.byteLength)throw Error('Invalid GLB header');
 let json,bin;for(let p=12;p+8<=d.byteLength;){const n=d.getUint32(p,true),type=d.getUint32(p+4,true);p+=8;if(p+n>d.byteLength)throw Error('Invalid chunk');if(type===0x4e4f534a)json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,p,n)));if(type===0x004e4942)bin=new DataView(buffer,p,n);p+=n}
 if(!json||!bin)throw Error('Missing embedded GLB data');
 const views=json.bufferViews??[],accessors=json.accessors??[];
 function view(i){const v=views[i];if(!v||v.buffer!==0||v.extensions?.EXT_meshopt_compression)throw Error('Unsupported bufferView');return new DataView(buffer,bin.byteOffset+(v.byteOffset??0),v.byteLength)}
 const stats=new Map();
 function accessorStat(i){if(stats.has(i))return stats.get(i);const a=accessors[i],n=components[a?.type],b=sizes[a?.componentType];if(!a||!n||!b||!Number.isSafeInteger(a.count)||a.count<0)throw Error('Invalid accessor');
  const base=a.bufferView===undefined?null:view(a.bufferView),stride=base?(views[a.bufferView].byteStride??n*b):n*b;
  let sparseIndices,sparseValues,sp=0;const sparse=a.sparse;if(sparse){sparseIndices=view(sparse.indices.bufferView);sparseValues=view(sparse.values.bufferView)}
  const idx=()=>read(sparseIndices,(sparse.indices.byteOffset??0)+sp*sizes[sparse.indices.componentType],sparse.indices.componentType);
  let nonzero=0,nonzeroComponents=0;for(let j=0;j<a.count;j++){const override=sparse&&sp<sparse.count&&idx()===j;let nz=false;for(let k=0;k<n;k++){const v=override?read(sparseValues,(sparse.values.byteOffset??0)+(sp*n+k)*b,a.componentType):base?read(base,(a.byteOffset??0)+j*stride+k*b,a.componentType):0;if(v!==0){nz=true;nonzeroComponents++}}if(nz)nonzero++;if(override)sp++}
  const result={count:a.count,nonzero,nonzeroComponents,denseBytes:a.count*n*b,sparseCount:sparse?.count??0};stats.set(i,result);return result
 }
 const images=(json.images??[]).map((im,i)=>{try{const v=view(im.bufferView),dim=imageSize(v);return {image:i,encodedBytes:v.byteLength,...dim,rgbaMiB:dim.width?MiB(dim.width*dim.height*4):null,rgbaMipMiB:dim.width?MiB(dim.width*dim.height*4*4/3):null}}catch{return {image:i,unsupported:true}}});
 const textureRefs=(json.textures??[]).map((t,i)=>({texture:i,source:t.source??t.extensions?.KHR_texture_basisu?.source??null,sampler:t.sampler??null}));
 const primitives=[];const unique=new Set(),usedAccessors=new Set();let morphBytes=0,allZeroTargets=0,totalTargets=0,nonzero=0,vertices=0,unknownTargets=0;
 for(const [mi,m] of (json.meshes??[]).entries())for(const [pi,p] of (m.primitives??[]).entries()){
  const count=accessors[p.attributes?.POSITION]?.count??0,targets=p.targets??[];const types=new Set(targets.flatMap(t=>Object.keys(t)));const stride=types.has('COLOR_0')?3:types.has('NORMAL')?2:types.has('POSITION')?1:0;const width=Math.min(maxTextureSize,count*stride),height=width?Math.ceil(count*stride/width):0;const packedBytes=width*height*4*4*targets.length;
  // Estimate unique primitive geometry, not per-node or per-avatar duplication.
  const key=JSON.stringify([p.attributes,p.indices,targets,p.mode??4,p.extensions??{}]);const first=!unique.has(key);unique.add(key);if(first)morphBytes+=packedBytes;
  const rows=[];for(const [ti,t] of targets.entries()){const fields={};let zero=true,known=true;for(const [kind,ai] of Object.entries(t)){usedAccessors.add(ai);try{const stat=accessorStat(ai);fields[kind]=stat;if(stat.nonzero)zero=false;if(first){nonzero+=stat.nonzero;vertices+=stat.count}}catch{fields[kind]={unsupported:true};known=false}}
    if(first){totalTargets++;if(!known)unknownTargets++;else if(zero)allZeroTargets++}rows.push({target:ti,allZero:known?zero:null,fields})}
  primitives.push({mesh:mi,primitive:pi,vertices:count,targetCount:targets.length,packedMorphMiB:MiB(packedBytes),uniqueGeometry:first,targets:rows});
 }
 return {fileBytes:buffer.byteLength,images,textures:textureRefs,meshCount:json.meshes?.length??0,primitiveCount:primitives.length,primitives,summary:{uniqueGeometryCount:unique.size,uniqueMorphAccessorCount:usedAccessors.size,uniqueMorphDenseMiB:MiB([...stats.values()].reduce((n,s)=>n+s.denseBytes,0)),potentialMorphGpuMiB:MiB(morphBytes),potentialMorphCpuArrayMiB:MiB(morphBytes),totalTargets,allZeroTargets,unknownTargets,nonzeroVertexFieldRatio:vertices?nonzero/vertices:null,imageRgbaMipMiB:Math.round(images.reduce((n,i)=>n+(i.rgbaMipMiB??0),0)*1000)/1000,unknownImages:images.filter(i=>i.rgbaMipMiB==null).length},limitations:['RGBA mip estimate per embedded image, not measured GPU allocations; texture variants may change this.','Morph estimates use WebGL2 RGBA32F packing, max texture size '+maxTextureSize+'; actual renderer geometry clones/visibility may differ.','No decoded image or renderer is created. Zero targets must not be removed without checking expression bindings.']};
}
