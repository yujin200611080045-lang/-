import test from 'node:test';
import assert from 'node:assert/strict';
import {createMultiplayer} from './phone-multiplayer.mjs';
import {readFileSync} from 'node:fs';
let shell;
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.className='';this.attrs={};this.value='';this.scrollTop=0;this.clientHeight=100;this.scrollHeight=100}
 get isConnected(){return this===shell||!!this.parent?.isConnected}
 append(...nodes){for(const n of nodes){this.children.push(n);n.parent=this}}
 replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes)}
 setAttribute(k,v){this.attrs[k]=v}
 all(){return [this,...this.children.flatMap(c=>c.all())]}
 querySelector(s){return this.all().find(n=>n.className.split(' ').includes(s.slice(1)))}
}
const flush=()=>new Promise(r=>setImmediate(r));
test('desktop integration activates real app and clears polling when navigating away',()=>{
 const h=readFileSync(new URL('./lab.html',import.meta.url),'utf8'),boot=readFileSync(new URL('./phone-boot.mjs',import.meta.url),'utf8');
 assert.match(h,/if\(view==='multiplayer'\)\{beMultiplayerPage\(\);return\}/);
 assert.match(h,/if\(view!=='multiplayer'\)beMultiplayer\?\.unmount\(\)/);
 assert.match(boot,/createMultiplayer\(\{\.\.\.options,api\}\)/);
});
test('client loads real profiles, routes friendship request with explicit identity, and reports absent backend',async()=>{
 const original=global.document;global.document={createElement:t=>new Node(t),hidden:false};shell=new Node('shell');
 const calls=[];const api=async(path,opts)=>{
  calls.push([path,opts]);
  if(path==='/social/state')return {mine:[{id:'p:a',kind:'player',name:'测试'}],links:[],rooms:[]};
  if(path.startsWith('/social/search'))return {profiles:[{id:'r:b',name:'角色 <script>',kind:'role',bio:'简介'}]};
  if(path==='/social/friend')return {ok:true};
  throw Error('unexpected');
 };
 const app=createMultiplayer({shell,api,cards:()=>[],close(){},generate(){}});
 try{
  app.mount();await flush();
  assert.ok(shell.all().some(n=>n.textContent==='角色 <script>'));
  shell.all().find(n=>n.textContent==='加好友').onclick();await flush();
  assert.deepEqual(calls.find(([path])=>path==='/social/friend')[1].payload,{actor:'p:a',target:'r:b'});
  app.unmount();
  const failed=createMultiplayer({shell,api:async()=>{throw Object.assign(Error('404'),{status:404})},cards:()=>[],close(){},generate(){}});
  failed.mount();await flush();assert.match(shell.querySelector('.beMultiplayerStatus').textContent,/尚未接入线上账号后端/);failed.unmount();
 }finally{app.unmount();global.document=original}
});
