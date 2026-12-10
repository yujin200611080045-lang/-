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
  else if(u.pathname==='/song/url/v1')data={data:[{code:200,url:'https://music.test/song',freeTrialInfo:u.searchParams.get('id')==='1'?{start:0,end:30}:null}]};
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
  assert.ok(calls.some(x=>x.path==='/song/url/v1'&&x.headers.Cookie==='MUSIC_U=secret-caller-cookie'));
 }finally{global.fetch=original}
});

test('CORS preflight permits only trusted origins; health reports configuration',async()=>{
 const pre=await request('status',{},'','owner1','OPTIONS');assert.equal(pre.statusCode,204);assert.equal(pre.headers['Access-Control-Allow-Origin'],'https://yujin200611080045-lang.github.io');assert.equal(pre.headers['Access-Control-Allow-Credentials'],'true');assert.match(pre.headers['Access-Control-Allow-Headers'],/X-Be-Music-Session/);
 const blocked=await request('status',{},'','owner1','OPTIONS','https://evil.test');assert.equal(blocked.statusCode,403);assert.equal(blocked.headers['Access-Control-Allow-Origin'],undefined);
 const h=await request('health');assert.deepEqual(h.body,{service:'be-music',version:2,configured:true});
});
