// Local GLB image deduplication: exact encoded-byte equality, never resize/reencode.
export function identicalEmbeddedImages(buffer){
 const d=new DataView(buffer);const aliases=new Map();
 if(d.byteLength<20||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==d.byteLength)return aliases;
 let json,binStart=0,binLength=0;
 for(let p=12;p+8<=d.byteLength;){const n=d.getUint32(p,true),t=d.getUint32(p+4,true);p+=8;if(p+n>d.byteLength)return aliases;if(t===0x4e4f534a)json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,p,n)));if(t===0x004e4942){binStart=p;binLength=n}p+=n}
 if(!json||!binLength)return aliases;
 const bins=new Map();
 for(const [i,img] of (json.images??[]).entries()){
  const view=json.bufferViews?.[img.bufferView];
  if(!view||view.buffer!==0||view.extensions||img.uri!==undefined||img.extensions||!['image/png','image/jpeg'].includes(img.mimeType))continue;
  const offset=view.byteOffset??0,length=view.byteLength;
  if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(length)||offset<0||length<=0||offset+length>binLength)continue;
  const data=new Uint8Array(buffer,binStart+offset,length),key=img.mimeType+':'+length;
  let list=bins.get(key);if(!list){list=[];bins.set(key,list)}
  const match=list.find(x=>x.data.every((byte,j)=>byte===data[j]));
  if(match)aliases.set(i,match.i);else list.push({i,data});
 }
 return aliases;
}
// Preserve the original image definitions, texture cache keys, texture IDs,
// sampling, names and material associations. Only source decoding is shared.
// GLTFLoader's loadImageSource cache clones a Texture for subsequent requests,
// and Texture.clone shares the Source, not mutable sampler/transform state.
export function shareIdenticalImageSources(loader,buffer,onAliases=()=>{}){
 const aliases=identicalEmbeddedImages(buffer);onAliases(aliases.size);
 if(!aliases.size)return loader;
 return loader.register(parser=>{
  const original=parser.loadImageSource;
  if(typeof original==='function')parser.loadImageSource=function(index,imageLoader){return original.call(this,aliases.get(index)??index,imageLoader)};
  return {name:'BE_exact_embedded_image_alias'};
 });
}
