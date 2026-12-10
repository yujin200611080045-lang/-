const test=require('node:test'),assert=require('node:assert/strict'),handler=require('./api/music.js');
process.env.MUSIC_SESSION_SECRET='test-secret-not-for-production-123456789';
process.env.NETEASE_API_BASE='https://music.test';
async function request(action,query={},cookie='',owner='owner1',method='GET',origin='https://yujin200611080045-lang.github.io',session=''){
 const hdr={};const res={statusCode:0,body:null,setHeader(k,v){hdr[k]=v},status(v){this.statusCode=v;return this},json(v){this.body=v;return this},end(){return this}};
 await handler({method,query:{action,...query},headers:{authorization:'Bearer '+owner,cookie,origin,'x-be-music-session':session}},res);return {...res,headers:hdr};
}
test('login is isolated, cookies are encrypted and usable without third-party cookies; trial rights respected',async()=>{
 const original=global.fetch;let calls=[];
 global.fetch=async (url,opt={})=>{
  const u=new URL(url);calls.push({path:u.pathname,headers:opt.headers});
  let data;
  if(u.hostname==='be-phone-sync.honeyorchid2.chatgpt.site')data={id:opt.headers.Authorization.split(' ')[1]};
  else if(u.pathname==='/login/qr/key')data={data:{unikey:'random-ticket'}};
  else if(u.pathname==='/login/qr/create')data={data:{qrimg:'data:image/png;base64,abcd'}};
  else if(u.pathname==='/login/qr/check')data={code:803,cookie:'MUSIC_U=secret-caller-cookie; Path=/; HttpOnly'};
  else if(u.pathname==='/login/status')data={data:{profile:{userId:123,nickname:'Test'}}};
  else if(u.pathname==='/song/url')data={data:[{code:u.searchParams.get('id')==='5'?404:200,url:u.searchParams.get('id')==='4'?null:u.searchParams.get('id')==='3'?'http://m7.music.126.net/song':'https://music.test/song',freeTrialInfo:u.searchParams.get('id')==='1'?{start:0,end:30}:null,freeTrialPrivilege:{resConsumable:false,userConsumable:false,listenType:null},freeTimeTrialPrivilege:{resConsumable:false,userConsumable:false,remainTime:0}}]};
  else if(u.pathname==='/user/playlist'){assert.equal(u.searchParams.get('uid'),'123');data={code:200,more:false,playlist:[{id:11,name:'My tracks',trackCount:51,creator:{userId:123}},{id:12,name:'Saved',trackCount:3,creator:{userId:456}},{id:13,name:'Liked',specialType:5,creator:{userId:123}}]}}
  else if(u.pathname==='/likelist'){assert.equal(u.searchParams.get('uid'),'123');data={code:200,ids:Array.from({length:51},(_,i)=>i+100)}}
  else if(u.pathname==='/song/detail')data={code:200,songs:u.searchParams.get('ids').split(',').reverse().map(id=>({id:Number(id),name:'Song '+id,al:{picUrl:'http://p1.music.126.net/cover'}}))};
  else if(u.pathname==='/playlist/track/all')data={code:200,songs:[{id:100,name:'Song 100'}]};

  else throw Error(u);
  return new Response(JSON.stringify(data),{status:200});
 };
 try{
  const qr=await request('qrStart',{},'','owner1','POST');assert.equal(qr.statusCode,200);assert.notEqual(qr.body.key,'random-ticket');
  const wrong=await request('qrCheck',{key:qr.body.key},'','other','POST');assert.equal(wrong.statusCode,400);
  const login=await request('qrCheck',{key:qr.body.key},'','owner1','POST');assert.equal(login.body.code,803);assert.ok(login.body.session);assert.ok(!JSON.stringify(login.body).includes('secret-caller-cookie'));assert.ok(login.headers['Set-Cookie'].includes('HttpOnly; SameSite=None; Partitioned'));assert.ok(!login.headers['Set-Cookie'].includes('secret-caller-cookie'));
  const retry=await request('qrCheck',{key:qr.body.key},'','owner1','POST');assert.equal(retry.body.session,login.body.session);assert.equal(calls.filter(x=>x.path==='/login/qr/check').length,1);
  const origin='https://yujin200611080045-lang.github.io';
  assert.equal((await request('status',{},'','owner1','GET',origin,login.body.session)).body.loggedIn,true);
  assert.equal((await request('status',{},'','other','GET',origin,login.body.session)).body.loggedIn,false);
  assert.equal((await request('status',{},'','owner1','GET',origin,login.body.session+'abc')).body.loggedIn,false);
  const c=login.headers['Set-Cookie'].split(';')[0];
  assert.equal((await request('status',{},c,'other')).body.loggedIn,false);
  assert.equal((await request('status',{},c,'owner1')).body.loggedIn,true);
  assert.equal((await request('play',{id:'1'},c)).body.url,null);
  assert.equal((await request('play',{id:'2'},c)).body.url,'https://music.test/song');
  assert.equal((await request('play',{id:'3'},c)).body.url,'https://m7.music.126.net/song');
  // A non-consumable trial does not invalidate an authorized full-track URL.
  assert.equal((await request('play',{id:'2'},c)).body.url,'https://music.test/song');
  assert.match((await request('play',{id:'1'},c)).body.reason,/试听片段/);
  assert.equal((await request('play',{id:'4'},c)).body.url,null);
  assert.equal((await request('play',{id:'5'},c)).body.url,null);
  const library=await request('library',{uid:'999'},c);assert.equal(library.statusCode,200);assert.deepEqual(library.body.playlists.map(p=>p.kind),['created','subscribed']);
  assert.equal((await request('library',{},c,'other')).statusCode,401);
  const likes=await request('libraryLikes',{},c);assert.equal(likes.body.total,51);assert.equal(likes.body.tracks.length,50);assert.equal(likes.body.tracks[0].id,100);assert.equal(likes.body.tracks[0].al.picUrl,'https://p1.music.126.net/cover');assert.equal(likes.body.nextOffset,50);
  const more=await request('libraryLikes',{offset:50},c);assert.equal(more.body.tracks[0].id,150);assert.equal(more.body.nextOffset,null);
  assert.equal((await request('playlistTracks',{id:'987'},c)).statusCode,403);
  assert.equal((await request('playlistTracks',{id:'11'},c)).body.nextOffset,50);
  assert.equal((await request('playlistTracks',{id:'11',offset:50},c)).body.nextOffset,null);
  assert.ok(calls.some(x=>x.path==='/song/url'&&x.headers.Cookie==='MUSIC_U=secret-caller-cookie'));
 }finally{global.fetch=original}
});

test('CORS preflight permits only trusted origins; health reports configuration',async()=>{
 const pre=await request('status',{},'','owner1','OPTIONS');assert.equal(pre.statusCode,204);assert.equal(pre.headers['Access-Control-Allow-Origin'],'https://yujin200611080045-lang.github.io');assert.equal(pre.headers['Access-Control-Allow-Credentials'],'true');assert.match(pre.headers['Access-Control-Allow-Headers'],/X-Be-Music-Session/);
 const blocked=await request('status',{},'','owner1','OPTIONS','https://evil.test');assert.equal(blocked.statusCode,403);assert.equal(blocked.headers['Access-Control-Allow-Origin'],undefined);
 const h=await request('health');assert.deepEqual(h.body,{service:'be-music',version:4,configured:true});
});
