// Account-local image credentials, deliberately separate from synced phone state.
const defaults={enabled:false,url:'',key:'',model:'',size:'1024x1024',format:'auto'};
const sizes=['1024x1024','1024x1536','1536x1024','512x512','256x256','1792x1024','1024x1792','auto'];
const formats=['auto','b64_json','url'];
const MAX_IMAGE=20*1024*1024;
export function normalizeImageConfig(input={}){
 return {enabled:input.enabled===true,url:String(input.url||'').trim(),key:String(input.key||'').trim(),model:String(input.model||'').trim(),size:sizes.includes(input.size)?input.size:defaults.size,format:formats.includes(input.format)?input.format:'auto'};
}
export function imageEndpoints(raw){
 let u;try{u=new URL(raw)}catch{throw Error('请输入完整的 HTTPS API 地址')}
 if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search)throw Error('请使用不含账号、密钥或查询参数的 HTTPS 地址');
 const path=u.pathname.replace(/\/+$/,'').replace(/\/(?:images\/generations|chat\/completions|models)$/,'');
 const base=u.origin+path;
 return {generation:base+'/images/generations',models:base+'/models'};
}
function validate(config,requireModel=true){
 const endpoints=imageEndpoints(config.url);
 if(!config.key)throw Error('请填写 API Key');
 if(requireModel&&!config.model)throw Error('请填写生图模型名称');
 return endpoints;
}
function imageMime(bytes){
 if(bytes.length>=8&&bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10)return 'image/png';
 if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg';
 if(bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP')return 'image/webp';
 throw Error('服务没有返回有效的 PNG、JPEG 或 WebP 图片');
}
function imageBlob(bytes){if(bytes.length>MAX_IMAGE)throw Error('图片超过 20 MB');return new Blob([bytes],{type:imageMime(bytes)})}
function decodeBase64(value){
 const raw=String(value).replace(/^data:image\/(?:png|jpeg|webp);base64,/i,'').replace(/\s/g,'');
 if(raw.length>Math.ceil(MAX_IMAGE*4/3)+4)throw Error('图片超过 20 MB');
 let decoded;try{decoded=atob(raw)}catch{throw Error('服务返回了无效的图片编码')}
 return imageBlob(Uint8Array.from(decoded,c=>c.charCodeAt(0)));
}
export function createImageService({accountId,storage=globalThis.localStorage,fetcher=globalThis.fetch,onChange=()=>{}}={}){
 const storageKey='be-image-api-v1:'+encodeURIComponent(String(accountId||''));
 let config={...defaults};try{config=normalizeImageConfig(JSON.parse(storage.getItem(storageKey)||'{}')||{})}catch{}
 const ready=()=>{try{validate(config);return config.enabled}catch{return false}};
 async function request(url,options,read,timeout=120000){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{
   let response;try{response=await fetcher(url,{...options,credentials:'omit',redirect:'error',signal:controller.signal})}catch(e){throw Error(e.name==='AbortError'?'请求超时，请稍后重试':'无法连接服务，请检查网络、地址及浏览器跨域（CORS）支持')}
   if(!response.ok)throw Error('服务返回 HTTP '+response.status+'，请检查接口、密钥、模型或额度');
   return await read(response);
  }catch(e){if(e.name==='AbortError')throw Error('请求超时，请稍后重试');throw e}finally{clearTimeout(timer)}
 }
 const auth=c=>({Authorization:'Bearer '+c.key});
 const json=async r=>{try{return await r.json()}catch{throw Error('接口没有返回有效的 JSON')}};
 async function listModels(input=config){
  const c=normalizeImageConfig(input),ep=validate(c,false);
  const result=await request(ep.models,{headers:auth(c)},json,30000);
  if(!Array.isArray(result?.data))throw Error('服务不提供兼容的模型列表，可手动填写模型');
  return [...new Set(result.data.map(x=>x?.id).filter(x=>typeof x==='string'&&x.trim()))].sort();
 }
 async function generate(prompt,input=config){
  const c=normalizeImageConfig(input),ep=validate(c);
  if(!String(prompt||'').trim())throw Error('缺少生图提示词');
  const payload={model:c.model,prompt:String(prompt).trim(),n:1,size:c.size};
  if(c.format!=='auto')payload.response_format=c.format;
  const result=await request(ep.generation,{method:'POST',headers:{...auth(c),'Content-Type':'application/json'},body:JSON.stringify(payload)},async r=>{
   if(/^image\//i.test(r.headers.get('content-type')||''))return imageBlob(new Uint8Array(await r.arrayBuffer()));
   return json(r);
  });
  if(result instanceof Blob)return result;
  const image=result?.data?.[0];
  if(image?.b64_json)return decodeBase64(image.b64_json);
  if(image?.url){
   let url;try{url=new URL(image.url)}catch{throw Error('服务返回了无效的图片链接')}
   if(url.protocol!=='https:'||url.username||url.password)throw Error('图片链接必须是安全 HTTPS 地址');
   return request(url.href,{},async r=>{
    if(Number(r.headers.get('content-length'))>MAX_IMAGE)throw Error('图片超过 20 MB');
    return imageBlob(new Uint8Array(await r.arrayBuffer()));
   },60000);
  }
  throw Error('服务未返回图片，请检查模型是否支持 images/generations');
 }
 return {getConfig:()=>({...config}),ready,listModels,generate,save(input){
  const next=normalizeImageConfig(input);if(next.enabled)validate(next);else if(next.url)imageEndpoints(next.url);
  try{storage.setItem(storageKey,JSON.stringify(next))}catch{throw Error('本机无法保存配置，请检查浏览器储存权限')}
  config=next;onChange();return {...config};
 }};
}
export function installMealImageBridge(target,service){
 const refresh=()=>{if(service.ready())target.__beGenerateMealImage=({prompt})=>service.generate(prompt);else delete target.__beGenerateMealImage};
 refresh();return refresh;
}
