// One capture at a time; pixel budgets are independent of the normal quality setting.
export function photoBudget({width,height,mobile=false,memory,depth=0,maxTexture=4096,pressure=false}){
 if(!(width>0&&height>0))throw Error('取景画面尚未准备完成');const low=mobile||Number.isFinite(memory)&&memory<=4||pressure;
 const pixels=low?(depth>0?900000:1450000):(depth>0?3000000:4600000);
 const ratio=Math.min(low?1.75:3,Math.sqrt(pixels/(width*height)),maxTexture/Math.max(width,height));
 return {ratio:ratio,pixels,depth:depth>0,format:'image/jpeg',quality:low?.88:.93};
}
export function captureFrame(canvas,format,quality){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('图片编码超时，请重试')),12000);try{canvas.toBlob(blob=>{clearTimeout(timer);blob?resolve(blob):reject(Error('图片编码失败，请重试'))},format,quality)}catch(e){clearTimeout(timer);reject(e)}})}
