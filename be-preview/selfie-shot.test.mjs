import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createImageService} from './phone-image-api.mjs';
import {pageEnd} from './phone-chat-shot.mjs';
import {renderChatRows} from './phone-chat-rows.mjs';
const source=readFileSync(new URL('./phone-core-legacy.js',import.meta.url),'utf8');
const calls=[],face='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
const api=createImageService({storage:{getItem:()=>JSON.stringify({enabled:true,key:'test',model:'fake',url:'https://example.org/v1'})},fetcher:async(url,options)=>{
 calls.push([url,options.body]);return fetch(face)
}});
const captured=[];
const make=Function('window','readMomentPhoto','beAlbumCapture','db',source.slice(source.indexOf('async function beGenerateChatPhoto('),source.indexOf('function beProfilePage('))+';return makeSelfie')({__beImageService:api},async()=>face,async(role,photo)=>captured.push(photo),{cards:[]});
const c={selfieEnabled:true,selfieFace:face},msg={selfie:'侧脸'};
assert.equal(await make({},msg,{}),null);
assert.equal(await make(c,{},{}),null);
const selfie=await make(c,msg,{});
assert.equal(calls.length,1);
assert.equal(captured[0].src,selfie.src);
assert.match(calls[0][0],/images\/edits$/);
assert.equal(calls[0][1].get('image').type,'image/png');
assert.match(calls[0][1].get('prompt'),/侧脸/);
await make({selfieEnabled:true},msg,{});
assert.match(calls[1][0],/images\/generations$/);
const html=renderChatRows(c,{},new Proxy({socialVisibleHistory:()=>[{role:'assistant',selfie}],beChatWindowStart:()=>0,chatMessageParts:()=>['你好','早安'],beChatRowMemo:{render:(x,k,build)=>build()},images:{get:x=>x},esc:x=>x},{get:(o,k)=>o[k]||(()=> '')})).join('');
assert.equal(html.match(/alt="角色照片"/g)?.length,1);
assert.ok(html.includes(face));
assert.equal(pageEnd(72000,0,30000,[25000,32000]),25000);
assert.equal(pageEnd(72000,25000,30000,[]),55000);
assert.equal(pageEnd(72000,55000,30000,[]),72000);
