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
