// Dedicated music service. No shared music account; raw credentials never leave the server.
const crypto=require('node:crypto');
const COOKIE='__Host-be_music';
const completedQr=new Map();
const pruneQr=()=>{const now=Date.now();for(const [key,v] of completedQr)if(v.exp<now)completedQr.delete(key);while(completedQr.size>500)completedQr.delete(completedQr.keys().next().value)};
const PHONE_ORIGIN='https://yujin200611080045-lang.github.io';
const ACCOUNT_SESSION='https://be-phone-sync.honeyorchid2.chatgpt.site/session';
const text=(v,max=200)=>typeof v==='string'?v.slice(0,max):'';
const send=(res,status,data)=>res.status(status).json(data);
const fail=(message,status=400)=>Object.assign(new Error(message),{status,publicMessage:true});
function secret(){const s=process.env.MUSIC_SESSION_SECRET||'';if(s.length<32)throw fail('网易云服务尚未配置会话密钥',503);return crypto.createHash('sha256').update(s).digest()}
function seal(value){const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',secret(),iv);return Buffer.concat([iv,cipher.update(JSON.stringify(value)),cipher.final(),cipher.getAuthTag()]).toString('base64url')}
function unseal(value){try{const b=Buffer.from(value,'base64url'),dec=crypto.createDecipheriv('aes-256-gcm',secret(),b.subarray(0,12));dec.setAuthTag(b.subarray(-16));return JSON.parse(Buffer.concat([dec.update(b.subarray(12,-16)),dec.final()]))}catch{return null}}
function cookieValue(req){return (req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||''}
function setCookie(res,value,maxAge){res.setHeader('Set-Cookie',COOKIE+'='+value+'; Path=/; Secure; HttpOnly; SameSite=None; Partitioned; Max-Age='+maxAge)}
async function fetchJson(url,options={}){
 const r=await fetch(url,{signal:AbortSignal.timeout(12000),redirect:'error',...options});
 if(!r.ok)throw fail('上游音乐服务暂时不可用',502);
 const d=await r.json().catch(()=>null);if(!d)throw fail('音乐接口返回格式异常',502);return d
}
async function account(req){
 const auth=req.headers.authorization||'';if(!/^Bearer [^\s]+$/.test(auth))throw fail('请先登录小手机',401);
 try{const u=await fetchJson(ACCOUNT_SESSION,{headers:{Authorization:auth}});if(!u.id)throw Error();return String(u.id)}catch{throw fail('小手机会话无效，请重新登录',401)}
}
function neteaseBase(){const raw=process.env.NETEASE_API_BASE;if(!raw)return '';const url=new URL(raw);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw fail('网易云 API 配置无效',503);return url.href.replace(/\/$/,'')}
const allowedModules={'/login/status':'login_status','/login/qr/key':'login_qr_key','/login/qr/create':'login_qr_create','/login/qr/check':'login_qr_check','/cloudsearch':'cloudsearch','/song/url':'song_url','/song/url/v1':'song_url_v1','/user/playlist':'user_playlist','/likelist':'likelist','/song/detail':'song_detail','/playlist/track/all':'playlist_track_all','/lyric':'lyric'};
async function upstream(path,params={},cookie=''){
 const name=allowedModules[path];if(!name)throw fail('音乐接口不存在',404);
 const base=neteaseBase();
 if(base){
  const url=new URL(base+path);for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));url.searchParams.set('timestamp',String(Date.now()));
  return fetchJson(url,{headers:cookie?{Cookie:cookie}:{}});
 }
 // Only these account/search/playback methods are exposed; no unlock methods.
 const provider=require('@neteasecloudmusicapienhanced/api');
 const result=await provider[name]({...params,cookie});
 if(!result?.body)throw fail('网易云接口返回格式异常',502);
 return result.body;
}
const idParam=v=>{if(!/^\d{1,24}$/.test(String(v||'')))throw fail('歌曲 ID 无效');return String(v)};
const queryParam=v=>{const q=text(v,100).trim();if(!q)throw fail('请输入搜索内容');return q};
// HTTPS is available on NetEase's music CDN; never upgrade an arbitrary host.
function safeMedia(value){try{const u=new URL(value);if(u.username||u.password)return '';if(u.protocol==='http:'&&/(^|\.)(music\.126\.net|music\.163\.com)$/.test(u.hostname))u.protocol='https:';return u.protocol==='https:'?u.href:''}catch{return ''}}
const pageOffset=v=>Math.min(100000,Math.max(0,Math.floor(Number(v)||0)));
const cleanArtist=a=>({name:text(a?.name,200)});
function cleanTrack(t){return {id:t.id,name:text(t.name,256),ar:(t.ar||t.artists||[]).slice(0,16).map(cleanArtist),al:{picUrl:safeMedia(t.al?.picUrl||t.album?.picUrl)},dt:Number(t.dt||t.duration||0),fee:Number(t.fee)||0}}
async function profileFor(cookie){
 if(!cookie)throw fail('请先扫码登录网易云',401);
 const r=await upstream('/login/status',{},cookie),profile=r.data?.profile||r.profile;
 if(!profile?.userId)throw fail('网易云登录已失效，请重新扫码',401);
 return profile;
}
function checkedList(r,key){if(!Array.isArray(r[key])||Number(r.code||200)!==200)throw fail('网易云未能返回收藏数据，请稍后重试',502);return r[key]}
async function playlists(uid,cookie,offset=0){
 const r=await upstream('/user/playlist',{uid,offset,limit:100},cookie);
 const list=checkedList(r,'playlist');
 return {list,more:r.more===true||(r.more==null&&list.length===100)};
}
function cleanPlaylist(p,uid){return {id:String(p.id),name:text(p.name,256),cover:safeMedia(p.coverImgUrl),count:Number(p.trackCount)||0,creator:text(p.creator?.nickname,100),kind:Number(p.specialType)===5&&String(p.creator?.userId)===String(uid)?'likes':String(p.creator?.userId)===String(uid)?'created':'subscribed'}}
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 try{
  const q=req.query||{},action=q.action;
  const origin=req.headers.origin;
  const allowed=new Set([PHONE_ORIGIN,...(process.env.MUSIC_ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean)]);
  if(origin&&!allowed.has(origin))throw fail('不允许此来源',403);
  if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Credentials','true');res.setHeader('Vary','Origin');}
  if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, X-Be-Music-Session');return res.status(204).end()}
  if(action==='health')return send(res,200,{service:'be-music',version:4,configured:(process.env.MUSIC_SESSION_SECRET||'').length>=32});
  if(!['GET','POST'].includes(req.method))return send(res,405,{error:'不支持此请求'});
  const writes=new Set(['qrStart','qrCheck','logout']);
  if(writes.has(action)&&req.method!=='POST')return send(res,405,{error:'请使用 POST'});
  const owner=await account(req);
  if(action==='audiusSearch'||action==='audiusStream'){
   const key=process.env.AUDIUS_API_KEY||'',bearer=process.env.AUDIUS_API_BEARER_TOKEN||'';
   const trackId=text(q.id,128);if(action==='audiusStream'&&!/^[a-zA-Z0-9_-]+$/.test(trackId))throw fail('歌曲 ID 无效');
   const url=new URL('https://api.audius.co/v1'+(action==='audiusSearch'?'/tracks/search':'/tracks/'+encodeURIComponent(trackId)+'/stream'));
   if(action==='audiusSearch'){url.searchParams.set('query',queryParam(q.q));url.searchParams.set('limit','35')}
   url.searchParams.set('app_name','be-pocket-phone');if(key)url.searchParams.set('api_key',key);
   if(action==='audiusStream')return send(res,200,{url:url.href});
   const data=await fetchJson(url,{headers:bearer?{Authorization:'Bearer '+bearer}:{}});
   return send(res,200,{data:Array.isArray(data.data)?data.data.slice(0,50):[]});
  }
  secret();
  const isOwnSession=v=>v?.owner===owner&&v.exp>Date.now()&&typeof v.cookie==='string';
  const headerSession=unseal(text(req.headers['x-be-music-session'],4000));
  const cookieSession=unseal(cookieValue(req));
  const stored=isOwnSession(headerSession)?headerSession:cookieSession;const cookie=isOwnSession(stored)?stored.cookie:'';
  if(action==='status'){
   if(!cookie)return send(res,200,{loggedIn:false});
   const r=await upstream('/login/status',{},cookie),profile=r.data?.profile||r.profile;
   if(!profile&&r.data?.code!==200&&r.code!==200&&r.code!==301&&r.data?.code!==301)throw fail('网易云登录状态暂时无法验证',502);
   return send(res,200,{loggedIn:!!profile?.userId,nickname:text(profile?.nickname,100)});
  }
  if(action==='logout'){setCookie(res,'',0);return send(res,200,{ok:true})}
  if(action==='qrStart'){
   const r=await upstream('/login/qr/key'),key=r.data?.unikey;if(!key)throw fail('无法生成网易云登录二维码',502);
   const qr=await upstream('/login/qr/create',{key,qrimg:true});
   const image=qr.data?.qrimg;if(!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(image||'')||image.length>500000)throw fail('二维码格式异常',502);
   return send(res,200,{key:seal({owner,key,exp:Date.now()+180000}),image});
  }
  if(action==='qrCheck'){
   const ticket=unseal(text(q.key,2000));if(ticket?.owner!==owner||ticket.exp<Date.now()||typeof ticket.key!=='string')throw fail('二维码已过期，请重新扫码');
   pruneQr();
   const cacheKey=crypto.createHash('sha256').update(owner+'|'+ticket.key).digest('hex');
   const cached=completedQr.get(cacheKey);
   if(cached){setCookie(res,cached.value,30*86400);return send(res,200,{code:803,session:cached.value})}
   const r=await upstream('/login/qr/check',{key:ticket.key}),code=Number(r.code);
   if(![800,801,802,803].includes(code))throw fail('网易云扫码状态暂未返回，请稍后重试',502);
   if(code===803){
    const received=text(r.cookie,8000);if(!received)throw fail('网易云没有返回有效会话',502);
    // Only MUSIC_U is needed for authorized music account requests. Never retain the entire login response.
    const session=received.split(';').map(x=>x.trim()).find(x=>x.startsWith('MUSIC_U='));
    if(!session||session.length>3000)throw fail('网易云会话格式不支持',502);
    const value=seal({owner,cookie:session,exp:Date.now()+30*86400000});if(value.length>3800)throw fail('网易云会话超过浏览器安全存储限制',502);
    setCookie(res,value,30*86400);
    // The opaque, authenticated session works even when iOS blocks cross-origin cookies.
    // It is bound to the separately verified small-phone owner; never returns raw MUSIC_U.
    completedQr.set(cacheKey,{value,exp:ticket.exp});pruneQr();
    return send(res,200,{code,session:value});
   }
   return send(res,200,{code});
  }
  if(action==='search'){
   const r=await upstream('/cloudsearch',{keywords:queryParam(q.q),type:1,limit:35},cookie);
   return send(res,200,{tracks:(r.result?.songs||[]).slice(0,35).map(cleanTrack)});
  }
  if(action==='play'){
   const id=idParam(q.id);let r;
   // Use the ordinary authorized bitrate endpoint, avoiding the optional unlock dependency
   // in the newer provider method. Only fall back if the first API itself fails.
   try{r=await upstream('/song/url',{id,br:128000},cookie);if(!Array.isArray(r.data))throw Error('invalid playback response')}
   catch{try{r=await upstream('/song/url/v1',{id,level:'standard',crypto:'weapi'},cookie)}catch{throw fail('网易云播放接口暂时无响应，请重试',502)}}
   if(!Array.isArray(r.data))throw fail('网易云未返回有效播放数据，请重试',502);
   const t=r.data[0];
   // freeTrialPrivilege.resConsumable describes eligibility for a trial, NOT full playback rights.
   // Normal full-length, authorized URLs routinely have resConsumable:false and freeTrialInfo:null.
   // Only accept an actual successful full-stream response, never a trial or an unavailable track.
   if(!t||!Number.isFinite(Number(t.code)))throw fail('网易云播放响应缺少歌曲状态，请重试',502);
   const code=Number(t.code);
   if(code!==200||!t.url){
    console.info('music playback unavailable',{code,hasUrl:!!t.url});
    return send(res,200,{url:null,reason:'网易云未授予该歌曲播放地址（'+code+'），请检查账号权益或歌曲地区可用性'});
   }
   if(t.freeTrialInfo&&t.freeTrialInfo!=='null'){
    console.info('music playback trial only');
    return send(res,200,{url:null,reason:'网易云仅返回试听片段，当前账号未获得完整播放地址'});
   }
   const url=safeMedia(t.url);
   if(!url)throw fail('网易云未提供安全的播放地址',502);
   return send(res,200,{url});
  }
  if(['library','libraryLikes','playlistTracks'].includes(action)){
   const profile=await profileFor(cookie),uid=profile.userId,offset=pageOffset(q.offset);
   if(action==='library'){
    const {list,more}=await playlists(uid,cookie,offset);
    const entries=list.filter(p=>p?.id&&p.creator).map(p=>cleanPlaylist(p,uid)).filter(p=>p.kind!=='likes');
    return send(res,200,{nickname:text(profile.nickname,100),playlists:entries,nextOffset:more?offset+100:null});
   }
   if(action==='libraryLikes'){
    const r=await upstream('/likelist',{uid},cookie),ids=checkedList(r,'ids'),page=ids.slice(offset,offset+50).map(idParam);
    const songs=page.length?checkedList(await upstream('/song/detail',{ids:page.join(',')},cookie),'songs'):[];
    const byId=new Map(songs.map(t=>[String(t.id),t]));
    return send(res,200,{tracks:page.map(id=>byId.get(id)).filter(Boolean).map(cleanTrack),total:ids.length,nextOffset:offset+50<ids.length?offset+50:null});
   }
   const id=idParam(q.id);let found;
   for(let i=0;i<20;i++){const {list,more}=await playlists(uid,cookie,i*100);found=list.find(p=>String(p.id)===id);if(found||!more)break}
   if(!found)throw fail('此歌单不在当前网易云账号收藏中',403);
   const total=Number(found.trackCount)||0;
   const songs=offset<total?checkedList(await upstream('/playlist/track/all',{id,offset,limit:50},cookie),'songs'):[];
   return send(res,200,{tracks:songs.map(cleanTrack),total,nextOffset:offset+50<total?offset+50:null});
  }
  if(action==='lyric'){const r=await upstream('/lyric',{id:idParam(q.id)},cookie);return send(res,200,{lyric:text(r.lrc?.lyric,100000)})}
  return send(res,404,{error:'音乐接口不存在'});
 }catch(e){const action=['status','qrStart','qrCheck','search','play','lyric','logout','health','audiusSearch','audiusStream','library','libraryLikes','playlistTracks'].includes(req.query?.action)?req.query.action:'unknown';const code=e.publicMessage?e.status:502;console.warn('music request failed',action,code);return send(res,code,{error:e.publicMessage?e.message:'音乐服务连接失败，请稍后重试'})}
};
