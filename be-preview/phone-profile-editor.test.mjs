import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readPhoneSource();
const css=readFileSync(new URL('./phone-profile-editor.css',import.meta.url),'utf8');
import {mountProfilePage} from './phone-profile-page.mjs';
const code=html.slice(html.indexOf('function beProfileSelect('),html.indexOf('function beModelParallelismSettings(){'));
function setup(){
 const db={cid:'c1',mid:'m1',cards:[{id:'c1',name:'陈允生',prompt:'\n原始角色\n</textarea><script>危险</script>'},{id:'c2',name:'陈允生',prompt:'另一个实验'},{id:'c3',name:'Bibi'}],masks:[{id:'m1',name:'觎烬',signature:'原签名',prompt:'完整用户人设',public:true},{id:'m2',name:'另一个面具',public:false}]};
 const selected=[],editor={value:''},output={textContent:''},shell={innerHTML:'',querySelector(selector){return selector==='#beProfilePromptCount'?output:selector==='#cp'||selector==='#mp'?editor:{removeAttribute(){selected.push('closed')}}}};
 const ctx=vm.createContext({db,shell,beRoleZoneOptions:()=>['Asia/Shanghai','UTC'],beRoleZonePreview:()=>{},languageOriginal:c=>c.languageExamples??'',view:'cards',maskEditorId:'m1',esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),avatarMarkup:()=>'<span class="socialavatar">A</span>',card:()=>db.cards.find(c=>c.id===db.cid),maskEditor:()=>db.masks.find(m=>m.id===ctx.maskEditorId),chenDisplayLabel:(_,item)=>item.name+' · '+item.id,chenCleanupEntry:()=>'<button onclick="cleanupOtherChenCards()">保留当前陈允生</button>',switchExperiment:id=>selected.push(id),renderApp:()=>selected.push('render')});
 ctx.window={__beMountProfilePage:mountProfilePage};
 vm.runInContext(code,ctx);
 return {db,ctx,shell,selected,editor,output,run:js=>vm.runInContext(js,ctx)};
}
test('role archive retains all existing controls, distinguishes same name experiments and safely preserves full prompt',()=>{
 const {db,run,shell,editor}=setup();
 const before=JSON.stringify(db);
 run("beProfilePage('card')");
 assert.equal(JSON.stringify(db),before);
 for(const needle of ['id="cn"','id="cp"','id="avatarPreview"','id="avatarFile"','saveCard()','newCard()','resetCurrentRole()','deleteCard()',"beOpenWardrobe('card')","changeAvatar('card',this.files[0])",'陈允生 · c1','陈允生 · c2','aria-current="true"'])assert.ok(shell.innerHTML.includes(needle),needle);
 assert.equal(editor.value,db.cards[0].prompt);
 assert.ok(!shell.innerHTML.includes('cleanupOtherChenCards()'));
 assert.ok(!shell.innerHTML.includes('<script>危险'));
 assert.ok(shell.innerHTML.includes('&lt;/textarea&gt;&lt;script&gt;'));
});
test('mask archive preserves signature, privacy checkbox, management and active identity',()=>{
 const {db,ctx,run,shell}=setup();
 ctx.view='masks';
 const before=JSON.stringify(db);
 run("beProfilePage('mask')");
 for(const needle of ['id="mn"','id="msign"','id="mp"','id="mpub"','role="switch" checked','saveMask()','newMask()','deleteMask()',"beOpenWardrobe('mask')",'当前使用','原签名'])assert.ok(shell.innerHTML.includes(needle),needle);
 assert.equal(JSON.stringify(db),before);
 assert.ok(!shell.innerHTML.includes('cleanupPersonalMasks(true)'));
 ctx.maskEditorId='m2';
 run("beProfilePage('mask')");
 assert.ok(!shell.innerHTML.includes('role="switch" checked'));
});
test('selection uses original switching handlers; invalid or same IDs cannot switch',()=>{
 const {ctx,run,selected,output}=setup();
 run("beProfileSelect('c2')");assert.deepEqual(selected,['c2']);
 run("beProfileSelect('invalid')");assert.deepEqual(selected,['c2']);
 run("beProfileSelect('c1')");assert.deepEqual(selected,['c2','closed']);
 ctx.view='masks';run("beProfileSelect('m2')");
 assert.equal(ctx.maskEditorId,'m2');assert.deepEqual(selected,['c2','closed','render']);
 run("beProfilePromptCount({value:'新内容'})");assert.equal(output.textContent,'3 字');
});
test('scoped style keeps native file input hidden and contains no continuously animated effects',()=>{
 assert.match(html,/phone-profile-editor\.css\?v=1/);
 assert.match(css,/#shell \.beProfilePage #avatarFile\[hidden\]\{display:none!important\}/);
 assert.doesNotMatch(css,/animation\s*:/);
 assert.doesNotMatch(css,/backdrop-filter\s*:/);
});

test('saving an edited role with history uses same identity and preserves chat, memory and cognition',async()=>{
 const oldPrompt='旧角色人设',role={id:'c1',name:'角色',prompt:oldPrompt,personaMode:'both',network:{source:oldPrompt,graph:{}}};
 const db={cards:[role],history:[{cid:'c1',content:'过去的聊天'}],memorySummaries:{pair:['记忆']},cognitiveHub:{branches:{pair:{state:{personalLife:{activity:'练琴'}}}}}};
 const oldRecords=JSON.stringify([db.history,db.memorySummaries,db.cognitiveHub]),network=role.network;
 const fields={cn:{value:'角色'},cp:{value:'修改后的人设'},roleLanguageExamples:{value:'新语言示例'},roleLanguageMode:{value:'natural'},rolePromptLayout:{value:'layered-v1'},roleTimeZone:{value:'Asia/Shanghai'},status:{textContent:''}};
 let saves=0,fail=false,alerts=[],renders=0,busy='',foundationCalls=0;
 const m={id:'m1'},scope={roleId:'c1',maskId:m.id,branchId:JSON.stringify(['c1',m.id])};db.cid=role.id;db.mid=m.id;db.masks=[m];
 const c=vm.createContext({db,view:'cards',mask:()=>m,beCognitiveScope:()=>scope,beInitializeRoleFoundation:async()=>{foundationCalls++},card:()=>role,$:id=>fields[id],experimentBusy:()=>busy,beUserEditBusy:()=>'',beUserEditMutation:async task=>task(),languageOriginal:r=>r.languageExamples??'',window:{__beCognitive:{CognitiveCore:{validRoleZone:z=>z==='Asia/Shanghai'?z:null}}},alert:v=>alerts.push(v),save:async()=>{saves++;if(fail)throw Error('write failed')},renderApp:()=>renders++});
 vm.runInContext(html.slice(html.indexOf('function beCanInitializeFromSettings('),html.indexOf('function beCognitiveSources('))+'\n'+html.slice(html.indexOf('async function saveCard(){'),html.indexOf('async function newCard(){')),c);
 assert.equal(await vm.runInContext('saveCard()',c),true);
 assert.equal(role.id,'c1');assert.equal(role.prompt,'修改后的人设');assert.equal(role.personaMode,'original');assert.equal(role.network,network);
 assert.equal(JSON.stringify([db.history,db.memorySummaries,db.cognitiveHub]),oldRecords);
 assert.equal(saves,1);assert.equal(renders,1);assert.equal(alerts.length,0);
 assert.match(fields.status.textContent,/已保存/);
 const before=JSON.stringify(role);fields.cp.value='保存失败时不丢草稿';fail=true;
 assert.equal(await vm.runInContext('saveCard()',c),false);assert.equal(JSON.stringify(role),before);assert.equal(fields.cp.value,'保存失败时不丢草稿');
 assert.equal(renders,1);assert.match(fields.status.textContent,/保存失败/);
 fail=false;fields.roleTimeZone.value='invalid';
 assert.equal(await vm.runInContext('saveCard()',c),false);assert.equal(saves,2);assert.match(alerts.at(-1),/无效角色时区/);
 fields.roleTimeZone.value='Asia/Shanghai';busy='聊天生成';
 assert.equal(await vm.runInContext('saveCard()',c),true);assert.equal(saves,3);assert.equal(role.prompt,fields.cp.value);assert.match(fields.status.textContent,/已保存/);
 busy='';fields.cp.value='保存后到认知中枢整理的人设';
 assert.equal(await vm.runInContext('saveCard()',c),true);
 assert.equal(foundationCalls,0);assert.equal(saves,4);assert.equal(role.prompt,fields.cp.value);assert.equal(role.id,'c1');
 assert.equal(JSON.stringify([db.history,db.memorySummaries,db.cognitiveHub]),oldRecords);
 assert.match(fields.status.textContent,/已保存/);
});

test('initial cognition is eligible for a missing branch but not an explicitly disabled or established branch',()=>{const fn=vm.runInNewContext(html.slice(html.indexOf('function beCanInitializeFromSettings('),html.indexOf('function beCognitiveSources('))+'\nbeCanInitializeFromSettings');assert.equal(fn({enabled:false,events:[],history:[]},false),true);assert.equal(fn({enabled:false,events:[],history:[]},true),false);assert.equal(fn({enabled:true,events:[],history:[]},true),true);assert.equal(fn({enabled:true,events:[{}],history:[]},true),false);assert.equal(fn({enabled:true,initialization:{},events:[],history:[]},true),false);assert.match(html,/initialize\(api\.CognitiveCore\.enableForChat\(next,scope\),scope/)});

test('role reset restores setting-backed baseline rather than evolved or deleted conversation state',async()=>{const {CognitiveCore,StateStore}=await import('./cognitive-core.mjs');const scope={roleId:'a',maskId:'m',branchId:'pair'},other={roleId:'b',maskId:'m',branchId:'other'};let hub=CognitiveCore.enableForChat(undefined,scope);const sources=[{id:'persona',type:'角色原始设定',text:'我喜欢这个人'},{id:'chat',type:'聊天消息',text:'后来争吵',end:2}];const row=(text,evidence)=>({text,kind:'subjective',basis:text,evidence});hub=CognitiveCore.initialize(hub,scope,{id:'init',time:'2026-01-01T00:00:00Z',sources,raw:JSON.stringify({relationshipProfile:[row('已有好感',['persona']),row('后来失望',['chat'])],emotion:[{...row('期待',['persona']),label:'期待',value:40}]})});let branch=StateStore.read(hub,scope);hub=StateStore.write(hub,scope,{...branch,events:[{id:'later'}],history:[{eventId:'later'}],state:{...branch.state,emotion:[{label:'期待',value:90}],memory:[{text:'后来经历'}]}});hub=CognitiveCore.enableForChat(hub,other);const next=CognitiveCore.resetRoleToInitial(hub,'a'),out=StateStore.read(next,scope);assert.equal(out.initialization.id,'init');assert.deepEqual(out.state.relationshipProfile.map(x=>x.text),['已有好感']);assert.equal(out.state.emotion[0].value,40);assert.equal(out.state.memory.length,0);assert.equal(out.events.length,0);assert.equal(out.history.length,0);assert.equal(out.initialization.sources.length,1);assert.deepEqual(StateStore.read(next,other),StateStore.read(hub,other));assert.equal(CognitiveCore.hasBranch(CognitiveCore.remove(next,'a',null),scope),false);assert.match(html,/resetRoleToInitial\(data.cognitiveHub,cid\)/)});


test('manual role extraction reads bound world books regardless of activation keywords',async()=>{
 const {orderedWorldBookEntries}=await import('./phone-desktop.mjs');
 const start=html.indexOf('function beRoleFoundationWorldBook('),end=html.indexOf('function beInitialSettingSources(',start);
 const sharedWorldBook=[
  {title:'全局',body:'通用资料',scope:'global',enabled:true},
  {title:'角色共同设定',body:'人物关系',scope:'roles',roleIds:['r','s'],enabled:true,keywords:'未命中的词'},
  {title:'其他人的资料',body:'不能参与提取',scope:'roles',roleIds:['s'],enabled:true}
 ];
 const card={id:'r',worldBook:[
  {title:'角色个人设定',body:'个人习惯',scope:'role',enabled:true},
  {title:'停用资料',body:'不能参与提取',scope:'role',enabled:false}
 ]};
 const read=vm.runInNewContext(html.slice(start,end)+'beRoleFoundationWorldBook',{db:{sharedWorldBook},window:{__beDesktop:{orderedWorldBookEntries}}});
 assert.deepEqual(Array.from(read(card),entry=>entry.title),['角色共同设定','角色个人设定']);
});
