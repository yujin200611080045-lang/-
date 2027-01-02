import {readPhoneSource,inspectorSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createModelTasks} from './phone-model-tasks.mjs';
const html=readPhoneSource();
const source=inspectorSource(html)+
 html.slice(html.indexOf('function chatQuoteLine('),html.indexOf('function quoteChatMessage('))+
 html.slice(html.indexOf('const beChatBubbleProgress='),html.indexOf('function normalChatRowParts('))+
 html.slice(html.indexOf('function beN3Turn('),html.indexOf('function beCreativeRerollEligible('))+
 html.slice(html.indexOf('function beCheckN3Wording('),html.indexOf('function beVoiceEndingCue('))+
 html.slice(html.indexOf("let pending=false,view='home'"),html.indexOf('window.__beDesktop.migrateSharedWorldBook(db);'))+
 html.slice(html.indexOf('function restoreRoleSession('),html.indexOf('function storeExperiment('))+
 html.slice(html.indexOf('function experimentBusy('),html.indexOf('function clearChat('))+
 html.slice(html.indexOf('let socialOpenSerial='),html.indexOf('async function socialChangeIdentity('))+
 html.slice(html.indexOf('async function sendUserBubble('),html.indexOf('window.__beInitiative='))+
 html.slice(html.indexOf('async function sendMessage('),html.indexOf("document.addEventListener('touchmove'",html.indexOf('async function sendMessage(')));
const turn=()=>new Promise(r=>setImmediate(r));
const gate=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
function fixture({failA=false,route='N2'}={}){
 const roleA={id:'a',name:'A',session:{mid:'m',pid:'pa',cogInterval:20}},roleB={id:'b',name:'B',session:{mid:'m',pid:'pb',cogInterval:20}};
 const mask={id:'m',name:'我'},db={cid:'a',mid:'m',pid:'pa',cards:[roleA,roleB],masks:[mask],presets:[{id:'pa',model:'model-a'},{id:'pb',model:'model-b'}],history:[{id:'u-a',cid:'a',mid:'m',role:'user',content:'A 的问题'}],cognitiveHub:{branches:{}},cogInterval:20,experimentNumbers:{},experimentCounter:2,usage:{}};
 const model=createModelTasks(),a=gate(),b=gate(),started=[],commits=[],notices=[],alerts=[],eventMap={},input={value:'',isConnected:true,focus(){}};
 let ids=0,failed=false;
 const card=()=>db.cards.find(r=>r.id===db.cid),pair=(c=card(),m=mask)=>JSON.stringify([c.id,m.id]),scope=(c,m)=>({roleId:c.id,maskId:m.id,branchId:pair(c,m)});
 const context=vm.createContext({
  structuredClone,makeSelfie:async()=>null,keys:{},beAlbumIntent:()=>null,beApplyReaction(){},beReplyReference:()=>null,
  db,window:{__beModelTasks:model,__beSavePending:()=>false,__beWaitForStore:async()=>{},__bePersistChatAppend:async(data,entry,options)=>{if(options)await context.save()},__beHistoryIndex:{invalidate(){}},__beRoleMessages:{parse:()=>null,notifyChatReply:(msg)=>notices.push(msg.cid),wake(){}}},
  performance:{now:()=>Date.now()},document:{hidden:false},$:_=>input,card,mask:()=>mask,pair,preset:()=>db.presets.find(p=>p.id===db.pid),sendingBubble:false,chatReplyActive:false,chatStatus:'',beReflectionManual:false,beGroupBusy:new Set(),reviewing:false,building:false,chatSelection:null,chatQuote:null,beBackgroundReply:null,socialTab:'messages',
  storeExperiment:()=>{card().session={...card().session,mid:db.mid,pid:db.pid}},
  openApp:v=>vm.runInContext('view='+JSON.stringify(v),context),alert:x=>alerts.push(x),updateChatControls(){},refreshChatTranscript(){},beContactRefresh(){},beStartBackgroundReply(){},stickersFor:()=>[],chatMessageModelContent:r=>r.content,uid:()=>String(++ids),
  save:async()=>{const last=db.history.at(-1);if(failA&&!failed&&last?.cid==='a'&&last.role==='assistant'){failed=true;throw Error('A 保存失败')}},
  formalChatConfig:c=>({c:{...c},mode:'off',enabled:false,dia:{enabled:false},basic:false}),
  historyFor:(c,m)=>db.history.filter(r=>r.cid===c.id&&r.mid===m.id),unansweredBubbles:rows=>rows.slice(rows.findLastIndex(r=>r.role==='assistant')+1).filter(r=>r.role==='user'),
  beCognitiveScope:scope,beCognitiveExperiment:s=>db.experimentNumbers[s.branchId]??(db.experimentNumbers[s.branchId]=Object.keys(db.experimentNumbers).length+1),archive:()=>({}),
  buildChatInput:(c,m,msg)=>({messages:[{role:'system',content:c.name},{role:'user',content:msg}],replyCoverage:{languageMode:'natural'}}),
  beCognitiveChat:async(c,m,messages)=>({scope:scope(c,m),context:{},messages}),
  styleLabAppend:m=>m,beChatFunctionPrompt:()=>'',beChatResolvePhoneAction:async(p,c,m,cog,n,metrics,history,msg,envelope)=>envelope,coupleState:()=>null,beSafeAttachmentReply:r=>r,beAttachGeneratedTranslations(){},couplePrompt:()=>'',beAnonymousPrompt:()=>'',beRoleProfilePrompt:()=>'',beCall:null,
  beGuardedChatRequest:async(p,cog,number,meta,metrics,history,msg)=>model.run(async()=>{started.push({role:cog.scope.roleId,model:p.model,number,msg});await (cog.scope.roleId==='a'?a.promise:b.promise);return {reply:'回复 '+cog.scope.roleId,delta:{}}},{chatScope:cog.scope.branchId}),
  agencyEnabled:()=>false,parsePlainChatVoice:raw=>({reply:raw,innerVoice:'心声 '+raw}),coupleParseReply:r=>({content:r}),beEnsureChatVoice:async(p,c,m,n,e)=>e.innerVoice,beRecoverFastCognition:async(cog,result)=>result,
  eventsFor:n=>eventMap[n]??(eventMap[n]=[]),naturalExperimentId:()=>route,personaMode:()=> 'original',formalSubjectMode:()=> 'off',
  beRoleProfileUpdate:()=>null,beAnonymousNew:()=>null,beCommitCognitiveChat:(hub,cog,result,metrics,queued,msg)=>{commits.push([cog.scope.roleId,msg.cid]);return {branches:{...hub.branches,[cog.scope.branchId]:msg.content}}},
  beLogCognitiveFailure:async(scope,kind,metrics,error)=>{if(error.message!=='A 保存失败'&&!error.message.includes('停止写入'))console.error('Unexpected chat fixture failure',error)},chatMessageParts:r=>[r.content],beIncomingCall(){},console,
 });
 vm.runInContext(source+"\nview='chat';",context);
 return {db,context,a,b,started,commits,notices,alerts,input,pair,send:()=>context.sendMessage(),open:id=>context.socialOpenChat(id,'m'),show:v=>vm.runInContext('view='+JSON.stringify(v),context),sendBubble:()=>context.sendUserBubble(),busy:()=>context.experimentBusy(),status:id=>context.bePrivateChatStatus(pair({id},mask)),jobActive:id=>vm.runInContext('beChatJobs.has('+JSON.stringify(pair({id},mask))+')',context)};
}
for(const route of ['N2','N3'])test(route+' real private chat pipeline switches to B, sends, and completes B before A without mixing model, history, or cognition',async()=>{
 const f=fixture({route});
 const A=f.send();await turn();assert.equal(f.started.length,1);assert.equal(f.jobActive('a'),true);await f.send();assert.equal(f.started.length,1);
 f.show('social');await f.open('b');assert.equal(f.db.cid,'b');assert.equal(f.jobActive('a'),true);
 f.input.value='B 的问题';await f.sendBubble();assert.equal(f.db.history.at(-1).cid,'b');
 const B=f.send();await turn();assert.equal(f.started.length,2);assert.deepEqual(f.started.map(r=>[r.role,r.model,r.msg]),[['a','model-a','A 的问题'],['b','model-b','B 的问题']]);assert.notEqual(f.started[0].number,f.started[1].number);
 assert.equal(f.jobActive('b'),true);assert.match(f.status('a'),/正在输入/);assert.match(f.status('b'),/正在输入/);
 f.b.resolve();await B;assert.equal(f.jobActive('a'),true);assert.equal(f.jobActive('b'),false);
 f.a.resolve();await A;assert.equal(f.db.cid,'b');assert.deepEqual(f.db.history.filter(r=>r.role==='assistant').map(r=>[r.cid,r.content]),[['b','回复 b'],['a','回复 a']]);
 const replies=f.db.history.filter(r=>r.role==='assistant');
 if(route==='N3'){assert.ok(replies.every(r=>r.n3RequestId));assert.notEqual(replies[0].n3RequestId,replies[1].n3RequestId)}
 else assert.ok(replies.every(r=>!r.n3RequestId));
 assert.deepEqual(f.commits,[['b','b'],['a','a']]);assert.equal(Object.keys(f.db.cognitiveHub.branches).length,2);assert.deepEqual(f.notices,['a']);assert.deepEqual(f.alerts,[]);
});
for(const route of ['N2','N3'])test(route+' failed A save does not roll back successful B reply, memory, or current chat status',async()=>{
 const f=fixture({failA:true,route}),A=f.send();await turn();f.show('social');await f.open('b');f.input.value='B 的问题';await f.sendBubble();
 const B=f.send();await turn();f.b.resolve();await B;f.a.resolve();await A;
 assert.deepEqual(f.db.history.filter(r=>r.role==='assistant').map(r=>r.cid),['b']);assert.deepEqual(Object.values(f.db.cognitiveHub.branches),['回复 b']);assert.match(f.status('a'),/回复失败/);assert.doesNotMatch(f.status('b'),/回复失败/);assert.deepEqual(f.alerts,[]);
});

test('legacy role session cannot overwrite selected role or the card list',async()=>{
 const f=fixture();f.db.cards[1].session={...f.db.cards[1].session,cid:'a',cards:[],history:[]};
 f.show('social');await f.open('b');
 assert.equal(f.db.cid,'b');assert.equal(f.db.cards.length,2);assert.equal(f.db.history.length,1);assert.equal(f.db.pid,'pb');
});

for(const stage of ['generation','commit'])test('N3 rejects stale '+stage+' before cognition and persistence',async()=>{
 const f=fixture({route:'N3'});
 if(stage==='commit')f.context.beRecoverFastCognition=async(_,result)=>{f.db.history[0].content='修改后';return result};
 const reply=f.send();await turn();
 if(stage==='generation')f.db.history=[];
 f.a.resolve();await reply;
 assert.deepEqual(f.commits,[]);
 assert.equal(f.db.history.some(r=>r.role==='assistant'),false);
 assert.equal(f.jobActive('a'),false);assert.match(f.alerts.join(' '),/停止写入/);
});
