// Small synchronous journal deliberately survives WebKit process termination.
// No images, player identities, or other personal data are stored here.
export const photoJournalKey='be-home-photo-journal-v1';
export function createPhotoJournal(storage,now=Date.now){
 if(storage===undefined)try{storage=globalThis.localStorage}catch{}
 let rows=[];try{rows=JSON.parse(storage?.getItem(photoJournalKey)||'[]');if(!Array.isArray(rows))rows=[]}catch{}
 const persist=()=>{try{storage?.setItem(photoJournalKey,JSON.stringify(rows.slice(-8)))}catch{}};
 const last=rows.at(-1);if(last&&!last.finished){last.interrupted=true;persist()}
 let active=null;
 function start(details={}){active={id:String(now())+'-'+Math.random().toString(36).slice(2,8),started:now(),events:[]};rows.push(active);rows=rows.slice(-8);mark('shutter',details);return active.id}
 function mark(stage,details={}){if(!active)return;active.events.push({stage,at:now(),...details});if(active.events.length>32)active.events.shift();active.stage=stage;persist()}
 function finish(ok=true,details={}){if(!active)return;const failedAt=active.stage;mark(ok?'complete':'failed',ok?details:{...details,failedAt});active.finished=now();active.ok=ok;persist();active=null}
 function event(stage,details={}){if(active){const prior=active.stage;mark(stage,details);active.stage=prior;persist()}}
 return {start,mark,finish,event,history:()=>structuredClone(rows),pressure:()=>rows.some(r=>r.interrupted||r.events?.some(e=>e.stage==='context-lost'))};
}
export const photoJournal=createPhotoJournal();
export const photoStages={shutter:'按下快门',render:'渲染成片',readback:'GPU 像素读取',encode:'图片编码',encoded:'图片编码完成',album:'相册写入',thumbnail:'缩略图生成',saved:'照片已写入',release:'资源释放',download:'图片保存到系统',complete:'完成',failed:'失败','context-lost':'WebGL 上下文丢失','page-hide':'页面离开'};
