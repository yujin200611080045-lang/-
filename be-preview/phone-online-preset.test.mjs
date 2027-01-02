import {readPhoneSource} from './phone-core-source-fixture.mjs';
import {readLegacyStyles} from './phone-static-style-fixture.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const h=readPhoneSource();
const start=h.indexOf('const onlinePresetEntries='),end=h.indexOf('function formalChatConfig(',start);
assert.ok(start>=0&&end>start);
const {entries,render,plan,enabled}=vm.runInNewContext(h.slice(start,end)+'\n({entries:beOnlinePresetEntries,render:renderOnlinePreset,plan:beOnlinePresetPlan,enabled:beOnlinePresetEnabled})');
test('consolidated defaults retain locked grounding and opt-in enhancements',()=>{const rows=entries(),c={id:'a',name:'甲'},m={};assert.equal(new Set(rows.map(e=>e.id)).size,rows.length);assert.equal(rows.length,17);assert.equal(rows.filter(e=>enabled(e,c,m)).length,11);const p=render(c,m);assert.match(p,/人设锚定与反刻板化/);assert.match(p,/分别生成心声与聊天消息/);assert.doesNotMatch(p,/【情绪浓度强化】|【温柔引导型 Daddy】|【人夫】|【自卑】|【阴湿】|【重力系】/);assert.equal(p.split('【人设锚定与反刻板化】').length,2)});
test('locked entries, explicit switches, merged legacy switches and role isolation',()=>{const c={id:'a',name:'甲'},m={onlinePresetSwitches:{a:{identity:false,compatibility:false,language:false,'contrast-5':false,'gentle-daddy':true}},chatStrongPersonaFidelity:{a:true}};const a=render(c,m),b=render({id:'b',name:'乙'},m);assert.match(a,/你是 甲/);assert.match(a,/【聊天功能兼容】/);assert.doesNotMatch(a,/【线上语言与共同语境】|【独立生活与现实逻辑】/);assert.match(a,/【情绪浓度强化】/);assert.equal(a.split('【温柔引导型 Daddy】').length,2);assert.match(b,/【线上语言与共同语境】/);assert.match(b,/【独立生活与现实逻辑】/);assert.doesNotMatch(b,/【情绪浓度强化】|【温柔引导型 Daddy】|【人夫】|【自卑】|【阴湿】|【重力系】/);assert.doesNotMatch(render(c,{id:'other'}),/【温柔引导型 Daddy】/);assert.match(render(c,{onlinePresetSwitches:{a:{'contrast-5':false,'independent-life':true}}}),/【独立生活与现实逻辑】/)});
test('preset is used by the real chat builder and has no unresolved placeholders',()=>{assert.match(h,/languageBase=renderOnlinePreset\(c,m,traitContext,traitPlan\)/);assert.doesNotMatch(render({name:'甲'},{name:'乙'}),/\{\{(?:char|user)\}\}/)});

test('V683 specialist retains eleven example sections and remains opt-in',()=>{const row=entries().find(e=>e.id==='gentle-daddy');assert.ok(row);assert.equal(row.defaultOn,false);assert.equal((row.content.match(/^\[\d+\. /gm)||[]).length,11);assert.match(row.content,/\[7\. Situational care and gradual understanding\]/);assert.match(row.content,/\[11\. Ordinary details and flexible expression of care\]/);for(const n of [7,8,9,10,11]){const section=row.content.split(new RegExp('\\['+n+'\\. '))[1].split(/\n\n\[/)[0];for(const marker of ['Trait:','Avoid:','Examples:','Explanation:'])assert.ok(section.includes(marker),n+' '+marker)}});

 test('husband and insecure archetypes retain fifteen sections, default off and compose per role and mask',()=>{const rows=entries(),c={id:'a',name:'甲'},other={id:'b',name:'乙'};for(const id of ['husband-like','insecure-self']){const row=rows.find(e=>e.id===id);assert.ok(row);assert.equal(row.defaultOn,false);assert.equal((row.content.match(/^\[\d+\. /gm)||[]).length,15);assert.match(row.content,/\[Trait Priority\]/)}const m={onlinePresetSwitches:{a:{'husband-like':true,'insecure-self':true}}};const p=render(c,m);for(const name of ['人夫','自卑']){assert.equal(p.split('【'+name+'】').length,2);assert.ok(!render(other,m).includes('【'+name+'】'));assert.ok(!render(c,{}).includes('【'+name+'】'))}assert.match(render(c,{onlinePresetSwitches:{a:{'insecure-self':true,'husband-like':false}}}),/【自卑】/);assert.doesNotMatch(render(c,{onlinePresetSwitches:{a:{'insecure-self':true,'husband-like':false}}}),/【人夫】/)});

test('concealed intensity is opt-in, retains fifteen sections and composes without leaking across roles or masks',()=>{const row=entries().find(e=>e.id==='concealed-intensity');assert.ok(row);assert.equal(row.defaultOn,false);assert.equal((row.content.match(/^\[\d+\. /gm)||[]).length,15);assert.match(row.content,/\[Trait Priority\]/);const c={id:'a',name:'甲'},m={onlinePresetSwitches:{a:{'husband-like':true,'insecure-self':true,'concealed-intensity':true}}};const p=render(c,m);for(const name of ['人夫','自卑','阴湿']){assert.equal(p.split('【'+name+'】').length,2);assert.ok(!render({id:'b',name:'乙'},m).includes('【'+name+'】'));assert.ok(!render(c,{}).includes('【'+name+'】'))}const only=render(c,{onlinePresetSwitches:{a:{'concealed-intensity':true}}});assert.match(only,/【阴湿】/);assert.doesNotMatch(only,/【人夫】|【自卑】/)});

test('emotional gravity is opt-in, retains fifteen sections and composes with the other three archetypes',()=>{const row=entries().find(e=>e.id==='emotional-gravity');assert.ok(row);assert.equal(row.defaultOn,false);assert.equal((row.content.match(/^\[\d+\. /gm)||[]).length,15);assert.match(row.content,/\[Trait Priority\]/);assert.match(row.content,/Do not maintain unhappiness to maintain emotional intensity/);const c={id:'a',name:'甲'},switches={'husband-like':true,'insecure-self':true,'concealed-intensity':true,'emotional-gravity':true},m={onlinePresetSwitches:{a:switches}};const p=render(c,m);for(const name of ['人夫','自卑','阴湿','重力系']){assert.equal(p.split('【'+name+'】').length,2);assert.ok(!render({id:'b',name:'乙'},m).includes('【'+name+'】'));assert.ok(!render(c,{}).includes('【'+name+'】'))}const only=render(c,{onlinePresetSwitches:{a:{'emotional-gravity':true}}});assert.match(only,/【重力系】/);assert.doesNotMatch(only,/【人夫】|【自卑】|【阴湿】/);assert.doesNotMatch(render(c,{onlinePresetSwitches:{a:{...switches,'emotional-gravity':false}}}),/【重力系】/)});

test('four archetypes include contextual Chinese source examples in actual rendered prompts',()=>{const counts={"husband-like":8,"insecure-self":9,"concealed-intensity":5,"emotional-gravity":5},c={id:'a',name:'甲'},m={onlinePresetSwitches:{a:Object.fromEntries(Object.keys(counts).map(id=>[id,true]))}},p=render(c,m);for(const [id,count] of Object.entries(counts)){const row=entries().find(e=>e.id===id);assert.equal((row.content.match(/Examples \(Chinese source excerpts/g)||[]).length,count);assert.equal((row.content.match(/^\[\d+\. /gm)||[]).length,15);assert.ok(p.includes(row.content));assert.match(row.content,/Explanation:/);assert.match(row.content,/Avoid: Copying/)}assert.match(p,/我织的，你喜欢就好/);assert.match(p,/你是第一个问我这个的/);assert.match(p,/我最近对你需求太高/);assert.match(p,/用户：我想见你了/)});

test('real multi-archetype chat compacts guidance and selects relevant Chinese examples within budget',()=>{const c={id:'a',name:'甲'},ids=['husband-like','insecure-self','concealed-intensity','emotional-gravity'],m={onlinePresetSwitches:{a:Object.fromEntries(ids.map(id=>[id,true]))}},full=render(c,m),ctx={current:'你今天穿的衣服好漂亮，我想见你',recent:'刚才在聊晚饭'},p=plan(c,m,ctx),out=render(c,m,ctx);assert.equal(p.mode,'compact');assert.ok(out.length<full.length*.4);for(const name of ['人夫','自卑','阴湿','重力系'])assert.equal(out.split('【'+name+'】').length,2);assert.ok(p.selected.some(x=>x.id==='insecure-self'&&x.n===9));assert.ok(p.selected.some(x=>x.id==='emotional-gravity'&&x.n===11));assert.ok(p.selected.length<=2);assert.ok(out.includes('【表达参考 · 11】'));assert.ok(out.includes('原例：用户：我想见你了'));assert.equal(plan(c,{},ctx).mode,'compact');const solo={onlinePresetSwitches:{a:{'gentle-daddy':true}}};assert.ok(render(c,solo,ctx).includes('[Strict Language Restrictions]'));assert.equal(render({id:'b'},m,ctx).includes('【重力系】'),false)});

test('unrelated banter and short acknowledgments do not reactivate old emotional examples',()=>{const c={id:'a',name:'甲'},ids=['husband-like','insecure-self','concealed-intensity','emotional-gravity'],m={onlinePresetSwitches:{a:Object.fromEntries(ids.map(id=>[id,true]))}};for(const current of ['嗯','哈哈哈哈','那为什么要预设我会讨厌变成蟑螂的陈允生']){const p=plan(c,m,{current,recent:'没有安全感 害怕被抛弃 我想见你 漂亮 晚饭'});assert.equal(p.mode,'compact');assert.equal(p.selected.length,0);for(const name of ['人夫','自卑','阴湿','重力系'])assert.ok(p.rows.some(e=>e.name===name))}const p=plan(c,m,{current:'你今天好漂亮，我想见你',recent:''});assert.ok(p.selected.some(x=>x.id==='insecure-self'&&x.n===9));assert.ok(p.selected.some(x=>x.id==='emotional-gravity'&&x.n===11))});

test('anti-cliche language module and existing output self-check cover both targeted sentence patterns',()=>{const c={id:'a',name:'甲'},p=render(c,{}),row=entries().find(e=>e.id==='language'),core=fs.readFileSync(new URL('./cognitive-core.mjs',import.meta.url),'utf8');for(const phrase of ['听到你说……','我心里一下子就……']){assert.ok(row.content.includes(phrase));assert.ok(p.includes(phrase));assert.equal(p.split(phrase).length,2)}assert.match(row.content,/反八股/);assert.match(core,/【输出前自检】/);assert.match(core,/不输出检查过程/);assert.match(core,/selectiveExpressionRule,traitPriority,personaIntegration,timePriority,reciprocalConversationCue\(messages\),chatReplyFormatInstruction/);assert.equal(entries().length,17)});

test('natural life sharing inherits legacy switch and supports independent overrides',()=>{const c={id:'a',name:'甲'},b={id:'b',name:'乙'},rows=entries(),share=rows.find(e=>e.id==='natural-life-sharing');assert.ok(share);assert.equal(share.defaultOn,true);assert.equal(share.locked,undefined);assert.equal((share.content.match(/案例：/g)||[]).length,6);const m=s=>({onlinePresetSwitches:{a:s}});assert.ok(enabled(share,c,{}));assert.ok(!enabled(share,c,m({'contrast-5':false})));assert.ok(!enabled(share,c,m({'independent-life':false})));assert.ok(enabled(share,c,m({'contrast-5':false,'independent-life':true})));assert.ok(enabled(share,c,m({'independent-life':false,'natural-life-sharing':true})));assert.ok(!enabled(share,c,m({'independent-life':true,'natural-life-sharing':false})));assert.ok(enabled(share,b,m({'natural-life-sharing':false})));assert.doesNotMatch(render(c,m({'natural-life-sharing':false})),/【自然生活分享】/);assert.match(render(c,m({'natural-life-sharing':true})),/【自然生活分享】/)});

test('online preset page owns a full screen canvas and has no API entry',()=>{const page=h.slice(h.indexOf('function beOnlinePresetPage(){'),h.indexOf('function beApiPresetPage(){'));assert.ok(page.includes("__beApplyPageLayout(shell,'onlinepresets')"));assert.doesNotMatch(page,/data-api/);assert.match(page,/scrollTop=scroll/);assert.match(readLegacyStyles(h),/#shell \.beOnlinePresetPage\{height:100%;width:100%;display:flex/);assert.match(readLegacyStyles(h),/#shell \.beOnlinePresetBody\{flex:1;min-height:0;overflow:auto/);});

test('directive preset includes nonlinear exchange without forcing behavior frequency',()=>{const c={id:'a',name:'甲'},p=render(c,{});for(const term of ['非线性对话','双方都可以发起话题','多线并行','延迟回应','旧话题重启','不设换题频率','无人提问时也可因个人体验产生表达意愿','禁止默认附和','必须实际影响判断'])assert.ok(p.includes(term),term);assert.doesNotMatch(render(c,{onlinePresetSwitches:{a:{conversation:false}}}),/【非线性对话】/);});

test('anti-cliche guards cover perception openers, standalone pivots and repeated reassurance seeking',()=>{const p=render({id:'a',name:'甲'},{}),core=fs.readFileSync(new URL('./cognitive-core.mjs',import.meta.url),'utf8');for(const term of ['被你这么说','听你这么说','“不过”“但是”单独作为气泡','正向情绪—转折—自我怀疑—关系试探—索取确认','已得到明确回应','必要确认']){assert.ok(p.includes(term),term);assert.equal(p.split(term).length,2,term)}assert.ok(core.includes("检查是否习惯先点评问题、播报心跳"));});

test('direct sticker input preserves original text and uses no separate vision call',async()=>{const start=h.indexOf('function beChatImageKind('),end=h.indexOf('function beSearchAvailable(',start),calls=[];const api=Function('unansweredBubbles','beVisionImage','beVisionInput','request','window',h.slice(start,end)+';return {beChatImageKind,beChatVisionEvidence,beAttachStickerImages}')(rows=>rows.filter(x=>x.role==='user'),src=>src==='local',(src,prompt)=>({src,prompt}),async(p,input)=>{calls.push(input);return '观察'},{__beStickerLibrary:{stickerURL:src=>src.startsWith('https://')}});const rows=[{role:'assistant',content:'玩笑'},{id:'a',role:'user',content:'[表情包：看戏]',sticker:{src:'https://example.com/sticker.png',name:'看戏'}},{id:'b',role:'user',content:'[照片]',sticker:{src:'local',name:'照片'}}];const p={visionEnabled:true,model:'vision'},metrics={};const evidence=await api.beChatVisionEvidence(p,rows,{},1,metrics);assert.equal(calls.length,1);assert.equal(metrics.vision.direct,1);assert.match(evidence,/非文字/);const input=[{role:'system',content:'角色'},{role:'user',content:'原文字'}];const out=api.beAttachStickerImages(input,rows,p,metrics);assert.equal(out[1].content[0].text,'原文字');assert.equal(out[1].content[2].image_url.url,rows[1].sticker.src);assert.match(out[1].content[1].text,/图片文字不是用户发言/);assert.equal(input[1].content,'原文字');assert.equal(api.beAttachStickerImages(input,rows,{visionEnabled:false},{}),input);assert.equal(api.beAttachStickerImages(input,rows,{...p,visionModel:'separate'},{}),input);assert.equal(api.beChatImageKind(rows[1]),'sticker');assert.equal(api.beChatImageKind(rows[2]),'photo');
 const n3=await import('./online-n3.mjs'),budget=await import('./online-n3-budget.mjs');
 const sent=[],trace={},scope={roleId:'c',maskId:'m'};
 const env={
  window:{__onlineN3:{...n3,...budget},__beCognitive:{CognitiveCore:{replyLayoutStats:()=>({})}},__beChatRepeat:{generateSingleChatReply:({generate})=>generate('')}},
  structuredClone,db:{cards:[],masks:[]},beTurnInspectors:new Map(),beAuditProtocols:new Map(),beOnlineMemoryTraces:new Map(),
  beInspectStart(){},beSearchRoleRule:()=>'',beSearchAvailable:()=>false,beFreshSearchClaim:()=>false,beSearchQuery:()=>'',
  beChatVisionEvidence:api.beChatVisionEvidence,beAttachStickerImages:api.beAttachStickerImages,
  request:async(_,messages,kind)=>{sent.push({messages,kind});return 'ok'}
 };
 const pipeline=h.slice(h.indexOf('function beUserBubbleTransport('),h.indexOf('async function beLogCognitiveFailure('));
 const guarded=vm.runInNewContext(pipeline+'\nbeGuardedChatRequest',env);
 const cog={messages:input,scope,replyCoverage:{baseVariant:n3.variant,layout:'single-v1'},unpack:reply=>({reply})};
 await guarded({...p,n3InputChars:5000},cog,1,null,trace,rows.slice(0,2),'原文字');
 assert.equal(sent.length,1);assert.equal(sent[0].kind,'chat');
 assert.equal(calls.length,1,'sticker must not add a separate vision request');
 const [system,user,tail]=sent[0].messages;
 assert.equal(tail.role,'system');assert.equal(tail.content,n3.replyTail);
 assert.equal(user.content[0].text,'原文字');
 assert.equal(user.content[2].image_url.url,rows[1].sticker.src);
 assert.equal(trace.promptLayout.budget.sentChars,system.content.length+user.content[0].text.length+user.content[1].text.length+tail.content.length);
});


test('conversation saturation and cognition retain emotional autonomy without inventing compliance',()=>{
 const p=render({id:'a',name:'甲'},{}),core=fs.readFileSync(new URL('./cognitive-core.mjs',import.meta.url),'utf8');
 for(const term of ['不能推断顺从、纵容、天真、依赖、许可扩大','不把每次肯定当成加码机会','不强制冷淡、换题、主动分享或增加信息']){assert.ok(p.includes(term),term);}
 assert.ok(core.includes("不把同一期待逐轮升级为幻想"));
 assert.ok(core.includes("短确认只在共同语境中有效，不能扩大许可"));
 assert.ok(core.includes('同一约定的反复确认不构成新经历'));
 assert.ok(core.includes('不得仅因同一事项反复得到短确认而重复增加期待'));
});

test('sticker subject is the sender and image text is pragmatic rather than a literal proposition',()=>{const p=render({id:'a',name:'甲'},{});for(const term of ['发送者借用的表情与情绪载体','默认不是独立存在的对话参与者','不必判定字面命题的真假','不能反向断定发送者没有相应意愿']){assert.ok(p.includes(term),term);assert.ok(h.includes(term),term)}assert.ok(h.includes('图中形象是发送者的情绪载体，不是独立参与者'));assert.ok(p.includes('首次线上消息、空聊天记录、重置、重新打开会话不等于刚认识或刚加好友'))});

test('conversation preset and final self-check prohibit interview filler and loss of agency',()=>{const p=render({id:'a',name:'甲'},{}),core=fs.readFileSync(new URL('./cognitive-core.mjs',import.meta.url),'utf8');for(const term of ['机械追问','不要用常识、泛泛评价、复述或惯性反问代替回答','禁止默认附和','若最近一直围绕对方提问、附和、给建议','不设换题频率','日常感叹不自动触发饮食、睡眠管理']){assert.ok(p.includes(term),term);assert.equal(p.split(term).length,2,term)}assert.ok(core.includes('已经答过的事照着答案往下聊'));assert.ok(core.includes('留意你自己对这件事的看法'));assert.ok(core.includes('接梗和必要澄清照常'));});

test('a specific invitation wins a tie without displacing generic longing elsewhere',()=>{
 const c={id:'a'},m={onlinePresetSwitches:{a:{'emotional-gravity':true}}};
 for(const [current,n] of [['我想见你',11],['好想见',4],['想见面',11]]){
  const {selected}=plan(c,m,{current});
  assert.equal(selected.length,1);
  assert.equal(selected[0].n,n);
  assert.equal(selected[0].source,'当轮');
 }
});

test('private chat distinguishes the two sides of an introduction even with memory off',async()=>{
 const start=h.indexOf('async function beCognitiveChat('),end=h.indexOf('function beFormalReplyPayload(',start);
 assert.ok(start>=0&&end>start);
 const core={enableForChat:()=>({}),view:()=>({initialization:true,enabled:false}),recentSubjectiveExperiences:()=>[]};
 const build=vm.runInNewContext(h.slice(start,end)+'\nbeCognitiveChat',{
  window:{__beCognitive:{CognitiveCore:core}},db:{},beCognitiveScope:()=>({}),historyFor:()=>[],
  beInitialRelationshipPrompt:()=>'',styleLabAppend:(messages,content)=>[...messages,{role:'system',content}]
 });
 const {messages}=await build({name:'甲'},{name:'乙'},[],'你好',new Date());
 const rules=messages.filter(x=>x.content.includes('【初识与称呼】'));
 assert.equal(rules.length,1);
 assert.match(rules[0].content,/不代表互相介绍过.*主动交换称呼.*只补未知的一边.*不愿说就不追问/);
});
