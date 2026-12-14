// Same-origin, authenticated download of an already-created MiniMax video.
// This endpoint never receives the MiniMax API key and cannot submit generation jobs.
const CHUNK=2*1024*1024, MAX=32*1024*1024;
const SESSIONS={legacy:'https://be-phone-sync.honeyorchid2.chatgpt.site/session',authorized:'https://be-account-service-test.yujinai.workers.dev/session'};
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
function mediaUrl(raw){
 if(typeof raw!=='string'||raw.length>8192)throw fail('视频地址无效');
 let u;try{u=new URL(raw)}catch{throw fail('视频地址无效')}
 const h=u.hostname.toLowerCase();
 // Only vendor-controlled media delivery domains; never arbitrary cloud buckets or URLs.
 const trusted=['filecdn.minimax.chat','filecdn.minimax.cn','filecdn.minimax.io','cdn.minimax.chat','cdn.minimax.cn','cdn.minimax.io','cdn.minimaxi.com'].some(d=>h===d||h.endsWith('.'+d));
 if(u.protocol!=='https:'||u.port||u.username||u.password||u.hash||!trusted)throw fail('暂不支持此视频下载域名：'+h.slice(0,160),422);
 return u;
}
async function auth(req,mode,fetcher){
 const session=Object.hasOwn(SESSIONS,mode)?SESSIONS[mode]:null;
 const token=req.headers.authorization||'';
 if(!session||!/^Bearer [^\s]{16,512}$/.test(token))throw fail('请先登录小手机',401);
 try{const r=await fetcher(session,{headers:{Authorization:token},redirect:'error',signal:AbortSignal.timeout(12000)});if(!r.ok||!(await r.json()).id)throw Error()}catch{throw fail('小手机会话验证失败，请稍后重试',401)}
}
async function getRange(raw,start,fetcher){
 let url=mediaUrl(raw),r;
 for(let i=0;i<4;i++){
  r=await fetcher(url.href,{method:'GET',headers:{Range:'bytes='+start+'-'+(start+CHUNK-1),'Accept-Encoding':'identity'},redirect:'manual',signal:AbortSignal.timeout(25000)});
  if(![301,302,303,307,308].includes(r.status))break;
  await r.body?.cancel();const location=r.headers.get('location');
  if(!location||i===3)throw fail('视频下载重定向异常',502);
  url=mediaUrl(new URL(location,url).href);
 }
 try{
  if(![200,206].includes(r.status))throw fail('视频源暂不可用（HTTP '+r.status+'）',502);
  const type=(r.headers.get('content-type')||'').split(';')[0].toLowerCase();
  if(!['video/mp4','application/octet-stream','binary/octet-stream','video/quicktime','video/webm'].includes(type))throw fail('视频源返回的不是视频文件',502);
  const range=r.headers.get('content-range')?.match(/^bytes (\d+)-(\d+)\/(\d+)$/);
  const length=Number(r.headers.get('content-length'));let end,total;
  if(r.status===206){
   if(!range||+range[1]!==start)throw fail('视频分段返回异常',502);
   end=+range[2];total=+range[3];
  }else{
   if(start!==0||!Number.isSafeInteger(length)||length<1||length>CHUNK)throw fail('视频源不支持分段下载',502);
   total=length;end=length-1;
  }
  if(!Number.isSafeInteger(total)||total<1||total>MAX||end<start||end>=total||end-start+1>CHUNK)throw fail('视频超出本机下载限制或分段异常',413);
  const expected=end-start+1,reader=r.body?.getReader();if(!reader)throw fail('视频为空',502);
  const pieces=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>expected)throw fail('视频分段超出限制',502);pieces.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>{})}
  if(size!==expected)throw fail('视频分段不完整，请重新保存',502);
  return {bytes:Buffer.concat(pieces),start,end,total,type:type.includes('octet-stream')?'video/mp4':type};
 }finally{if(r.body&&!r.body.locked)await r.body.cancel().catch(()=>{})}
}
function createHandler(fetcher=fetch){return async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 try{
  if(req.method!=='POST')throw fail('仅支持 POST',405);
  if(req.headers['sec-fetch-site']==='cross-site')throw fail('不允许跨站请求',403);
  const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
  if(!body||!Number.isSafeInteger(body.start)||body.start<0||body.start>=MAX||body.start%CHUNK)throw fail('视频分段参数无效');
  mediaUrl(body.url);await auth(req,body.mode,fetcher);
  const part=await getRange(body.url,body.start,fetcher);
  res.setHeader('Content-Type',part.type);res.setHeader('Content-Range','bytes '+part.start+'-'+part.end+'/'+part.total);res.setHeader('Content-Length',part.bytes.length);
  res.status(206).end(part.bytes);
 }catch(e){res.status(e.status||502).json({error:e.status?e.message:'视频下载服务暂不可用，请稍后重试'})}
}}
module.exports=createHandler();
module.exports.createHandler=createHandler;
