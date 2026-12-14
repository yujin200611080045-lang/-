// Account-local image credentials, deliberately separate from synced phone state.
// Global photographic direction, independent of each role's scene description.
const PREVIOUS_IMAGE_STYLE_PROMPT='自然真实的日常生活摄影，像普通人用手机随手拍下的一张照片，而不是商业广告或精修写真。以画面描述为准，保留生活场景本来的细节、物品形态与人物特征；如果画面中有人物，呈现真实人像、自然的皮肤纹理、表情与姿态，不刻意摆拍。使用现场自然光或普通室内照明，色彩自然，保留恰当的阴影和曝光变化，构图随意但合理，可有日常生活痕迹。食物与物品具有真实质感，不刻意布景，不凭空添加人物、文字或无关物品。避免动漫、插画、3D渲染、塑料质感、过度磨皮、夸张滤镜和过强的电影感。';
export const DEFAULT_IMAGE_STYLE_PROMPT='自然真实的日常生活摄影，像本人用手机随手拍下的照片，不追求商业广告或精修写真的效果。忠实呈现当次画面描述中的人物、地点、生活条件、环境、餐食与物品，不擅自把环境统一成普通家庭、豪华餐厅或任何固定风格。可以在合理范围内呈现与场景相符的少量日常用品、使用痕迹、自然的摆放方式和背景细节，但不强行添加固定道具，不将生活感等同于杂乱、简陋或刻意精致。如果有人物，保持真实人像、自然皮肤纹理、表情与姿态。以现场光线为准，保留自然的色彩、阴影、曝光和真实材质；构图随意但合理，不刻意摆拍或套用统一角度。不凭空添加无关人物、文字、水印或与设定冲突的物品。避免动漫、插画、3D渲染、塑料质感、过度磨皮、夸张滤镜和过强的电影感。';
export const IMAGE_STYLE_PROMPT_LIMIT=4000;
const defaults={enabled:false,url:'',key:'',model:'',size:'1024x1024',format:'auto',stylePrompt:DEFAULT_IMAGE_STYLE_PROMPT};
const sizes=['1024x1024','1024x1536','1536x1024','512x512','256x256','1792x1024','1024x1792','auto'];
const formats=['auto','b64_json','url'];
const MAX_IMAGE=20*1024*1024;
export function normalizeImageConfig(input={}){
 return {enabled:input.enabled===true,url:String(input.url||'').trim(),key:String(input.key||'').trim(),model:String(input.model||'').trim(),size:sizes.includes(input.size)?input.size:defaults.size,format:formats.includes(input.format)?input.format:'auto',stylePrompt:typeof input.stylePrompt==='string'&&input.stylePrompt!==PREVIOUS_IMAGE_STYLE_PROMPT?input.stylePrompt.slice(0,IMAGE_STYLE_PROMPT_LIMIT):DEFAULT_IMAGE_STYLE_PROMPT};
}
export function buildImagePrompt(scene,stylePrompt=DEFAULT_IMAGE_STYLE_PROMPT){
 const description=String(scene||'').trim();
 if(!description)throw Error('缺少生图提示词');
 const style=String(stylePrompt||'').trim();
 return style?description+'\n\n【画面风格】\n'+style:description;
}
export function imageEndpoints(raw){
 let u;try{u=new URL(raw)}catch{throw Error('请输入完整的 HTTPS API 地址')}
 if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search)throw Error('请使用不含账号、密钥或查询参数的 HTTPS 地址');
 const path=u.pathname.replace(/\/+$/,'').replace(/\/(?:images\/(?:generations|edits)|chat\/completions|models)$/,'');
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
 async function generate(prompt,input=config,reference=null){
  const c=normalizeImageConfig(input),ep=validate(c);
  const payload={model:c.model,prompt:buildImagePrompt(prompt,c.stylePrompt),n:1,size:c.size};
  if(c.format!=='auto')payload.response_format=c.format;
  let endpoint=ep.generation,options={method:'POST',headers:{...auth(c),'Content-Type':'application/json'},body:JSON.stringify(payload)};
  if(reference){
   if(!(reference instanceof Blob)||!/^image\/(png|jpeg|webp)$/.test(reference.type)||reference.size>MAX_IMAGE)throw Error('参考图格式无效');
   const body=new FormData();
   for(const [key,value] of Object.entries(payload))body.set(key,String(value));
   body.set('image',reference,'pet-reference.'+reference.type.split('/')[1]);
   endpoint=ep.generation.replace(/generations$/,'edits');
   options={method:'POST',headers:auth(c),body};
  }
  const result=await request(endpoint,options,async r=>{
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
 return {getConfig:()=>({...config}),ready,listModels,generate,edit:(prompt,reference)=>generate(prompt,config,reference),save(input){
  const next=normalizeImageConfig(input);if(next.enabled)validate(next);else if(next.url)imageEndpoints(next.url);
  try{storage.setItem(storageKey,JSON.stringify(next))}catch{throw Error('本机无法保存配置，请检查浏览器储存权限')}
  config=next;onChange();return {...config};
 }};
}
export function installMealImageBridge(target,service){
 const refresh=()=>{if(service.ready())target.__beGenerateMealImage=({prompt})=>service.generate(prompt);else delete target.__beGenerateMealImage};
 refresh();return refresh;
}
