import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createMultiplayer} from './phone-multiplayer.mjs';
import {readFileSync} from 'node:fs';
let shell;
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.className='';this.attrs={};this.style={};this.value='';this.scrollTop=0;this.clientHeight=100;this.scrollHeight=100}
 get isConnected(){return this===shell||!!this.parent?.isConnected}
 append(...nodes){for(const n of nodes){this.children.push(n);n.parent=this}}
 replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes)}
 setAttribute(k,v){this.attrs[k]=v}
 all(){return [this,...this.children.flatMap(c=>c.all())]}
 querySelector(s){return this.all().find(n=>n.className.split(' ').includes(s.slice(1)))}
}
const flush=()=>new Promise(r=>setImmediate(r));
function fakeDocument(){const listeners=new Set();return {createElement:t=>new Node(t),hidden:false,listeners,addEventListener(type,fn){if(type==='visibilitychange')listeners.add(fn)},removeEventListener(type,fn){if(type==='visibilitychange')listeners.delete(fn)}}}
const authorized={enabled:true,allowed:true};
test('desktop integration activates real app and clears polling when navigating away',()=>{
 const h=readPhoneSource(),boot=readFileSync(new URL('./phone-boot.mjs',import.meta.url),'utf8');
 assert.match(h,/if\(view==='multiplayer'\)\{beMultiplayerPage\(\);return\}/);
 assert.match(h,/if\(view!=='multiplayer'\)beMultiplayer\?\.unmount\(\)/);
 assert.match(boot,/createMultiplayer\(\{\.\.\.options,api,uidMode:localOnly,/);
});
test('client loads real profiles, routes friendship request with explicit identity, and reports absent backend',async()=>{
 const original=global.document;global.document=fakeDocument();shell=new Node('shell');
 const calls=[];const api=async(path,opts)=>{
  calls.push([path,opts]);if(path==='/social/preferences')return authorized;if(path==='/social/inbox')return {total:0};
  if(path==='/social/state')return {mine:[{id:'p:a',kind:'player',name:'测试'}],links:[],rooms:[]};
  if(path.startsWith('/social/discover'))return {profiles:[{id:'r:b',name:'角色 <script>',kind:'role',bio:'简介'}]};
  if(path==='/social/friend')return {ok:true};
  throw Error('unexpected');
 };
 const app=createMultiplayer({shell,api,uidMode:true,cards:()=>[],close(){},generate(){}});
 try{
  app.mount();await flush();
  assert.ok(shell.all().some(n=>n.textContent==='角色 <script>'));
  shell.all().find(n=>n.textContent==='加好友').onclick();await flush();
  assert.deepEqual(calls.find(([path])=>path==='/social/friend')[1].payload,{actor:'p:a',target:'r:b'});
  assert.equal(document.listeners.size,1);app.unmount();assert.equal(document.listeners.size,0);
  const failed=createMultiplayer({shell,uidMode:true,api:async()=>{throw Object.assign(Error('404'),{status:404})},cards:()=>[],close(){},generate(){}});
  failed.mount();await flush();assert.match(shell.querySelector('.beMultiplayerStatus').textContent,/尚未接入线上账号后端/);failed.unmount();assert.equal(document.listeners.size,0);
 }finally{app.unmount();global.document=original}
});

test('home lobby makes explicit authenticated invitations and does not pretend 3D visits are ready',async()=>{
 const original=global.document;global.document=fakeDocument();shell=new Node('shell');
 let opened=false,invited=false;const calls=[];
 const api=async(path,opts)=>{
  calls.push([path,opts]);if(path==='/social/preferences')return authorized;if(path==='/social/inbox')return {total:0};if(path==='/social/state')return {mine:[{id:'p:a',kind:'player',name:'甲'}],links:[{a:{id:'p:a',name:'甲'},b:{id:'p:b',name:'乙',kind:'player'},requester:'p:a',status:'accepted'}],rooms:[]};
  if(path.startsWith('/social/discover'))return {profiles:[]};
  if(path.startsWith('/social/home/state'))return {rooms:opened?[{id:'h:room',host:'p:a',hostName:'甲',status:'accepted'}]:[]};
  if(path==='/social/home/open'){opened=true;return {id:'h:room'};}
  if(path.startsWith('/social/home/presence'))return {participants:[{id:'p:a',name:'甲',kind:'player',status:'accepted'},...(invited?[{id:'p:b',name:'乙',kind:'player',status:'invited'}]:[])]};
  if(path==='/social/home/invite'){invited=true;return {ok:true};}
  throw Error('unexpected '+path);
 };
 const app=createMultiplayer({shell,api,uidMode:true,cards:()=>[],close(){},generate(){}});
 try{
  app.mount();await flush();shell.all().find(n=>n.textContent==='家园').onclick();await flush();
  assert.ok(shell.all().some(n=>n.textContent?.includes('3D 岛屿场景尚未接入')));
  shell.all().find(n=>n.textContent==='创建我的来访房间').onclick();await flush();
  shell.all().find(n=>n.textContent==='邀请来访').onclick();await flush();
  assert.deepEqual(calls.find(([path])=>path==='/social/home/invite')[1].payload,{actor:'p:a',room:'h:room',target:'p:b'});
  assert.ok(shell.all().some(n=>n.textContent==='待同意'));
 }finally{app.unmount();global.document=original}
});
