// One capture at a time; pixel budgets are independent of the normal quality setting.
export function photoBudget({width,height,mobile=false,memory,depth=0,maxTexture=4096,pressure=false}){
 if(!(width>0&&height>0))throw Error('取景画面尚未准备完成');const low=mobile||Number.isFinite(memory)&&memory<=4||pressure;
 const pixels=low?(depth>0?900000:1450000):(depth>0?3000000:4600000);
 const ratio=Math.min(low?1.75:3,Math.sqrt(pixels/(width*height)),maxTexture/Math.max(width,height));
 return {ratio:ratio,pixels,depth:depth>0,format:'image/jpeg',quality:low?.88:.93};
}
export function captureFrame(canvas,format,quality){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('图片编码超时，请重试')),12000);try{canvas.toBlob(blob=>{clearTimeout(timer);blob?resolve(blob):reject(Error('图片编码失败，请重试'))},format,quality)}catch(e){clearTimeout(timer);reject(e)}})}

// Take one bounded CPU-backed snapshot and release the live renderer BEFORE
// asynchronous encoding. The caller can continue animating during toBlob.
export function snapshotFrame(source,{mobile=false,pressure=false,filter='none',makeCanvas=()=>document.createElement('canvas')}={}){
 const limit=mobile?(pressure?260000:420000):1400000,ratio=Math.min(1,Math.sqrt(limit/(source.width*source.height)));
 if(!Number.isFinite(ratio)||ratio<=0)throw Error('无可用取景画面');
 const c=makeCanvas();c.width=Math.max(1,Math.floor(source.width*ratio));c.height=Math.max(1,Math.floor(source.height*ratio));
 try{const ctx=c.getContext('2d',{alpha:false});if(!ctx)throw Error('图片缓冲区不足');ctx.drawImage(source,0,0,c.width,c.height);
 if(filter==='warm'||filter==='cool'){ctx.globalCompositeOperation='soft-light';ctx.fillStyle=filter==='warm'?'rgba(255,194,130,.20)':'rgba(166,211,250,.16)';ctx.fillRect(0,0,c.width,c.height)}
 return c}catch(e){c.width=c.height=1;throw e}
}
