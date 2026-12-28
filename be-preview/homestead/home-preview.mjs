// Keep the live island and its editor state when opening a preview in standalone mode.
export function openHomePreview(path,title,signal){
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-label',title);
 dialog.style.cssText='margin:0;border:0;width:100%;height:100%;max-width:none;max-height:none;padding:0;background:#fff;color:#222;overflow:hidden';
 const back=document.createElement('button');
 back.type='button';back.textContent='‹ 返回';
 back.style.cssText='border:0;background:white;color:#222;font:16px system-ui;min-height:46px;padding:0 18px';
 const bar=document.createElement('header');
 bar.style.cssText='display:flex;align-items:center;gap:12px;padding-top:env(safe-area-inset-top);border-bottom:1px solid #eee;flex:none';
 bar.append(back,title);
 const frame=document.createElement('iframe');
 frame.title=title;frame.style.cssText='width:100%;flex:1;min-height:0;border:0';
 frame.src=new URL(path,import.meta.url).href;
 dialog.append(bar,frame);
 document.body.append(dialog);
 const close=()=>{dialog.style.display='none';dialog.close()};
 back.onclick=close;
 signal.addEventListener('abort',close,{once:true});
 dialog.onclose=()=>{signal.removeEventListener('abort',close);dialog.remove()};
 dialog.showModal();
 dialog.style.display='flex';dialog.style.flexDirection='column';
}
