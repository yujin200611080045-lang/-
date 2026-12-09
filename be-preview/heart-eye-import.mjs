// The importer contains only UV coordinates and a ZIP parser; no creator assets.
// All decoding/cropping happens privately in the player's browser.
import {rememberFaceTexture} from './homestead/mochi-device.mjs?v=7';
const MAX_ZIP=16*1024*1024,MAX_ENTRY=12*1024*1024;
const needed=new Set(['heart eye.png','heart mask .png','eye mask.png','all texture.png']);
const fail=()=>{throw Error('不是完整的爱心眼原版 ZIP，或文件已损坏。')};
const crc32=bytes=>{let c=~0;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=c>>>1^(-(c&1)&0xedb88320)}return (~c)>>>0};
export async function readHeartZip(blob){
 if(!blob||blob.size>MAX_ZIP||blob.size<22)fail();
 const bytes=new Uint8Array(await blob.arrayBuffer()),v=new DataView(bytes.buffer);
 let end=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===bytes.length){end=i;break}
 if(end<0||v.getUint16(end+4,true)||v.getUint16(end+6,true))fail();
 const count=v.getUint16(end+10,true),offset=v.getUint32(end+16,true),length=v.getUint32(end+12,true);if(count>64||offset+length>end)fail();
 const output=new Map();let p=offset;
 for(let i=0;i<count;i++){
  if(p+46>end||v.getUint32(p,true)!==0x02014b50)fail();
  const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),crc=v.getUint32(p+16,true),comp=v.getUint32(p+20,true),size=v.getUint32(p+24,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),local=v.getUint32(p+42,true);
  if(p+46+nl+xl+cl>end)fail();const path=new TextDecoder().decode(bytes.subarray(p+46,p+46+nl)).replace(/\\/g,'/'),name=path.split('/').pop();p+=46+nl+xl+cl;
  if(!needed.has(name))continue;
  if(output.has(name)||flags&1||size>MAX_ENTRY||size<8||local+30>offset||v.getUint32(local,true)!==0x04034b50)fail();
  const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true);if(start+comp>offset)fail();
  let data=bytes.subarray(start,start+comp);
  if(method===8){let stream;try{stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))}catch{throw Error('当前浏览器不支持 ZIP 解压，请使用新版 Safari / Chrome，或先解压 PNG。')}const reader=stream.getReader(),chunks=[];let total=0;try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>size||total>MAX_ENTRY){await reader.cancel();fail()}chunks.push(value)}}finally{reader.releaseLock()}data=new Uint8Array(total);let n=0;for(const chunk of chunks){data.set(chunk,n);n+=chunk.length}}
  else if(method!==0)fail();
  if(data.length!==size||crc32(data)!==crc||[137,80,78,71,13,10,26,10].some((n,i)=>data[i]!==n))fail();
  output.set(name,new Blob([data],{type:'image/png'}));
 }
 if([...needed].some(n=>!output.has(n)))fail();
 return output
}
// Source atlas contains separate top-left/top-right iris islands; exact observed
// bounds include a few pixels of padding and use the same crops for heart mask.
export const heartCrops=Object.freeze({right:[1045,24,976,1334],left:[2075,24,976,1334]});
async function cropFile(image,bounds,mask,name){
 const [x,y,w,h]=bounds,c=document.createElement('canvas');c.width=384;c.height=Math.round(h*384/w);const ctx=c.getContext('2d');ctx.drawImage(image,x,y,w,h,0,0,c.width,c.height);
 if(mask){const rgba=ctx.getImageData(0,0,c.width,c.height);for(let i=0;i<rgba.data.length;i+=4){const a=Math.round(Math.max(rgba.data[i],rgba.data[i+1],rgba.data[i+2])*rgba.data[i+3]/255);rgba.data[i]=rgba.data[i+1]=rgba.data[i+2]=255;rgba.data[i+3]=a}ctx.putImageData(rgba,0,0)}
 const b=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(!b)fail();return new File([b],name,{type:'image/png'})
}
export async function importHeartEyes(zip){
 const entries=await readHeartZip(zip);const iris=await createImageBitmap(entries.get('heart eye.png')),mask=await createImageBitmap(entries.get('heart mask .png'));
 try{
  if(iris.width!==4096||iris.height!==4096||mask.width!==4096||mask.height!==4096)fail();
  const result={};for(const [side,bounds] of Object.entries(heartCrops)){const irisFile=await rememberFaceTexture(await cropFile(iris,bounds,false,side+'-iris.png')),highlightFile=await rememberFaceTexture(await cropFile(mask,bounds,true,side+'-heart-mask.png'));result[side]={irisFile,highlightFile}}
  return result
 }finally{iris.close();mask.close()}
}
