import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {validateArchive,compileArchive,refreshArchiveHTML} from './phone-creative-archive.mjs';
import {parseCreativeWork,creativeMessages,creativeSourceIssues} from './phone-creative.mjs';
const puzzle=()=>({version:1,intro:'检索规则：使用日期和地点，空格连接。',label:'日期 地点',records:[
 {id:'a',key:'起点',title:'起点',body:'约定日期为十二月三日。地点记录在另一份通知。',requires:[],hints:[],evidence:[]},
 {id:'b',key:'通知',title:'通知',body:'集合地点是旧书店。',requires:[],hints:[],evidence:[]},
 {id:'c',key:'十二月三日 旧书店',title:'失物记录',body:'失物是一封未寄出的信。',requires:['a','b'],hints:['先找日期','再组合集合地点'],evidence:[{from:'a',quote:'十二月三日'},{from:'b',quote:'旧书店'}]}
 ],final:{question:'失物是什么？',answers:['信','未寄出的信'],requires:['c'],ending:'找到了失物。'}});
test('archive requires real cited evidence and reachable graph',()=>{
 const p=puzzle();assert.deepEqual(validateArchive(p).starters,['a','b']);
 p.records[2].evidence[0].quote='不存在';assert.throws(()=>validateArchive(p),/推理依据/);
 const q=puzzle();q.records[2].requires=['a','missing'];assert.throws(()=>validateArchive(q),/前置/);
 const cycle=puzzle();cycle.records.push({id:'d',key:'循环',title:'循环',body:'循环证据',requires:['c'],hints:['一','二'],evidence:[{from:'c',quote:'失物'}]});cycle.records[2].requires=['d'];cycle.records[2].evidence=[{from:'d',quote:'循环证据'}];assert.throws(()=>validateArchive(cycle),/不可达/);
 const dup=puzzle();dup.records[2].key=' 起点 ';assert.throws(()=>validateArchive(dup),/重复/);
});
test('structured author output compiles to valid offline HTML while free HTML remains supported',()=>{
 const p=puzzle();p.records[2].body+='</script><img src=x onerror=alert(1)>';
 const html=compileArchive(p);assert.deepEqual(creativeSourceIssues(html),[]);
 assert.equal((html.match(/<\/script>/g)||[]).length,1);
 const script=html.match(/<script>([\s\S]*)<\/script>/)[1];assert.doesNotThrow(()=>new vm.Script(script));
 const w=parseCreativeWork(JSON.stringify({title:'失物',archive:p,creative:{form:'档案推理'}}));assert.equal(w.html,html);
 assert.equal(parseCreativeWork('{"title":"诗","html":"<p>文字</p>"}').html,'<p>文字</p>');
 assert.match(creativeMessages({},'')[0].content,/可选档案推理引擎/);
});
test('offline player discovers archives, rejects wrong conclusion, saves and restores',async()=>{
 const html=compileArchive(puzzle()),script=html.match(/<script>([\s\S]*)<\/script>/)[1];
 let stored=null;
 const boot=async()=>{
  const nodes=new Map(),node=()=>({value:'',textContent:'',disabled:false,hidden:false,children:[],replaceChildren(){this.children=[]},append(b){this.children.push(b)},setAttribute(){},click(){return this.onclick?.()}});
  const get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
  const ctx={document:{getElementById:get,createElement:node},window:{workshop:{load:async()=>stored,save:async v=>{stored=JSON.parse(JSON.stringify(v))}}}};
  vm.runInNewContext(script,ctx);await new Promise(resolve=>setImmediate(resolve));return get;
 };
 let get=await boot();assert.match(get('archive-count').textContent,/2 \/ 3/);
 get('archive-search').value='错';await get('archive-find').click();assert.match(get('archive-status').textContent,/没有匹配/);
 get('archive-search').value='十二月三日　旧书店';await get('archive-find').click();assert.match(get('archive-count').textContent,/3 \/ 3/);assert.equal(stored.found.length,3);
 get('archive-answer').value='错误';await get('archive-submit').click();assert.equal(stored.done,false);
 get('archive-answer').value='信';await get('archive-submit').click();assert.equal(stored.done,true);
 get=await boot();assert.equal(get('archive-ending').textContent,'找到了失物。');assert.equal(get('archive-submit').disabled,true);
});

test('legacy compiled archive upgrades without changing story or progress schema',()=>{
 const game=validateArchive(puzzle());
 const old='<style>body{background:#fff}</style><main><article id="archive-intro"></article></main><script>(function archiveRuntime(game){} )('+JSON.stringify(game)+');</script>';
 const exact=old.replace('{} )','{})');
 const fresh=refreshArchiveHTML(exact);
 assert.ok(fresh);assert.match(fresh,/archive-pane-notes/);assert.match(fresh,/archive-pane-final/);
 assert.match(fresh,/未寄出的信/);assert.equal(refreshArchiveHTML('<p>free work</p>'),null);
});
test('archive remains interactive while save is pending and reuses list nodes',async()=>{
 const html=compileArchive(puzzle()),script=html.match(/<script>([\s\S]*)<\/script>/)[1];
 let release,stored;const nodes=new Map(),node=()=>({value:'',textContent:'',disabled:false,hidden:false,children:[],append(b){this.children.push(b)},setAttribute(){},click(){return this.onclick?.()}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
 const ctx={document:{getElementById:get,createElement:node},window:{workshop:{load:async()=>null,save:async v=>{stored=v;await new Promise(r=>{release=r})}}}};
 vm.runInNewContext(script,ctx);await new Promise(r=>setImmediate(r));
 const first=get('archive-list').children[0];
 get('archive-search').value='十二月三日 旧书店';const saving=get('archive-find').click();
 assert.equal(get('archive-search').disabled,false);assert.equal(get('archive-list').children[0],first);
 get('archive-tab-notes').click();assert.equal(get('archive-pane-notes').hidden,false);
 release();await saving;assert.equal(stored.found.length,3);
});
