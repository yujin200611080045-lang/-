import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as api from './phone-offline.mjs';
const html=readPhoneSource();
const hub=fs.readFileSync(new URL('./cognitive-hub.mjs',import.meta.url),'utf8');
const section=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const rows=n=>Array.from({length:n},(_,i)=>[{id:'u'+i,role:'user',content:'坐一会儿'},{id:'a'+i,role:'assistant',content:'他合上书。',time:new Date(2026,11,i+1).toISOString(),sceneState:{current:'已经合上书',evidence:'他合上书。'}}]).flat();
function render(thread){
 const c={id:'r'},m={id:'m',offlineThreads:{r:thread}},root={innerHTML:'',querySelectorAll:()=>[],querySelector(sel){return this.innerHTML.includes(sel.slice(1,-1))?{}:null}};
 const ctx=vm.createContext({shell:{querySelector:()=>root},window:{__beOffline:api},beOfflineKey:()=> 'r/m',beOfflineSummaryRunning:false,beOfflineSending:false,beOfflineEndRunning:false,beOfflineRecoveryRunning:false,beOfflineSceneRunning:false,beOfflineSummaryErrors:new Map(),experimentBusy:()=>false,esc:v=>String(v??''),localTime:v=>v});
 vm.runInContext(section('function beOfflineSummaryPanel(c,m){','async function beOfflineChangeSummary('),ctx);
 ctx.beOfflineSummaryPanel(c,m);
 return root.innerHTML;
}
test('normal offline settings are compact even with a failed old cognitive replay; no idle summary or technical repair buttons',()=>{
 const thread={messages:rows(20),sceneEnds:[{id:'closed',endIndex:40,cognitionStatus:'failed',cognitionError:'HTTP 403'}],cognitionError:'HTTP 403',summaries:[{sourceIds:rows(20).filter(r=>r.role==='assistant').map(r=>'offline:'+r.id),text:'一起读书。',sharedEvidence:[],sharedEvents:[]}]};
 const out=render(thread);
 assert.match(out,/每20轮自动整理/);assert.match(out,/已保存 1 段/);
 assert.match(out,/data-summary-edit/);assert.match(out,/data-summary-delete/);
 assert.doesNotMatch(out,/data-summary-run|补算认知|HTTP 403|补整已结束|当前可召回|共同时间线|认知待补算/);
 assert.doesNotMatch(render({messages:rows(20)}),/data-summary-run/);
 assert.doesNotMatch(render({messages:[]}),/data-offline-maintenance|data-summary-run/);
});
test('only real plot summary or legacy maintenance needs expose the corresponding folded recovery actions',()=>{
 const failed={messages:rows(20),summaryAutoPaused:true,summaryError:'总结未完成'};
 const result=render(failed);
 assert.match(result,/data-offline-maintenance><summary>旧记录与异常恢复/);
 assert.match(result,/data-summary-run[^>]*>重试剧情总结/);
 assert.match(result,/总结未完成/);
 const manual={messages:rows(2),summaryManualGroups:[['offline:a0','offline:a1']]};
 assert.match(render(manual),/重新总结已删除轮次/);
 const legacy={messages:rows(2),summaries:[{sourceIds:['offline:a0','offline:a1'],text:'一起读书。'}]};
 assert.match(render(legacy),/data-summary-legacy/);
});
test('completed chat has no idle cognitive status or retry after close; cognitive log still exposes the real error and recalculation',()=>{
 const page=section(' const active=api.offlineActiveMessages(thread),busy=',' beOfflinePaper(shell.querySelector(\'.beOfflineChat\')');
 assert.match(page,/error\?\?\(waiting\?'尚未续写，可以继续。':''\)/);
 assert.match(page,/\(active.length\?[^\n]*>结束本段<\/button>/);
 assert.doesNotMatch(html,/无待总结的完整轮次|重试未完成的整理|补整已结束的段落|补算认知（不改正文）|立即总结下一组/);
 assert.match(html,/recompute:beRecomputeCognition,recomputeError:scope=>/);
 assert.match(hub,/recomputeError\?\.\(scope\)/);
 assert.match(hub,/button\('重新计算 '\+count\+' 轮'/);
 assert.doesNotMatch(html,/void beOfflineRecover(?:Cognition|Scene)\(c,m,false\)/);
 assert.match(html,/void beOfflineSummarize\(summaryTarget.c,summaryTarget.m\)/);
});
