import {analyzeGlb} from './avatar-binary-audit.mjs?v=1';
import {restoreMochi,restoreSailor,restorePig,restoreUsagi,restoreHair} from './mochi-device.mjs?v=7';
export async function showAvatarBinaryAudit(){
 const dialog=document.createElement('dialog');dialog.className='phone-panel';dialog.style.cssText='width:min(92vw,540px);max-height:85dvh;overflow:auto;padding:18px';
 const h=document.createElement('h2');h.textContent='人物原始资源分析';
 const p=document.createElement('p');p.textContent='只读本机资源，不打开3D场景、不上传文件。报告仅含尺寸、数量与字节统计。';
 const area=document.createElement('textarea');area.readOnly=true;area.style.cssText='width:100%;height:38dvh;box-sizing:border-box;font-size:12px';area.value='正在逐个检查本机模型…';
 const copy=document.createElement('button');copy.textContent='复制报告';copy.disabled=true;copy.onclick=async()=>{try{await navigator.clipboard.writeText(area.value);p.textContent='已复制报告'}catch{area.focus();area.select();p.textContent='请长按全选并复制'}};
 const close=document.createElement('button');close.textContent='关闭';close.onclick=()=>dialog.close();let cancelled=false;dialog.addEventListener('close',()=>{cancelled=true;dialog.remove()},{once:true});dialog.append(h,p,area,copy,close);document.body.append(dialog);dialog.showModal();
 const report={version:1,resources:{}};for(const [name,restore] of [['body',restoreMochi],['sailor',restoreSailor],['pig',restorePig],['usagi',restoreUsagi],['hair',restoreHair]]){if(cancelled)return;let bytes;try{const file=await restore();if(cancelled)return;if(!file){report.resources[name]={present:false};continue}bytes=await file.arrayBuffer();report.resources[name]=analyzeGlb(bytes)}catch(e){report.resources[name]={error:String(e.message??e)}}finally{if(bytes)new Uint8Array(bytes).fill(0)}await new Promise(r=>setTimeout(r,0))}
 if(cancelled)return;area.value=JSON.stringify(report,null,2);copy.disabled=false;p.textContent='完成。复制报告即可，不需要原始模型文件。';
}
