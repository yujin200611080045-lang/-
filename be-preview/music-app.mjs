import {createMusicFloat} from './music-float.mjs?v=4';
import {MUSIC_SERVICE_URL} from './music-service-config.mjs?v=2';
import {normalizeAudius,normalizeNetease,mergeTracks,songKey,formatMusicTime,safeSavedTracks,parseLrc,lyricAt,httpsUrl} from './music-core.mjs?v=1';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const button=(text,fn)=>{const n=el('button',text);n.type='button';n.onclick=fn;return n};
const apiBase=MUSIC_SERVICE_URL;
const audiusBase='https://api.audius.co/v1';
async function json(url,options={}){
 const r=await fetch(url,{cache:'no-store',headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000),...options});
 const data=await r.json().catch(()=>null);
 if(!r.ok||!data){const e=Error(data?.error||(r.ok?'音乐服务返回了非 JSON 响应，正在重新连接':'音乐服务暂时不可用（'+r.status+'）'));e.retryable=r.ok||r.status===429||r.status>=500;e.status=r.status;throw e}
 return data;
}
function makeUrl(base,path,params={}){const u=new URL(base+path,location.origin);for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));return u.href}
export function createMusicApp({shell,accountId,getToken,read,save,close}){
 const player=new Audio();player.preload='metadata';
 const floating=createMusicFloat({toggle:()=>toggle(),step:direction=>step(direction)});let everPlayed=false,disposed=false,lastWidgetState='';
 let root,resultsBox,nowBox,statusBox,lyricBox,loginBox,seek,progress,playButton,qrTimer,active=false,searchId=0,playId=0,queue=[],current=null,lyrics=[],query='',source='all',results=[],notice='',loginLabel='尚未检查',qrGeneration=0,writing=Promise.resolve();
 function report(s){notice=s;if(statusBox?.isConnected)statusBox.textContent=s}
 let readyPromise,readyUntil=0;
 let view='search',searchResults=[],libraryPlaylists=[],libraryTitle='',libraryNext=null,libraryId='',libraryBusy=false,libraryTotal=0,formBox,tabsBox,pageTitle;
 const isLibrary=()=>['library','likes','playlist'].includes(view);
 function drawPage(){
  if(!root?.isConnected)return;
  pageTitle.textContent=view==='library'?'网易云收藏':view==='likes'?'我喜欢的音乐':view==='playlist'?libraryTitle:view==='local'?'本地收藏':'音乐';
  formBox.hidden=view!=='search';
  tabsBox.replaceChildren();
  if(view==='search')tabsBox.append(button('本地收藏',showLocal),button('网易云收藏',()=>loadLibrary('library')));
  else if(view==='local')tabsBox.append(button('返回搜索',showSearch),button('网易云收藏',()=>loadLibrary('library')));
  else if(view==='library')tabsBox.append(button('返回搜索',showSearch),button('刷新收藏',()=>loadLibrary('library')));
  else tabsBox.append(button('‹ 网易云收藏',()=>loadLibrary('library')),button('刷新',()=>loadLibrary(view,libraryId,libraryTitle)));
 }
 function showSearch(){searchId++;view='search';libraryBusy=false;results=searchResults;drawPage();renderResults();report(query?'找到 '+results.length+' 首':'');}
 function showLocal(){searchId++;view='local';libraryBusy=false;results=favorites();drawPage();renderResults();report('本地收藏 '+results.length+' 首')}
 async function loadLibrary(mode,id='',title='',append=false){
  if(append&&libraryBusy)return;
  const requestId=++searchId,offset=append?libraryNext:0;
  if(offset===null)return;
  view=mode;libraryId=id;libraryTitle=title;libraryBusy=true;
  if(!append){results=[];libraryPlaylists=[];libraryNext=null;libraryTotal=0}
  drawPage();renderResults();report(append?'正在加载更多…':'正在读取网易云账号收藏…');
  try{
   const action=mode==='library'?'library':mode==='likes'?'libraryLikes':'playlistTracks';
   const r=await service(action,{offset,...(mode==='playlist'?{id}:{})});
   if(requestId!==searchId)return;
   if(mode==='library'){libraryPlaylists=[...libraryPlaylists,...(r.playlists||[])];report('网易云收藏 · '+(r.nickname||'已登录账号'))}
   else{results=mergeTracks(results,(r.tracks||[]).map(normalizeNetease).filter(Boolean));libraryTotal=r.total||0;report('已加载 '+results.length+' / '+libraryTotal+' 首')}
   libraryNext=Number.isInteger(r.nextOffset)?r.nextOffset:null;
  }catch(e){if(requestId===searchId)report(e.message)}
  finally{if(requestId===searchId){libraryBusy=false;renderResults()}}
 }
 function playlistRow(name,caption,cover,fn){
  const row=el('div',undefined,'beMusicTrack'),art=el('div','♫','beMusicArt'),info=el('div',undefined,'beMusicInfo');
  if(cover){const img=el('img');img.src=cover;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();art.append(img)}
  info.append(el('strong',name),el('small',caption));row.append(art,info,button('打开',fn));return row;
 }
 function moreButton(){if(libraryNext!==null){const more=button(libraryBusy?'加载中…':'加载更多',()=>loadLibrary(view,libraryId,libraryTitle,true));more.disabled=libraryBusy;more.className='beMusicMore';resultsBox.append(more)}}

 const identity=String(accountId||'');
 const keyFor=kind=>'be.music.'+kind+'.'+identity;
 function loadLocal(kind){try{return identity?JSON.parse(localStorage.getItem(keyFor(kind))||'null'):null}catch{return null}}
 function saveLocal(kind,value){try{if(!identity)return;if(value===null)localStorage.removeItem(keyFor(kind));else localStorage.setItem(keyFor(kind),JSON.stringify(value))}catch{}}
 let musicSession=loadLocal('session')?.value||'';
 let pendingQr=loadLocal('qr');
 if(!pendingQr||pendingQr.until<Date.now()){pendingQr=null;saveLocal('qr',null)}
 function warmService(){
  if(Date.now()<readyUntil)return Promise.resolve();
  if(readyPromise)return readyPromise;
  // A free Render service can be asleep. Warm it without sending credentials.
  readyPromise=(async()=>{
   const until=Date.now()+100000;
   while(Date.now()<until){
    try{
     const h=await json(makeUrl(apiBase,'',{action:'health'}),{signal:AbortSignal.timeout(25000),redirect:'error'});
     if(h.service==='be-music'&&h.configured&&h.version>=4){readyUntil=Date.now()+60000;return}
     if(h.service==='be-music'&&!h.configured)throw Error('网易云服务尚未配置');
    }catch(e){if(e.message==='网易云服务尚未配置')throw e}
    await new Promise(r=>setTimeout(r,1500));
   }
   throw Error('网易云服务正在唤醒，请稍后重试');
  })().finally(()=>readyPromise=null);
  return readyPromise;
 }
 async function service(action,params={},method='GET'){
  if(!apiBase)throw Error('网易云后端尚未连接');
  await warmService();
  const token=getToken();
  const headers={Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{})};
  if(musicSession)headers['X-Be-Music-Session']=musicSession;
  try{return await json(makeUrl(apiBase,'',{action,...params}),{method,credentials:'include',headers,redirect:'error',signal:AbortSignal.timeout(35000)})}
  catch(e){if(e.retryable||e.name==='TypeError'||e.name==='TimeoutError')readyUntil=0;throw e}
 }
 function audius(path,params={}){
  return json(makeUrl(audiusBase,path,{app_name:'be-pocket-phone',...params}));
 }
 async function audiusSearch(q){
  try{return ((await audius('/tracks/search',{query:q,limit:35})).data||[]).map(normalizeAudius).filter(Boolean)}
  catch(e){if(!apiBase)throw e;return ((await service('audiusSearch',{q})).data||[]).map(normalizeAudius).filter(Boolean)}
 }
 function favorites(){return safeSavedTracks(read()?.favorites)}
 function updateFavorites(track){
  writing=writing.catch(()=>{}).then(async()=>{
   const before=favorites(),exists=before.some(t=>songKey(t)===songKey(track));
   await save({...read(),favorites:exists?before.filter(t=>songKey(t)!==songKey(track)):[track,...before]});
   if(active){if(view==='local')results=favorites();renderResults();renderNow()}
  }).catch(e=>report(e.message));
 }
 function renderResults(){
  if(!resultsBox?.isConnected)return;
  resultsBox.replaceChildren();
  if(view==='library'){
   resultsBox.append(playlistRow('我喜欢的音乐','网易云账号喜欢的歌曲','',()=>loadLibrary('likes')));
   for(const [kind,title] of [['created','创建的歌单'],['subscribed','收藏的歌单']]){
    const group=libraryPlaylists.filter(p=>p.kind===kind);
    resultsBox.append(el('h3',title,'beMusicLibraryHeading'));
    for(const p of group)resultsBox.append(playlistRow(p.name,p.count+' 首'+(p.creator?' · '+p.creator:''),p.cover,()=>loadLibrary('playlist',p.id,p.name)));
    if(!group.length)resultsBox.append(el('p',libraryBusy?'读取中…':'暂无歌单','beMusicMuted'));
   }
   moreButton();return;
  }
  if(!results.length){resultsBox.append(el('p',libraryBusy?'读取中…':view==='search'?'暂无歌曲。搜索歌名或歌手，或打开收藏。':'暂无歌曲','beMusicMuted'));if(isLibrary())moreButton();return}
  const fav=new Set(favorites().map(songKey));
  for(const track of results){
   const row=el('div',undefined,'beMusicTrack'),art=el('div','♫','beMusicArt');
   if(track.cover){const img=el('img');img.src=track.cover;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.remove();art.append(img)}
   const info=el('div',undefined,'beMusicInfo');info.append(el('strong',track.title),el('small',track.artist+' · '+(track.source==='audius'?'Audius':'网易云')+(track.restricted?' · 受限':track.fee===1?' · 可能需会员':track.fee===4?' · 可能需购买':'')));
   const play=button('播放',()=>start(track,results));play.disabled=track.restricted;
   row.append(art,info,play,button(fav.has(songKey(track))?'♥':'♡',()=>updateFavorites(track)));resultsBox.append(row)
  }
  if(isLibrary())moreButton();
 }
 async function search(){
  view='search';libraryBusy=false;drawPage();const q=query.trim(),id=++searchId;if(!q){results=[];searchResults=[];renderResults();return}
  report('搜索中…');
  const tasks=[];
  if(source!=='netease')tasks.push(['Audius',audiusSearch(q)]);
  if(source!=='audius'&&apiBase)tasks.push(['网易云',service('search',{q}).then(r=>(r.tracks||[]).map(normalizeNetease).filter(Boolean))]);
  if(!tasks.length){results=[];searchResults=[];renderResults();report('网易云后端尚未连接，请切换 Audius');return}
  results=[];searchResults=[];renderResults();
  const received=new Map(),errors=[];let pending=tasks.length;
  await Promise.all(tasks.map(async ([provider,p])=>{
   try{received.set(provider,await p)}catch(e){errors.push(provider+'：'+e.message)}
   finally{
    pending--;if(id!==searchId)return;
    results=mergeTracks(...tasks.map(([name])=>received.get(name)||[]));searchResults=results;renderResults();
    report('找到 '+results.length+' 首'+(pending?' · 另一曲库正在连接…':'')+(errors.length?' · '+errors.join('；'):'')+(!apiBase&&source==='all'?' · Audius 曲库':''));
   }
  }));
 }
 async function start(track,list=queue){
  if(track.restricted){report('此歌曲不提供公开播放');return}
  const id=++playId;player.pause();player.removeAttribute('src');player.load();current=track;queue=mergeTracks(list, [track]);lyrics=[];renderNow();report('正在获取播放地址…');
  try{
   let url;
   if(track.source==='audius'){
    const direct=makeUrl(audiusBase,'/tracks/'+encodeURIComponent(track.id)+'/stream',{app_name:'be-pocket-phone'});
    // Public Audius playback must not wait for the unrelated Netease backend.
    url=direct;
   }
   else{
    let r;
    for(let attempt=0;attempt<2;attempt++){
     try{r=await service('play',{id:track.id});break}
     catch(e){if(id!==playId)return;if(attempt||!(e.retryable||e.name==='TypeError'||e.name==='TimeoutError'))throw e;report('播放接口正在重连…')}
    }
    if(!r.url)throw Error(r.reason||'当前账号没有完整播放权限，或歌曲暂不可用');
    url=httpsUrl(r.url);if(!url)throw Error('播放地址不安全或不可用');
    service('lyric',{id:track.id}).then(data=>{if(id===playId){lyrics=parseLrc(data.lyric);renderNow()}}).catch(()=>{});
   }
   if(id!==playId)return;
   player.src=url;
   try{await player.play();if(id===playId)report('正在播放 · '+track.title)}catch(e){if(id===playId)report(e.name==='NotAllowedError'?'浏览器需要手动点击下方播放按钮':'暂时无法播放该歌曲')}
   if(id!==playId)return;
  }catch(e){if(id===playId)report(e.message)}
 }
 function step(direction){const playable=queue.filter(t=>!t.restricted);if(!playable.length)return;const i=playable.findIndex(t=>current&&songKey(t)===songKey(current));start(playable[(i+direction+playable.length)%playable.length],queue)}
 function toggle(){if(!current)return;if(!player.src){start(current);return}if(player.paused)player.play().catch(()=>report('播放失败，请重新选择歌曲'));else player.pause()}
 function renderNow(){
  syncFloat();if(!nowBox?.isConnected)return;
  nowBox.replaceChildren(el('strong',current?current.title:'尚未播放歌曲'),el('small',current?current.artist:'从搜索结果选择歌曲'));
  const controls=el('div',undefined,'beMusicControls');playButton=button(player.paused?'播放':'暂停',toggle);controls.append(button('上一首',()=>step(-1)),playButton,button('下一首',()=>step(1)));nowBox.append(controls);
  seek=el('input');seek.type='range';seek.min='0';seek.max=String(Number.isFinite(player.duration)?player.duration:1);seek.step='0.1';seek.value=String(player.currentTime||0);seek.disabled=!current||!Number.isFinite(player.duration);seek.setAttribute('aria-label','播放进度');seek.oninput=()=>{if(Number.isFinite(player.duration))player.currentTime=Number(seek.value)};progress=el('small');nowBox.append(seek,progress);
  lyricBox=el('p',undefined,'beMusicLyric');nowBox.append(lyricBox);tick();
 }
 function playbackState(){return {track:current,playing:!disposed&&!!current&&!player.paused&&!player.ended,line:lyrics[lyricAt(lyrics,player.currentTime)]?.text||'',time:player.currentTime,duration:Number.isFinite(player.duration)?player.duration:0}}
 function syncFloat(){
  const state=playbackState();floating.update({...state,visible:!disposed&&!active&&everPlayed});
  const key=JSON.stringify([state.track?songKey(state.track):'',state.playing,state.line]);
  if(key!==lastWidgetState){lastWidgetState=key;window.dispatchEvent(new CustomEvent('be-music-lyric',{detail:state}))}
 }
 function tick(){if(document.hidden)return;syncFloat();if(!active||!progress?.isConnected)return;const d=Number.isFinite(player.duration)?player.duration:0,time=player.currentTime||0;const max=String(d||1);if(seek.max!==max)seek.max=max;if(seek.disabled!==!d)seek.disabled=!d;if(Math.abs(Number(seek.value)-time)>=.5)seek.value=String(time);const set=(node,value)=>{if(node.textContent!==value)node.textContent=value};set(progress,formatMusicTime(time)+' / '+formatMusicTime(d));set(playButton,player.paused?'播放':'暂停');set(lyricBox,lyrics[lyricAt(lyrics,time)]?.text||(current?.source==='netease'?'暂无同步歌词':''));}
 ['timeupdate','durationchange','pause','loadedmetadata','seeked','ended'].forEach(e=>player.addEventListener(e,tick));
 for(const event of ['play','pause','ended'])player.addEventListener(event,()=>window.dispatchEvent(new Event('be-music-playback')));
 document.addEventListener('visibilitychange',tick);
 player.addEventListener('play',()=>{everPlayed=true;tick()});
 player.addEventListener('ended',()=>step(1));player.addEventListener('error',()=>{if(current&&player.src)report('歌曲无法播放，可能是来源权限或网络限制')});
 function restoreMusicControls(){
  if(!navigator.mediaSession||!current||player.paused||disposed)return;
  const controls={play:()=>player.play().catch(()=>{}),pause:()=>player.pause(),nexttrack:()=>step(1),previoustrack:()=>step(-1)};
  for(const [action,handler] of Object.entries(controls)){
   try{navigator.mediaSession.setActionHandler(action,handler)}catch{}
  }
  if(window.MediaMetadata){
   const fields={title:current.title,artist:current.artist};
   try{navigator.mediaSession.metadata=new MediaMetadata({...fields,artwork:current.cover?[{src:current.cover}]:[]})}
   catch{navigator.mediaSession.metadata=new MediaMetadata(fields)}
  }
 }
 player.addEventListener('play',restoreMusicControls);
 function stopQr({forget=true}={}){clearTimeout(qrTimer);qrTimer=null;qrGeneration++;if(forget){pendingQr=null;saveLocal('qr',null)}}
 async function status(){
  if(!apiBase){loginLabel='网易云后端未连接 · Audius 可独立使用';if(loginBox?.isConnected)drawLogin();return false}
  loginLabel='网易云连接中…';if(loginBox?.isConnected&&!pendingQr)drawLogin();
  try{
   const sessionAtStart=musicSession;let r;
   for(let attempt=0;attempt<2;attempt++){try{r=await service('status');break}catch(e){if(attempt||!(e.retryable||e.name==='TypeError'||e.name==='TimeoutError'))throw e}}
   if(sessionAtStart!==musicSession)return false;
   loginLabel=r.loggedIn?'已连接网易云'+(r.nickname?' · '+r.nickname:''):'网易云未登录';
   if(r.loggedIn===false&&musicSession){musicSession='';saveLocal('session',null)}
   return !!r.loggedIn
  }
  catch(e){loginLabel=e.message;return false}
  finally{if(loginBox?.isConnected&&!pendingQr)drawLogin()}
 }
 function drawLogin(){
  if(!apiBase){loginBox.replaceChildren(el('small',loginLabel==='尚未检查'?'网易云后端未连接':loginLabel));return}
  loginBox.replaceChildren(el('small',loginLabel),button('扫码登录',login),button('退出网易云',async()=>{stopQr();try{await service('logout',{},'POST');musicSession='';saveLocal('session',null);if(isLibrary())showSearch();if(current?.source==='netease'){playId++;player.pause();player.removeAttribute('src');player.load();current=null;everPlayed=false;renderNow()}await status()}catch(e){report(e.message)}}));
 }
 function showQr(image){
  if(!loginBox?.isConnected)return;
  loginBox.replaceChildren(el('p',image?'使用网易云音乐官方客户端扫码确认':'正在等待网易云扫码确认…'));
  if(image){const img=el('img');img.src=image;img.alt='网易云音乐登录二维码';img.className='beMusicQr';loginBox.append(img)}
  loginBox.append(button('取消',()=>{stopQr();drawLogin()}));
 }
 function pollQr(){
  if(!active||!pendingQr)return;
  const gen=qrGeneration,ticket=pendingQr;
  async function poll(){
   if(!active||gen!==qrGeneration||pendingQr!==ticket)return;
   if(Date.now()>ticket.until){stopQr();drawLogin();report('二维码已过期，请重新扫码');return}
   try{
    const x=await service('qrCheck',{key:ticket.key},'POST');
    if(gen!==qrGeneration||pendingQr!==ticket)return;
    if(x.code===803){
     if(typeof x.session==='string'&&x.session.length<4000){musicSession=x.session;saveLocal('session',{value:musicSession})}
     stopQr();const verified=await status();
     report(verified?'网易云登录成功':'扫码已确认，但账号会话未通过验证，请重试');if(verified&&isLibrary())loadLibrary('library');return
    }
    if(x.code===800){stopQr();drawLogin();report('二维码已过期，请重新扫码');return}
    report(x.code===802?'扫码成功，请在网易云客户端确认':'等待扫码确认…');
    qrTimer=setTimeout(poll,2000)
   }catch(e){
    if(gen!==qrGeneration)return;
    if(e.status===400||e.status===401||e.status===403){stopQr();drawLogin();report(e.message);return}
    report('扫码确认正在恢复连接，请勿重复扫码…');
    qrTimer=setTimeout(poll,3000)
   }
  }
  qrTimer=setTimeout(poll,500)
 }
 async function login(){
  stopQr();const gen=qrGeneration;report('正在连接网易云，首次唤醒可能需要一分钟…');
  try{
   const r=await service('qrStart',{},'POST');if(!active||gen!==qrGeneration)return;
   if(!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(r.image||'')||typeof r.key!=='string')throw Error('二维码服务未返回有效图片');
   pendingQr={key:r.key,until:Date.now()+180000};saveLocal('qr',pendingQr);
   showQr(r.image);report('等待扫码确认…');pollQr();
  }catch(e){if(gen===qrGeneration){drawLogin();report(e.message)}}
 }

 return {
  mount(backLabel="桌面"){
   active=true;syncFloat();root=el('section',undefined,'beMusicPage');const top=el('div',undefined,'beMusicTop');pageTitle=el('h2','音乐');top.append(button('‹ '+backLabel,close),pageTitle);
   const form=formBox=el('form',undefined,'beMusicSearch'),input=el('input');input.type='search';input.placeholder='搜索歌曲或歌手';input.value=query;input.setAttribute('aria-label','搜索歌曲或歌手');input.oninput=()=>query=input.value;
   const filter=el('select');for(const [v,label] of [['all','全部'],['audius','Audius'],['netease','网易云']]){const o=el('option',label);o.value=v;if(v==='netease'&&!apiBase)o.disabled=true;filter.append(o)}filter.value=source;filter.onchange=()=>{source=filter.value;if(query.trim())search()};
   const submit=el('button','搜索');submit.type='submit';form.onsubmit=e=>{e.preventDefault();search()};form.append(input,filter,submit);
   loginBox=el('div',undefined,'beMusicLogin');drawLogin();
   const tabs=tabsBox=el('div',undefined,'beMusicControls');
   statusBox=el('p',notice,'beMusicStatus');statusBox.setAttribute('role','status');resultsBox=el('div',undefined,'beMusicResults');nowBox=el('div',undefined,'beMusicNow');
   root.append(top,form,loginBox,tabs,statusBox,resultsBox,nowBox);shell.replaceChildren(root);drawPage();renderResults();renderNow();if(pendingQr&&pendingQr.until>Date.now()){showQr();pollQr()}else{stopQr();status()}
  },
  unmount(){if(!active)return;active=false;syncFloat();searchId++;libraryBusy=false;stopQr({forget:false});root=resultsBox=nowBox=statusBox=loginBox=lyricBox=seek=progress=playButton=formBox=tabsBox=pageTitle=null;},
  dispose(){disposed=true;document.removeEventListener('visibilitychange',tick);this.unmount();playId++;current=null;player.pause();player.removeAttribute('src');player.load();syncFloat();floating.dispose()},
  getState:playbackState,
 };
}
