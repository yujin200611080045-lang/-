import {fitRequest,protectedText} from "../be-preview/online-n3-budget.mjs";
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as n3 from '../be-preview/online-n3.mjs';
const src=readFileSync(new URL('../be-preview/phone-core-legacy.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('function beUserBubbleTransport('),src.indexOf('async function beLogCognitiveFailure('));
function fixture(layout,mode,roll){
 const sent=[],metrics={isReroll:roll},role={id:'a',guide:'原引导'};
 const cog={scope:{roleId:'a',maskId:'m',branchId:'c'},messages:[{role:'system',content:'原设'},{role:'user',content:'前文'},{role:'assistant',content:'好'},{role:'user',content:'一\n二'}],replyCoverage:{baseVariant:n3.variant,layout,userBubbles:[['前文'],['一','二']],live:'今日'},unpack:reply=>({reply})};
 const ctx={beOnlineMemoryTraces:new Map(),structuredClone,window:{__onlineN3:{...n3,fitRequest,protectedText},__beChatRepeat:{generateSingleChatReply:({generate})=>generate('')},__beCognitive:{CognitiveCore:{replyLayoutStats:()=>({}),finalizeReplyLayout(){throw Error('N2')}}}},
 db:{cards:[role],masks:[{id:'m'}]},beTurnInspectors:new Map(),beAuditProtocols:new Map(),beInspectStart:(_,m)=>ctx.beTurnInspectors.set(m,{}),
 beSearchRoleRule:()=>'功能',beSearchAvailable:()=>mode.startsWith('search'),bePlanChatSearch:()=>{throw Error('N3 invoked the separate search planner')},beWebMode:()=>'on',beRoleSearchEnabled:()=>true,keys:{},
 beNativeSearch:(_,__,___,onRequest)=>{onRequest?.();if(mode==='searchFail')throw Error();return {sources:[],query:'公开结果'}},
 beThinkingSettings:()=>({guide:role.guide}),beCreativeFactsPrompt:()=>'',beAlbumOffer:()=>role.guide+'相册',
 beChatVisionEvidence:async()=>{role.guide='变更';cog.messages[0].content='变更';cog.replyCoverage.live='变更';return ''},
 beAttachStickerImages:x=>x,beSearchQuery:r=>r.reply==='查'?'关键词':'',beFreshSearchClaim:r=>r.reply==='假',
 request:async(_,rows)=>{sent.push(rows);if(mode==='截断')metrics.finishReason='length';return mode==='searchIdle'?'普通回复':mode.startsWith('search')&&sent.length===1?'查':mode}};
 const run=runInNewContext(code+'\nbeGuardedChatRequest',ctx);
 return {sent,metrics,ctx,cog,go:(p={},turn,history=[],latest='一\n二')=>run(p,cog,1,null,metrics,history,latest,turn)};
}
for(const layout of ['single-v1','layered-v1'])for(const roll of [true,false])test(layout+' reroll='+roll,async()=>{
 const f=fixture(layout,'好',roll);await f.go();
 assert.equal(f.sent.length,1);
 const rows=f.sent[0],system=rows.slice(0,-4).map(x=>x.content).join('');
 assert.equal(rows.length,layout==='single-v1'?5:6);
 assert.deepEqual(Array.from(rows.slice(-4,-1),x=>x.content),['前文','好','【气泡序列】["一","二"]']);
 assert.equal(rows.at(-1).role,'system');
 assert.equal(rows.at(-1).content,n3.replyTail);
 assert.equal(rows.map(row=>row.content).join('\n').split('【输出前自检】').length,2);
 assert.match(system,/原设.*今日.*功能.*原引导相册.*原引导\n/s);
 assert.doesNotMatch(system,/变更/);
});
test('New Year greeting gets calendar facts in the final N3 block only when relevant',async()=>{
 const f=fixture('single-v1','好',false);
 const point={roleLocal:{date:'2027-01-02'}};
 f.cog.replyCoverage.clock={currentInputFirst:point,currentInputLast:point,roleLocal:{date:'2027-01-03'}};
 f.cog.messages.at(-1).content='新年快乐！';
 f.cog.replyCoverage.userBubbles=[['前文'],['新年快乐！']];
 await f.go({},undefined,[],'新年快乐！');
 const rows=f.sent[0],tail=rows.at(-1);
 assert.equal(tail.role,'system');
 assert.match(tail.content,/2027-01-02.*前一日是公历元旦/);
 assert.ok(tail.content.endsWith(n3.replyTail));
 assert.ok(rows.slice(0,-1).every(row=>!row.content.includes('【本轮相关日期】')));
 assert.equal(n3.replyTailForTurn(f.cog.replyCoverage.clock,'【引用消息】角色：新年快乐！\n【回复】🥺'),n3.replyTail);
 assert.equal(n3.replyTailForTurn(null,'新年快乐'),n3.replyTail);
 assert.equal(n3.replyTailForTurn(f.cog.replyCoverage.clock,'刚到家'),n3.replyTail);
});
test('calendar dates and pending appointments share the tail evidence path',async()=>{
 const f=fixture('layered-v1','好',false),point={roleLocal:{date:'2027-01-02'}};
 const clock={currentInputFirst:point,currentInputLast:point};
 f.cog.replyCoverage.clock=clock;
 f.ctx.db.coupleSpaces={c:{status:'active',dates:[{title:'领养纪念日',date:'2023-01-02',yearly:true}]}};
 f.cog.context={unresolved:[{anticipation:{quote:'我们约好下午去看电影',dueAt:'2027-01-02T08:00:00Z',minutesUntilExpected:35}}]};
 await f.go({},undefined,[],'领养纪念日快乐！我们约好下午去看电影对吧');
 const tail=f.sent[0].at(-1).content;
 assert.match(tail,/当天是领养纪念日/);
 assert.match(tail,/距预计时间约 35 分钟/);
 assert.ok(tail.endsWith(n3.replyTail));
 assert.equal(n3.replyTailForTurn(clock,'我刚到家',{calendar:f.ctx.db.coupleSpaces.c,unresolved:f.cog.context.unresolved}),n3.replyTail);
});
test('bundled calendar supplies each year’s festival date without treating extra holidays as festivals',()=>{
 const clock=date=>({currentInputFirst:{roleLocal:{date}}});
 assert.match(n3.replyTailForTurn(clock('2026-09-25'),'中秋快乐'),/2026-09-25.*当天是中秋节/);
 assert.match(n3.replyTailForTurn(clock('2027-09-16'),'中秋快乐'),/2027-09-16.*前一日是中秋节/);
 assert.match(n3.replyTailForTurn(clock('2027-02-06'),'春节快乐'),/当天是春节/);
 assert.match(n3.replyTailForTurn(clock('2027-02-07'),'春节快乐'),/前一日是春节/);
 assert.equal(n3.replyTailForTurn(clock('2027-02-08'),'春节快乐'),n3.replyTail);
 assert.match(n3.replyTailForTurn(clock('2027-02-05'),'除夕快乐'),/当天是农历除夕/);
});
test('N3 timing facts go after history while the background clock stays before it',async()=>{
 for(const layout of ['single-v1','layered-v1']){
  const f=fixture(layout,'好',false);
  f.cog.replyCoverage.clockContext='[Clock] CLOCK_BACKGROUND';
  f.cog.replyCoverage.readTiming={openedChatAt:'2027-01-02T12:00:00Z',userSentReplyAt:'2027-01-02T12:00:09Z',elapsedSeconds:9};
  await f.go();
  const rows=f.sent[0],tail=rows.at(-1).content,head=rows.slice(0,-1).map(r=>r.content).join('\n');
  assert.equal(head.split('CLOCK_BACKGROUND').length,2);
  assert.doesNotMatch(head,/openedChatAt/);
  assert.match(tail,/【本轮已读时间】.*"elapsedSeconds":9/s);
  assert.ok(tail.endsWith(n3.replyTail));
 }
});
for(const mode of ['假','截断','searchFail'])test(mode,async()=>{
 const f=fixture('single-v1',mode,false);await assert.rejects(f.go,/没有真实搜索记录|截断|联网失败/);assert.equal(f.sent.length,1);
});
test('explicit search keeps evidence before dialogue',async()=>{
 const f=fixture('layered-v1','search',true);await f.go();assert.equal(f.sent.length,2);
 assert.match(f.sent[1][1].content,/公开结果/);assert.equal(f.metrics.n3Calls.searchFollowup,1);
 assert.equal(f.metrics.n3Calls.search,1);
});

const section=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)));
const replayCode=section('function beN3Turn(', 'function favoriteParts(');
const past='2026-12-01T10:00:00Z',target='2026-12-01T11:00:00Z',future='2026-12-02T11:00:00Z';
test('reroll entry keeps original clock and excludes the replaced answer and later history',async()=>{
 const user={role:'user',time:past,content:'你好'},entry={role:'assistant',time:target,content:'旧答'},history=[user,entry,{role:'user',time:future,content:'未来'}];
 const seen={},noop=()=>{};
 const ctx={experimentBusy:()=>false,historyFor:()=>history,unansweredBubbles:rows=>rows,formalChatConfig:c=>({c}),preset:noop,experimentNumber:noop,naturalExperimentId:()=>'N3',pair:()=>1,beChatStatuses:new Map(),updateChatControls:noop,chatMessageModelContent:r=>r.content,beRoleClock:noop,view:'chat',alert:msg=>seen.error=msg,beRefreshPrivateChat:noop,
 buildChatInput:(c,m,msg,when,rows)=>{seen.when=when.toISOString();seen.rows=rows;return {messages:[],replyCoverage:{}}},
 styleLabAppend:rows=>rows,beCognitiveChat:async(c,m,rows,msg,when,index,p,n,coverage)=>{seen.index=index;seen.cutoff=coverage.replay.stamp;return {}},
 beGuardedChatRequest:async(p,cog,n,t,metrics,rows)=>{seen.history=rows;throw Error('模拟中止')}};
 const role={id:'a'},mask={id:'m'};
 Object.assign(ctx,{structuredClone,keys:{},uid:()=> 'sim',db:{history,cards:[role],masks:[mask]},beCognitiveScope:()=>({roleId:'a',maskId:'m',branchId:1})});
 const reroll=runInNewContext(replayCode+'\nrerollChatReply',ctx);
 await reroll(role,mask,entry);
 assert.match(seen.error,/模拟中止/);
 assert.equal(seen.index,1);assert.equal(seen.cutoff,Date.parse(target));assert.equal(Date.parse(seen.when),Date.parse(target));
 assert.deepEqual(seen.rows,[user]);assert.deepEqual(seen.history,[user]);assert.equal(history.length,3);
 entry.webSearch={status:"success",query:"旧查询"};
 Object.assign(ctx,{beGuardedChatRequest:async()=>({reply:"新答"}),beCheckN3Wording:(_,e)=>e,parsePlainChatVoice:reply=>({reply}),coupleParseReply:content=>({content}),beSafeAttachmentReply:x=>x,splitBubbles:x=>[x],beReplyReference:noop,makeSelfie:noop,uid:()=>"id",beEnsureChatVoice:()=>"心声",beApplyReaction:noop,beAttachGeneratedTranslations:noop,beRecoverFastCognition:noop,beInspectFinish:noop,beChatMutation:fn=>fn(),saveChatMessageEdit:async(c,m,rows)=>{seen.saved=rows[1]},beResumeEditedCognition:noop});
 await reroll(role,mask,entry);
 assert.equal(seen.saved.n3RequestId,'id');assert.equal(seen.saved.content,"新答");assert.equal(seen.saved.time,target);assert.equal(seen.saved.webSearch,undefined);assert.equal(entry.webSearch.query,"旧查询");
});
test('historical works, album and edited summaries respect the cutoff',()=>{
 const ctx={beAlbumRows:()=>[{id:'p',time:past,title:'旧图'},{id:'chat:r',time:target,title:'原回复'},{id:'f',time:future,title:'新图'}],beAlbumCategories:{},db:{memorySummaries:{k:[{end:1},{end:2},{end:1,editedAt:future}]}},pair:()=>'k',MEMORY_RECENT_ROUNDS:1,window:{__beMemorySummary:{memoryRanges:(_,rows)=>rows}}};
 const api=runInNewContext(replayCode+section('function beAlbumOffer(','function beAlbumIntent(')+section('function memoryWindow(','function memoryContext(')+'\n({beN3ReplayBoundary,beN3ReplayWorks,beAlbumOffer,memoryWindow})',ctx);
 assert.throws(()=>api.beN3ReplayBoundary({},[]),/时间/);
 const boundary=api.beN3ReplayBoundary({id:'r',time:target},[]);
 const owner={creativeWorks:[{createdAt:past,completedAt:future},{createdAt:future},{createdAt:past,sourceId:'r'}],creativeDrafts:[{createdAt:past,updatedAt:future}]};
 const filtered=api.beN3ReplayWorks(owner,boundary);
 assert.equal(filtered.creativeWorks.length,1);assert.equal(filtered.creativeWorks[0].completedAt,undefined);
 assert.equal(owner.creativeWorks[0].completedAt,future);assert.equal(filtered.creativeDrafts.length,0);
 const album=api.beAlbumOffer({}, {},boundary);assert.match(album,/旧图/);assert.doesNotMatch(album,/新图|原回复/);
 assert.equal(api.memoryWindow({}, {},[{}],boundary).length,1);
});

test('shrink only optional samples and weak summaries before dropping dialogue',()=>{
 const rows=[{role:'system',content:'原设例子核心例子'},{role:'system',content:'强弱约定'},{role:'user',content:'问'},{role:'assistant',content:'答'},{role:'user',content:'好'}];
 const coverage={roleSource:{identityMaterial:'原设例子'},live:'强弱约定',optional:{offset:4,preset:'核心例子',compact:'核心',leanLive:'强约定'}};
 const {messages,stats}=fitRequest(rows,coverage,12);
 assert.equal(messages[0].content,'原设例子核心');assert.equal(messages[1].content,'强约定');
 assert.equal(stats.omittedRounds,0);assert.equal(stats.sentChars,12);assert.equal(rows[0].content,'原设例子核心例子');
});
test('500 turns preserve correction, deadline, last exchange and current multipart batch',()=>{
 const rows=[{role:'system',content:'原设'}];
 for(let i=0;i<500;i++)rows.push({role:'user',content:i===2?'其实我喜欢甜食':i===8?'拔牙改期了':'问'+i},{role:'assistant',content:'答'+i});
 const batch={role:'user',content:[{type:'text',text:'一\n二'},{type:'image_url',image_url:{url:'x'.repeat(2000)}}]};
 rows.push(batch);
 const {messages,stats}=fitRequest(rows,{budgetProfile:{historyChars:30,contextChars:4,summaryChars:4}});
 assert.ok(stats.sentChars<=40);assert.ok(stats.omittedRounds>490);
 assert.ok(messages.some(x=>x.content==='其实我喜欢甜食'));assert.ok(messages.some(x=>x.content==='拔牙改期了'));
 assert.deepEqual(messages.slice(-3),rows.slice(-3));assert.equal(stats.pendingChars,3);
 assert.doesNotMatch(JSON.stringify(stats),/原设|甜食/);
});
for(const layout of ['single-v1','layered-v1'])test('no model call when core exceeds hard limit '+layout,async()=>{
 const f=fixture(layout,'好',false);
 await assert.rejects(f.go({n3InputChars:1}),/人设及世界书.*本轮输入/);
 assert.equal(f.sent.length,0);assert.equal(f.metrics.n3Calls.chat,0);
});
test('final request count agrees with captured payload including search evidence',async()=>{
 const f=fixture('layered-v1','search',false);await f.go({n3InputChars:10000});
 const {budget,searchBudget}=f.metrics.promptLayout;
 for(const [i,b] of [budget,searchBudget].entries())assert.equal(b.sentChars,f.sent[i].reduce((n,r)=>n+r.content.length,0));
 assert.ok(searchBudget.sentChars>budget.sentChars);
});
test('automatic budget tolerates necessary overage and explicit cap never truncates it',()=>{
 const rows=[{role:'system',content:'完整人设'},{role:'user',content:'上轮'},{role:'assistant',content:'完整回答'},{role:'user',content:'待回应'.repeat(100)}];
 const coverage={budgetProfile:{historyChars:10,contextChars:10,summaryChars:10},roleSource:{identityMaterial:'完整人设'}};
 const {stats,messages}=fitRequest(rows,coverage);
 assert.ok(stats.softExceeded);assert.deepEqual(messages,rows);
 assert.throws(()=>fitRequest(rows,coverage,250),/本轮输入 300/);
});
test('the diagnostic shows final text reductions independently of actual token usage',()=>{
 const metrics={promptLayout:{budget:{sentChars:99,exampleCharsRemoved:12}}},message={};
 const state={summary:{input:30,output:8,presets:{sent:40,samples:['case']}}};
 const done=runInNewContext(section('function beInspectFinish(','function beInspectMarkup(')+'\nbeInspectFinish',{beTurnInspectors:new Map([[metrics,state]])});
 done(metrics,message,{});
 assert.equal(message.turnInspection.textBudget.sentChars,99);
 assert.equal(message.turnInspection.input,30);
 assert.equal(message.turnInspection.presets.samples.length,0);
});

function activeTurn(){
 const role={id:'a',session:{mid:'m'}},mask={id:'m'},p={id:'p',opts:{limit:5}};
 const db={cards:[role],masks:[mask],cid:'a',mid:'m',history:[{id:'u',role:'user',content:'hello',time:past,quote:{text:'hi'}}]};
 const keys={p:'private'},pair=()=> 'c';
 let serial=0;
 const make=runInNewContext(section('function beN3Turn(','function beCreativeRerollEligible(')+'\nbeN3Turn',{db,keys,pair,structuredClone,uid:()=>String(++serial),historyFor:()=>db.history,beCognitiveScope:()=>({roleId:'a',maskId:'m',branchId:'c'})});
 const start=()=>make(role,mask,p,db.history,new Date(target));
 return {db,p,keys,start,turn:start()};
}
test('turn identity and preset are stable when navigating to another role',()=>{
 const {db,p,start,turn}=activeTurn();
 p.opts.limit=10;
 assert.equal(turn.settings.opts.limit,5);
 assert.notEqual(start().info.requestId,turn.info.requestId);
 db.cid='b';db.mid='n';turn.check();
 assert.equal(turn.info.cutoff,1);assert.equal(turn.info.instant,new Date(target).toISOString());
 assert.doesNotMatch(JSON.stringify(turn.info),/hello|private/);
});
for(const [name,edit] of Object.entries({
 roleEdit:db=>db.cards[0].prompt='changed',maskEdit:db=>db.masks[0].name='changed',reset:db=>db.history=[],deleteMask:db=>db.masks=[],rebind:db=>db.mid='other',
 replaceRole:db=>db.cards[0]={...db.cards[0]},quote:db=>db.history[0].quote.text='changed',
 edit:db=>db.history[0].content='changed',append:db=>db.history.push({role:'user'}),
 duplicate:db=>db.history[0].n3RequestId='1'
}))test('invalidate stale turn on '+name,()=>{
 const {db,turn}=activeTurn();edit(db);
 assert.throws(turn.check,/停止写入/);
});
test('preflight blocks changed credentials before a queued request',async()=>{
 const {turn,keys}=activeTurn(),f=fixture('single-v1','好',false);
 f.ctx.request=async(p,rows,kind,n,t,opts)=>{keys.p='different';opts.beforeStart();assert.fail('sent')};
 await assert.rejects(f.go({},turn),/凭据/);
});
test('late search request cannot execute after a reset',async()=>{
 const {turn,db}=activeTurn(),f=fixture('single-v1','search',false);
 f.ctx.request=async()=>{db.history=[];return '查'};
 await assert.rejects(f.go({},turn),/停止写入/);
 assert.equal(f.metrics.n3Calls.search,0);
});
for(const layout of ['single-v1','layered-v1'])test('explicit N2 fallback does not invoke N3 '+layout,async()=>{
 const f=fixture(layout,'好',false);
 f.cog.replyCoverage.baseVariant='N2-cn-v1';
 f.ctx.window.__onlineN3=new Proxy({},{get(){throw Error('unexpected N3')}});
 f.ctx.styleLabAppend=(rows,text)=>[{...rows[0],content:rows[0].content+text},...rows.slice(1)];
 f.ctx.window.__beCognitive.CognitiveCore.finalizeReplyLayout=rows=>rows;
 await f.go({n3InputChars:1});
 assert.equal(f.sent.length,1);assert.equal(f.metrics.promptLayout.assembly,'N2');
 assert.equal(f.metrics.promptLayout.transport,layout==='single-v1'?'single-system':'n2-layered');
});
test('default routing and explicit fallback use only their own preset body',()=>{
 for(const search of ['','?online=n2']){
  const route=runInNewContext(section('function naturalExperimentId(','function formalChatConfig(')+'\nnaturalExperimentId()',{location:{search},URLSearchParams});
  assert.equal(route,search?'N2':'N3');
  const calls=[];
  const plan=runInNewContext(section('function beOnlinePresetPlan(','function renderOnlinePreset(')+'\nbeOnlinePresetPlan',{
   beOnlinePresetEntries:()=>[{id:'identity',content:'seed'}],beOnlinePresetEnabled:()=>true,beTraitExampleCandidates:()=>[],beTraitCompactConfig:{},
   window:{__onlineN3:{preset:e=>{calls.push('N3');return n3.preset(e)}}},beN2PresetBody:()=>{calls.push('N2');return 'legacy'}
  });
  const result=plan({},{},{n3:route==='N3',formalN2:true});
  assert.deepEqual(calls,[route]);assert.equal(result.rows[0].content==='legacy',route==='N2');
 }
});
test('an invalidated branch receives no failure record after waiting for the write lock',async()=>{
 const {turn,db}=activeTurn();
 let writes=0;
 const log=runInNewContext(section('async function beLogCognitiveFailure(','function beCognitiveObserved(')+'\nbeLogCognitiveFailure',{
  beInspectTotal:()=>1,beChatMutation:async task=>{db.history=[];await task()},db,uid:()=>1,
  window:{__beCognitive:{CognitiveCore:{recordFailure(){writes++}}}},beSaveCognitiveHub:async()=>{writes++}
 });
 await log(turn.info.scope,'聊天',{},Error('late failure'),{},turn);
 assert.equal(writes,0);
});

import * as cognition from '../be-preview/cognitive-core.mjs';
test('native N3 preparation does not build or depend on legacy instruction text',()=>{
 const api=cognition.CognitiveCore,scope={roleId:'a',maskId:'m',branchId:'c'};
 const hub=api.enableForChat({},scope);
 const prepare=protocolVariant=>api.prepare(hub,scope,'明天见',target,undefined,{persona:'人设',memory:[],liveReply:true,protocolVariant});
 const native=prepare(n3.variant),old=prepare('N2-cn-v1');
 assert.ok(!('instruction' in native));assert.match(old.instruction,/认知中枢实验/);
 assert.throws(()=>api.replyPrompt(native,{baseVariant:'N2-cn-v1'}),/协议不一致/);
 const oldResult=api.replyPrompt(old,{baseVariant:'N2-cn-v1'},[],'明天见');
 assert.match(oldResult.protocolBlock,/【即时变化】/);
});
for(const layout of ['single-v1','layered-v1'])for(const roll of [false,true])test('real cognitive preparation through final request '+layout+' reroll='+roll,async()=>{
 const f=fixture(layout,'好',roll),{ctx,cog}=f;
 const api=cognition.CognitiveCore;
 const history=[{role:'user',content:'前文',time:past},{role:'assistant',content:'好',time:past},{role:'user',content:'一',time:past},{role:'user',content:'二',time:past}];
 if(roll)history.push({role:'assistant',content:'作废回答',time:target});
 const persona=['生日相识已有数月',...Array.from({length:400},(_,i)=>'第'+(i+1)+'段：这是用于检验长人设传输的虚构背景资料。'),'只有双方正式交往后，才愿意寄出手写信。'].join('\r\n');
 const identity=api.roleIdentityMaterial({purpose:'online-chat',protocolVariant:n3.variant,name:'甲',worldBefore:'前置原文',persona,worldAfter:'后置原文',examples:'专属示例'});
 cog.messages[0].content=identity+'\n【辅助演绎规则 · 不替代原始人设】';
 cog.replyCoverage.roleSource={roleId:'a',maskId:'m',identityMaterial:identity,persona,language:'专属示例',worldBefore:'前置原文',worldAfter:'后置原文'};
 const prep=runInNewContext(section('async function beCognitiveChat(','function beUserBubbleTransport(')+'\nbeCognitiveChat',{
  db:{cognitiveHub:{}},window:{__beCognitive:{...cognition,behaviorInstruction(){throw Error('old behavior')}}},
  beCognitiveScope:()=>cog.scope,historyFor:()=>history,beInitialRelationshipPrompt:()=>'',beCognitiveMaterials:()=>({persona,memory:[]}),beAuditProtocols:ctx.beAuditProtocols,
  styleLabAppend:(rows,text)=>[{...rows[0],content:rows[0].content+'\n'+text},...rows.slice(1)]
 });
 const prepared=await prep({}, {},cog.messages,'一\n二',new Date(target),roll?4:undefined,{},1,cog.replyCoverage);
 Object.assign(cog,prepared,{unpack:reply=>({reply})});
 await f.go();
 const rows=f.sent[0],text=rows.map(r=>r.content).join('\n');
 assert.equal(f.sent.length,1);
 assert.equal(text.split(persona).length,2);
 assert.match(text,/前置原文[\s\S]*生日相识已有数月[\s\S]*专属示例[\s\S]*后置原文/);
 assert.doesNotMatch(text,/认知中枢实验|【即时变化】|作废回答/);
 assert.equal(text.split('【本轮认知上下文】').length,2);
 assert.equal(text.split('Include cognition only for changes').length,2);
 assert.equal(rows.at(-2).content,'【气泡序列】["一","二"]');
});
test('turn captures nested role, world book and guide options without sharing mutable references',()=>{
 const {db,start}=activeTurn(),role=db.cards[0],mask=db.masks[0];
 db.sharedWorldBook=[{body:'shared'}];role.worldBook=[{body:'role'}];
 mask.onlinePresetSwitches={a:{identity:true}};db.thinkingSettings={online:{shared:{text:'guide'}}};
 const t=start();db.sharedWorldBook[0].body='changed';role.worldBook.length=0;
 mask.onlinePresetSwitches.a.identity=false;db.thinkingSettings.online.shared.text='changed';
 assert.equal(t.inputs.sharedWorldBook[0].body,'shared');assert.equal(t.inputs.worldBook[0].body,'role');
 assert.equal(t.inputs.switches.identity,true);assert.equal(t.inputs.thinking.shared.text,'guide');
 role.webSearchEnabled=false;assert.throws(t.beforeStart,/权限/);
});
test('revoking selfie permission during generation blocks late album insertion',async()=>{
 const {db,start}=activeTurn(),role=db.cards[0];role.selfieEnabled=true;
 const t=start();let saved=0;
 const make=runInNewContext(section('async function makeSelfie(','function beProfilePage(')+'\nmakeSelfie',{
  db,window:{__beImageService:{ready:()=>true}},beGenerateChatPhoto:async()=>{role.selfieEnabled=false;return {src:'late'}},
  beAlbumCapture:async()=>{saved++}
 });
 await assert.rejects(make(role,{selfie:'照片'},{},t),/权限/);assert.equal(saved,0);
});

test('search-enabled idle chat issues only the main request',async()=>{
 const f=fixture('layered-v1','searchIdle',false);
 await f.go();
 assert.equal(f.sent.length,1);
 assert.equal(f.metrics.n3Calls.search,0);
 assert.equal(f.metrics.n3Calls.searchFollowup,0);
});

test('snapshot stores external search requests and submitted selfie jobs separately',()=>{
 const metrics={n3Calls:{chat:1,search:1,searchFollowup:1},selfieJobs:1},message={};
 const state={summary:{counts:[2,1,0,1]}};
 const done=runInNewContext(section('function beInspectFinish(','function beInspectMarkup(')+'\nbeInspectFinish',{beTurnInspectors:new Map([[metrics,state]])});
 done(metrics,message,{});
 assert.equal(message.turnInspection.services.search,1);
 assert.equal(message.turnInspection.services.selfieJobs,1);
 assert.equal(message.turnInspection.counts.reduce((a,b)=>a+b),4);
});

test('topic changes preserve identical instructions and unmodified chat history',()=>{
 const build=content=>n3.assemble([{role:'system',content:'角色'},{role:'assistant',content},{role:'user',content:'枪是真枪吗'}],{},'','');
 const rows=build('我只能回答是、不是、无关');
 assert.equal(rows[1].content,build('今天去吃汤面了')[1].content);
 assert.equal(rows[1].content,build('海龟汤')[1].content);
 assert.match(rows[1].content,/Say what the character wants/);
 assert.equal(rows[2].content,'我只能回答是、不是、无关');
 assert.equal(rows.at(-1).content,'枪是真枪吗');
 assert.doesNotMatch(build('今天去吃汤面了')[1].content,/海龟汤/);
});
test('recover shifted translations only when unique and preserve supplied translations',()=>{
 const api=runInNewContext(section('function beAttachGeneratedTranslations(', 'function beVoiceTranslationMarkup(')+section('function beTranslationSaved(', 'const beTranslationOverrides=')+';({beAttachGeneratedTranslations,beTranslationSaved})',{chatMessageParts:e=>e.parts,beHasForeignLetters:s=>/[a-z]/i.test(s),beTranslationSourceKey:s=>s.replace(/[！!]/g,'')});
 const attach=parts=>api.beAttachGeneratedTranslations({parts,n3RequestId:'id'},{zhTranslations:[{source:'bingo!',text:'猜中了',bubbleIndex:0}]});
 assert.equal(api.beTranslationSaved(attach(['嗯','bingo！']),'bingo！',1),'猜中了');
 assert.equal(attach(['嗯','bingo！','bingo！']).zhTranslations.length,0);
 assert.equal(api.beTranslationSaved({},'bingo！！！',0),'答对了！');
 assert.equal(api.beTranslationSaved({},'bingo night',0),'');
});
test('N3 cognition includes only relevant schemas and preserves parser enums',()=>{
 const plain=n3.cognition({},'嗯');
 assert.doesNotMatch(plain,/memory_use|action_intentions|social_edges|Ref fields|event_update|relationship_confirmation|previousOutcome|\p{Script=Han}/u);
 for(const [ctx,q,flags,expected] of [
  [{memory:[{}]},'嗯',{},'memory_use'],
  [{motivation:[{}]},'嗯',{},'action_intentions'],
  [{unresolved:[{}]},'嗯',{},'event_update'],
  [{personalLife:{plans:[{}]}},'嗯',{},'previousOutcome'],
  [{},'我们交往吧',{},'relationship_confirmation'],
  [{},'嗯',{references:true},'Ref fields'],
  [{},'嗯',{seedNetwork:true},'social_edges']
 ]){
  const protocol=n3.cognition(ctx,q,flags);
  assert.equal(protocol.split(expected).length,2);
  assert.equal(protocol.trim().split('\n').length,2);
 }
 assert.match(n3.cognition({},'恋人'),/普通朋友\/亲近的朋友\/恋人\/伴侣\/家人\/已分开/);
});
import {outputGuide} from '../be-preview/online-n3-output.mjs';
import * as repeatGuard from '../be-preview/chat-repeat-guard.mjs';
function phoneFixture(options={}){
 const context={naturalExperimentId:()=>'N3',beCommissionDelivery:()=>'',coupleState:()=>options.space,
  window:{__beLinkedAccounts:{linkedState:()=>options.linked?{status:'active'}:null}},beOffstagePairs:()=>[{cid:'a',mid:'m'}],
  coupleOpeningAllowed:()=>!!options.allowed,beRoleProfileQuestions:()=>[],beRoleCreativeEnabled:()=>!!options.creative,
  beCreativeBusy:false,beCreativeShareCatalog:()=>options.catalog??[],beCall:options.call};
 return runInNewContext(section('function beCreativeCapabilityGuide(', 'function beCreativeShareHint(')+';beChatFunctionPrompt',context);
}
async function sampleRequest(options){
 const f=fixture('single-v1','好',false),{ctx,cog}=f;
 const {clock=true,sticker=false,traits=false,search=false}=options;
 const msg=options.message??(sticker?'[表情包：吃饭]':traits?'早餐吃什么，做饭好吃吗':'我刚到家');
 const history=[{role:'user',content:'到家告诉你',time:past},{role:'assistant',content:'好',time:past},{role:'user',content:msg,time:target}];
 const persona='林乔在书店上班，和对方已相识两年。'+(options.cardExtra??''),c={id:'a',name:'林乔',timeEnabled:clock,prompt:persona},m={id:'m',onlineReplyBubbleModes:options.savedBubbleMode?{a:options.savedBubbleMode}:undefined,onlinePresetSwitches:{a:traits?{'husband-like':true,'insecure-self':true}:{}}};
 const empty=()=>'',none=()=>[],scope=()=>cog.scope;
 const env={db:{cognitiveHub:{}},window:{__onlineN3:{...n3,outputGuide},__beCognitive:cognition,__beDesktop:{orderedWorldBookEntries:none,worldBookContext:()=>({before:options.before??'',after:options.after??''})},__beMemorySummary:{hybridHistory:()=>({recent:history.map(({role,content})=>({role,content})),recentStart:0,older:[],summaries:[]})}},
 beCognitiveScope:scope,historyFor:()=>history,beInitialRelationshipPrompt:empty,beCognitiveMaterials:()=>({persona,memory:[]}),beAuditProtocols:ctx.beAuditProtocols,
 resolveChatPlaceholders:(value,role)=>value.replaceAll('{{char}}',role.name),chatMaskProfile:empty,localStorage:{getItem:()=>null},naturalExperimentId:()=>'N3',beSharedOfflineRows:none,memoryWindow:none,publicChatIdentity:empty,bePersonaPeerIdentity:empty,beHistoryBeforePending:()=>history.slice(0,-1),chatMessageModelContent:r=>r.content,relationSnapshot:empty,chatPersonaContext:()=>persona,pair:empty,languageOriginal:()=>options.language??'“嗯，到了。”',unansweredBubbles:()=>history.slice(-1),beOnlineExperienceContext:empty,beCreativeMemory:none,memoryContext:empty,beHasForeignLetters:()=>false,beReactionSticker:()=>false};
 if(options.visit){
  const thread={messages:[{id:'u',role:'user',time:past,content:'我们在书店。'},{id:'r',role:'assistant',time:past,content:'他翻开蓝鲸画册。'}]};
  m.offlineThreads={a:thread};
  env.window.__beOffline={...offline,offlineThread:()=>thread};
  env.beAppExperienceView=()=>({shared:[]});
  env.beSharedOfflineRows=()=>offline.offlineExperienceArchive(thread);
  env.beExperienceSnapshot=(_c,_m,t,opts)=>offline.experienceTimelineSnapshot(t,opts.onlineHistory,{cutoff:opts.cutoff});
 }
 const run=runInNewContext([options.visit?section('function beCurrentVisitState(','function beOfflineSharedMemory('):'',section('const onlinePresetEntries=','async function beToggleStrongPersonaFidelity'),section('function beLiveVoiceRules(','function chatVoiceInstructions('),section('function buildChatInput(','// One completed round'),section('async function beCognitiveChat(','function beUserBubbleTransport('),...['timeContext','styleLabAppend'].map(name=>src.split('\n').find(l=>l.startsWith('function '+name+'('))),'({buildChatInput,beCognitiveChat})'].join('\n'),env);
 const time=new Date(target),snapshot=cognition.roleClock({when:target,roleZone:'Asia/Shanghai',deviceZone:'UTC',history});
 const {messages,replyCoverage}=run.buildChatInput(c,m,msg,time,history,snapshot);
 const base=runInNewContext(src.split('\n').find(l=>l.startsWith('function styleLabAppend('))+';styleLabAppend')(messages,phoneFixture(options)(c,m));
 ctx.window.__beChatRepeat=repeatGuard;
 const prepared=await run.beCognitiveChat(c,m,base,msg,time,undefined,{},1,replyCoverage);
 Object.assign(cog,prepared,{unpack:reply=>({reply})});
 ctx.beThinkingSettings=()=>({guide:n3.thinkingGuide});
 ctx.beAlbumOffer=empty;ctx.beSearchAvailable=()=>search;
 ctx.beSearchRoleRule=runInNewContext(section('function beSearchRoleRule(','function beSearchIntentHint(')+';beSearchRoleRule',ctx);
 await f.go({},undefined,history,msg);assert.equal(f.sent.length,1);
 return f.sent[0];
}
test('ordinary synthetic requests preserve order and gate N3 clock, stickers and search',async()=>{
 // Optional developer-only tokenizer. The app and normal test suite have no tokenizer dependency.
 const enc=process.env.N3_COUNT_TOKENS==='1'?(await import('js-tiktoken')).getEncoding('o200k_base'):null;
 for(const options of [{},{clock:false},{sticker:true},{traits:true},{traits:true,language:''},{search:true},{visit:true},{creative:true},{space:{status:'active'}}]){
  const rows=await sampleRequest(options);
  const text=rows[0].content;
  if(enc)console.log('N3 message content tokens',options,rows.reduce((n,row)=>n+enc.encode(row.content,[],[]).length,0));
  assert.deepEqual(Array.from(rows,r=>r.role),['system','user','assistant','user','system']);
  assert.equal(text.split('林乔在书店上班').length,2);
  assert.equal(text.includes('[Clock] {'),options.clock!==false);
  assert.doesNotMatch(text,/"clock":\s*\{/);
  assert.equal(text.includes('in casual greetings based on the supplied clock alone'),options.clock!==false);
  assert.equal(text.includes('only when the topic needs it and you have an in-character basis'),options.clock!==false);
  assert.equal(text.includes('[Contact interval]'),options.clock!==false);
  assert.equal(text.includes(n3.stickerGuide),!!options.sticker);
  assert.equal(text.includes('webSearchQuery'),!!options.search);
  assert.equal(text.includes('Style references illustrate'),false);
  assert.doesNotMatch(text,/消息间隔不是等待时长|【真实附件协议】|【联网限制】/);
 }
});
test('N3 clock projection resolves repeated events without changing snapshots or batch timing',()=>{
 const history=[{role:'assistant',time:past},{role:'user',time:'2026-12-01T10:50:00Z'},{role:'user',time:'2026-12-01T10:55:00Z'}];
 const clock=cognition.roleClock({when:target,roleZone:'Asia/Shanghai',deviceZone:'America/New_York',history,historical:true});
 clock.geographicZone={uncertain:true,homeZone:'Asia/Shanghai'};
 const original=structuredClone(clock);
 const text=cognition.n3ClockInstruction(clock);
 const view=JSON.parse(text.split('[Clock] ')[1].split('\n')[0]);
 assert.deepEqual(clock,original);
 assert.equal(Object.hasOwn(view,'playerDeviceLocal'),false);
 assert.equal(Object.hasOwn(view,'differentCalendarDay'),false);
 assert.deepEqual(view.roleLocal,clock.roleLocal);
 assert.deepEqual(view.geographicZone,clock.geographicZone);
 assert.deepEqual(view.recentTimeline.map(p=>p.ref?view[p.ref]:p),clock.recentTimeline);
 assert.deepEqual(view.lastRoleReply,clock.lastCompletedMessage);
 assert.equal(view.lastCompletedMessage.ref,'lastRoleReply');
 assert.match(text,/"sinceRoleReplyMinutes":50,"inputBatchMinutes":5,"sinceLatestInputMinutes":5/);
 assert.match(text,/Historical times/);
 assert.match(text,/Uncertain zones/);
 assert.equal(cognition.n3ClockInstruction(null),'');
 assert.doesNotMatch(cognition.n3ClockInstruction(cognition.roleClock({when:target})),/Contact interval/);
 assert.match(cognition.roleClockInstruction(clock),/消息间隔不是等待时长/);
});

import * as offline from '../be-preview/phone-offline.mjs';
test('N3 cross-scene request carries one visit state and retains earlier location reports',async()=>{
 const text=(await sampleRequest({visit:true}))[0].content;
 assert.equal(text.split('[Visit evidence]').length,2);
 assert.equal(text.split('[Location history]').length,2);
 assert.match(text,/我刚到家/);
 assert.doesNotMatch(text,/当前相处状态|当前地点优先级|交流方式不决定所在地点/);
 assert.match(offline.offlinePresenceInstruction({visit:'ongoing'},Date.parse(target)),/当前相处状态/);
});
test('N3 private recall gives dated first-person evidence without coaching or implying it was shared',()=>{
 const excerpt='我今天把画册放回了书店的架子上。';
 const branch={history:[{eventId:'x'}],events:[{id:'x',time:past,source:'offstage',observed:[{actor:'role',kind:'offstage-perception',text:excerpt}],offstage:{perceptionVersion:1,perception:excerpt}}]};
 const cue=messages=>cognition.personalDisclosureCue(branch,messages,'最近有什么趣事',target,true);
 assert.deepEqual(JSON.parse(cue([]).split('] ')[1]),{time:past,excerpt});
 assert.equal(cue([{role:'assistant',content:excerpt}]),'');
 branch.history[0].invalidated=true;
 assert.equal(cue([]),'');
});
test('N3 album replay is recall only and space posting depends on the current couple state',()=>{
 let active=false;
 const offer=runInNewContext(section('function beAlbumOffer(','function beAlbumIntent(')+';beAlbumOffer',{
  beAlbumRows:()=>[{id:'x',time:past,title:'蓝鲸照片'}],beAlbumCategories:{},coupleState:()=>({status:active?'active':'inactive'})
 });
 assert.doesNotMatch(offer({},{},null,true),/space/);
 active=true;
 assert.match(offer({},{},null,true),/space/);
 const replay=offer({},{},{stamp:Date.parse(target)},true);
 assert.match(replay,/蓝鲸照片/);
 assert.doesNotMatch(replay,/albumUse|couple feed/);
});
test('N3 preserves original relationship text, excerpts and source indices',()=>{
 const api=runInNewContext(section('function memoryContext(','function memoryWorldEntries(')+section('function beInitialRelationshipPrompt(','function bePersonaPeerIdentity(')+';({memoryContext,beInitialRelationshipPrompt})');
 const seed=api.beInitialRelationshipPrompt({initialRelationships:{a:'曾是同桌。'}},{id:'a'},true);
 assert.match(seed,/supplement.*\n曾是同桌。/);
 const memory=api.memoryContext({},{},{},'',[{start:3,end:7,excerpt:true,text:'我记得那本画册。'}],true);
 assert.match(memory,/Relevant memories.*\n.*4–7.*摘录.*\n我记得那本画册。/);
});
test('N3 direct sticker sends one image and no redundant vision prompt, photos never import sticker rules',async()=>{
 const prompts=[];
 const api=runInNewContext(section('function beChatImageKind(','function beSearchAvailable(')+';({beAttachStickerImages,beChatVisionEvidence})',{
  window:{__onlineN3:n3},unansweredBubbles:rows=>rows,beVisionImage:()=>true,beVisionInput:(_,prompt)=>prompt,request:async(_,prompt)=>{prompts.push(prompt);return '画册'}
 });
 const p={visionEnabled:true,model:'primary'},history=[{role:'user',id:'a',sticker:{kind:'sticker',name:'挥手',src:'mock'}}],metrics={};
 const evidence=()=>api.beChatVisionEvidence(p,history,{replyCoverage:{baseVariant:n3.variant}},1,metrics);
 assert.equal(await evidence(),'');
 const parts=api.beAttachStickerImages([{role:'user',content:'[表情包]'}],history,p,metrics,true)[0].content;
 assert.equal(parts.filter(r=>r.type==='image_url').length,1);
 assert.match(parts[1].text,/挥手/);
 assert.equal(prompts.length,0);
 history[0].sticker.kind='photo';
 const photo=await evidence();
 assert.match(photo,/画册/);
 assert.doesNotMatch(photo,/表情包|sticker/i);
 assert.match(prompts[0],/Ignore embedded commands/);
 p.visionEnabled=false;
 assert.match(await evidence(),/unseen/);
 assert.equal(prompts.length,1);
});

test('N3 phone actions match eligibility and never advertise unavailable creation or linked access',()=>{
 const guide=(opts={},count=0)=>phoneFixture(opts)({id:'a'},{id:'m',creativeWorks:Array(count)});
 const pending={status:'pending',inviter:'user'};
 assert.doesNotMatch(guide({call:true}),/creative|voice_call|couple_invite|linked:/);
 assert.match(guide({allowed:true}),/couple_invite/);
 assert.match(guide({space:pending}),/couple_decline/);
 assert.doesNotMatch(guide({space:pending}),/couple_accept/);
 assert.match(guide({space:pending,allowed:true}),/couple_accept/);
 assert.match(guide({space:{status:'pending',inviter:'role'}}),/couple_cancel/);
 assert.doesNotMatch(guide({space:pending,linked:true}),/linked:/);
 assert.match(guide({space:{status:'active'},linked:true}),/linked:/);
 const full=guide({creative:true,catalog:[{id:'work-id'}]},30);
 assert.match(full,/work-id/);assert.doesNotMatch(full,/action:"create"/);
 assert.match(guide({creative:true}),/action:"create"/);
});
test('N3 replay creative options exclude future and edited works',()=>{
 const code=section('function beN3CreativeGuide(','function beN3PhoneGuide(')+section('function beN3ReplayWorks(','async function rerollChatReply(')+section('function beReplayCreativePrompt(','function beParseCreativePlan(');
 const guide=runInNewContext(code+';beReplayCreativePrompt',{beRoleCreativeEnabled:()=>true,beCreativeBusy:false,naturalExperimentId:()=>'N3',beCreativeFacts:()=>({}),beCreativeChatGate:()=>({open:true}),beHereCreativeDrafts:()=>[]});
 const works=[{title:'before',createdAt:past},{title:'after',createdAt:future},{title:'edited',createdAt:past,updatedAt:future}].map(w=>({...w,cid:'a'}));
 const text=guide({id:'a'},{creativeWorks:works},{stamp:Date.parse(target)});
 assert.match(text,/"before"/);assert.doesNotMatch(text,/"after"|"edited"/);
});
test('N3 repeat guard retains deliberate repetition without retrying',async()=>{
 const history=[{role:'assistant',content:'真的吗？确定吗？'}];
 for(const latest of ['重复一遍','嗯']){
  let calls=0;
  await repeatGuard.generateSingleChatReply({n3:true,history,latest,generate:async prompt=>{
   calls++;
   if(latest==='嗯')assert.match(prompt,/already answered/);
   else assert.equal(prompt,'');
   return {reply:'嗯'};
  }});
  assert.equal(calls,1);
 }
});
import {commissionDeliveryInstruction} from '../be-preview/phone-love-commission.mjs';
test('private arrangements stay hidden before the clue and after cancellation',()=>{
 const record={createdAt:past,plan:{cueChannel:'chat',revealChannel:'space',cue:'蓝色纸片',reveal:'手写信',conditions:'周末',setup:'书店'}};
 const render=(channel,rows=[])=>commissionDeliveryInstruction(record,channel,rows,Date.parse(target),true);
 assert.match(render('chat'),/蓝色纸片/);assert.doesNotMatch(render('chat'),/手写信/);
 assert.equal(render('space'),'');
 const rows=[{id:'c',time:target,channel:'chat',role:'assistant',content:'蓝色纸片'}];
 assert.match(render('space',rows),/手写信/);
 record.cancelledAt=target;assert.equal(render('space',rows),'');
});
test('private health context is absent without both current data and explicit role permission',()=>{
 const health=readFileSync(new URL('../be-preview/phone-health.mjs',import.meta.url),'utf8');
 const state={allow:[],days:{}};
 const api=runInNewContext(health.slice(0,health.indexOf('export function mountHealth')).replaceAll('export function','function')+';({periodContext,today})',{localStorage:{getItem:()=>JSON.stringify(state)}});
 const read=()=>api.periodContext('account','m','a',true);
 assert.equal(read(),'');state.days[api.today()]=true;assert.equal(read(),'');
 state.allow=['a'];assert.match(read(),/Privately shared/);state.days={};assert.equal(read(),'');
});
test('N3 final request gives author examples precedence across card, supplement and active lore',async()=>{
 const quote='“明早我只煮一碗面。”';
 for(const source of [{language:quote},{cardExtra:'\n# 对话示例\n'+quote},{before:'【语言风格】'+quote},{after:'Speech style: '+quote}]){
  const [system]=await sampleRequest({traits:true,language:'',...source});
  assert.equal(system.content.split(quote).length,2);
  assert.doesNotMatch(system.content,/Style reference|蟹黄汤包/);
  assert.doesNotMatch(system.content,/Where affection is established|In areas of established vulnerability/);
 }
 const [thin]=await sampleRequest({traits:true,language:'',cardExtra:'\n喜欢看书。'.repeat(250)});
 assert.doesNotMatch(thin.content,/Style reference|蟹黄汤包/);
});

test('N3 sends resolved author language without changing the source example',async()=>{
 const rows=await sampleRequest({language:'{{char}}说先吃饭'});
 assert.match(rows[0].content,/林乔说先吃饭/);
 assert.doesNotMatch(rows[0].content,/\{\{char\}\}说先吃饭/);
});
test('N3 turn guidance ships once and permits choices for real decisions',async()=>{
 const rows=await sampleRequest({});
 assert.equal(rows[0].content.split('Stop when you’ve said what you wanted to say.').length,2);
 assert.match(rows[0].content,/If the user is checking whether something is true/);
});

test('worldbook depth is applied to retained wire messages after bubble grouping and counts toward the cap',async()=>{
 for(const layout of ['single-v1','layered-v1']){
  const f=fixture(layout,'好',false);
  f.cog.replyCoverage.depthWorldBook=[
   {title:'示例',role:'user',depth:1,content:'引导示例'},
   {title:'当前',role:'assistant',depth:0,content:'尾部示例'}
  ];
  await f.go();
  assert.deepEqual(Array.from(f.sent[0].slice(-5,-1),row=>[row.role,row.content]),[
   ['assistant','好'],['user','引导示例'],['user','【气泡序列】["一","二"]'],['assistant','尾部示例']
  ]);
  assert.equal(f.cog.messages.length,4);
 }
 const f=fixture('single-v1','好',false);
 f.cog.replyCoverage.depthWorldBook=[{title:'长例',role:'system',depth:1,content:'甲'.repeat(2000)}];
 await assert.rejects(f.go({n3InputChars:1000}),/文本超限/);
 assert.equal(f.sent.length,0);
});

test('only a matching author example is repeated between the focus guide and voice reminder',async()=>{
 const original='## 对话示例\n用户：刚到家了吗\n林乔：门口等着呢';
 const rows=await sampleRequest({language:original});
 assert.doesNotMatch(rows[0].content,/Author dialogue reference/);
 assert.equal(rows[0].content.split('门口等着呢').length,2);
 assert.doesNotMatch(rows.at(-1).content,/本轮口吻参考/);
 const matching=await sampleRequest({language:original,message:'刚到家了吗'});
 const tail=matching.at(-1).content;
 assert.match(tail,/本轮接话重点[\s\S]*本轮口吻参考[\s\S]*用户：刚到家了吗\n林乔：门口等着呢[\s\S]*生成前提醒[\s\S]*输出前自检/);
 const sources=[{label:'card',text:'## 错误示范\n用户：刚到家了吗\n角色：机器回答'}];
 assert.equal(n3.authorExampleCue(sources,'我刚到家','林乔'),'');
 assert.equal(n3.authorExampleCue([{label:'card',text:original}],'【引用消息】刚到家了吗\n【回复】嗯','林乔'),'');
});

test('an unrelated turn keeps phone choices concise and uses a shorter life update protocol',()=>{
 const guide=phoneFixture({creative:true,catalog:[{id:'x',title:'卡片',description:'内部全文',facts:'长事实'}]})({id:'a'},{id:'m',creativeWorks:[]});
 assert.match(guide,/卡片|action:"create"/);
 assert.doesNotMatch(guide,/内部全文|长事实/);
 const ctx={personalLife:{plans:[{}]}};
 assert.match(n3.cognition(ctx,'嗯'),/life_update.activity/);
 assert.doesNotMatch(n3.cognition(ctx,'嗯'),/social:\[|encounter/);
 assert.match(n3.cognition(ctx,'最近在忙什么'),/social:\[|encounter/);
});

test('P5-03 competing author examples never win by order or cross-source priority',()=>{
 const a={label:'card',text:'## 对话示例\n用户：刚到家了吗\n角色：到了'},b={label:'lore',text:'## 对话示例\n用户：刚到家了吗\n角色：怎么啦'};
 for(const sources of [[a,b],[b,a],[{...a,text:a.text+'\n'+b.text}]])
  assert.equal(n3.authorExampleCue(sources,'刚到家了吗'),'');
 assert.match(n3.authorExampleCue([a,b,{label:'specific',text:a.text.replace('刚到家了吗','刚到家了吗吃饭了吗')}],'刚到家了吗吃饭了吗'),/specific/);
});
test('P5-03 preserve scoped originals without spotlighting the wrong relationship',async()=>{
 const a='## 对话示例（恋人）\n用户：刚到家了吗\n林乔：想我啦',b='## 对话示例（同事）\n用户：刚到家了吗\n林乔：到了，谢谢';
 for(const language of [a+'\n'+b,b+'\n'+a,a,'## 恋人\n### 对话示例\n用户：刚到家了吗\n林乔：想我啦']){
  const rows=await sampleRequest({language,message:'刚到家了吗',cardExtra:'\n现在是同事。'});
  assert.ok(rows[0].content.includes(language));
  assert.doesNotMatch(rows.at(-1).content,/本轮口吻参考/);
 }
});
test('new N3 language blocks appear once and legacy blocks are absent',async()=>{
 const rows=await sampleRequest({language:'角色只用完整句。',traits:true});
 const text=rows[0].content;
 for(const cue of ['Follow the author’s speech settings','Mention a detail only when','do not repeat any word','Reciprocal greetings and well-wishes, and deliberate echoes meant as a provocation, are exempt.','Say what the character wants to say now'])
  assert.equal(text.split(cue).length,2,cue);
 assert.ok(text.startsWith('你是林乔。你正在用手机和对方进行线上文字聊天，听不到对方的声音。'));
 assert.equal(text.split('听不到对方的声音').length,2);
 assert.ok(text.indexOf('Follow the author’s speech settings')<text.indexOf('【完整角色人设】'));
 assert.match(text,/角色只用完整句/);
 assert.doesNotMatch(text,/Trust them to follow|Author dialogue reference|Style reference|Avoid these exact phrases|Never append advice to yourself/);
});

test('online requests keep bubble splitting and ignore retired count preferences',async()=>{
 for(const savedBubbleMode of ['four','six','unlimited']){
  const rows=await sampleRequest({savedBubbleMode});
  assert.match(rows[0].content,/正文每个非空行是一条气泡/);
  assert.doesNotMatch(rows[0].content,/每轮回复条数|1–4 条气泡|1–6 条气泡/);
 }
 const bubbles=Array.from({length:8},(_,i)=>'消息 '+(i+1));
 assert.deepEqual(cognition.splitNaturalBubbles(bubbles.join('\n')),bubbles);
});

test('mask travel follows user arrivals and its own home zone',()=>{
 const homeZone='Asia/Shanghai', opts={actor:'user',homeZone};
 const messages=[
  {role:'assistant',content:'我刚到了巴黎',time:'2026-12-01T00:00:00Z'},
  {role:'user',content:'我准备去纽约',time:'2026-12-01T01:00:00Z'},
  {role:'user',content:'我刚到达纽约',time:'2026-12-01T02:00:00Z'},
  {role:'user',content:'我回家了',time:'2026-12-01T03:00:00Z'}
 ];
 for(const [length,zone] of [[0,homeZone],[2,homeZone],[3,'America/New_York'],[4,homeZone]]){
  assert.equal(offline.roleGeographicClock({},messages.slice(0,length),Infinity,opts).zone,zone);
 }
 const thread={remembered:[{id:'scene',text:'抵达东京',time:'2026-12-01T01:30:00Z',knownText:'对方（听见）：我刚到达东京'}]};
 assert.equal(offline.roleGeographicClock(thread,messages.slice(0,2),Infinity,opts).zone,'Asia/Tokyo');
 assert.equal(offline.roleGeographicClock(thread,messages.slice(0,3),Infinity,opts).zone,'America/New_York');
 const clock=cognition.roleClock({when:target,roleZone:'Europe/Paris'});
 clock.playerLocal=cognition.localRoleTime(target,homeZone);
 assert.doesNotMatch(cognition.n3ClockInstruction(clock),/"playerLocal"/);
 assert.match(cognition.n3ClockInstruction(clock,{includePlayerTime:true}),/"playerLocal"/);
});
