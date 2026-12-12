import test from 'node:test';
import assert from 'node:assert/strict';
import {patchChatRows} from './chat-row-patch.mjs';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHistoryIndex} from './phone-history-index.mjs';
function fixture(){
 let parsed=0,moved=0,removed=0;
 const container={childNodes:[],get firstChild(){return this.childNodes[0]??null},
  insertBefore(node,cursor){moved++;if(node.parent===this)this.childNodes.splice(this.childNodes.indexOf(node),1);const index=cursor?this.childNodes.indexOf(cursor):this.childNodes.length;this.childNodes.splice(index,0,node);node.parent=this},
  ownerDocument:{createElement(){return {content:{childNodes:[]},set innerHTML(html){parsed++;this.content.childNodes=html.split('|').filter(Boolean).map(value=>({value,parent:null,get nextSibling(){return this.parent?.childNodes[this.parent.childNodes.indexOf(this)+1]??null},remove(){if(this.parent){removed++;this.parent.childNodes.splice(this.parent.childNodes.indexOf(this),1);this.parent=null}}}))}}}}
 };
 return {container,stats:()=>({parsed,moved,removed}),text:()=>container.childNodes.map(n=>n.value)};
}
test('append only creates the new nodes and preserves existing timestamp and message identities',()=>{
 const f=fixture(),c=f.container;
 patchChatRows(c,['stamp|first','second']);const old=[...c.childNodes];
 assert.equal(patchChatRows(c,['stamp|first','second']),false);
 assert.equal(patchChatRows(c,['stamp|first','second','third']),true);
 assert.deepEqual(f.text(),['stamp','first','second','third']);assert.deepEqual(c.childNodes.slice(0,3),old);
 assert.equal(f.stats().parsed,3);assert.equal(f.stats().removed,0);
});
test('sliding transcript window keeps interior rows, updates count and first timestamp',()=>{
 const f=fixture(),c=f.container;
 patchChatRows(c,['earlier-5','stamp|a','b','c']);const old=c.childNodes.at(-1);
 patchChatRows(c,['earlier-6','stamp|b','c','d']);
 assert.deepEqual(f.text(),['earlier-6','stamp','b','c','d']);assert.equal(c.childNodes[3],old);
 assert.equal(f.stats().parsed,7);
});
test('editing, reordering, duplicate and empty message fragments never leave stale DOM',()=>{
 const f=fixture(),c=f.container;
 patchChatRows(c,['a','same','same','','b']);
 const same=c.childNodes[1];
 patchChatRows(c,['b','same','changed','']);assert.deepEqual(f.text(),['b','same','changed']);assert.equal(c.childNodes[1],same);
 patchChatRows(c,[]);assert.deepEqual(f.text(),[]);
});
test('fast unanswered control exactly matches previous history filter behavior',()=>{
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 const code=html.slice(html.indexOf('function beHasUnansweredBubble('),html.indexOf('function updateChatControls('));
 const ctx=vm.createContext({window:{__beHistoryIndex:createHistoryIndex()},db:{history:[]},card:()=>({id:'c'}),mask:()=>({id:'m'})});vm.runInContext(code,ctx);
 for(const latest of [{role:'assistant'},{role:'assistant',action:'silent'},{role:'assistant',callEvent:{}},{role:'assistant',chatHidden:true},{role:'assistant',content:'[语音通话 · 123]'},{role:'assistant',cid:'other'}]){
  ctx.db.history=[{cid:'c',mid:'m',role:'user',content:'hello'},{cid:'c',mid:'m',...latest}];
  const expected=ctx.db.history.filter(x=>x.cid==='c'&&x.mid==='m'&&!x.chatHidden&&!x.callEvent&&!/^\[语音通话 · /.test(x.content||'')).at(-1)?.role==='user';
  assert.equal(vm.runInContext('beHasUnansweredBubble()',ctx),expected);
 }
});
