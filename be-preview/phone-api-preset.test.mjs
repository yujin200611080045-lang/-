import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readPhoneSource();
const versionScript=readFileSync(new URL('./phone-version-check.js',import.meta.url),'utf8');
const coreStyles=readFileSync(new URL('./phone-core-legacy.css',import.meta.url),'utf8');
const source=html.slice(html.indexOf('/* Model capabilities:'),html.indexOf('async function saveMask()'));
const turn=()=>new Promise(r=>setImmediate(r));
function fixture({maskSupported=true}={}){
 const db={pid:'p',presets:[{id:'p',name:'旧预设',url:'https://old.example/v1',model:'old',temperature:.7,savedKey:'old-secret'}]},keys={p:'old-secret'};
 const status={textContent:'',isConnected:true},form={dataset:{},isConnected:true,querySelectorAll:()=>[]};
 const nodes={beApiPresetForm:form,status,pn:{value:'编辑名称'},pu:{value:'https://new.example/v1'},pm:{value:'new-model'},pt:{value:'.6'},beWebMode:{value:'auto'},beWebModel:{value:'search-model'},beWebLimit:{value:'12'},beVisionEnabled:{checked:true},beVisionModel:{value:'vision-model'},pk:{value:'new-secret'},ps:{value:'p',options:[{value:'p',textContent:'旧预设'}]},modelStatus:{textContent:''},modelList:{innerHTML:'',hidden:true,value:''}};
 const storage=new Map(),localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};const shell={innerHTML:''};let saves=0,saveHook=async()=>{},busy='',fetchHook=async()=>({ok:true,json:async()=>({data:[{id:'new-model'}]})});
 const ctx=vm.createContext({db,keys,localStorage,view:'presets',shell,$:id=>nodes[id],preset:()=>db.presets.find(p=>p.id===db.pid),header:()=>'',options:()=>'',esc:s=>String(s??''),CSS:{supports:()=>maskSupported},experimentBusy:()=>busy,beChatMutation:fn=>fn(),save:async()=>{saves++;await saveHook()},uid:()=> 'p2',confirm:()=>true,AbortController,setTimeout,clearTimeout,URL,fetch:(...args)=>fetchHook(...args)});
 vm.runInContext(source,ctx);
 return {db,keys,nodes,status,form,shell,ctx,count:()=>saves,saveHook:fn=>saveHook=fn,busy:x=>busy=x,fetchHook:fn=>fetchHook=fn};
}
test('API fields use native mobile-safe text input and mask the token without invoking password suggestions when supported',()=>{
 const f=fixture();f.ctx.beApiPresetPage();
 assert.match(f.shell.innerHTML,/id="pu" type="url" inputmode="url"/);
 assert.match(f.shell.innerHTML,/id="pk" name="api-token"[^>]*type="text" inputmode="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"/);
 assert.match(f.shell.innerHTML,/id="pm" type="text" inputmode="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"/);
 assert.match(html,/<link rel="stylesheet" href="\.\/phone-core-legacy\.css\?v=1">/);
 assert.match(coreStyles,/\.beApiPresetForm input:not\(\[type=range\]\).*?font:16px/s);
 assert.match(coreStyles,/\.beApiPresetForm #pk\[type=text\]\{-webkit-text-security:disc\}/);assert.equal(f.count(),0);
 const g=fixture({maskSupported:false});g.ctx.beApiPresetPage();assert.match(g.shell.innerHTML,/id="pk"[^>]*type="password"/);
 // Background work and auto-updates yield to this editor, rather than refreshing or packing a large snapshot while typing.
 assert.match(html,/__beAppBusy=\(\)=>view==='presets'\|\|/);
 assert.match(html,/__beModelBackgroundReady=\(allowHidden=false,scoped=false\)=>!window\.__beHomeSceneActive\?\.\(\)&&!pending&&view!=='presets'/);
 assert.match(html,/if\(v==='presets'\)window\.__beModelTasks\?\.cancelAutomatic/);
 assert.match(versionScript,/function busy\(\)\{try\{return !!\(window\.__beHomeSceneActive\?\.\(\)\|\|view==='presets'\|\|pending/);
});
test('saving one preset persists exactly once without replacing focused inputs or exposing a key in status',async()=>{
 const f=fixture();f.ctx.beApiPresetPage();const before=f.shell.innerHTML;
 assert.equal(await f.ctx.savePreset(),true);assert.equal(f.count(),1);assert.equal(f.shell.innerHTML,before);assert.equal(f.db.presets[0].model,'new-model');assert.equal(f.db.presets[0].webMode,'auto');assert.equal(f.db.presets[0].webModel,'search-model');assert.equal(f.db.presets[0].webLimit,12);assert.equal(f.db.presets[0].visionEnabled,true);assert.equal(f.db.presets[0].visionModel,'vision-model');assert.equal(f.keys.p,'new-secret');assert.equal(f.status.textContent,'已保存');
});
test('new preset performs a single atomic save and only mounts the new editor after persistence',async()=>{
 const f=fixture();f.ctx.beApiPresetPage();const before=f.shell.innerHTML;let resolve;f.saveHook(()=>new Promise(r=>resolve=r));
 const pending=f.ctx.newPreset();await turn();assert.equal(f.count(),1);assert.equal(f.shell.innerHTML,before);assert.equal(f.status.textContent,'正在保存…');
 resolve();await pending;assert.equal(f.db.pid,'p2');assert.equal(f.db.presets.length,2);assert.match(f.shell.innerHTML,/value="新预设"/);
});
test('failed creation restores original preset and leaves unsaved input untouched',async()=>{
 const f=fixture();f.ctx.beApiPresetPage();const before=f.shell.innerHTML;const original=JSON.stringify(f.db.presets);f.saveHook(async()=>{throw Error('模拟失败')});
 await f.ctx.newPreset();assert.equal(f.db.pid,'p');assert.equal(JSON.stringify(f.db.presets),original);assert.equal(f.keys.p,'old-secret');assert.equal(f.shell.innerHTML,before);assert.equal(f.nodes.pk.value,'new-secret');assert.match(f.status.textContent,/模拟失败/);
});
test('while another task is busy, editing remains intact and explicit save reports why',async()=>{
 const f=fixture();f.busy('聊天生成');assert.equal(await f.ctx.savePreset(),false);assert.equal(f.count(),0);assert.equal(f.nodes.pu.value,'https://new.example/v1');assert.match(f.status.textContent,/聊天生成.*已填写内容保留/);
});
test('model list fetch has a deadline and does not save or remount editor',async()=>{
 const f=fixture();const calls=[];f.fetchHook(async(url,opts)=>{calls.push([url,opts]);return {ok:true,json:async()=>({data:[{id:'new-model'}]})}});await f.ctx.pullModels();
 assert.equal(calls[0][0],'https://new.example/v1/models');assert.ok(calls[0][1].signal);assert.equal(f.nodes.modelList.hidden,false);assert.equal(f.count(),0);
});

test('model capability defaults and explicit provider routing never infer capability from model name',()=>{
 const {ctx}=fixture();assert.equal(ctx.beWebMode({model:'gemini'}),'off');assert.equal(ctx.beWebAdapter({url:'https://generativelanguage.googleapis.com/v1beta/openai',webMode:'auto'}),'gemini');assert.equal(ctx.beWebAdapter({url:'https://api.anthropic.com/v1',webMode:'auto'}),'anthropic');assert.equal(ctx.beWebAdapter({url:'https://proxy.example/v1',webMode:'auto'}),'responses');assert.equal(ctx.beRoleSearchEnabled({webSearchEnabled:false}),false);
});
test('search requires actual provider evidence, not a normal text answer or invented citation alone',()=>{
 const {ctx}=fixture(),citation={type:'url_citation',url:'https://example.org/game',title:'Game'};
 assert.throws(()=>ctx.beWebEvidence('responses',{output:[{type:'message',content:[{type:'output_text',text:'I searched',annotations:[citation]}]}]}),/不能确认联网成功/);
 assert.throws(()=>ctx.beWebEvidence('chat-search',{choices:[{message:{content:'I searched'}}]}),/不能确认联网成功/);
 assert.throws(()=>ctx.beWebEvidence('gemini',{candidates:[{content:{parts:[{text:'I searched'}]}}]}),/不能确认联网成功/);
 assert.throws(()=>ctx.beWebEvidence('anthropic',{content:[{type:'text',text:'I searched'}]}),/不能确认联网成功/);
 const result=ctx.beWebEvidence('responses',{output:[{type:'web_search_call',status:'completed'},{type:'message',content:[{type:'output_text',text:'Game evidence',annotations:[citation]}]}]});assert.equal(result.sources[0].url,'https://example.org/game');assert.equal(result.text,'Game evidence');
 assert.equal(ctx.beWebEvidence('chat-search',{choices:[{message:{content:'Game evidence',annotations:[{type:'url_citation',url_citation:citation}]}}]}).sources.length,1);
 assert.equal(ctx.beWebEvidence('gemini',{candidates:[{content:{parts:[{text:'Game evidence'}]},groundingMetadata:{webSearchQueries:['game'],groundingChunks:[{web:{uri:'https://example.org/game',title:'Game'}}]}}]}).sources.length,1);
 assert.equal(ctx.beWebEvidence('anthropic',{content:[{type:'web_search_tool_result',content:[{type:'web_search_result',url:'https://example.org/game',title:'Game'}]},{type:'text',text:'Game evidence'}]}).sources.length,1);
 assert.equal(ctx.beWebSources([{url:'javascript:alert(1)'},{url:'https://example.org/a'},{url:'https://example.org/a'}]).length,1);
});
test('actual search uses existing configured endpoint and key, sends only a public query, and counts request attempts',async()=>{
 const f=fixture(),p={id:'p',url:'https://new.example/v1/chat/completions',model:'text',webModel:'search',webMode:'responses',webLimit:1},calls=[];
 f.fetchHook(async(url,opts)=>{calls.push([url,opts]);return {ok:true,json:async()=>({output:[{type:'web_search_call',status:'completed'},{type:'message',content:[{type:'output_text',text:'Game evidence',annotations:[{type:'url_citation',url:'https://example.org/game'}]}]}]})}});
 const result=await f.ctx.beNativeSearch(p,'test-key','Type Help');assert.equal(result.query,'Type Help');assert.equal(calls[0][0],'https://new.example/v1/responses');assert.equal(calls[0][1].headers.Authorization,'Bearer test-key');assert.equal(calls[0][1].redirect,'error');const body=JSON.parse(calls[0][1].body);assert.equal(body.model,'search');assert.equal(body.tools[0].type,'web_search');assert.match(body.input,/Type Help/);assert.equal(body.store,false);
 await assert.rejects(f.ctx.beNativeSearch(p,'test-key','other'),/额度/);assert.equal(calls.length,1);
});
test('vision sends actual data URI rather than claiming to have seen a text placeholder',()=>{
 const {ctx}=fixture(),src='data:image/png;base64,aGVsbG8=';assert.equal(ctx.beVisionImage(src),true);assert.equal(ctx.beVisionImage('https://example.org/private.png'),false);const messages=ctx.beVisionInput(src,'look');assert.equal(messages[0].content[1].type,'image_url');assert.equal(messages[0].content[1].image_url.url,src);
});
test('direct unverified completed-search claims trigger a retry or block rather than a fabricated result',()=>{
 const {ctx}=fixture();assert.equal(ctx.beFreshSearchClaim({reply:'搜完了\n是个恐怖游戏'}),true);assert.equal(ctx.beFreshSearchClaim({reply:'我刚刚搜了一下'}),true);assert.equal(ctx.beFreshSearchClaim({reply:'我还没搜到'}),false);assert.equal(ctx.beFreshSearchClaim({reply:'搜完了吗？'}),false);assert.equal(ctx.beFreshSearchClaim({reply:'明天再搜'}),false);
});

test('search planning catches public lookup requests and follow-ups without forcing ordinary chat',()=>{
 const {ctx}=fixture();
 assert.equal(ctx.beSearchIntentHint('你搜一下这个游戏',[]),true);
 assert.equal(ctx.beSearchIntentHint('你听过 Type Help 吗',[]),true);
 assert.equal(ctx.beSearchIntentHint('搜到了吗',[{role:'assistant',content:'我等会去搜'}]),true);
 assert.equal(ctx.beSearchIntentHint('晚安',[]),false);
 assert.equal(ctx.beSearchPlan('{"webSearchQuery":"Type Help gameplay"}'),'Type Help gameplay');
 assert.equal(ctx.beSearchPlan('{"webSearchQuery":""}'),'');
 assert.equal(ctx.beSearchPlan('随便编的'),'');
 assert.equal(ctx.beSearchAvailable({webMode:'auto'},{webSearchEnabled:false}),false);
});
