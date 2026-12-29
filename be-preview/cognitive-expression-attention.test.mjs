import test from 'node:test';
import assert from 'node:assert/strict';
import {liveSignalWindow,CognitiveCore,reciprocalConversationCue,roleClock,roleClockInstruction,acknowledgementCue,recentSubjectiveExperiences,mergeRecentSubjectiveExperiences,finalizeReplyLayout,selectiveExpressionRule,subjectiveContinuityRule,independentAttention,finalizeLiveCognitionBudget} from './cognitive-core.mjs';

import {readPhoneSource} from './phone-core-source-fixture.mjs';
const html=readPhoneSource();
const preset=Function('window',html.slice(html.indexOf('const onlinePresetEntries='),html.indexOf('function formalChatConfig('))+';return renderOnlinePreset({id:"r"}, {})')({});
const t=n=>new Date(Date.UTC(2026,0,1,0,n)).toISOString();
const reply=(id,n,extra={})=>({id,role:'assistant',time:t(n),content:'sent '+id,innerVoice:'voice '+id,unspokenWords:'unsent '+id,...extra});

test('recent attention uses only three eligible completed replies in supplied history',()=>{
 const history=[reply('old',1),reply('a',2),reply('b',3),reply('c',4),reply('hidden',5,{chatHidden:true}),reply('future',9)];
 const records=recentSubjectiveExperiences(history,t(6));
 assert.deepEqual(records.map(r=>r.replyId),['a','b','c']);
 assert.equal(records[2].pastUnspokenWords,'unsent c');
 assert.deepEqual(records.map(r=>r.elapsedMinutes),[4,3,2]);
 assert.equal(records[2].sent,'sent c');
 assert.ok(!records[2].sent.includes(records[2].pastUnspokenWords));
 assert.deepEqual(recentSubjectiveExperiences([reply('other',1)],t(6)).map(r=>r.replyId),['other']);
 assert.equal(recentSubjectiveExperiences(history,t(6),['c']).length,2);
});
test('unsent private words are bounded and are not required every turn',()=>{
 const rows=recentSubjectiveExperiences([reply('a',1,{unspokenWords:'甲'.repeat(1000)}),reply('b',2,{unspokenWords:''}),reply('c',3,{innerVoice:'',action:'silent'})],t(4));
 assert.ok(rows[0].pastUnspokenWords.length<=240);
 assert.equal(rows[1].pastUnspokenWords,undefined);
 assert.equal(rows[2].sent,'');
 assert.equal(rows[2].pastUnspokenWords,'unsent c');
 assert.match(subjectiveContinuityRule,/不是对方知道的内容或待办/);
});
test('matching situation reuses one private thought without duplicating the historical voice',()=>{
 const prior=recentSubjectiveExperiences([reply('a',1),reply('b',2)],t(3));
 const context={recentSituations:[{replyId:'a',time:t(1),pastInnerVoice:'voice a'},{replyId:'b',time:t(0),pastInnerVoice:'different older voice'}]};
 mergeRecentSubjectiveExperiences(context,prior);
 assert.equal(context.recentSituations[0].pastUnspokenWords,'unsent a');
 assert.equal(context.recentSituations[1].pastUnspokenWords,undefined);
 assert.deepEqual(context.recentSubjectiveExperiences.map(r=>r.replyId),['b']);
 mergeRecentSubjectiveExperiences(context,prior.slice(0,1));
 assert.equal(context.recentSubjectiveExperiences,undefined);
});
test('both formal N2 layouts apply one expression rule, preserve identity, actual history and output protocol',()=>{
 const base=[{role:'system',content:'original persona and worldbook'},{role:'user',content:'actual latest message'}];
 for(const layout of ['single-v1','layered-v1']){
  const out=finalizeReplyLayout(base,{layout,baseVariant:'N2-cn-v1',live:'current state'});
  assert.deepEqual(out.filter(r=>r.role==='user'),base.filter(r=>r.role==='user'));
  assert.equal(out.filter(r=>r.role==='assistant').length,0);
  const system=out.filter(r=>r.role==='system').map(r=>r.content).join('\n');
  assert.equal(system.split(selectiveExpressionRule).length,2);
  assert.ok(system.includes(base[0].content));
  assert.match(system,/最终聊天正文格式/);
  assert.match(system,/按专属人设与语言表达/);
  assert.match(system,/认知摘要.*不能代替本人判断/);
  assert.match(system,/不满、私心、矛盾和真实情绪，不为体贴抹平它们/);
  assert.match(system,/也不刻意添戏/);
  assert.match(system,/生成 appraisal、心声和正文时，按原始人设的阶段条件与实际相处证据选择称呼、语言和行为/);
  assert.match(system,/心声停在当下的感受或念头，不写回复策略/);
  assert.match(system,/心声、认知数据及手机操作字段仍遵循各自的输出协议/);
 }
 assert.deepEqual(finalizeReplyLayout(base,{}),base);
});

 test('historical voice interval is elapsed time, not a generated intervening experience',()=>{
 const old=reply('old',1), now=t(1441);
 const [record]=recentSubjectiveExperiences([old],now);
 assert.equal(record.elapsedMinutes,1440);
 assert.equal(record.pastInnerVoice,old.innerVoice);
 assert.match(subjectiveContinuityRule,/不证明本人一直在想同一件事/);
 assert.equal(old.elapsedMinutes,undefined);
 });

test('independent attention is grounded, bounded, query-independent and never reads future experiences',()=>{
 const foundation={status:'ready',data:{interests:['钢琴','服装设计','电影','文学','绘画'].map(text=>({text})),personalGoals:[{text:'完成作品集'}]}};
 const life={events:[{id:'a',kind:'personal',text:'听了一场音乐会',time:t(1)},{id:'b',kind:'activity-completed',text:'吃饭',time:t(2)},{id:'c',kind:'personal',text:'改了衣服版型',time:t(3)},{id:'future',kind:'personal',text:'未来记录',time:t(10)}]};
 const a=independentAttention(foundation,life,t(5));
 assert.deepEqual(a.interests,['钢琴','服装设计','电影','文学']);
 assert.deepEqual(a.goals,['完成作品集']);
 assert.deepEqual(a.experiences.map(r=>r.id),['a','c']);
 assert.equal(independentAttention({...foundation,status:'stale'},life,t(5)).interests,undefined);
 assert.deepEqual(independentAttention(null,null,t(5)),{});
 const ctx={liveReply:true,contextBudget:{targetChars:1},independentAttention:structuredClone(a)};
 finalizeLiveCognitionBudget(ctx);
 assert.equal(ctx.independentAttention.interests.length,1);
 assert.equal(ctx.independentAttention.experiences.length,1);
 assert.equal(ctx.independentAttention.goals.length,1);
});
test('both chat layouts check repeated communicative purpose without forcing topic changes',()=>{
 for(const layout of ['single-v1','layered-v1']){
  const out=finalizeReplyLayout([{role:'system',content:'persona'},{role:'user',content:'嗯嗯'}],{layout,baseVariant:'N2-cn-v1'});
  const system=out.filter(r=>r.role==='system').map(r=>r.content).join('\n');
  assert.match(system,/是否只换了说法，仍在反复分析对方、照料、叮嘱、顺从、盘问或索取确认/);
  assert.match(system,/没有新需要时，不另找一件事重复同一种关心/);
  assert.match(system,/保留真实好奇、必要澄清、实际求助/);
 }
});

test('short confirmations are contextual cues, not agreement expansion or a forced topic switch',()=>{
 const base=[{role:'system',content:'persona'},{role:'assistant',content:'见面时能抱一下吗'}];
 for(const content of ['嗯','知道了！','可以的','OK']){
  const messages=[...base,{role:'user',content}];
  assert.match(acknowledgementCue(messages),/不凭字数猜情绪或扩大同意范围.*尊重告别和暂停/);
  for(const layout of ['single-v1','layered-v1']){
   const out=finalizeReplyLayout(messages,{layout,baseVariant:'N2-cn-v1'});
   const system=out.filter(x=>x.role==='system').map(x=>x.content).join('\n');
   assert.match(system,/本轮会话形式提示/);
   assert.match(system,/不能扩大许可/);
   assert.deepEqual(out.filter(x=>x.role!=='system'),messages.filter(x=>x.role!=='system'));
  }
 }
 for(const content of ['嗯，我很想你','可以，但是不要太久','嗯？','[表情包：嗯]','知道了！\n还有一件事'])assert.equal(acknowledgementCue([...base,{role:'user',content}]),'');
 assert.equal(acknowledgementCue([{role:'user',content:'嗯'}]),'');
 assert.match(selectiveExpressionRule,/短确认只在共同语境中有效/);
 assert.match(selectiveExpressionRule,/不把同一期待逐轮升级为幻想/);
 assert.match(preset,/好感不证明了解、信任、照料责任、占有欲、控制欲或承诺/);
});

test('historical persona contact date is not the present clock or a new contact event',()=>{const clock=roleClock({when:'2026-12-25T10:00:00Z',roleZone:'Europe/Paris',deviceZone:'Asia/Shanghai',history:[]});assert.equal(clock.roleLocal.date,'2026-12-25');const rule=roleClockInstruction(clock);assert.match(rule,/历史背景，不是本轮正在发生的剧情/);assert.match(rule,/若历史事件年份不明，不擅自补年份/);for(const layout of ['single-v1','layered-v1']){const out=finalizeReplyLayout([{role:'system',content:'11月8日生日当天加好友'},{role:'user',content:'你好'}],{layout,baseVariant:'N2-cn-v1'});const system=out.filter(x=>x.role==='system').map(x=>x.content).join('\n');assert.match(system,/11月8日生日当天加好友/);assert.match(system,/首次线上消息、空聊天记录、重置、重新打开会话不等于刚认识或刚加好友/);assert.match(system,/当前日期以本轮 roleLocal.date 为准/);assert.match(system,/未启用时钟时不猜当前日期/)}assert.match(preset,/不把图中形象变成第三方话题/)});

test('reciprocal conversation cue checks consecutive question-form turns without imposing a question limit',()=>{const messages=[{role:'system',content:'persona'},{role:'assistant',content:'今天过得开心吗？'},{role:'user',content:'还好'},{role:'assistant',content:'晚上打算做什么呢'},{role:'user',content:'你不熬夜吗'}];assert.match(reciprocalConversationCue(messages),/最近两轮都有疑问形式/);for(const layout of ['single-v1','layered-v1']){const out=finalizeReplyLayout(messages,{layout,baseVariant:'N2-cn-v1'});const system=out.filter(x=>x.role==='system').map(x=>x.content).join('\n');assert.match(system,/跨轮交流结构自检/);assert.match(system,/回到你自己的实际反应/);assert.match(system,/双方约好的问答或确实影响答案的澄清照常继续/);assert.deepEqual(out.filter(x=>x.role!=='system'),messages.filter(x=>x.role!=='system'))}assert.equal(reciprocalConversationCue(messages.slice(0,3)),'');assert.equal(reciprocalConversationCue([...messages,{role:'assistant',content:'我一般十二点睡'},{role:'user',content:'嗯'}]),'');assert.match(preset,/不要用常识、泛泛评价、复述或惯性反问代替回答/);assert.match(selectiveExpressionRule,/保留真实好奇/)});

test('persona stage policy keeps original custom stages and conditions above generic intensity',()=>{const persona='初识：礼貌。好感期：尚不自知。热恋期：称呼宝宝。';for(const layout of ['single-v1','layered-v1']){const out=finalizeReplyLayout([{role:'system',content:persona},{role:'user',content:'你好'}],{layout,baseVariant:'N2-cn-v1',traitPriority:'情绪浓度强化'});const system=out.filter(r=>r.role==='system').map(r=>r.content).join('\n');assert.equal(system.split(persona).length,2);assert.match(system,/按原始人设的阶段条件与实际相处证据/);assert.match(system,/不能提前激活后期设定/);assert.match(system,/数值、辅助案例和旧回复不能提前激活后期设定/);assert.match(system,/保留当前阶段的情绪强度与矛盾/);}});

test('formal chat keeps one subjective appraisal and separates private voice from the public reply',()=>{
 const scope={roleId:'r',maskId:'m',branchId:'a'},hub=CognitiveCore.enable(null,scope,true);
 const voice=Function(html.slice(html.indexOf('function chatVoiceInstructions(){'),html.indexOf('\n}',html.indexOf('function chatVoiceInstructions(){'))+2)+';return chatVoiceInstructions()')();
 assert.match(voice,/若本轮认知协议要求 appraisal，将它放在最前/);
 assert.match(voice,/innerVoice 必须是非空字符串/);
 assert.match(voice,/zhTranslations/);
 for(const layout of ['single-v1','layered-v1'])for(const content of ['喵喵喵','床好舒服啊','你想弹什么给我听','帮我整理复习计划']){
  const coverage={layout,baseVariant:'N2-cn-v1'};
  const prepared=CognitiveCore.prepare(hub,scope,content,t(1),1,{liveReply:true});
  const prompt=CognitiveCore.replyPrompt(prepared,coverage);
  const user={role:'user',content};
  const rows=finalizeReplyLayout([{role:'system',content:voice+'\n'+(layout==='single-v1'?prompt.instruction:prompt.protocolBlock)},user],coverage,layout==='single-v1'?'':prompt.stateBlock);
  const system=rows.filter(r=>r.role==='system').map(r=>r.content).join('\n');
  assert.equal(system.split('正式 N2 JSON 首字段 appraisal').length,2);
  assert.doesNotMatch(system,/appraisal 为回复后记录/);
  assert.match(system,/不推演对方心理，不写回复计划/);
  assert.match(system,/自己的选择或真实犹豫/);
  assert.match(system,/明确求助先处理所求/);
  assert.deepEqual(rows.filter(r=>r.role!=='system'),[user]);
 }
});

test('ordinary turns can recall one related personal thread without prompting repeats or treating plans as facts',()=>{
 for(const layout of ['single-v1','layered-v1']){
  const run=(content,context,prior='早',sharingEnabled=true)=>finalizeReplyLayout([{role:'system',content:'persona'},{role:'assistant',content:prior},{role:'user',content}],{layout,sharingEnabled,baseVariant:'N2-cn-v1'},'','',context).filter(r=>r.role==='system').map(r=>r.content).join('\n');
  const ctx={independentAttention:{interests:['钢琴','摄影']},personalLife:{plans:[{status:'planned',text:'整理钢琴谱'}]}};
  const q='路过一家卖钢琴的店';
  assert.match(run(q,ctx),/【可能的联想】personalLife.plans\[0\]/);
  assert.equal(run(q,ctx).split('【可能的联想】').length,2);
  assert.match(run('摄影展挺有意思',ctx),/independentAttention.interests\[1\]/);
  for(const out of [run(q,ctx,'我也喜欢钢琴'),run(q,ctx,'早',false),run('帮我挑钢琴',ctx),run('不想聊钢琴了',ctx),run('床好舒服啊',ctx),run(q,{}),run(q,{...ctx,personalLife:{shares:[{status:'sent',topic:'钢琴',signal:'stop'}]}}),run(q,{personalLife:{activity:{name:'钢琴',status:'active',timing:'awaiting-confirmation'}}})])assert.doesNotMatch(out,/【可能的联想】/);
 }
});
test('relevant earlier limits return without displacing recent limits or a newer correction',()=>{
 const old={kind:'boundary',quote:'我不喜欢被叫小朋友'};
 const correction={kind:'preference',quote:'小朋友这个称呼只在家里用'};
 const other={kind:'uncertainty',quote:'周末的事还没想好'};
 const filler=Array.from({length:6},(_,i)=>({kind:'preference',quote:'今天想喝牛奶'+i}));
 const rows=[old,...filler.slice(0,2),other,...filler.slice(2),correction];
 const result=liveSignalWindow(rows,'小朋友这个称呼');
 assert.equal(result.length,6);
 assert.equal(result[0],correction);
 assert.ok(result.includes(other)&&result.includes(old));
 assert.deepEqual(liveSignalWindow(rows,'练习钢琴'),rows.slice(-6).reverse());
 assert.deepEqual(liveSignalWindow([], '小朋友'),[]);
});
test('relationship cues depend on evidence and do not label attraction as a confirmed relationship',()=>{
 for(const layout of ['single-v1','layered-v1']){
  const render=context=>finalizeReplyLayout([{role:'system',content:'persona'},{role:'user',content:'你喜欢我吗'}],{layout,baseVariant:'N2-cn-v1'},'','',context).map(r=>r.content).join('\n');
  assert.doesNotMatch(render({}),/【相处中的选择】/);
  const ctx={relationships:{current:{feeling:'心动'}}};
  assert.match(render(ctx),/不能替对方答应/);
  assert.doesNotMatch(render(ctx),/守约经历影响/);
  ctx.relationships.current.development={facets:[{label:'信任与可靠'}]};
  ctx.explicitSignals=[{kind:'boundary',quote:'私人原话'}];
  const prompt=render(ctx);
  assert.match(prompt,/守约经历影响/);
  assert.match(prompt,/旧偏好不等于本次许可/);
  assert.doesNotMatch(prompt,/私人原话/);
  assert.equal(prompt.split('【相处中的选择】').length,2);
 }
});
