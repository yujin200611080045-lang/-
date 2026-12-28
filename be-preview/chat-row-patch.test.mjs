import * as chatRows from './phone-chat-rows.mjs';
import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createChatImageSources,patchChatRows} from './chat-row-patch.mjs';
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
 const html=readPhoneSource();
 const code=html.slice(html.indexOf('function beHasUnansweredBubble('),html.indexOf('function updateChatControls('));
 const ctx=vm.createContext({window:{__beHistoryIndex:createHistoryIndex()},db:{history:[]},card:()=>({id:'c'}),mask:()=>({id:'m'})});vm.runInContext(code,ctx);
 for(const latest of [{role:'assistant'},{role:'assistant',action:'silent'},{role:'assistant',callEvent:{}},{role:'assistant',chatHidden:true},{role:'assistant',content:'[语音通话 · 123]'},{role:'assistant',cid:'other'}]){
  ctx.db.history=[{cid:'c',mid:'m',role:'user',content:'hello'},{cid:'c',mid:'m',...latest}];
  const expected=ctx.db.history.filter(x=>x.cid==='c'&&x.mid==='m'&&!x.chatHidden&&!x.callEvent&&!/^\[语音通话 · /.test(x.content||'')).at(-1)?.role==='user';
  assert.equal(vm.runInContext('beHasUnansweredBubble()',ctx),expected);
 }
});
test('memo reuses unchanged markup, invalidates changes and bounds retained entries',async()=>{
 const {createChatRowMemo}=await import('./chat-row-patch.mjs');
 const m=createChatRowMemo(2),a={},b={},c={};let calls=0;
 const render=(row,fields)=>m.render(row,fields,()=>String(++calls));
 assert.equal(render(a,[1,'avatar']), '1');
 assert.equal(render(a,[1,'avatar']), '1');
 assert.equal(render(a,[2,'avatar']), '2');
 render(b,[1]);render(c,[1]);
 assert.equal(render(a,[2,'avatar']), '5');
 m.clear();assert.equal(render(a,[2,'avatar']), '6');
});
test('real transcript renderer preserves timestamps, edits, cards and avatar changes',async()=>{
 const {createChatRowMemo}=await import('./chat-row-patch.mjs');
 const html=readPhoneSource();
 const code=html.slice(html.indexOf("let beChatWindowKey="),html.indexOf("let socialTab="));
 const history=[{id:'a',role:'user',content:'first',time:'2025-01-01T10:00:00Z'},{id:'b',role:'assistant',content:'second',time:'2025-01-01T10:01:00Z'},{id:'c',role:'user',content:'gift',chatGift:{note:'before'},time:'2025-01-01T10:02:00Z'}];
 const c={id:'r',name:'role'},m={id:'m',name:'me',chatStampStyles:{r:{photo:'one'}}},page={};
 let builds=0;
 const memo=createChatRowMemo(),ctx=vm.createContext({beCreativeChatGate:()=>({open:true}),beCreativeAttachmentMarkup:w=>w.title,window:{__beChatRows:chatRows,__beCreateChatRowMemo:()=>({clear:memo.clear,render(row,fields,build){return memo.render(row,fields,()=>{builds++;return build()})}})},$:()=>page,c,m,history,socialVisibleHistory:()=>history,pair:()=> 'r:m',avatarMarkup:o=>o.name,chatMessageParts:x=>[x.content],chatStickerImage:x=>x?.src??'',chatGiftFor:x=>x.chatGift,chatGiftMarkup:(x,g)=>g.note,beStampAppearance:x=>x??{},beStampMarkup:(v,x)=>v+':'+x.photo,chatMessageAttributes:()=>'',beChatTheme:()=> 'my-dearest',beTranslationMarkup:()=>'',beTranslationMemo:()=>'',esc:x=>String(x),chatQuoteLine:q=>q.speaker+q.text,coupleCardMarkup:x=>x.coupleAction.state,beCallIcon:()=>''});
 vm.runInContext(code,ctx);const draw=()=>Array.from(vm.runInContext('normalChatRowParts(c,m)',ctx));
 const first=draw();assert.equal(builds,2);assert.deepEqual(draw(),first);assert.equal(builds,2);
 history[1].content='edited';history[2].chatGift.note='after';
 const second=draw();assert.equal(builds,3);assert.match(second[1],/edited/);assert.match(second[2],/after/);
 m.chatStampStyles.r.photo='two';assert.match(draw()[0],/two/);assert.equal(builds,4);
 c.name='new avatar';assert.match(draw()[1],/new avatar/);assert.equal(builds,6);
 history.unshift({id:'older',role:'user',content:'older',time:'2024-12-31T10:00:00Z'});
 assert.match(draw()[2],/openChatVoice\(2,this\)/);
});

test('transcript image URLs reuse decoded sources and release images when removed',async()=>{
 const media=createChatImageSources();
 const avatar='data:image/jpeg;base64,AAEC',stamp='data:image/png;base64,AwQF';
 try{
  media.begin();
  const avatarUrl=media.get(avatar),stampUrl=media.get(stamp);
  assert.equal(media.get(avatar),avatarUrl);
  media.prune();
  const response=await fetch(avatarUrl);
  assert.equal(response.headers.get('content-type'),'image/jpeg');
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())],[0,1,2]);
  media.begin();
  assert.equal(media.get(avatar),avatarUrl);
  media.prune();
  await assert.rejects(fetch(stampUrl));
  assert.ok((await fetch(avatarUrl)).ok);
  media.dispose();
  await assert.rejects(fetch(avatarUrl));
 }finally{media.dispose()}
});
