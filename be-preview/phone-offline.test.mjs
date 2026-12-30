import assert from 'node:assert/strict';
import {DEFAULT_OFFLINE_RANGE,validateOfflineRange,offlineThread,offlineWordCount,offlineHistory,offlinePrompt,offlineResult,offlineProse,offlineBuiltinPresets,offlinePresets,resolveOfflinePreset,cloneOfflinePreset,normalizeOfflinePreset,offlinePresetExport,moveOfflineEntry,offlineCognition,offlineSceneAnchor,selectOfflineExamples,normalizeOfflineExamples,offlinePreviousSceneState,invalidateOfflineSceneStates} from './phone-offline.mjs';
assert.deepEqual(offlineThread({},'a').range,DEFAULT_OFFLINE_RANGE);
assert.deepEqual(validateOfflineRange(500,2300),{min:500,max:2300});
assert.throws(()=>validateOfflineRange(900,300),/最大字数/);
assert.throws(()=>validateOfflineRange(99,300),/100–12000/);
assert.throws(()=>validateOfflineRange(100,12001),/100–12000/);
assert.throws(()=>validateOfflineRange(300.5,400),/整数/);
const messages=[{role:'user',content:'一段场景。'},{role:'assistant',content:'一段正文。'},{role:'user',content:'继续。'}];
const t={a:{range:{min:500,max:2100},messages},b:{range:{min:300,max:600},messages:[]}};
assert.deepEqual(offlineThread(t,'a').messages,messages);
assert.deepEqual(offlineThread(t,'b').messages,[]);
assert.deepEqual(offlineThread(t,'c').range,DEFAULT_OFFLINE_RANGE);
const prompt=offlinePrompt({persona:'角色设定',identity:'面具',worldBefore:'背景',relationship:'朋友',memory:'曾见面',cognition:{otherProfile:[]},range:t.a.range,messages});
assert.equal(prompt.length,4);assert.match(prompt[0].content,/500–2100 字/);assert.match(prompt[0].content,/完整段落/);
assert.match(prompt[0].content,/人物设定/);assert.match(prompt[0].content,/面具/);assert.match(prompt[0].content,/背景/);
assert.equal(prompt.at(-1).content,'继续。');
assert.equal(offlineWordCount('你好，世界！ Hello world 123'),7);
assert.deepEqual(offlineHistory(messages,5),[{role:'user',content:'继续。'}]);
assert.deepEqual(offlineResult('【标题】\n雨\n【题头】\n静静落下。\n【正文】\n  你好。  ',{min:100,max:200},'length'),{title:'雨',epigraph:'静静落下。',content:'你好。',words:2,outOfRange:true,truncated:true});
assert.throws(()=>offlineResult('只有正文。',DEFAULT_OFFLINE_RANGE),/缺少标题/);
assert.throws(()=>offlineResult('【标题】\n雨\n【题头】\n \n【正文】\n内容',DEFAULT_OFFLINE_RANGE),/缺少标题/);
assert.deepEqual(offlineProse('他笑了。“你好。”\n\n雨还在下。'),[[{text:'他笑了。',dialogue:false},{text:'“你好。”',dialogue:true}],[{text:'雨还在下。',dialogue:false}]]);
assert.match(prompt[0].content,/【标题】[\s\S]*【题头】[\s\S]*【正文】/);
assert.throws(()=>offlineResult(' ',DEFAULT_OFFLINE_RANGE),/没有收到正文/);
console.log('PASS: independent role threads, range validation, persona/world/cognition context, prose history, actual word count, truncation handling');

// Built-ins are immutable in storage, edits use independent, importable documents.
const builtins=offlineBuiltinPresets();assert.equal(builtins.length,6);
const custom=cloneOfflinePreset(builtins[0],'my-style','自订');custom.pov='first';
custom.entries[1].content='动作规则 {{char}}';custom.entries[2].enabled=false;
custom.entries.push({id:'extra',name:'独立补充',group:'表达',phase:'writing',enabled:true,content:'只写现场细节'});
assert.notEqual(offlineBuiltinPresets()[0].entries[1].content,custom.entries[1].content);
assert.equal(resolveOfflinePreset([custom],'my-style').name,'自订');
assert.equal(resolveOfflinePreset([custom],'missing').id,'builtin-natural');
assert.equal(offlinePresets([custom,custom,{id:'builtin-natural',name:'冒名',entries:[]}]).length,7);
const imported=normalizeOfflinePreset(offlinePresetExport(custom),{id:'imported'});
assert.deepEqual(imported.entries,custom.entries);assert.equal(imported.pov,'first');
const moved=moveOfflineEntry(custom.entries,'extra','behavior');assert.equal(moved.findIndex(x=>x.id==='extra'),1);
assert.equal(moveOfflineEntry(moved,'extra','foundation'),moved);
assert.throws(()=>normalizeOfflinePreset({name:'无效',entries:[]},{id:'builtin-natural'}),/自定义/);
const context={version:3,clock:{roleLocal:'旧时间'},time:{elapsedMinutes:5},personality:{core:['习惯'],original:'重复人设'},relationships:{confirmedSetting:'重复关系',axes:['熟悉']},memory:[{text:'相关记录'}],experienceCandidates:[{text:'未确定'}]};
const compact=offlineCognition(context);assert.deepEqual(compact,{memory:[{text:'相关记录'}],personality:{core:['习惯']},relationships:{axes:['熟悉']}});
const assembled=offlinePrompt({preset:{...custom,entries:moved},persona:'唯一的人设',worldBefore:'前置资料',worldAfter:'后置资料',identity:'身份',relationship:'唯一关系',memory:'重复记忆',cognition:context,messages,sceneClock:'手机当前时间',resolveRule:v=>v.replace('{{char}}','陈')});
const system=assembled[0].content;
assert.match(system,/动作规则 陈/);assert.match(system,/第一人称/);
assert.ok(!system.includes(builtins[0].entries[2].content));assert.ok(!system.includes('重复记忆'));assert.ok(!system.includes('手机当前时间'));assert.ok(!system.includes('重复人设'));
assert.ok(system.indexOf('前置资料')<system.indexOf('唯一的人设'));assert.ok(system.indexOf('唯一的人设')<system.indexOf('后置资料'));
assert.ok(system.indexOf('只写现场细节')<system.indexOf('动作规则 陈'));assert.match(system,/现实时间流逝不自动推进/);
assert.equal(assembled.at(-1).content,'继续。');assert.match(system,/【每篇格式】/);
const opening=offlinePrompt({messages:[{role:'user',content:'见面'}],sceneClock:'开场01:00',memory:'相关背景'});assert.match(opening[0].content,/开场01:00/);assert.match(opening[0].content,/相关背景/);
assert.equal(offlineSceneAnchor([{role:'user',time:'2025-01-01T12:00:00Z'},{role:'user',time:'2025-01-03T12:00:00Z'}],new Date()),'2025-01-01T12:00:00.000Z');
assert.equal(offlineThread({a:{...t.a,presetId:'my-style'}},'a').presetId,'my-style');
console.log('PASS: original writing presets, binding, import/export, ordering, protected context, scene anchor and cognitive deduplication');

const examples=Array.from({length:7},(_,i)=>({id:'e'+i,name:'文'+i,content:'独立原文 '+i+'。\n\n原有空行。',enabled:true}));
const writing=normalizeOfflinePreset({...custom,examples},{id:'examples'});
assert.deepEqual(normalizeOfflinePreset(offlinePresetExport(writing),{id:'import-examples'}).examples,examples);
assert.equal(selectOfflineExamples(examples,()=>0).length,5);
assert.equal(new Set(selectOfflineExamples(examples,()=>0).map(r=>r.id)).size,5);
assert.equal(selectOfflineExamples(examples,()=>0)[0].content,examples[0].content);
assert.equal(selectOfflineExamples([examples[0],{...examples[0],id:'duplicate'}, {...examples[1],enabled:false}]).length,1);
assert.equal(normalizeOfflineExamples([{...examples[0],content:''}]).length,0);
const long={id:'long',name:'长文',content:('第一段。'.repeat(150)+'\n\n').repeat(12)};
const excerpt=selectOfflineExamples([long],()=>0.5)[0].content;
assert.ok(excerpt.length<=1200&&long.content.includes(excerpt));
const withExamples=offlinePrompt({preset:{...writing,examplesEnabled:true},messages,exampleRandom:()=>0,persona:'真实人设',resolveRule:v=>v.replace('独立原文','替换')});
assert.equal((withExamples[0].content.match(/—— 例文 [1-5] ——/g)||[]).length,2);
assert.match(withExamples[0].content,/独立原文 0/);
assert.match(withExamples[0].content,/不继承例文中的人物、情节、设定或原句/);
assert.equal(withExamples.at(-1).content,'继续。');
const legacy={...writing,techniques:[],examplesEnabled:false,examples:examples.map(e=>({...e,enabled:false}))};
const automatic=offlinePrompt({preset:legacy,exampleRandom:()=>0})[0].content;
for(const title of ['具体观察','心理与联想','对白与潜台词','意象与节奏','白描与留白','独立原文 0'])assert.ok(!automatic.includes(title));
assert.equal(legacy.examplesEnabled,false);
assert.ok(legacy.examples.every(e=>!e.enabled));
assert.doesNotMatch(offlinePrompt({preset:builtins[0]})[0].content,/【文体例文｜仅供表达参考】/);
console.log('PASS: automatic offline excerpts, non-repeating sampling, original whitespace, length budget, preset roundtrip and legacy defaults');

const originalPreset=resolveOfflinePreset([],'builtin-original');
assert.equal(originalPreset.name,'原创文风');
assert.equal(originalPreset.examples.length,7);
assert.equal(originalPreset.examples.at(-1).name,'红桃与黑桃');
assert.equal(originalPreset.entries.find(r=>r.id==='style').enabled,true);
const originalCopy=cloneOfflinePreset(originalPreset,'copy-original','原创副本');
assert.deepEqual(originalCopy.examples,originalPreset.examples);
originalCopy.examples[0].content='另一个文本';
assert.notEqual(resolveOfflinePreset([],'builtin-original').examples[0].content,'另一个文本');
const originalPrompt=offlinePrompt({preset:originalPreset,exampleRandom:()=>0,worldBefore:'原有世界书',messages});
assert.equal(originalPreset.examplesEnabled,false);
assert.equal(originalCopy.examplesEnabled,false);
assert.match(originalPrompt[0].content,/叙述声音｜[\s\S]*感知与句法｜[\s\S]*联想与修辞｜[\s\S]*写法对照/);
assert.doesNotMatch(originalPrompt[0].content,/【文体例文/);
assert.match(offlinePrompt({preset:{...originalPreset,examplesEnabled:true},exampleRandom:()=>0.999})[0].content,/policewoman/);
assert.match(originalPrompt[0].content,/原有世界书/);
assert.match(offlinePrompt({preset:{...originalCopy,examplesEnabled:true},exampleRandom:()=>0.5})[0].content,/去角犀牛/);
assert.equal(originalPrompt.at(-1).content,'继续。');
assert.equal(resolveOfflinePreset([],'missing').id,'builtin-natural');
console.log('PASS: approved built-in corpus, selectable preset, duplicate editing isolation and unchanged default');

// State metadata remains separate from visible prose and can be carried without an extra model call.
const snapshot={current:'客人熟睡，房间灯已关闭，人物已经平静下来。',resolved:['已经道过晚安','已按下焦躁'],pending:['早上一起吃饭']};
const plain='【标题】\n夜\n【题头】\n灯灭了。\n【正文】\n他关了灯，回到客厅。';
const stateResult=offlineResult(plain+'\n【场景状态】\n'+JSON.stringify(snapshot),DEFAULT_OFFLINE_RANGE,'stop');
assert.equal(stateResult.content,'他关了灯，回到客厅。');
assert.deepEqual(stateResult.sceneState,snapshot);
const bad=offlineResult(plain+'\n【场景状态】\n{invalid',DEFAULT_OFFLINE_RANGE,'stop');
assert.equal(bad.content,stateResult.content);assert.equal(bad.sceneState,undefined);
const clipped=offlineResult(plain+'\n【场景状态】\n'+JSON.stringify(snapshot),DEFAULT_OFFLINE_RANGE,'length');
assert.equal(clipped.sceneState,undefined);assert.equal(clipped.truncated,true);
const stateMessages=[{role:'user',content:'我要休息了'},{role:'assistant',...stateResult},{role:'user',content:'我已经睡着了'}];
const continuation=offlinePrompt({messages:stateMessages});
assert.match(continuation[0].content,/已经完成、缓解、克制或中止的反应不重新上演/);
assert.match(continuation[0].content,/上篇结束时的场景状态/);
assert.match(continuation[0].content,/已按下焦躁/);
assert.equal(continuation[2].content,stateResult.content);
assert.equal(continuation.at(-1).content,'我已经睡着了');
assert.equal(offlinePreviousSceneState([{...stateMessages[1]},{role:'assistant',content:'编辑后的正文'}]),null);
const invalidated=invalidateOfflineSceneStates(stateMessages,1);
assert.equal(invalidated[1].sceneState,undefined);
assert.equal(stateMessages[1].sceneState.current,snapshot.current);
assert.equal(invalidated[0],stateMessages[0]);
assert.doesNotMatch(offlinePrompt({messages:invalidated})[0].content,/上篇结束时的场景状态/);
console.log('PASS: scene state extraction, continuity, malformed/partial output, historical invalidation and clean prose');

// An unresolved consequence outlives the raw history window, is not re-created each turn,
// and can only be changed by a literal excerpt from the current accepted turn.
const {offlineEventLedger,clearOfflineHistory,completedExperienceRows}=await import('./phone-offline.mjs');
const eventRows=[];
const pushChapter=(input,body,events,extra={})=>{
 eventRows.push({role:'user',content:input},{role:'assistant',content:body,...extra,sceneState:{current:'当前场景',resolved:[],pending:[],events}});
};
const newEvent={origin:'约好送车站',pending:'询问班次',trigger:'旅客醒来',evidence:'明天送你去车站'};
pushChapter('明天要出发','他说：明天送你去车站。',{open:[newEvent],change:[]});
let ledger=offlineEventLedger(eventRows);
assert.equal(ledger.active.length,1);const eventKey=ledger.active[0].id;
for(let i=0;i<17;i++)pushChapter('继续休息','房间静悄悄的。',{open:[],change:[]});
assert.equal(offlineHistory(eventRows).length,30);
assert.doesNotMatch(offlineHistory(eventRows).map(x=>x.content).join('\n'),/明天送你去车站/);
assert.deepEqual(offlineEventLedger(eventRows).active,ledger.active);
assert.match(offlinePrompt({messages:eventRows})[0].content,/询问班次/);
pushChapter('还没醒','他翻开一本书。',{open:[{...newEvent,evidence:'他翻开一本书'}],change:[{id:eventKey,status:'resolved',evidence:'明天送你去车站'}]});
assert.equal(offlineEventLedger(eventRows).active.length,1,'duplicate ignored; stale evidence cannot close');
pushChapter('我醒了','他在门口问了声几点的车。',{open:[],change:[{id:'e999-1',status:'resolved',evidence:'几点的车'},{id:eventKey,status:'update',pending:'等待班次回答',evidence:'几点的车'}]});
assert.equal(offlineEventLedger(eventRows).active[0].pending,'等待班次回答');
const beforeClose=eventRows.length;
pushChapter('早上八点的车','他答应七点出发。',{open:[],change:[{id:eventKey,status:'resolved',evidence:'早上八点的车'}]});
ledger=offlineEventLedger(eventRows);
assert.equal(ledger.active.length,0);assert.equal(ledger.closed[0].id,eventKey);
assert.match(offlinePrompt({messages:eventRows})[0].content,/已结事项仅在新的具体诱因下产生新后果/);
let rollback=invalidateOfflineSceneStates(eventRows,beforeClose+1);
assert.equal(offlineEventLedger(rollback).active[0].pending,'等待班次回答');
assert.equal(offlineEventLedger(rollback).closed.length,0);
assert.equal(offlineEventLedger(rollback).hasGap,true);
assert.equal(offlineEventLedger(invalidateOfflineSceneStates(eventRows,1)).active.length,0);
assert.equal(offlineEventLedger(eventRows.slice(0,beforeClose)).active.length,1);
pushChapter('下一篇','他把车取消了。',{open:[],change:[{id:eventKey,status:'cancelled',evidence:'他把车取消了'}]},{truncated:true});
assert.equal(offlineEventLedger(eventRows).closed[0].status,'resolved');
assert.equal(offlineEventLedger(clearOfflineHistory({messages:eventRows},true).messages).active.length,0);
assert.doesNotMatch(JSON.stringify(completedExperienceRows(eventRows)),/等待班次回答|\\"events\\"/);
console.log('PASS: 20+ chapter event replay, stable IDs, literal current-turn evidence, update/close, history bounds and rollback');

// Explicit private thoughts and fabricated quotes never cross the perception boundary.
{
 const {offlinePerceivedRows,offlineGroundedDelta,sharedExperienceBlock,offlineExperienceArchive}=await import('./phone-offline.mjs');
 const input={id:'u',role:'user',content:'我其实没有那么喜欢他，只是笑着答应了他的邀请。“明天见。”'};
 const chapter={id:'a',role:'assistant',content:'他点点头。她心里想着离开。',sceneState:{current:'告别',perceptions:[
  {source:'input',kind:'seen',quote:'没有那么喜欢他'},
  {source:'input',kind:'seen',quote:'笑着答应了他的邀请'},
  {source:'input',kind:'heard',quote:'明天见。'},
  {source:'input',kind:'heard',quote:'从未说过的秘密'},
  {source:'body',kind:'self',quote:'她心里想着离开'},
  {source:'body',kind:'self',quote:'他点点头。'}
 ]}};
 const observed=offlinePerceivedRows(chapter,[input]);
 assert.deepEqual(observed.map(r=>r.text),['笑着答应了他的邀请','明天见。','他点点头。']);
 const original=offlineExperienceArchive({messages:[input,chapter]});
 assert.match(original[0].text,/没有那么喜欢他/);
 const shared=sharedExperienceBlock(original,'邀请');
 assert.match(shared,/笑着答应了他的邀请/);assert.match(shared,/明天见/);
 assert.doesNotMatch(shared,/没有那么喜欢|想着离开|从未说过/);
 assert.equal(sharedExperienceBlock([{id:'old',source:'offline',text:'旧篇私想'}],'私想'),'');
 const delta={appraisal:'觉得对方愿意见面',appraisalEvidence:'明天见。',emotion_delta:[{label:'开心',delta:10,reason:'明天见。'},{label:'失落',delta:20,reason:'没有那么喜欢他'}],event_update:{importance:20,closed:true}};
 assert.equal(offlineGroundedDelta(delta,observed).emotion_delta.length,1);
 assert.equal(offlineGroundedDelta({...delta,appraisalEvidence:'没有那么喜欢他'},observed),undefined);
 assert.equal(offlinePerceivedRows({...chapter,truncated:true},[input]).length,0);
 assert.equal(offlinePerceivedRows({...chapter,sceneState:undefined},[input]).length,0);
 assert.doesNotMatch(sharedExperienceBlock(offlineExperienceArchive({messages:invalidateOfflineSceneStates([input,chapter],1)}),'邀请'),/明天见/);
}
console.log('PASS: perception boundary, exact excerpts, private thoughts, unclassified history and evidence-gated cognition');

// 100 chapters, capped chronological stages, full-source retrieval, legacy fallback and edit rollback.
{
 const {offlineHistoryWindow,offlinePlotMemory,offlineChapterRecap,offlineExperienceArchive,sharedExperienceBlock}=await import('./phone-offline.mjs');
 const rows=[];
 for(let i=1;i<=100;i++){
  const body='他继续阅读。'.repeat(200)+(i===22?'他从信封里取出青瓷鲸鱼书签，把它放在窗台。':'他喝了茶。')+'他继续翻书。'.repeat(200);
  rows.push({id:'u'+i,role:'user',content:'第'+i+'天继续阅读'},{id:'a'+i,role:'assistant',content:body,sceneState:{current:'阅读结束',recap:i===22?[{summary:'青瓷鲸鱼书签放在窗台',source:'body',quote:'把它放在窗台'}]:[{summary:'读书后休息'+i,source:'body',quote:'他继续阅读。'}]}});
 }
 const window=offlineHistoryWindow(rows);
 assert.equal(window.recent.length,30);
 assert.equal(window.recent[0].role,'user');assert.equal(window.cutoff,170);
 const plot=offlinePlotMemory(window.older,[],'青瓷鲸鱼书签');
 assert.equal(plot.stats.older,85);assert.ok(plot.stats.stages>plot.stats.selectedStages);
 assert.ok(plot.block.length<5700);
 assert.match(plot.block,/青瓷鲸鱼书签/);
 assert.match(plot.block,/旧篇 22 .*原文/);
 assert.doesNotMatch(sharedExperienceBlock(offlineExperienceArchive({messages:rows}),'青瓷鲸鱼书签'),/青瓷鲸鱼/);
 const archive=offlineExperienceArchive({messages:rows});
 assert.equal(archive[21].recap,'青瓷鲸鱼书签放在窗台');
 assert.match(archive[21].recapEvidence,/把它放在窗台/);
 assert.match(offlinePlotMemory([],archive,'青瓷鲸鱼书签').block,/青瓷鲸鱼书签/);
 assert.equal(offlinePlotMemory([],[],'青瓷鲸鱼书签').block,'');
 const edited=invalidateOfflineSceneStates(rows.map((r,i)=>i===43?{...r,content:'他改成了看报。'}:r),43);
 assert.doesNotMatch(offlinePlotMemory(offlineHistoryWindow(edited).older,[],'青瓷鲸鱼书签').block,/青瓷鲸鱼书签/);
 assert.doesNotMatch(offlinePlotMemory(rows.slice(0,20),[],'青瓷鲸鱼书签').block,/青瓷鲸鱼书签/);
 const fake={content:'他关了门',sceneState:{current:'门已关闭',recap:[{summary:'秘密无中生有',source:'body',quote:'不存在'}]}};
 assert.doesNotMatch(offlineChapterRecap(fake,[{content:'门口'}]),/秘密无中生有/);
 const multi=[{role:'user',content:'前一条'},{role:'user',content:'后一条'},{role:'assistant',content:'回复'},{role:'user',content:'新消息'},{role:'user',content:'补充'}];
 assert.deepEqual(offlineHistoryWindow(multi,10).recent,multi.slice(3));
 assert.equal(offlineHistoryWindow(multi,200).cutoff,0);
}
console.log('PASS: 100-chapter bounded plot stages, middle-passage retrieval, archive, edit/reroll and perception isolation');

// Character fidelity is a core constraint regardless of the chosen writing preset.
for(const preset of builtins){
 const content=offlinePrompt({preset,persona:'不擅长主动表达好感',dialogueStyle:'先等等。',messages,exampleRandom:()=>0})[0].content;
 assert.match(content,/【人物原始对话示例｜仅供人物语言参考】\n先等等。/);
 assert.match(content,/【创作职责】[^\n]*写作预设、例文、篇幅与戏剧效果不得改写人物/);
 assert.match(content,/【人物一致性】[^\n]*当前原始人设与生效世界书优先/);
 assert.match(content,/稳定价值观、习惯、边界与暂时情绪、欲望须区分/);
 assert.match(content,/对白与内心措辞依人物自身语言和认知水平，不受叙述文风同化/);
 assert.ok(content.indexOf('【人物一致性】')<content.indexOf('【篇章要求】'));
}
assert.doesNotMatch(offlinePrompt({})[0].content,/【人物原始对话示例/);
console.log('PASS: character rules apply across presets; character speech and author prose have independent roles');

// Offline behavior explanations are not pre-decisions, and only accepted role excerpts can support them.
const behaviorApi=await import('./phone-offline.mjs');
const behaviorTrace={action:'continue-scene',intention:'读完一页',reason:'想完成正在做的事',motives:['阅读','不存在'],deferred:['交谈','阅读'],quote:'他翻过一页。'};
const behaviorChapter={content:'他翻过一页。',sceneState:{current:'阅读',behavior:behaviorTrace}};
const behaviorObserved=[{actor:'role',text:'他翻过一页。'}],behaviorContext={motivation:[{label:'阅读'},{label:'交谈'}]};
assert.deepEqual(behaviorApi.offlineBehaviorReview(behaviorChapter,behaviorObserved,behaviorContext),{...behaviorTrace,motives:['阅读'],deferred:['交谈'],status:'quoted-self-report'});
assert.equal(behaviorApi.offlineBehaviorReview(behaviorChapter,[{actor:'mask',text:'他翻过一页。'}],behaviorContext).status,'unverified');
assert.equal(behaviorApi.offlineBehaviorReview({...behaviorChapter,content:'其他正文。'},behaviorObserved,behaviorContext).status,'unverified');
assert.equal(behaviorApi.offlineBehaviorReview({...behaviorChapter,truncated:true},behaviorObserved,behaviorContext).status,'missing');
const behaviorPrompt=offlinePrompt({cognition:behaviorContext,commitCognition:true,messages})[0].content;
assert.match(behaviorPrompt,/【认知与行动】/);assert.match(behaviorPrompt,/不按最高数值机械行动/);
assert.doesNotMatch(offlinePrompt({messages})[0].content,/【认知与行动】/);
assert.doesNotMatch(offlinePrompt({messages:[{role:'assistant',content:behaviorChapter.content,sceneState:behaviorChapter.sceneState}],cognition:behaviorContext})[0].content,/读完一页/);
const behaviorResult='【标题】\n雨\n【题头】\n下雨。\n【正文】\n他翻过一页。\n【场景状态】\n'+JSON.stringify(behaviorChapter.sceneState);
assert.equal(offlineResult(behaviorResult,DEFAULT_OFFLINE_RANGE,'stop',{commitCognition:true}).sceneState.behavior.action,'continue-scene');
assert.equal(offlineResult(behaviorResult,DEFAULT_OFFLINE_RANGE,'stop').sceneState.behavior,undefined);
console.log('PASS: action-oriented context, source-bound behavioral self-report, no feedback into future story prompts');

// Preserve personal-life context across modes, without treating it as a parallel active scene.
const lifeContext={personalLife:{activity:{name:'独立线上活动哨兵'},plans:[{text:'独立线上计划哨兵'}]},motivation:[{label:'休息'}],emotion:[{label:'平静'}]};
assert.deepEqual(offlineCognition(lifeContext),lifeContext);
for(const preset of [...builtins,custom]){
 const prompt=offlinePrompt({preset,cognition:lifeContext,commitCognition:true,messages,exampleRandom:()=>0})[0].content;
 assert.match(prompt,/独立线上活动哨兵/);
 assert.match(prompt,/独立线上计划哨兵/);
 assert.match(prompt,/保持共同相处的现场/);
 assert.match(prompt,/不按现实作息另写独处生活，分别或换场必须源于实际情节或用户输入/);
 assert.match(prompt,/允许自主行动、谈话、拒绝、休息或安静共处/);
 assert.match(prompt,/不把线上计划和现实时间当成已完成事务/);
}
assert.match(offlinePrompt({messages})[0].content,/不按现实作息另写独处生活/);
assert.equal(behaviorApi.offlineBehaviorReview({...behaviorChapter,sceneState:{...behaviorChapter.sceneState,behavior:{...behaviorTrace,action:'continue-own-activity'}}},behaviorObserved,behaviorContext).status,'quoted-self-report');
console.log('PASS: shared scene boundaries across presets, personal-life context without parallel scene, old trace compatibility');

// Inner narration remains available under every preset, independently of cognitive diagnostics.
for(const preset of [...builtins,custom]){
 const p=offlinePrompt({preset,messages,exampleRandom:()=>0})[0].content;
 assert.match(p,/【人物内心】/);
 assert.match(p,/可以不转化为行动，也不必解释每种情绪/);
 assert.match(p,/不代写其未给出的内心或选择/);
 assert.match(p,/认知数值、分析过程及作者判断不写入正文/);
}
const innerText='他想，还是明天再问吧。';
assert.equal(offlineResult('【标题】\n夜\n【题头】\n夜深。\n【正文】\n'+innerText,DEFAULT_OFFLINE_RANGE,'stop').content,innerText);
console.log('PASS: psychological narration is retained without exposing cognition diagnostics');

const readyFoundation={status:'ready',id:'foundation',data:{traits:[{text:'谨慎且重视边界'}]}};
assert.deepEqual(offlineCognition({roleFoundation:readyFoundation}).roleFoundation,readyFoundation);
assert.equal(offlineCognition({roleFoundation:{status:'stale',data:{traits:['旧资料']}}}),null);
assert.match(offlinePrompt({cognition:{roleFoundation:readyFoundation}})[0].content,/谨慎且重视边界/);
console.log('PASS: only ready role foundation is included in offline cognition');

{
 const {offlineElapsedTimeline,offlineExplicitElapsed,offlinePromptHistoryWindow,offlineSummaryBlock,offlinePlotMemory,completedExperienceRows}=await import('./phone-offline.mjs');
 const u=content=>({role:'user',content}),a=(id,content)=>({role:'assistant',id,content});
 assert.equal(offlineExplicitElapsed([u('半个小时后，他醒了。')]),30);
 assert.equal(offlineExplicitElapsed([u('（又过了三天）')]),4320);
 assert.equal(offlineExplicitElapsed([u('过了一周')]),10080);
 assert.equal(offlineExplicitElapsed([u('二十五分钟后，他合上书。')]),25);
 assert.equal(offlineExplicitElapsed([u('三天后，我会回来。')]),0);
 assert.equal(offlineExplicitElapsed([u('第二天早上')]),0);
 assert.equal(offlineExplicitElapsed([u('“半小时后见。”')]),0);
 const scene=[u('见面'),a('a','坐下'),u('半小时后，他醒了'),a('b','喝茶'),u('过了十分钟'),u('补充一句')];
 assert.deepEqual(offlineElapsedTimeline(scene),{latest:10,byChapter:{a:40,b:10}});
 assert.equal(offlineExplicitElapsed([u('过了十分钟'),u('过了十五分钟')]),15);
 assert.match(offlinePrompt({messages:scene})[0].content,/最新输入明确经过 10 分钟/);
 const long=Array.from({length:40},(_,i)=>[u('第'+i+'篇'),a('a'+i,'正文。'.repeat(800))]).flat();
 long.push(u('输入'.repeat(15000)));
 const w=offlinePromptHistoryWindow(long,{min:100,max:1500});
 assert.equal(w.recent[0],long.at(-3));assert.equal(w.recent.at(-1),long.at(-1));assert.equal(w.older.length,78);
 assert.deepEqual(offlinePrompt({messages:long,range:{min:100,max:1500},historyWindow:w}).slice(1).map(r=>r.content),w.recent.map(r=>r.content));
 const archive=completedExperienceRows(long.slice(0,4), 'offline',{full:true});
 assert.equal(offlinePlotMemory(long.slice(0,4),archive,'正文').stats.older,2);
 const thread={messages:long,summaries:[{sourceIds:['offline:a39'],text:'最近原文重复总结'},{sourceIds:['offline:a1'],text:'旧章重要约定'}]};
 assert.doesNotMatch(offlineSummaryBlock(thread,'约定',{recentIds:['offline:a39']}),/最近原文重复总结/);
 assert.match(offlineSummaryBlock(thread,'约定',{recentIds:['offline:a39']}),/旧章重要约定/);
}
console.log('PASS: explicit scene durations, missing-event time accumulation, adaptive whole-turn context and source deduplication');

{
 const {offlineRecoveryMessages,offlineRecoveryResult,offlineGroundedDelta,offlinePerceivedRows}=await import('./phone-offline.mjs');
 const chapter={id:'recover-a',content:'他点点头。然后把杯子放回桌面。她心里想着离开。'},inputs=[{id:'recover-u',content:'“我们坐一会儿吧。”'}],existing=[{source:'body',kind:'self',quote:'他点点头。'}];
 const payload={perceptions:[{source:'body',kind:'self',quote:'把杯子放回桌面。'},{source:'body',kind:'seen',quote:'她心里想着离开。'}],cognition:{appraisal:'一起休息',appraisalEvidence:'N1',emotion_delta:[{label:'平静',delta:5,reason:'E1'},{label:'难过',delta:10,reason:'N2'}],event_update:{importance:10,closed:true}}};
 const result=offlineRecoveryResult(JSON.stringify(payload),chapter,inputs,existing);
 assert.equal(result.delta.appraisalEvidence,'把杯子放回桌面。');
 assert.ok(result.perceptions.some(r=>r.quote==='他点点头。'));
 assert.ok(!result.perceptions.some(r=>r.quote.includes('心里')));
 assert.equal(offlineGroundedDelta(result.delta,offlinePerceivedRows({...chapter,cognitionPerceptions:result.perceptions},inputs)).emotion_delta.length,1);
 assert.equal(JSON.parse(offlineRecoveryMessages({},chapter,inputs,existing)[1].content).existingPerceptions[0].id,'E1');
 assert.throws(()=>offlineRecoveryResult(JSON.stringify({...payload,cognition:{...payload.cognition,appraisalEvidence:'N2'}}),chapter,inputs,existing),{code:'BE_OFFLINE_EVIDENCE'});
 assert.throws(()=>offlineRecoveryResult(JSON.stringify({perceptions:[],cognition:null}),chapter,inputs,existing),{code:'BE_OFFLINE_EVIDENCE'});
 assert.deepEqual(offlineRecoveryResult(JSON.stringify({perceptions:[],cognition:null}),chapter,inputs),{perceptions:[],noEvidence:true});
 assert.throws(()=>offlineRecoveryResult('not JSON',chapter,inputs,existing),/有效 JSON/);
}
console.log('PASS: existing plus new verified evidence, reference resolution, private or nonexistent evidence rejection');

{
 const {offlineOnlineMemory,offlineSummarySharedEvidence,offlineSummarySharedEvents}=await import('./phone-offline.mjs');
 const messages=Array.from({length:30},(_,i)=>[{role:'user',id:'u'+i,content:'继续走'},{role:'assistant',id:'a'+i,content:i===0?'他在车站约好周日见面。':i===29?'他把蓝色围巾交给她。':'他走路。',sceneState:{perceptions:[{source:'body',kind:'self',quote:i===0?'他在车站约好周日见面。':i===29?'他把蓝色围巾交给她。':'他走路。'}]}}]).flat();
 const summaries=[{sourceIds:Array.from({length:20},(_,i)=>'offline:a'+i),text:'作者层秘密甲'},{sourceIds:Array.from({length:10},(_,i)=>'offline:a'+(20+i)),text:'作者层秘密乙'}];
 assert.equal(offlineOnlineMemory({messages,summaries},'早安'),'');
 const block=offlineOnlineMemory({messages,summaries},'周日见面');
 assert.match(block,/周日见面/);assert.doesNotMatch(block,/蓝色围巾|作者层秘密/);
 assert.match(offlineOnlineMemory({messages,summaries},'蓝色围巾'),/蓝色围巾/);
 assert.ok(block.length<6500);
 const batch=[{id:'offline:a0',chapter:messages[1],inputs:[messages[0]]}];
 assert.equal(offlineSummarySharedEvidence(JSON.stringify({status:'ok',sharedEvidence:[{id:'offline:a0',perceptions:[{source:'body',kind:'self',quote:'并未发生'}]}]}),batch),undefined);
 assert.deepEqual(offlineSummarySharedEvidence(JSON.stringify({status:'ok',sharedEvidence:[]}),batch),[]);
 const events=[{text:'周日的见面安排已确认。',sourceIds:['offline:a0']}];
 assert.deepEqual(offlineSummarySharedEvents(JSON.stringify({status:'ok',sharedEvents:events}),batch),events);
 for(const event of [{text:'对方心里很讨厌他。',sourceIds:['offline:a0']},{text:'另一个地点见过面。',sourceIds:['offline:missing']}])assert.equal(offlineSummarySharedEvents(JSON.stringify({status:'ok',sharedEvents:[event]}),batch),undefined);
 const withEvents={messages,summaries:[{...summaries[0],sharedEvents:events},summaries[1]]};
 assert.match(offlineOnlineMemory(withEvents,'周日见面'),/周日的见面安排已确认。/);

}
console.log('PASS: relevant summary intervals retain evidence and generic greetings omit unrelated archives');

// The same timeline is a live view of both modes. No separate copies or
// second API request: latest unfinished summaries must still be recallable.
{
 const {sharedExperienceTimeline,offlineOnlineMemory,offlineChapterProjection,sharedExperienceBlock,clearOfflineHistory}=await import('./phone-offline.mjs');
 const stamp=i=>new Date(Date.UTC(2026,0,1,0,i)).toISOString();
 const offline=Array.from({length:6},(_,i)=>{const quote='他把编号'+i+'的书（'+['天文学','建筑史','植物学','古典音乐','海洋生物','雕塑艺术'][i]+'）交给她。';return [{id:'u'+i,role:'user',content:'接着来',time:stamp(i*4)},{id:'a'+i,role:'assistant',content:quote+'她心里想离开。',time:stamp(i*4+1),sceneState:{current:'交书',perceptions:[{source:'body',kind:'self',quote}],sharedEvent:{text:'交接了编号'+i+'的书。',quotes:[quote]}}}]}).flat();
 const online=[{id:'q',role:'user',content:'晚上还书',time:stamp(10)},{id:'r',role:'assistant',content:'好，晚上见',time:stamp(11)},{id:'pending',role:'user',content:'没有回答',time:stamp(30)}];
 const thread={messages:offline};
 const timeline=sharedExperienceTimeline(thread,online);
 assert.deepEqual(timeline.map(r=>r.id),['offline:a0','offline:a1','offline:a2','online:r','offline:a3','offline:a4','offline:a5']);
 assert.equal(offlineOnlineMemory(thread,'早安'),'');
 const recall=offlineOnlineMemory(thread,'雕塑艺术');
 assert.match(recall,/交接了编号5的书/);
 for(const [n,topic] of ['天文学','建筑史','植物学','古典音乐','海洋生物','雕塑艺术'].entries()){const found=offlineOnlineMemory(thread,topic);assert.match(found,new RegExp('交接了编号'+n+'的书'));assert.doesNotMatch(found,/心里想离开/);}
 assert.doesNotMatch(recall,/心里想离开/);
 assert.doesNotMatch(sharedExperienceBlock(timeline,'早安'),/没有回答/);
 assert.match(sharedExperienceBlock(timeline,'早安'),/晚上见/);
 assert.deepEqual(sharedExperienceTimeline(thread,online,{cutoff:Date.parse(stamp(11)),excludeIds:['offline:a1']}).map(r=>r.id),['offline:a0','offline:a2','online:r']);
 assert.match(offlineOnlineMemory(clearOfflineHistory(thread,true),'雕塑艺术'),/交接了编号5的书/);
 assert.equal(offlineOnlineMemory(clearOfflineHistory(thread,false),'雕塑艺术'),'');
 const wrong={...offline[1],sceneState:{...offline[1].sceneState,sharedEvent:{text:'对方内心想离开。',quotes:[offline[1].sceneState.perceptions[0].quote]}}};
 assert.equal(offlineChapterProjection(wrong,[offline[0]]),'');
 assert.equal(offlineChapterProjection({...wrong,sceneState:{...wrong.sceneState,sharedEvent:{text:'新事情',quotes:['找不到的证据']}}},[offline[0]]),'');
 assert.doesNotMatch(offlineOnlineMemory({messages:offline.slice(0,-2)},'雕塑艺术'),/编号5/);
}
console.log('PASS: chronological source view, recent unsummarized projections, role evidence, cutoff and archive');

{
 const {offlineCloseScene,offlinePresenceBlock,offlineChapterPresence,clearOfflineHistory,offlinePrompt}=await import('./phone-offline.mjs');
 const t='2026-12-01T10:00:00Z',q='两人坐在巴黎公寓的客厅里。';
 const input={id:'visit-u',role:'user',content:'我来巴黎找你',time:t};
 const chapter={id:'visit-a',role:'assistant',content:q,time:t,sceneState:{current:'两人在巴黎公寓客厅',perceptions:[{source:'body',kind:'seen',quote:q}],presence:{status:'together',roleLocation:'巴黎公寓',otherLocation:'巴黎公寓',quotes:[q]}}};
 const thread={messages:[input,chapter]},closed=offlineCloseScene(thread,'end','2026-12-01T11:00:00Z');
 assert.match(offlinePresenceBlock(closed),/最后确认在同一现场/);
 assert.match(offlinePresenceBlock(closed),/巴黎公寓/);
 assert.match(offlinePresenceBlock(closed),/不代表任何人离开/);
 assert.equal(offlinePresenceBlock(thread),offlinePresenceBlock(closed));
 assert.match(offlinePresenceBlock(clearOfflineHistory(closed,true)),/最后确认在同一现场/);
 assert.equal(offlinePresenceBlock(clearOfflineHistory(closed,false)),'');
 const later=[{role:'user',content:'明天准备回家，不是现在',time:'2026-12-01T12:00:00Z'},{role:'user',content:'我已经到家了',time:'2026-12-02T12:00:00Z'}];
 assert.match(offlinePresenceBlock(closed,later),/我已经到家了/);
 assert.doesNotMatch(offlinePresenceBlock(closed,later,Date.parse('2026-12-01T13:00:00Z')),/我已经到家了/);
 assert.match(offlinePresenceBlock(closed,later),/明天准备回家，不是现在/);
 const legacy={messages:[input,{...chapter,sceneState:{...chapter.sceneState,presence:undefined}}]};
 assert.match(offlinePresenceBlock(legacy),/巴黎公寓/);
 assert.doesNotMatch(offlinePresenceBlock(legacy),/最后确认已经实际分开/);
 assert.equal(offlineChapterPresence({...chapter,sceneState:{...chapter.sceneState,presence:{status:'apart',quotes:['并未发生的离开']}}},[input]),null);
 const departed='她告别后已经离开公寓。';
 const other={id:'leave-a',role:'assistant',content:departed,time:'2026-12-02T14:00:00Z',sceneState:{current:'双方已经分开',perceptions:[{source:'body',kind:'seen',quote:departed}],presence:{status:'apart',quotes:[departed]}}};
 const changed={...closed,messages:[...closed.messages,{role:'user',id:'leave-u',content:'我确实走了',time:other.time},other]};
 assert.match(offlinePresenceBlock(changed),/最后确认已经实际分开/);
 assert.doesNotMatch(offlinePresenceBlock({messages:changed.messages.slice(0,-2)},[]),/最后确认已经实际分开/);
 assert.match(offlinePrompt({newMeeting:true,sharedMemory:offlinePresenceBlock(closed)})[0].content,/此前篇章已归档，不等于双方已经分别/);
}
console.log('PASS: same location persists across archive, actual departure, legacy hints, changed sources and historical cutoffs');

// Legacy long visit: arrival remains available even after 50 quiet turns;
// earlier assistant guesses cannot become a user departure.
{
 const {offlinePresenceBlock,offlineCloseScene}=await import('./phone-offline.mjs');
 const time=i=>new Date(Date.UTC(2026,11,11,0,i)).toISOString();
 const messages=[{role:'user',id:'arrive',time:time(0),content:'我已经到了巴黎，来找你了。'},{role:'assistant',id:'arrival',time:time(1),content:'两人在公寓客厅一起坐着。'}];
 for(let i=2;i<52;i++)messages.push({role:'user',id:'u'+i,time:time(i),content:'我看着他。'},{role:'assistant',id:'a'+i,time:time(i),content:'他笑了。'});
 const thread=offlineCloseScene({messages},'end',time(53));
 const history=[{role:'assistant',time:time(54),content:'你那边是不是已经很晚了？我在巴黎这边。'},{role:'user',time:time(55),content:'在干嘛'}];
 const block=offlinePresenceBlock(thread,history);
 assert.match(block,/我已经到了巴黎/);
 assert.match(block,/两人在公寓客厅一起坐着/);
 assert.doesNotMatch(block,/你那边是不是已经很晚了/);
 assert.match(offlinePresenceBlock(thread,[...history,{role:'user',time:time(56),content:'我已经回国了'}]),/我已经回国了/);
 assert.doesNotMatch(offlinePresenceBlock(thread,history,Date.parse(time(0))),/两人在公寓客厅/);
}

// A visit is a persistent fact, independent of archive, recall quality or
// cognitive processing. Spatial proximity does not mean the same room.
{
 const {offlinePresenceState,offlinePresenceInstruction,offlineCloseScene,clearOfflineHistory}=await import('./phone-offline.mjs');
 const t=i=>new Date(Date.UTC(2026,11,11,0,i)).toISOString();
 const thread={messages:[{id:'p-u',role:'user',time:t(0),content:'我来找你了。'},{id:'p-a',role:'assistant',time:t(1),content:'他把行李放好。'}]};
 const ongoing=offlinePresenceState(thread);
 assert.equal(ongoing.visit,'ongoing');assert.equal(ongoing.proximity,'same-area');assert.equal(ongoing.room,'unknown');
 const ended=offlineCloseScene(thread,'archive',t(2));
 assert.deepEqual(offlinePresenceState(ended),ongoing);
 assert.deepEqual(offlinePresenceState({...ended,summaryError:'失败',cognitionError:'失败'}),ongoing);
 const history=[{id:'wrong',role:'assistant',time:t(3),content:'巴黎这边才五点，你那边已经很晚了吧'},{id:'other-room',role:'user',time:t(4),content:'我已经离开了卧室，去客厅了。'},{id:'plan',role:'user',time:t(5),content:'我明天准备回国。'},{id:'negated',role:'user',time:t(6),content:'我没有回国。'}];
 assert.deepEqual(offlinePresenceState(ended,history),ongoing);
 assert.match(offlinePresenceInstruction(ongoing),/不是异地相处/);
 const left={role:'user',id:'depart',time:t(7),content:'我已经回国了。'};
 assert.equal(offlinePresenceState(ended,[...history,left]).visit,'ended');
 assert.deepEqual(offlinePresenceState(ended,[...history,left],Date.parse(t(6))),ongoing);
 const dubious={...thread,messages:[thread.messages[0],{...thread.messages[1],content:'她在另一个房间。',sceneState:{current:'不同房间',presence:{status:'apart',quotes:['她在另一个房间。']},perceptions:[{source:'body',kind:'seen',quote:'她在另一个房间。'}]}}]};
 assert.equal(offlinePresenceState(dubious).visit,'ongoing');
 assert.equal(offlinePresenceState(clearOfflineHistory(ended,true)).visit,'ongoing');
 assert.equal(offlinePresenceState(clearOfflineHistory(ended,false)),null);
}

{
 const {offlineChatRerollInstant}=await import('./phone-offline.mjs');
 const history=[{time:'2026-12-10T10:00:00Z'},{time:'2026-12-10T11:00:00Z'}];
 const thread={messages:[{role:'user',content:'见面',time:'2026-12-11T10:00:00Z'},{role:'assistant',content:'见面了',time:'2026-12-11T10:00:00Z'}]};
 const now=Date.parse('2026-12-11T12:00:00Z');
 assert.equal(offlineChatRerollInstant(thread,history,0,now),Date.parse(history[0].time));
 assert.equal(offlineChatRerollInstant(thread,history,1,now),now);
 assert.equal(offlineChatRerollInstant({messages:[]},history,1,now),Date.parse(history[1].time));
}

// V311 regression: a temporary outing, a question, and a new chapter are
// not evidence of a geographic departure or a new visit.
{
 const {offlinePresenceState,offlineCloseScene}=await import('./phone-offline.mjs');
 const t=i=>new Date(Date.UTC(2026,11,11,0,i)).toISOString();
 const user=(content,i)=>({id:'u'+i,role:'user',content,time:t(i)});
 const chapter=(content,i,sceneState)=>({id:'a'+i,role:'assistant',content,time:t(i),sceneState});
 const thread=offlineCloseScene({messages:[user('我来找你了',0),chapter('他接过行李。',1)]},'archive',t(2));
 for(const content of ['我离开了公寓，去超市买东西。','我已经离开了酒店。','我离开了。','我已经回国了？','你已经回国了？','我明天准备回国。','我没有回国。']){
  assert.equal(offlinePresenceState(thread,[user(content,3)]).visit,'ongoing',content);
 }
 const departure=user('我已经回国了。',3);
 assert.equal(offlinePresenceState(thread,[departure]).visit,'ended');
 const next={...thread,messages:[...thread.messages,user('继续',4),chapter('他看了看窗外。',5)]};
 assert.equal(offlinePresenceState(next,[departure]).visit,'ended');
 const renewed={...thread,messages:[...thread.messages,user('我已经到了你家。',4),chapter('他接过行李。',5)]};
 assert.equal(offlinePresenceState(renewed,[departure]).visit,'ongoing');
 const quotation='她离开了公寓。';
 const other={messages:[user('我出门买东西',0),chapter(quotation,1,{current:quotation,perceptions:[{source:'body',kind:'seen',quote:quotation}],presence:{status:'apart',quotes:[quotation]}})]};
 assert.equal(offlinePresenceState(other).visit,'ongoing');
}

// V312: one source-linked chronological read model; summaries and presentation
// windows never change ledger membership. Proactive/continued assistant turns
// are accepted, unresolved inputs and truncated chapters are never promoted.
{
 const {experienceTimelineSnapshot,timelineContextWindow,offlineCloseScene,clearOfflineHistory}=await import('./phone-offline.mjs');
 const t=i=>new Date(Date.UTC(2026,11,12,0,i)).toISOString();
 const online=[
  {role:'user',id:'u0',content:'第一天的约定',time:t(0)},
  {role:'assistant',id:'a0',content:'我把钥匙放在门口。',time:t(1)},
  {role:'assistant',id:'a1',content:'另外记得带围巾。',time:t(3)},
  {role:'assistant',id:'a2',content:'这是下一条主动消息。',time:t(5)},
  {role:'user',id:'pending',content:'尚未回复',time:t(8)}
 ];
 const q='他把围巾递给她。',thread={messages:[
  {role:'user',id:'ou',content:'我来了',time:t(1)},
  {role:'assistant',id:'oa',content:q+'她心里另有打算。',time:t(2),sceneState:{current:'递围巾',perceptions:[{source:'body',kind:'seen',quote:q}]}},
  {role:'user',id:'ou2',content:'继续',time:t(4)},
  {role:'assistant',id:'oa2',content:'他带她去花园。',time:t(4)},
  {role:'user',id:'ou3',content:'看看',time:t(6)},
  {role:'assistant',id:'bad',content:'失败的半截正文',time:t(7),truncated:true}
 ]};
 const shot=experienceTimelineSnapshot(thread,online);
 assert.deepEqual(shot.rows.map(r=>r.id),['online:a0','offline:oa','online:a1','offline:oa2','online:a2']);
 assert.deepEqual(shot.rows[0].sourceIds,['u0','a0']);
 assert.deepEqual(shot.rows[1].sourceIds,['ou','oa']);
 assert.equal(shot.rows[1].startTime,t(1));
 assert.equal(shot.rows[3].knownText,undefined);
 assert.deepEqual(experienceTimelineSnapshot(offlineCloseScene(thread,'end',t(9)),online).rows,shot.rows);
 assert.deepEqual(experienceTimelineSnapshot(clearOfflineHistory(thread,true),online).rows,shot.rows);
 assert.deepEqual(experienceTimelineSnapshot(thread,online,{cutoff:Date.parse(t(2)),strictCutoff:true}).rows.map(r=>r.id),['online:a0','offline:oa']);
 const chat=timelineContextWindow(shot,'围巾',{mode:'online',anchorIds:['online:a0']}).text;
 assert.match(chat,/统一经历时间线/);
 assert.match(chat,/原文已包含在本轮历史中/);
 assert.doesNotMatch(chat,/我把钥匙放在门口|她心里|带她去花园|尚未回复|失败的半截正文/);
 assert.match(chat,/另外记得带围巾/);
 assert.ok(chat.indexOf('此前线上交流')<chat.indexOf('此前线下相处'));
 const prose=timelineContextWindow(shot,'围巾',{mode:'offline',anchorIds:['offline:oa']}).text;
 assert.match(prose,/我把钥匙放在门口/);assert.doesNotMatch(prose,/他把围巾递给她/);
 const edited=experienceTimelineSnapshot(thread,online.map(r=>r.id==='a1'?{...r,content:'围巾改成雨伞。'}:r));
 assert.match(timelineContextWindow(edited,'雨伞').text,/围巾改成雨伞/);
 assert.doesNotMatch(timelineContextWindow(edited,'雨伞').text,/另外记得带围巾/);
 assert.ok(!experienceTimelineSnapshot(thread,online.filter(r=>r.id!=='a1')).rows.some(r=>r.id==='online:a1'));
}

{
 const {offlineCapturePerceptions,offlinePerceivedRows,offlineGroundedDelta,offlineRecoveryRows,timelineContextWindow,experienceTimelineSnapshot}=await import('./phone-offline.mjs');
 const input={id:'direct-u',role:'user',content:'【动作】把一张明信片递给他。\n我心里想藏起钥匙。\n作者注：使用第三人称。',time:'2026-12-12T10:00:00Z'};
 const chapter={id:'direct-a',role:'assistant',content:'他接过明信片，笑了。她内心很难过。',time:'2026-12-12T10:01:00Z',experienceCaptured:true,cognitionTracked:true};
 const captured=offlineCapturePerceptions(chapter,[input]);
 assert.ok(captured.some(r=>r.quote.includes('明信片')));
 assert.deepEqual(offlineCapturePerceptions(chapter,[{...input,content:'（把一张明信片递给他。）'}]),[],'unclassified parenthetical content is not automatically attributed to the role');
 assert.doesNotMatch(JSON.stringify(captured),/钥匙|作者注|难过/);
 const ready={...chapter,cognitionPerceptions:captured};
 const known=offlinePerceivedRows(ready,[input]);
 assert.ok(offlineGroundedDelta({appraisal:'',emotion_delta:[],motivation_delta:[],event_update:{importance:0,closed:true}},known));
 assert.equal(offlineGroundedDelta({appraisal:'无依据推断',event_update:{importance:30,closed:true}},known),undefined);
 const snapshot=experienceTimelineSnapshot({messages:[input,ready]},[]);
 assert.match(timelineContextWindow(snapshot,'明信片').text,/明信片/);
 assert.doesNotMatch(timelineContextWindow(snapshot,'钥匙').text,/钥匙/);
 assert.equal(offlineRecoveryRows({messages:[input,ready]},{enabled:true,history:[]})[0].pending,true);
 assert.deepEqual(offlineCapturePerceptions({...chapter,truncated:true},[input]),[]);
 console.log('PASS: source-bound immediate capture with neutral turns, private data excluded, independent recovery');
}

// Dynamic length check applies to default, custom and reroll prompts.
for(const range of [{min:800,max:1500},{min:2000,max:3000},{min:100,max:100}])for(const reroll of [false,true]){const p=offlinePrompt({range,reroll})[0].content;assert.ok(p.includes('【正文篇幅自检｜常驻】'));assert.ok(p.includes('正文必须为 '+range.min+'–'+range.max+' 字'));assert.ok(p.includes('若不足 '+range.min+' 字'));assert.ok(p.includes('若超过 '+range.max+' 字'));assert.ok(!p.includes('自然内容不足可短于下限'));assert.ok(p.includes('不额外调用模型'));}
