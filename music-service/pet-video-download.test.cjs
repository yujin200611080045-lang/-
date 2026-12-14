const test=require('node:test'),assert=require('node:assert/strict'),{createHandler}=require('./api/pet-video-download.js');
const CHUNK=2*1024*1024;
const ORIGIN='https://yujin200611080045-lang.github.io';
function invoke(handler,body,headers={authorization:'Bearer account-session-valid'},method='POST'){
 const out={headers:{}};
 const res={setHeader:(k,v)=>out.headers[k]=v,status:s=>{out.status=s;return res},json:d=>out.json=d,end:d=>out.bytes=d};
 return handler({method,body,headers:{origin:ORIGIN,'content-type':'application/json',...headers}},res).then(()=>out);
}
test('signed media downloads with server-side ranges, phone session only to account server',async()=>{
 const seen=[],handler=createHandler(async(url,opts)=>{
  seen.push([url,opts]);if(url.endsWith('/session')){assert.equal(opts.headers.Authorization,'Bearer account-session-valid');return Response.json({id:'owner'})}
  assert.equal(opts.headers.Authorization,undefined);assert.equal(opts.headers.Range,'bytes='+CHUNK+'-'+(2*CHUNK-1));return new Response(new Uint8Array(12),{status:206,headers:{'content-type':'video/mp4','content-range':'bytes '+CHUNK+'-'+(CHUNK+11)+'/'+(CHUNK+12)}});
 });
 const r=await invoke(handler,{url:'https://video-product.cdn.minimax.io/inference_output/file.mp4?signature=abc',start:CHUNK,mode:'authorized'});
 assert.equal(r.status,206);assert.equal(r.bytes.length,12);assert.equal(seen.length,2);assert.match(r.headers['Content-Range'],/bytes 2097152-/);
});
test('arbitrary origins, private addresses, non-HTTPS, cross-origin and missing auth cannot open proxy',async()=>{
 let calls=0;const handler=createHandler(async()=>{calls++;throw Error()});
 for(const url of ['https://localhost/v.mp4','https://127.0.0.1/v.mp4','https://cdn.minimax.io.evil.test/v.mp4','https://cdn.minimax.io:123/v.mp4','http://cdn.minimax.io/v.mp4','https://evil.test/v.mp4']){
  const r=await invoke(handler,{url,start:0,mode:'legacy'});assert.equal(r.status,422);
 }
 assert.equal((await invoke(handler,{url:'https://cdn.minimax.io/v.mp4',start:0,mode:'legacy'},{})).status,401);
 assert.equal((await invoke(handler,{url:'https://cdn.minimax.io/v.mp4',start:0,mode:'legacy'},{origin:'https://evil.example'})).status,403);assert.equal(calls,0);
});
test('provider redirect to unsafe URL is rejected and no credentials forwarded',async()=>{
 const seen=[];const handler=createHandler(async(url,opts)=>{
  seen.push(url);if(url.endsWith('/session'))return Response.json({id:'owner'});
  return new Response(null,{status:302,headers:{location:'http://127.0.0.1/secret'}});
 });
 assert.equal((await invoke(handler,{url:'https://cdn.minimax.io/v.mp4',start:0,mode:'legacy'})).status,422);assert.equal(seen.length,2);
});

test('GitHub Pages cross-origin preflight permits authenticated requests and exposes ranges',async()=>{
 const handler=createHandler(async()=>{throw Error('preflight must never fetch')});
 const r=await invoke(handler,null,{},'OPTIONS');
 assert.equal(r.status,204);assert.equal(r.headers['Access-Control-Allow-Origin'],ORIGIN);
 assert.match(r.headers['Access-Control-Allow-Headers'],/Authorization/);
 assert.match(r.headers['Access-Control-Expose-Headers'],/Content-Range/);
 assert.equal((await invoke(handler,null,{origin:'https://evil.example'},'OPTIONS')).status,403);
 assert.equal((await invoke(handler,null,{origin:undefined},'GET')).json.ready,true);
});
test('CDN ignoring Range still returns complete video within bounded size',async()=>{
 const bytes=new Uint8Array(CHUNK+123);
 const handler=createHandler(async(url,opts)=>url.endsWith('/session')?Response.json({id:'owner'}):new Response(bytes,{headers:{'content-type':'video/mp4','content-length':String(bytes.length)}}));
 const r=await invoke(handler,{url:'https://cdn.minimax.io/v.mp4',start:0,mode:'legacy'});
 assert.equal(r.status,206);assert.equal(r.bytes.length,bytes.length);assert.equal(r.headers['Content-Range'],'bytes 0-'+(bytes.length-1)+'/'+bytes.length);
});
test('standalone Render HTTP server actually routes the public health and browser preflight',async()=>{
 const server=require('./server.js');
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 try{
  const base='http://127.0.0.1:'+server.address().port;
  const health=await fetch(base+'/api/pet-video-download');
  assert.equal(health.status,200);assert.deepEqual(await health.json(),{service:'pet-video-download',version:3,ready:true});
  const preflight=await fetch(base+'/api/pet-video-download',{method:'OPTIONS',headers:{Origin:ORIGIN,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'}});
  assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),ORIGIN);
  const post=await fetch(base+'/api/pet-video-download',{method:'POST',headers:{Origin:ORIGIN,'Content-Type':'application/json'},body:JSON.stringify({url:'https://cdn.minimax.io/test.mp4',start:0,mode:'legacy'})});
  assert.equal(post.status,401);assert.equal(post.headers.get('access-control-allow-origin'),ORIGIN);
 }finally{await new Promise(resolve=>server.close(resolve))}
});

test('official Hailuo CDN is allowed but deceptive lookalike domains are rejected',async()=>{
 const handler=createHandler(async(url,opts)=>url.endsWith('/session')?Response.json({id:'owner'}):new Response(new Uint8Array(10),{headers:{'content-type':'video/mp4','content-length':'10'}}));
 const r=await invoke(handler,{url:'https://cdn.hailuoai.com/prod/video.mp4',start:0,mode:'authorized'});
 assert.equal(r.status,206);
 assert.equal((await invoke(handler,{url:'https://cdn.hailuoai.com.evil.test/prod/video.mp4',start:0,mode:'authorized'})).status,422);
});
