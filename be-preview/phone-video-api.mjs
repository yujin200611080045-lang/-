import {normalizePetHandAppearance} from './phone-pet-video-prompts.mjs?v=13';
import {isRestLoop} from './phone-pet-loop-review.mjs?v=1';
const DEFAULT={enabled:false,provider:'dmx',url:'https://www.dmxapi.cn/v1',key:'',model:'agnes-video-2.5',seconds:'5',size:'720P',ratio:'1:1'};
export const VIDEO_PROVIDERS={
 dmx:{label:'DMXAPI · Agnes 首尾帧',url:'https://www.dmxapi.cn/v1',model:'agnes-video-2.5',seconds:'5',size:'720P',ratio:'1:1'},
 minimax:{label:'MiniMax · 海螺图生视频',url:'https://api.minimax.cn',model:'MiniMax-Hailuo-02',seconds:'6',size:'512P',ratio:'1:1'},
 dashscope:{label:'阿里云百炼 · 万相图生视频',url:'',model:'wan2.2-i2v-flash',seconds:'5',size:'480P',ratio:'1:1'},
 openai:{label:'OpenAI 兼容 · 视频中转',url:'',model:'',seconds:'4',size:'720x1280',ratio:'1:1'}
};
const safePhoto=s=>typeof s==='string'&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(s);
const MAX_VIDEO_BYTES=32*1024*1024;
const videoMime=type=>typeof type==='string'&&(type.startsWith('video/')||['application/octet-stream','binary/octet-stream'].includes(type.split(';')[0].trim()));
async function sameVideoBytes(a,b){
 if(!a||!b||a.size!==b.size)return false;
 if(a===b)return true;
 for(let offset=0;offset<a.size;offset+=524288){
  const x=new Uint8Array(await a.slice(offset,offset+524288).arrayBuffer());
  const y=new Uint8Array(await b.slice(offset,offset+524288).arrayBuffer());
  if(x.length!==y.length||!x.every((byte,i)=>byte===y[i]))return false;
 }
 return true;
}
const safeUrl=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u:null}catch{return null}};
const load=(s,k,f)=>{try{return JSON.parse(s.getItem(k))??f}catch{return f}};
const taskKey=(scope,pet,age,action,sceneKey)=>JSON.stringify(sceneKey?[scope,pet,age,action,sceneKey]:[scope,pet,age,action]);
function cleanProviderText(value,key){
 if(typeof value!=='string'&&typeof value!=='number')return '';
 let text=String(value);
 if(key)text=text.split(key).join('[密钥已隐藏]');
 return text.replace(/\bsk-[A-Za-z0-9._-]{8,}/gi,'[密钥已隐藏]').replace(/\bBearer\s+[^\s,;]+/gi,'[凭证已隐藏]').replace(/https?:\/\/[^\s<>"']+/gi,'[网址已隐藏]').replace(/\s+/g,' ').trim().slice(0,350);
}
function providerError(data,key,status){
 const v=data?.base_resp??(data?.error&&typeof data.error==='object'?data.error:data?.output&&typeof data.output==='object'?data.output:data);
 const code=cleanProviderText(v?.status_code??v?.code??v?.type??data?.code,key);
 const message=cleanProviderText(v?.status_msg??v?.message??data?.message??(typeof data?.error==='string'?data.error:''),key);
 const details=[code,message].filter(Boolean).join(' · ');
 const clue=(code+' '+message).toLowerCase();
 let hint='';
 if(data?.base_resp&&code==='1008')hint='MiniMax 账户余额不足，请检查按量付费余额。';
 else if(data?.base_resp&&['1004','2049'].includes(code))hint='请检查 MiniMax 按量付费 API Key，不能使用其他厂商或订阅专用密钥。';
 else if(data?.base_resp&&code==='1002')hint='MiniMax 接口限流，请稍后再试。';
 else if(data?.base_resp&&code==='2013')hint='请检查模型 ID、时长、分辨率和参考图片。';
 else if(/arrearage|good standing|insufficient (balance|funds|quota)|overdue|余额不足|欠费|欠款/.test(clue))hint='账户余额不足或欠费，请检查百炼费用与成本；无需更换密钥。';
 else if(/freetieronly|free tier|免费额度/.test(clue))hint='免费额度已耗尽或受限，请检查模型额度及计费设置。';
 else if(/api.key restrictions|model scope|模型权限|not authorized to access/.test(clue))hint='当前 API Key 无权访问所选模型，请核查模型 ID 与密钥授权范围。';
 else if(/unpurchased|not activated|not enabled|未开通/.test(clue))hint='该模型或百炼服务尚未开通，请在服务商控制台检查。';
 else if(status===401||/invalid.api.key|invalid_api_key|unauthorized/.test(clue))hint='请检查 API Key、地域和 API Base URL 是否匹配。';
 else if(status===402)hint='请检查账户余额和计费状态。';
 else if(status===403)hint='服务商拒绝访问，请先核查余额、模型权限和服务开通状态，不要反复提交。';
 else if(status===429)hint='接口可能限流或配额不足，请先核对任务状态。';
 return [status?'视频接口返回 HTTP '+status:'视频任务未成功',details,hint].filter(Boolean).join('：');
}

function normalize(c){
 const provider=Object.hasOwn(VIDEO_PROVIDERS,c.provider)?c.provider:'dmx';
 const url=String(c.url||'').trim().replace(/\/+$/,'');
 if(url&&(!safeUrl(url)||new URL(url).search||new URL(url).hash))throw Error('请输入不含查询参数的 HTTPS API Base URL');
 return {enabled:!!c.enabled,provider,url,key:String(c.key||'').trim(),model:String(c.model||'').trim(),seconds:String(c.seconds||'5').trim(),size:String(c.size||'720P').trim(),ratio:String(c.ratio||'1:1').trim()};
}
function validate(c){
 if(!c.enabled)throw Error('视频生成接口尚未启用');
 if(!c.url)throw Error('请填写视频接口地址');
 if(!safeUrl(c.url)||new URL(c.url).search||new URL(c.url).hash)throw Error('视频接口地址必须为不含查询参数的 HTTPS 地址');
 if(!c.key)throw Error('请填写视频 API Key');
 if(!c.model)throw Error('请填写视频模型 ID');
 if(!/^\d+$/.test(c.seconds)||+c.seconds<1||+c.seconds>30)throw Error('时长需为 1–30 秒的整数');
 if(c.provider==='dmx'&&(+c.seconds<4||+c.seconds>12||!['720P','1080P','1K','2K'].includes(c.size)||!['21:9','16:9','4:3','1:1','3:4','9:16'].includes(c.ratio)))throw Error('Agnes 支持 4–12 秒及 720P/1080P/1K/2K');
 if(c.provider==='dashscope'&&!['480P','720P','1080P'].includes(c.size))throw Error('万相分辨率请填 480P、720P 或 1080P（以模型支持为准）');
 if(c.provider==='minimax'){
  const allowed=c.model==='MiniMax-Hailuo-02'?['512P','768P','1080P']:['MiniMax-Hailuo-2.3','MiniMax-Hailuo-2.3-Fast'].includes(c.model)?['768P','1080P']:[];
  if(!allowed.length)throw Error('海螺图生视频协议支持 MiniMax-Hailuo-02、MiniMax-Hailuo-2.3 和 MiniMax-Hailuo-2.3-Fast');
  if(!allowed.includes(c.size)||!['6','10'].includes(c.seconds)||(c.size==='1080P'&&c.seconds!=='6'))throw Error('海螺支持 6 或 10 秒；1080P 仅支持 6 秒，512P 仅限 Hailuo-02');
 }
 if(c.provider==='openai'&&!/^\d+x\d+$/.test(c.size))throw Error('兼容接口尺寸请填写如 720x1280');
}
function paths(c){
 if(c.provider==='minimax'){
  const prefix=c.url.replace(/\/v1(?:\/video_generation)?$/,'')+'/v1';
  return {submit:prefix+'/video_generation',query:id=>prefix+'/query/video_generation?task_id='+encodeURIComponent(id),retrieve:id=>prefix+'/files/retrieve?file_id='+encodeURIComponent(id),retrieveContent:id=>prefix+'/files/retrieve_content?file_id='+encodeURIComponent(id)};
 }
 if(c.provider==='dashscope'){
  const prefix=c.url.replace(/\/(?:api\/|compatible-mode\/)?v1(?:\/services\/aigc\/video-generation\/video-synthesis)?$/,'')+'/api/v1';
  return {submit:prefix+'/services/aigc/video-generation/video-synthesis',query:id=>prefix+'/tasks/'+encodeURIComponent(id)};
 }
 const prefix=c.url.replace(/\/videos$/,'').replace(/\/v1$/,'')+'/v1/videos';
 return {submit:prefix,query:id=>prefix+'/'+encodeURIComponent(id),content:id=>prefix+'/'+encodeURIComponent(id)+'/content'};
}
function photoBlob(photo){
 const [head,data]=photo.split(',');return new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:head.slice(5,-7)});
}
export function supportsPetVideoEndFrame(c){return c?.provider==='dmx'||(c?.provider==='minimax'&&c.model==='MiniMax-Hailuo-02'&&['768P','1080P'].includes(c.size))}
export function petLoopGenerationBlock(c,action){
 if(!isRestLoop(action)||!c||supportsPetVideoEndFrame(c))return '';
 return c.provider==='minimax'?'当前海螺配置不支持锁定首尾帧，已阻止待机循环的付费生成。可保留原视频，或在确认费用后手动选择 Hailuo-02 的 768P / 1080P。':'当前接口没有已验证的首尾帧支持，已阻止待机循环的付费生成。';
}
function requestBody(c,photo,prompt,loop,endPhoto){
 const last=supportsPetVideoEndFrame(c)?(endPhoto||(loop?photo:null)):null;
 if(c.provider==='minimax')return {body:JSON.stringify({model:c.model,prompt,first_frame_image:photo,...(last?{last_frame_image:last}:{}),duration:+c.seconds,resolution:c.size,prompt_optimizer:false}),headers:{'Content-Type':'application/json'}};
 if(c.provider==='openai'){
  const body=new FormData(),blob=photoBlob(photo);
  body.append('model',c.model);body.append('prompt',prompt);body.append('seconds',c.seconds);body.append('size',c.size);
  body.append('input_reference',blob,'reference.'+(blob.type==='image/jpeg'?'jpg':blob.type.split('/')[1]));
  return {body,headers:{}};
 }
 if(c.provider==='dashscope')return {body:JSON.stringify({model:c.model,input:{prompt,img_url:photo},parameters:{resolution:c.size,duration:+c.seconds,prompt_extend:false}}),headers:{'Content-Type':'application/json','X-DashScope-Async':'enable'}};
 return {body:JSON.stringify({model:c.model,prompt,mode:'keyframe',seconds:c.seconds,size:c.size,aspect_ratio:c.ratio,first_frame:photo,...(last?{last_frame:last}:{})}),headers:{'Content-Type':'application/json'}};
}
function parsed(data){
 const envelope=data?.output||data?.data||data?.result||data;
 const v=Array.isArray(envelope)?envelope[0]:envelope;
 const id=v?.task_id??data?.task_id??v?.id??data?.id;
 const fileId=v?.file_id??data?.file_id;
 const status=String(v?.task_status??v?.status??data?.task_status??data?.status??'').trim().toLowerCase().replace(/[ -]+/g,'_');
 const url=[v?.video_url,v?.url,v?.video?.url,v?.result?.url,v?.result?.video_url,v?.data?.url,v?.videos?.[0]?.url,data?.video_url,data?.url,data?.result?.video_url,data?.result?.url,data?.data?.[0]?.url].find(x=>typeof x==='string'&&safeUrl(x));
 const identifier=value=>typeof value==='string'&&value.trim()?value.trim():Number.isSafeInteger(value)&&value>0?String(value):null;
 return {id:identifier(id),fileId:identifier(fileId),status,url,done:!!url||['completed','succeeded','success','finished','successful','done'].includes(status),failed:['fail','failed','failure','canceled','cancelled','incomplete','error','expired'].includes(status)};
}
// Status text is derived from the provider response, never inferred from elapsed time.
export function videoTaskStatus(job,now=Date.now()){
 if(!job)return {label:'无待查询任务',detail:''};
 const code=String(job.providerStatus||job.status||'').trim();
 const labels={preparing:'准备中',queued:'排队中',queueing:'排队中',pending:'等待处理',processing:'生成中',running:'生成中',in_progress:'生成中',submitted:'已提交',submitting:'正在提交',unconfirmed:'提交状态未确认',completed:'已生成 · 待保存',success:'已生成 · 待保存',succeeded:'已生成 · 待保存',unknown:'状态未识别'};
 const label=job.status==='completed'?'已生成 · 待保存':(Object.hasOwn(labels,code)?labels[code]:'状态未识别');
 const duration=Number.isFinite(job.createdAt)?Math.max(0,Math.floor((now-job.createdAt)/1000)):null;
 const elapsed=duration===null?'':duration<60?duration+' 秒':duration<3600?Math.floor(duration/60)+' 分钟':Math.floor(duration/3600)+' 小时 '+Math.floor(duration%3600/60)+' 分钟';
 const time=Number.isFinite(job.lastCheckedAt)?new Date(job.lastCheckedAt).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}):'尚未记录';
 const detail=['服务商状态：'+label+(label==='状态未识别'&&code&&code!=='unknown'?'（'+code.slice(0,80)+'）':''),elapsed?'已等待 '+elapsed:'','最近查询 '+time].filter(Boolean).join(' · ');
 return {label,detail};
}
function vault(accountId){
 let opening;
 function db(){
  if(!opening){
   opening=new Promise((resolve,reject)=>{
    const req=indexedDB.open('be-pet-videos:'+accountId,1);let blocked=false;
    req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('clips'))req.result.createObjectStore('clips')};
    req.onsuccess=()=>{if(blocked){req.result.close();return}const d=req.result;d.onversionchange=()=>{d.close();opening=null};resolve(d)};
    req.onerror=()=>reject(req.error||Error('无法读取本地视频库'));
    req.onblocked=()=>{blocked=true;reject(Error('本地视频库被占用，请关闭其他小手机窗口后重试'))};
   }).catch(e=>{opening=null;throw e});
  }
  return opening;
 }
 async function run(mode,fn){
  const d=await db();
  return new Promise((resolve,reject)=>{
   let tx,req;try{tx=d.transaction('clips',mode);req=fn(tx.objectStore('clips'))}catch(e){try{tx?.abort()}catch{}reject(e);return}
   tx.oncomplete=()=>resolve(req.result);
   tx.onerror=tx.onabort=()=>reject((req.readyState==='done'?req.error:null)||tx.error||Error('本地视频库操作失败'));
  });
 }
 async function put(k,v){
  // Store bytes on all platforms, including WebKit, instead of relying on Blob cloning.
  // The single IndexedDB put replaces the prior record atomically on commit.
  const {blob,...meta}=v;
  const bytes=await blob.arrayBuffer();
  await run('readwrite',s=>s.put({...meta,bytes,type:blob.type},k));
 }
 return {keys:()=>run('readonly',s=>s.getAllKeys()),get:async k=>{const v=await run('readonly',s=>s.get(k));if(v?.bytes){const {bytes,type,...meta}=v;return {...meta,blob:new Blob([bytes],{type})}}return v},put};
}
export async function downloadPetVideoInApp(url,{fetcher=fetch,getToken,mode,endpoint='https://be-pocket-music.onrender.com/api/pet-video-download',onProgress=()=>{},wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 const token=getToken?.();if(!token)throw Error('请先登录小手机，再保存已生成的视频');
 const CHUNK=2*1024*1024,MAX=MAX_VIDEO_BYTES,parts=[];let start=0,total,type;
 while(total===undefined||start<total){
  let r;
  // A transient download failure must not discard already fetched chunks or
  // submit a new generation task. Retry this read-only range once.
  for(let attempt=0;attempt<2;attempt++){
   try{r=await fetcher(endpoint,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({url,start,mode}),signal:AbortSignal.timeout(100000)})}
   catch{if(attempt===0){await wait(1200);continue}throw Error('视频下载服务连接失败或正在启动，请稍后点击重新保存')}
   if(r.ok)break;
   const data=await r.json().catch(()=>null);
   if(attempt===0&&[429,500,502,503,504].includes(r.status)){await wait(1200);continue}
   throw Error(data?.error||'小手机下载服务返回 HTTP '+r.status);
  }
  const range=r.headers.get('content-range')?.match(/^bytes (\d+)-(\d+)\/(\d+)$/);
  if(r.status!==206||!range||+range[1]!==start||+range[3]>MAX||+range[3]<1||+range[2]<start||+range[2]>=+range[3]||(+range[2]-start+1>CHUNK&&!(start===0&&+range[2]+1===+range[3]))||(total!==undefined&&total!==+range[3]))throw Error('视频分段校验失败，请重新保存');
  total=+range[3];const end=+range[2];if(end+1<total&&end-start+1!==CHUNK)throw Error('视频分段不完整');
  const blob=await r.blob();if(blob.size!==end-start+1||!blob.type.startsWith('video/'))throw Error('视频分段数据不完整');
  if(type&&blob.type!==type)throw Error('视频文件格式不一致');type=blob.type;parts.push(blob);start=end+1;onProgress(start,total);
 }
 return new Blob(parts,{type});
}
export function createVideoService({accountId,storage=localStorage,fetcher=fetch,clipStore=vault(accountId),downloadProxy,wait=ms=>new Promise(r=>setTimeout(r,ms)),polls=12}={}){
 const configKey='be-video-config:'+accountId,jobKey='be-video-task:'+accountId,appearanceKey='be-pet-hand-appearance:'+accountId,disabledKey='be-pet-video-disabled:'+accountId,historyKey='be-pet-video-history:'+accountId,reviewKey='be-pet-video-loop-review:'+accountId;
 let running=false,progressText='';
 const progress=message=>{progressText=message};
 const getConfig=()=>({...DEFAULT,...load(storage,configKey,{})});
 const pending=()=>load(storage,jobKey,null);
 const disabledClips=()=>{const v=load(storage,disabledKey,[]);return new Set(Array.isArray(v)?v:[])};
 const isClipDisabled=key=>disabledClips().has(key);
 async function setClipEnabled(key,enabled){if(!(await clipStore.get(key)))throw Error('没有找到已保存的视频');const keys=disabledClips();if(enabled)keys.delete(key);else keys.add(key);storage.setItem(disabledKey,JSON.stringify([...keys]))}
 const loopSlot=k=>{try{return isRestLoop(JSON.parse(k)[3])}catch{return false}};
 const reviews=()=>{const v=load(storage,reviewKey,{});return v&&typeof v==='object'&&!Array.isArray(v)?v:{}};
 const reviewToken=clip=>clip?.blob?String(clip.revision||JSON.stringify([clip.taskId||null,clip.fileId||null,clip.createdAt||null,clip.blob.size])):null;
 async function isLoopApproved(key){if(!loopSlot(key))return true;const review=reviews()[key];if(!review)return false;return review===reviewToken(await clipStore.get(key))}
 async function approveLoop(key,token){
  if(running||pending())throw Error('请先完成当前任务');
  if(!loopSlot(key)||!token||reviewToken(await clipStore.get(key))!==token)throw Error('视频版本已经改变，请重新检查');
  const saved=reviews();saved[key]=token;storage.setItem(reviewKey,JSON.stringify(saved));
 }
 async function usableKeys(){const disabled=disabledClips(),keys=(await clipStore.keys()).filter(k=>!disabled.has(k)),out=[];for(const k of keys)if(await isLoopApproved(k))out.push(k);return out}
 const getHandAppearance=()=>normalizePetHandAppearance(load(storage,appearanceKey,null));
 const saveHandAppearance=value=>{const next=normalizePetHandAppearance(value);storage.setItem(appearanceKey,JSON.stringify(next));return next};
 const history=()=>{const data=load(storage,historyKey,[]);return Array.isArray(data)?data:[]};
 function rememberJob(job,status=job?.status){
  if(!job?.id)return;
  const row={id:job.id,clipKey:job.clipKey,scope:job.scope,petId:job.petId,age:job.age,action:job.action,sceneKey:job.sceneKey,sceneLabel:job.sceneLabel,provider:job.provider,url:job.url,model:job.model,prompt:String(job.prompt||'').slice(0,4000),loop:!!job.loop,createdAt:job.createdAt,updatedAt:Date.now(),status,fileId:job.fileId||null};
  const rows=history().filter(x=>!(x.id===row.id&&x.provider===row.provider&&x.url===row.url));
  storage.setItem(historyKey,JSON.stringify([row,...rows].slice(0,40)));
 }
 function writeJob(job){
  if(!job){storage.removeItem(jobKey);return}
  storage.setItem(jobKey,JSON.stringify(job));
  // The pending lock remains authoritative if the separate history cannot be written.
  try{rememberJob(job)}catch{}
 }
 const finishJob=(job,status)=>{try{rememberJob(job,status)}catch{}writeJob(null)};

 function save(c){if(running||pending())throw Error('请先完成或核对当前视频任务再修改接口');const next=normalize(c);if(next.enabled)validate(next);storage.setItem(configKey,JSON.stringify(next));return next}
 function readiness(){try{validate(getConfig());return {ready:true,reason:''}}catch(e){return {ready:false,reason:e.message}}}
 function ready(){return readiness().ready}
 async function request(url,{key,method='GET',headers={},body}={}){
  let res;try{res=await fetcher(url,{method,headers:{...headers,...(key?{Authorization:'Bearer '+key}:{})},body,credentials:'omit',cache:'no-store',redirect:key?'error':'follow',signal:AbortSignal.timeout(90000)})}catch{throw Error('网络或跨域请求失败，请检查接口地址与 CORS 支持；未自动重试生成')}
  if(!res.ok){let data=null;try{data=await res.json()}catch{}const e=Error(providerError(data,key,res.status));e.http=res.status;throw e}return res;
 }
 async function json(url,opts){
  const r=await request(url,opts);let data;try{data=await r.json()}catch{throw Error('接口没有返回有效的 JSON')}
  // MiniMax reports business errors even for HTTP 200. Do not treat a rejected task as a successful submission.
  if(data?.base_resp?.status_code!=null&&String(data.base_resp.status_code)!=='0'){
   const e=Error(providerError(data,opts?.key));e.providerCode=String(data.base_resp.status_code);throw e;
  }
  return data;
 }
 async function download(job,c,result){
  let url=result.url||job.resultUrl;
  const fileId=result.fileId||job.fileId,endpoint=paths(c);
  let metadataError;
  progress('正在取回已生成的原视频…');
  if(c.provider==='minimax'&&fileId){
   // Refresh the result address; a previously generated file can also be retrieved
   // directly by ID through MiniMax's authenticated file-content endpoint.
   try{
    const data=await json(endpoint.retrieve(fileId),{key:c.key});
    if(!safeUrl(data?.file?.download_url))throw Error('MiniMax 未返回有效的视频下载地址');
    if(data.file.file_id!=null&&String(data.file.file_id)!==String(fileId)){const e=Error('返回的视频文件编号不匹配，原任务已保留');e.fileMismatch=true;throw e}
    url=data.file.download_url;
    writeJob({...job,status:'completed',fileId,resultUrl:url});
   }catch(e){if(e.fileMismatch)throw e;metadataError=e}
  }
  if(url&&!safeUrl(url))throw Error('视频地址不安全');
  const readVideo=async(res)=>{
   const range=res.headers.get('content-range');
   if(res.status===206||range)throw Error('视频源仅返回部分文件，需要完整下载');
   const length=Number(res.headers.get('content-length'));
   if(length>MAX_VIDEO_BYTES)throw Error('视频超过 32 MB 本机保存限制');
   const blob=await res.blob();
   if(!blob.size||!videoMime(blob.type))throw Error('接口返回的不是视频文件');
   if(blob.size>MAX_VIDEO_BYTES)throw Error('视频超过 32 MB 本机保存限制');
   if(length>0&&!res.headers.get('content-encoding')&&blob.size!==length)throw Error('视频下载不完整');
   return blob;
  };
  let blob,downloadError;
  if(url||endpoint.content){
   progress('正在直接下载原视频…');
   try{blob=await readVideo(await request(url||endpoint.content(job.id),url?{}:{key:c.key}))}
   catch(e){downloadError=e}
  }
  if(!blob&&c.provider==='minimax'&&fileId){
   // GET only, with the key sent solely to the original configured MiniMax API.
   // request() rejects redirects carrying credentials; never send the key to a CDN.
   progress('正在通过服务商文件接口取回原视频…');
   try{blob=await readVideo(await request(endpoint.retrieveContent(fileId),{key:c.key}))}catch(e){downloadError=downloadError||e}
  }
  if(!blob&&c.provider==='minimax'&&url&&downloadProxy){
   // Only retrieve the existing signed result; this never submits a generation job.
   progress('正在通过小手机下载服务取回原视频…');
   blob=await downloadProxy(url,{onProgress:(done,total)=>progress('正在下载已生成的视频 · '+Math.floor(done/total*100)+'%')});
  }
  if(!blob)throw downloadError||metadataError||Error('生成完成，但没有可下载的视频地址');
  return saveClip({...job,fileId:fileId||job.fileId},blob);
 }
 async function saveClip(job,blob){
  if(!blob.size||!videoMime(blob.type))throw Error('请选择有效的视频文件');
  if(blob.size>MAX_VIDEO_BYTES)throw Error('视频超过 32 MB 本机保存限制');
  progress('下载完成，正在写入本机视频库…');
  if(!blob.type.startsWith('video/'))blob=new Blob([blob],{type:'video/mp4'});
  const previous=await clipStore.get(job.clipKey);
  if(job.id&&job.fileId&&previous?.taskId&&previous.taskId!==job.id&&previous.fileId===job.fileId)throw Error('服务商返回了旧任务的视频文件编号，未覆盖旧视频；请查询新任务。');
  if(job.id&&previous?.blob&&previous.taskId!==job.id&&await sameVideoBytes(previous.blob,blob))throw Error('新任务下载的文件与旧视频字节完全相同，未覆盖旧视频。请核对服务商原任务或导入正确的原视频。');
  const revision=globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
  const record={blob,prompt:job.prompt,createdAt:Date.now(),model:job.model,loop:job.loop,revision,taskId:job.id||null,fileId:job.fileId||null,provider:job.provider||null};
  try{await clipStore.put(job.clipKey,record)}
  catch(e){throw Error(e.name==='QuotaExceededError'?'设备存储空间不足，旧视频未覆盖；原任务已保留，请释放空间后重新保存':'本机视频库写入失败，原任务仍可找回')}
  try{
   const stored=await clipStore.get(job.clipKey);
   if(stored?.revision!==revision||stored?.taskId!==record.taskId||stored?.blob?.size!==blob.size)throw Error('读取到旧版本或缺少文件');
   // Compare the committed binary in bounded chunks; never accept a stale blob simply because its key exists.
   if(!await sameVideoBytes(stored.blob,blob))throw Error('保存内容校验不一致');
  }catch(e){
   if(previous)try{await clipStore.put(job.clipKey,previous)}catch{}
   throw Error('新视频本机回读校验失败，未确认替换。请继续找回原任务，无需重新生成。');
  }
  // The new revision is usable even when the previous revision was disabled.
  const disabled=disabledClips();if(disabled.delete(job.clipKey))storage.setItem(disabledKey,JSON.stringify([...disabled]));
  // Keep the task identifier after successful replacement so it can be retrieved without another paid POST.
  if(job.id)try{rememberJob({...job,fileId:record.fileId},'saved')}catch{throw Error('新视频已写入，但任务记录无法保存；原任务仍保留，请释放设备存储后再查询。')}
  const pendingJob=pending();
  if(pendingJob?.clipKey===job.clipKey)writeJob(null);
  return {status:'completed',revision,taskId:record.taskId,replaced:!!previous,requiresReview:loopSlot(job.clipKey)};
 }
 async function check(job,c,first,limit=polls){
  let result=first;
  for(let n=0;n<limit;n++){
   if(!result){
    progress('正在查询服务商任务状态…');result=parsed(await json(paths(c).query(job.id),{key:c.key}));
    if(result.id&&result.id!==job.id)throw Error('查询返回的任务编号不匹配');
    job={...job,lastCheckedAt:Date.now()};
   }
   const providerStatus=cleanProviderText(result.status,c.key).slice(0,80)||'unknown';
   job={...job,providerStatus};
   if(result.failed){finishJob(job,'failed');throw Error('视频生成失败（'+result.status+'），没有覆盖旧视频')}
   if(result.done){
    job={...job,status:'completed',fileId:result.fileId||job.fileId||null,resultUrl:result.url||job.resultUrl||null};writeJob(job);
    return download(job,c,result);
   }
   job={...job,status:providerStatus};writeJob(job);
   progress(videoTaskStatus(job).detail);
   if(n+1<limit)await wait(10000);result=null;
  }
  return {status:'pending',providerStatus:job.providerStatus,lastCheckedAt:job.lastCheckedAt};
 }
 async function exclusive(fn){
  if(running)throw Error('已有视频任务正在处理');
  running=true;progressText='处理中…';
  try{
   if(globalThis.navigator?.locks?.request)return await navigator.locks.request('be-pet-video:'+accountId,{ifAvailable:true},lock=>{if(!lock)throw Error('另一个页面正在处理视频任务');return fn()});
   return await fn();
  }finally{running=false;progressText=''}
 }
 async function generate({scope,petId,age,action,photo,prompt,loop=false,endPhoto,sceneKey,sceneLabel}){
  return exclusive(async()=>{
   if(pending())throw Error('请先查询或核对上一段视频任务');
   const c=getConfig();validate(c);
   if(!scope||!petId||![0,1,2].includes(age)||!action||!safePhoto(photo)||!String(prompt||'').trim())throw Error('缺少已确认的成长照片或动作提示词');
   if(endPhoto!=null&&!safePhoto(endPhoto))throw Error('结束参考帧无效');
   const block=petLoopGenerationBlock(c,action);if(block)throw Error(block);
   if(isRestLoop(action)){loop=true;endPhoto=photo;}
   const submittedPrompt=c.provider==='minimax'&&!String(prompt).trim().startsWith('[Static shot]')?'[Static shot] '+String(prompt).trim():String(prompt).trim();
   let job={clipKey:taskKey(scope,petId,age,action,sceneKey),scope,petId,age,action,...(sceneKey?{sceneKey,sceneLabel}:{}),prompt:submittedPrompt,loop,provider:c.provider,url:c.url,model:c.model,status:'submitting',createdAt:Date.now()};
   const body=requestBody(c,photo,job.prompt,loop,endPhoto);writeJob(job);progress('正在提交视频生成任务…');
   let result;
   try{result=parsed(await json(paths(c).submit,{method:'POST',key:c.key,...body}))}
   catch(e){if([400,401,403,404,405,413,415,422].includes(e.http)||(c.provider==='minimax'&&['1002','1004','1008','1026','2013','2049'].includes(e.providerCode)))writeJob(null);else writeJob({...job,status:'unconfirmed'});throw e}
   if(result.failed){writeJob(null);throw Error('视频接口拒绝了任务')}
   if(!result.id&&!result.url){writeJob({...job,status:'unconfirmed'});throw Error('没有收到任务编号。请先在服务商后台核对是否已扣费，勿重复提交。')}
   job={...job,id:result.id,status:result.status||'queued',fileId:result.fileId||null,resultUrl:result.url||null};writeJob(job);
   return check(job,c,result);
  });
 }
 async function resume({once=false}={}){return exclusive(async()=>{
  const job=pending();if(!job)throw Error('没有待查询的任务');
  if(!job.id&&!job.resultUrl)throw Error('任务编号未知，请在服务商后台核对后再处理');
  const c=getConfig();validate(c);if(c.provider!==job.provider||c.url!==job.url||c.model!==job.model)throw Error('请使用发起任务时的接口配置');
  if(job.status==='completed'&&(c.provider!=='minimax'||job.fileId||job.resultUrl))return download(job,c,{url:job.resultUrl,fileId:job.fileId});
  return check(job,c,undefined,once?1:polls);
 })}
 async function recover(id){return exclusive(async()=>{
  const job=pending();if(!job||job.id)throw Error('当前没有待补录的任务');if(!id||!String(id).trim())throw Error('请输入服务商任务编号');
  writeJob({...job,id:String(id).trim(),status:'queued'});
 })}
 async function recoverExisting({scope,petId,age,action,sceneKey,sceneLabel,id,prompt='',loop=false}){
  return exclusive(async()=>{
   if(pending())throw Error('请先查询或核对当前任务');
   const c=getConfig();validate(c);
   id=String(id||'').trim();
   if(!id||! /^[A-Za-z0-9_-]{1,200}$/.test(id)||!scope||!petId||![0,1,2].includes(age)||!action)throw Error('请输入正确任务编号并选择对应动作');
   const clipKey=taskKey(scope,petId,age,action,sceneKey);
   const known=history().find(t=>t.id===id&&t.provider===c.provider&&t.url===c.url);
   if(known&&known.clipKey!==clipKey)throw Error('该任务属于其他宠物、成长阶段或参考照，请切换到对应动作后找回');
   if(known&&known.model!==c.model)throw Error('请使用该任务原来的视频模型设置');
   const job={...(known||{}),clipKey,scope,petId,age,action,sceneKey,sceneLabel,id,prompt:known?.prompt||prompt,loop:known?.loop??loop,provider:c.provider,url:c.url,model:c.model,status:'queued',createdAt:known?.createdAt||Date.now()};
   writeJob(job);
   return check(job,c,undefined,1);
  });
 }
 async function importResult(blob,{verified=false}={}){return exclusive(async()=>{const job=pending();if(!job||job.status!=='completed'&&!(verified&&job.id))throw Error('请确认这是对应任务已完成的原视频');return saveClip(job,blob)})}
 async function importSavedClip({scope,petId,age,action,sceneKey,sceneLabel,prompt='',loop=false,blob}){
  return exclusive(async()=>{
   if(pending())throw Error('请先处理当前任务');
   if(!scope||!petId||![0,1,2].includes(age)||!action||!blob)throw Error('请选择对应动作的原视频文件');
   return saveClip({clipKey:taskKey(scope,petId,age,action,sceneKey),scope,petId,age,action,sceneKey,sceneLabel,prompt,loop,model:'本地导入'},blob);
  });
 }
 function abandon(){return exclusive(async()=>{const job=pending();if(job)finishJob(job,'abandoned')})}
 return {getConfig,save,getHandAppearance,saveHandAppearance,ready,readiness,pending,busy:()=>running,progress:()=>progressText,generate,resume,recover,recoverExisting,abandon,importResult,importSavedClip,history,keys:()=>clipStore.keys(),usableKeys,isLoopApproved,approveLoop,reviewToken,isClipDisabled,setClipEnabled,get:(scope,petId,age,action,sceneKey)=>clipStore.get(taskKey(scope,petId,age,action,sceneKey)),taskKey};
}
