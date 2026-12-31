import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as n3 from '../be-preview/online-n3.mjs';
const src=readFileSync(new URL('../be-preview/phone-core-legacy.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('function beUserBubbleTransport('),src.indexOf('async function beLogCognitiveFailure('));
function fixture(layout,mode,roll){
 const sent=[],metrics={isReroll:roll},role={id:'a',guide:'原引导'};
 const cog={scope:{roleId:'a',maskId:'b',branchId:'c'},messages:[{role:'system',content:'原设'},{role:'user',content:'前文'},{role:'assistant',content:'好'},{role:'user',content:'一\n二'}],replyCoverage:{baseVariant:n3.variant,layout,userBubbles:[['前文'],['一','二']],live:'今日'},unpack:reply=>({reply})};
 const ctx={beOnlineMemoryTraces:new Map(),structuredClone,window:{__onlineN3:n3,__beChatRepeat:{generateSingleChatReply:({generate})=>generate('')},__beCognitive:{CognitiveCore:{replyLayoutStats:()=>({}),finalizeReplyLayout(){throw Error('N2')}}}},
 db:{cards:[role],masks:[{id:'b'}]},beTurnInspectors:new Map(),beAuditProtocols:new Map(),beInspectStart:(_,m)=>ctx.beTurnInspectors.set(m,{}),
 beSearchRoleRule:()=>'功能',beSearchAvailable:()=>mode.startsWith('search'),bePlanChatSearch:()=>'',beWebMode:()=>'on',beRoleSearchEnabled:()=>true,keys:{},
 beNativeSearch:()=>{if(mode==='searchFail')throw Error();return {sources:[],query:'公开结果'}},
 beThinkingSettings:()=>({guide:role.guide}),beCreativeFactsPrompt:()=>'',beAlbumOffer:()=>role.guide+'相册',
 beChatVisionEvidence:async()=>{role.guide='变更';cog.messages[0].content='变更';cog.replyCoverage.live='变更';return ''},
 beAttachStickerImages:x=>x,beSearchQuery:r=>r.reply==='查'?'关键词':'',beFreshSearchClaim:r=>r.reply==='假',
 request:async(_,rows)=>{sent.push(rows);if(mode==='截断')metrics.finishReason='length';return mode.startsWith('search')&&sent.length===1?'查':mode}};
 const run=runInNewContext(code+'\nbeGuardedChatRequest',ctx);
 return {sent,metrics,go:()=>run({},cog,1,null,metrics,[],'一\n二')};
}
for(const layout of ['single-v1','layered-v1'])for(const roll of [true,false])test(layout+' reroll='+roll,async()=>{
 const f=fixture(layout,'好',roll);await f.go();
 assert.equal(f.sent.length,1);
 const rows=f.sent[0],system=rows.slice(0,-3).map(x=>x.content).join('');
 assert.equal(rows.length,layout==='single-v1'?4:5);
 assert.deepEqual(Array.from(rows.slice(-3),x=>x.content),['前文','好','【气泡序列】["一","二"]']);
 assert.match(system,/原设.*原引导.*今日.*功能.*原引导相册/s);
 assert.doesNotMatch(system,/变更/);
});
for(const mode of ['假','截断','searchFail'])test(mode,async()=>{
 const f=fixture('single-v1',mode,false);await assert.rejects(f.go,/没有真实搜索记录|截断|联网失败/);assert.equal(f.sent.length,1);
});
test('explicit search keeps evidence before dialogue',async()=>{
 const f=fixture('layered-v1','search',true);await f.go();assert.equal(f.sent.length,2);
 assert.match(f.sent[1][1].content,/公开结果/);assert.equal(f.metrics.n3Calls.searchFollowup,1);
});

const section=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)));
const replayCode=section('function beCreativeRerollEligible(', 'function favoriteParts(');
const past='2026-12-01T10:00:00Z',target='2026-12-01T11:00:00Z',future='2026-12-02T11:00:00Z';
test('reroll entry keeps original clock and excludes the replaced answer and later history',async()=>{
 const user={role:'user',time:past,content:'你好'},entry={role:'assistant',time:target,content:'旧答'},history=[user,entry,{role:'user',time:future,content:'未来'}];
 const seen={},noop=()=>{};
 const ctx={experimentBusy:()=>false,historyFor:()=>history,unansweredBubbles:rows=>rows,formalChatConfig:c=>({c}),preset:noop,experimentNumber:noop,naturalExperimentId:()=>'N3',pair:()=>1,beChatStatuses:new Map(),updateChatControls:noop,chatMessageModelContent:r=>r.content,beRoleClock:noop,view:'chat',alert:msg=>seen.error=msg,beRefreshPrivateChat:noop,
 buildChatInput:(c,m,msg,when,rows)=>{seen.when=when.toISOString();seen.rows=rows;return {messages:[],replyCoverage:{}}},
 styleLabAppend:rows=>rows,beCognitiveChat:async(c,m,rows,msg,when,index,p,n,coverage)=>{seen.index=index;seen.cutoff=coverage.replay.stamp;return {}},
 beGuardedChatRequest:async(p,cog,n,t,metrics,rows)=>{seen.history=rows;throw Error('模拟中止')}};
 const reroll=runInNewContext(replayCode+'\nrerollChatReply',ctx);
 await reroll({}, {}, entry);
 assert.match(seen.error,/模拟中止/);
 assert.equal(seen.index,1);assert.equal(seen.cutoff,Date.parse(target));assert.equal(Date.parse(seen.when),Date.parse(target));
 assert.deepEqual(seen.rows,[user]);assert.deepEqual(seen.history,[user]);assert.equal(history.length,3);
 entry.webSearch={status:"success",query:"旧查询"};
 Object.assign(ctx,{db:{history},beGuardedChatRequest:async()=>({reply:"新答"}),beCheckN3Wording:(_,e)=>e,parsePlainChatVoice:reply=>({reply}),coupleParseReply:content=>({content}),beSafeAttachmentReply:x=>x,splitBubbles:x=>[x],beReplyReference:noop,makeSelfie:noop,uid:()=>"id",beEnsureChatVoice:()=>"心声",beApplyReaction:noop,beAttachGeneratedTranslations:noop,beRecoverFastCognition:noop,beInspectFinish:noop,beChatMutation:fn=>fn(),saveChatMessageEdit:async(c,m,rows)=>{seen.saved=rows[1]},beResumeEditedCognition:noop});
 await reroll({}, {},entry);
 assert.equal(seen.saved.content,"新答");assert.equal(seen.saved.time,target);assert.equal(seen.saved.webSearch,undefined);assert.equal(entry.webSearch.query,"旧查询");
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
