const test=require('node:test'),assert=require('node:assert/strict'),{createHandler}=require('./api/pet-video-download.js');
const CHUNK=2*1024*1024;
function invoke(handler,body,headers={authorization:'Bearer account-session-valid'},method='POST'){
 const out={headers:{}};
 const res={setHeader:(k,v)=>out.headers[k]=v,status:s=>{out.status=s;return res},json:d=>out.json=d,end:d=>out.bytes=d};
 return handler({method,body,headers},res).then(()=>out);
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
 assert.equal((await invoke(handler,{url:'https://cdn.minimax.io/v.mp4',start:0,mode:'legacy'},{'sec-fetch-site':'cross-site'})).status,403);assert.equal(calls,0);
});
test('provider redirect to unsafe URL is rejected and no credentials forwarded',async()=>{
 const seen=[];const handler=createHandler(async(url,opts)=>{
  seen.push(url);if(url.endsWith('/session'))return Response.json({id:'owner'});
  return new Response(null,{status:302,headers:{location:'http://127.0.0.1/secret'}});
 });
 assert.equal((await invoke(handler,{url:'https://cdn.minimax.io/v.mp4',start:0,mode:'legacy'})).status,422);assert.equal(seen.length,2);
});
