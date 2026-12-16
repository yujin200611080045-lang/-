import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf('let bePresetBusy=false;'),html.indexOf('async function saveMask()'));
const turn=()=>new Promise(r=>setImmediate(r));
function fixture({maskSupported=true}={}){
 const db={pid:'p',presets:[{id:'p',name:'旧预设',url:'https://old.example/v1',model:'old',temperature:.7,savedKey:'old-secret'}]},keys={p:'old-secret'};
 const status={textContent:'',isConnected:true},form={dataset:{},isConnected:true,querySelectorAll:()=>[]};
 const nodes={beApiPresetForm:form,status,pn:{value:'编辑名称'},pu:{value:'https://new.example/v1'},pm:{value:'new-model'},pt:{value:'.6'},pk:{value:'new-secret'},ps:{value:'p',options:[{value:'p',textContent:'旧预设'}]},modelStatus:{textContent:''},modelList:{innerHTML:'',hidden:true,value:''}};
 const shell={innerHTML:''};let saves=0,saveHook=async()=>{},busy='',fetchHook=async()=>({ok:true,json:async()=>({data:[{id:'new-model'}]})});
 const ctx=vm.createContext({db,keys,view:'presets',shell,$:id=>nodes[id],preset:()=>db.presets.find(p=>p.id===db.pid),header:()=>'',options:()=>'',esc:s=>String(s??''),CSS:{supports:()=>maskSupported},experimentBusy:()=>busy,beChatMutation:fn=>fn(),save:async()=>{saves++;await saveHook()},uid:()=> 'p2',confirm:()=>true,AbortController,setTimeout,clearTimeout,URL,fetch:(...args)=>fetchHook(...args)});
 vm.runInContext(source,ctx);
 return {db,keys,nodes,status,form,shell,ctx,count:()=>saves,saveHook:fn=>saveHook=fn,busy:x=>busy=x,fetchHook:fn=>fetchHook=fn};
}
test('API fields use native mobile-safe text input and mask the token without invoking password suggestions when supported',()=>{
 const f=fixture();f.ctx.beApiPresetPage();
 assert.match(f.shell.innerHTML,/id="pu" type="url" inputmode="url"/);
 assert.match(f.shell.innerHTML,/id="pk" name="api-token"[^>]*type="text" inputmode="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"/);
 assert.match(f.shell.innerHTML,/id="pm" type="text" inputmode="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"/);
 assert.match(html,/\.beApiPresetForm input:not\(\[type=range\]\).*?font:16px/s);
 assert.match(html,/\.beApiPresetForm #pk\[type=text\]\{-webkit-text-security:disc\}/);assert.equal(f.count(),0);
 const g=fixture({maskSupported:false});g.ctx.beApiPresetPage();assert.match(g.shell.innerHTML,/id="pk"[^>]*type="password"/);
 // Background work and auto-updates yield to this editor, rather than refreshing or packing a large snapshot while typing.
 assert.match(html,/__beAppBusy=\(\)=>view==='presets'\|\|/);
 assert.match(html,/__beModelBackgroundReady=\(allowHidden=false,scoped=false\)=>view!=='presets'/);
 assert.match(html,/if\(v==='presets'\)window\.__beModelTasks\?\.cancelAutomatic/);
 assert.match(html,/function busy\(\)\{try\{return !!\(view==='presets'\|\|pending/);
});
test('saving one preset persists exactly once without replacing focused inputs or exposing a key in status',async()=>{
 const f=fixture();f.ctx.beApiPresetPage();const before=f.shell.innerHTML;
 assert.equal(await f.ctx.savePreset(),true);assert.equal(f.count(),1);assert.equal(f.shell.innerHTML,before);assert.equal(f.db.presets[0].model,'new-model');assert.equal(f.keys.p,'new-secret');assert.equal(f.status.textContent,'已保存');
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
