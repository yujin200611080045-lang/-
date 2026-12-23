import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {validateArchive,compileArchive,refreshArchiveHTML,validateNarrativeArchive} from './phone-creative-archive.mjs';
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
 assert.throws(()=>parseCreativeWork(JSON.stringify({title:'失物',archive:p,creative:{form:'档案推理'}})),/version 2/);
 assert.equal(parseCreativeWork('{"title":"诗","html":"<p>文字</p>"}').html,'<p>文字</p>');
 assert.match(creativeMessages({},'')[0].content,/内置档案探索引擎/);
 assert.doesNotMatch(creativeMessages({},'')[0].content,/本次作者明确选择了内置档案推理引擎/);
 assert.match(creativeMessages({},'内置档案推理引擎')[0].content,/本次作者明确选择了内置档案推理引擎/);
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

const narrative=()=>({version:2,intro:'使用时间、地点及所有在场人编号组合地址。',people:[{id:'A',name:'阿远'},{id:'B',name:'小林'},{id:'C',name:'小宁'}],places:[{id:'ST',name:'车站'},{id:'BK',name:'书店'}],scenes:[
{id:'a',time:'01',place:'ST',cast:['A'],title:'车站',body:'明天去书店。',requires:[],hints:[],evidence:[]},
{id:'b',time:'01',place:'BK',cast:['B'],title:'书店',body:'明天阿远会和我见面。',requires:[],hints:[],evidence:[]},
{id:'c',time:'02',place:'BK',cast:['B','A'],title:'会面',body:'我把信留给小宁。',requires:['a','b'],hints:['结合两份记录','确认见面地点与人物'],evidence:[{from:'a',quote:'明天去书店'},{from:'b',quote:'阿远会和我见面'}]},
{id:'d',time:'03',place:'ST',cast:['C'],title:'取信',body:'我拿到信了。',requires:['c'],hints:['考虑小宁','寻找取信记录'],evidence:[{from:'c',quote:'信留给小宁'}]},
{id:'e',time:'04',place:'BK',cast:['C'],title:'读信',body:'信上写着约定。',requires:['d'],hints:['跟踪信件','阅读下一段'],evidence:[{from:'d',quote:'拿到信'}]},
{id:'f',time:'05',place:'ST',cast:['A','C'],title:'重逢',body:'我来赴约了。',requires:['e'],hints:['考虑约定','寻找结局'],evidence:[{from:'e',quote:'约定'}]}],final:{question:'小宁收到了什么？',answers:['信'],requires:['f'],ending:'约定完成。'}});
test('narrative archive derives addresses and rejects impossible occupancy or disclosed addresses',()=>{
 const n=narrative(),v=validateNarrativeArchive(n);assert.equal(v.records[2].key,'02-BK-A-B');assert.equal(v.version,2);
 assert.ok(parseCreativeWork(JSON.stringify({title:'约定',archive:n})).html.includes('02-BK-A-B'));
 const bad=narrative();bad.scenes[2].time='01';assert.throws(()=>validateNarrativeArchive(bad),/同一人物/);
 const leak=narrative();leak.scenes[0].body+=' 02-BK-A-B';assert.throws(()=>validateNarrativeArchive(leak),/完整文件名/);
 const single=narrative();single.scenes[2].requires=['a'];single.scenes[2].evidence=[{from:'a',quote:'明天去书店'}];assert.throws(()=>validateNarrativeArchive(single),/交叉推理/);
});

test('narrative hint omissions and malformed counts no longer reject valid scenes',()=>{
 const n=narrative();delete n.scenes[2].hints;n.scenes[3].hints=['留意约定'];n.scenes[4].hints=['a','b','c','d'];n.scenes[5].hints='留意人物';
 const v=validateNarrativeArchive(n);assert.equal(v.records[2].hints.length,2);assert.equal(v.records[3].hints.length,2);assert.equal(v.records[4].hints.length,3);assert.equal(v.records[5].hints.length,2);
 assert.ok(parseCreativeWork(JSON.stringify({title:'约定',archive:n})).html);
 n.scenes[2].evidence=[];assert.throws(()=>validateNarrativeArchive(n),/推理依据/);
});

test('saved narrative games refresh to the immersive interface without changing compiled data',()=>{const html=compileArchive(narrative());assert.equal(refreshArchiveHTML(html),html);assert.match(html,/archiveInterfaceCSS|Compact terminal layout/);assert.match(html,/class="archive-intro">/);assert.equal(refreshArchiveHTML('<p>unrelated</p>'),null)});

const deep=()=>{const times=Array.from({length:10},(_,i)=>({id:String(i+1).padStart(2,'0'),label:'23:'+String(i*5).padStart(2,'0')}));const people=[{id:'A',name:'阿远'},{id:'B',name:'小林'}],places=[{id:'ST',name:'车站'},{id:'BK',name:'书店'}];const scenes=times.map((t,i)=>({id:'s'+i,time:t.id,place:i%2?'BK':'ST',cast:['A','B'],title:'记录'+i,body:'测试记录 '+i+'\n'+times.map(t=>t.label+' 车站 书店 阿远 小林').join('\n')+'\n'+'记录员核对了当班登记，确认现场记录没有遗漏。'.repeat(8),requires:i<2?[]:['s'+(i-2),'s'+(i-1)],hints:i<2?[]:['核对时间','确认到场人员'],evidence:i<2?[]:[{from:'s'+(i-2),quote:t.label},{from:'s'+(i-1),quote:'阿远'}],proof:i<2?[]:[{axis:'time',value:t.id,from:'s'+(i-2),quote:t.label,reason:'时间表'},{axis:'place',value:i%2?'BK':'ST',from:'s'+(i-1),quote:i%2?'书店':'车站',reason:'地点登记'},{axis:'person',value:'A',from:'s'+(i-1),quote:'阿远',reason:'人员登记'},{axis:'person',value:'B',from:'s'+(i-1),quote:'小林',reason:'人员登记'}]}));return {version:2,depth:1,intro:'按时间地点人员检索',people,places,times,scenes,final:{question:'调查结论',answers:['完成'],requires:['s8','s9'],ending:'调查结论依据两份记录核对事件发生的先后顺序。'.repeat(15),questions:['人物','时间','地点'].map(question=>({question,answers:['答案'],evidence:[{from:'s8',quote:'阿远'},{from:'s9',quote:'小林'}]}))}}};
test('deep archive enforces distinct lengthy records, all address axes and multipart conclusion evidence',()=>{const g=deep(),html=compileArchive(g);assert.equal(refreshArchiveHTML(html),html);assert.equal(validateNarrativeArchive(g).final.questions.length,3);let bad=deep();bad.scenes[2].proof.pop();assert.throws(()=>compileArchive(bad),/全部在场人物/);bad=deep();bad.scenes[9].body='阿远 小林';assert.throws(()=>compileArchive(bad),/正文过短/);bad=deep();bad.scenes[2].body=bad.scenes[1].body;assert.throws(()=>compileArchive(bad),/重复/);bad=deep();bad.final.questions[0].evidence[0].quote='不存在';assert.throws(()=>compileArchive(bad),/真实原文/)});
test('deep archive can be discovered and solved with multipart answers',async()=>{const html=compileArchive(deep()),script=html.match(/<script>([\s\S]*)<\/script>/)[1];let stored=null;const nodes=new Map(),node=()=>({value:'',textContent:'',children:[],setAttribute(){},append(b){this.children.push(b)},click(){return this.onclick?.()}}),get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};vm.runInNewContext(script,{document:{getElementById:get,createElement:node},window:{workshop:{load:async()=>null,save:async v=>{stored=v}}}});await new Promise(r=>setImmediate(r));for(let i=2;i<10;i++){get('archive-search').value=String(i+1).padStart(2,'0')+'-'+(i%2?'BK':'ST')+'-A-B';await get('archive-find').click()}for(const label of get('archive-questions').children)label.children[0].value='答案';await get('archive-submit').click();assert.equal(stored.done,true);assert.equal(stored.found.length,10);assert.equal(stored.answers.length,3)});

test('open narrative modes preserve the archive graph without mandatory quiz or ending',async()=>{
 for(const mode of ['open','reveal','quiz']){
  const g=deep();g.depth=2;
  g.final=mode==='open'?{mode}:mode==='reveal'?{mode,requires:['s9'],ending:'最后一页。'}:{...g.final,mode,questions:[]};
  const html=compileArchive(g);assert.equal(refreshArchiveHTML(html),html);
  const nodes=new Map(),node=()=>({value:'',textContent:'',children:[],setAttribute(){},append(b){this.children.push(b)},click(){return this.onclick?.()}}),get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
  let stored=null;
  vm.runInNewContext(html.match(/<script>([\s\S]*)<\/script>/)[1],{document:{getElementById:get,createElement:node},window:{workshop:{load:async()=>null,save:async v=>{stored=v}}}});
  await new Promise(r=>setImmediate(r));
  if(mode==='open')assert.equal(get('archive-tab-final').hidden,true);
  if(mode==='reveal')assert.equal(get('archive-ending').textContent,'');
  for(let i=2;i<10;i++){get('archive-search').value=String(i+1).padStart(2,'0')+'-'+(i%2?'BK':'ST')+'-A-B';await get('archive-find').click()}
  if(mode==='quiz'){get('archive-answer').value='完成';await get('archive-submit').click()}
  assert.equal(stored.found.length,10);assert.equal(stored.done,mode!=='open');
  if(mode==='reveal')assert.equal(get('archive-ending').textContent,'最后一页。');
 }
});
