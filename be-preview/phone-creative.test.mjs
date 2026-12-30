import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {parseCreativeWork,progressValue,creativeDocument} from './phone-creative.mjs';
test('creative work validates JSON and rejects embedded frames',()=>{assert.equal(parseCreativeWork(JSON.stringify({title:'信',html:'<button>打开</button>'})).title,'信');assert.throws(()=>parseCreativeWork(JSON.stringify({title:'x',html:'<iframe src="https://example.com"></iframe>'})));assert.throws(()=>parseCreativeWork('bad'))});
test('sandbox document puts CSP before generated markup and denies connections',()=>{const doc=creativeDocument('<button>作品</button>','token');assert.ok(doc.indexOf('Content-Security-Policy')<doc.indexOf('<button>'));assert.ok(doc.includes("connect-src 'none'"));assert.ok(doc.includes("form-action 'none'"))});
test('progress size is bounded',()=>{assert.deepEqual(progressValue({step:3}),{step:3});assert.throws(()=>progressValue('x'.repeat(9000)))});

test('explicit archive engine choice is explained to the creative model without forcing other works',async()=>{
 const {creativeMessages}=await import('./phone-creative.mjs');
 assert.match(creativeMessages({},'使用内置档案推理引擎，写一封失踪的信')[0].content,/本次作者明确选择了内置档案推理引擎/);
 assert.doesNotMatch(creativeMessages({},'写一首诗')[0].content,/本次作者明确选择了内置档案推理引擎/);
});
test('production exposes archive engine and real creative operation only when available',async()=>{
 const {readFileSync}=await import('node:fs');
 const html=readPhoneSource();
 assert.match(html,/function beCreativeCapabilityGuide\(\)/);
 assert.match(html,/Type Help 式/);
 assert.match(html,/if\(canCreate\)out\.push\(beCreativeCapabilityGuide\(\)/);
 assert.match(html,/phoneAction:\{app:"creative",action:"create",intent:/);
 assert.match(html,/【可选创作能力】'\+beCreativeCapabilityGuide\(\)/);
 assert.match(html,/系统|作品另行生成，真实保存后才发送可点击卡片/);
});

test('composer can submit draft without unanswered history and keeps existing appearance',async()=>{
 const {readFileSync}=await import('node:fs'),vm=await import('node:vm');
 const html=readPhoneSource();
 const code=html.slice(html.indexOf('function beChatComposerSubmit()'),html.indexOf('function bePatchPrivateChatRows'));
 let sent=0,replied=0;const input={value:'新消息',dataset:{},addEventListener(){}},reply={},status={},context={view:'chat',socialSwitchSaving:false,$:id=>({message:input,reply,status}[id]),bePrivateChatBusy:()=>false,beHasUnansweredBubble:()=>false,bePrivateChatStatus:()=>'',beChatTheme:()=> 'monochrome',beMonoTime:()=>'',sendUserBubble:()=>++sent,sendMessage:()=>++replied};
 vm.runInNewContext(code+';updateChatControls();beChatComposerSubmit();',context);
 assert.equal(reply.disabled,false);assert.equal(sent,1);assert.equal(replied,0);
 input.value='';vm.runInNewContext('updateChatControls();beChatComposerSubmit()',context);assert.equal(reply.disabled,true);assert.equal(replied,1);
});
test('latest reroll uses real creative action after successful replacement only',async()=>{
 const {readFileSync}=await import('node:fs');
 const html=readPhoneSource();
 const code=html.slice(html.indexOf('async function rerollChatReply'),html.indexOf('function favoriteParts'));
 assert.match(code,/latestEligible=beCreativeRerollEligible\(history,index\)/);
 assert.match(code,/beChatFunctionPrompt\(c,m\)/);
 assert.match(code,/bePhoneActionIntent\(candidate\)\?\.app==='creative'/);
 assert.ok(code.indexOf('await saveChatMessageEdit')<code.indexOf('creativeJob={'));
 assert.match(code,/if\(edited\)\{if\(creativeJob\)void beCreativeFromChat/);
 assert.match(code,/entry.coupleAction\|\|entry.creativeWorkId/);
});
test('creative requests run separately and release task status on failure',async()=>{
 const {readFileSync}=await import('node:fs');
 const html=readPhoneSource();
 const code=html.slice(html.indexOf('async function beCreativeFromChat'),html.indexOf('async function beCreativeFeedback'));
 assert.match(code,/background:true,beforeStart:/);
 assert.match(code,/作品未完成/);
 assert.match(code,/finally\{beCreativeAutoJobs.delete\(key\);beCreativeBusy=false/);
 const send=html.slice(html.indexOf('async function sendUserBubble'),html.indexOf('window.__beInitiative='));
 assert.match(send,/navigationOnly:true/);
});

test('structured music compiles into a safe preview and real WAV and MIDI bytes',async()=>{const api=await import('./phone-creative.mjs');const work=api.parseCreativeWork(JSON.stringify({title:'夜曲',music:{tempo:100,tracks:[{name:'琴',instrument:'piano',notes:[{pitch:60,start:0,duration:1,velocity:.7},{pitch:64,start:1,duration:1,velocity:.7}]}],lyrics:'原创歌词'}}));assert.equal(work.media.kind,'music');assert.match(work.html,/100 BPM/);const wav=api.creativeExport(work,'wav'),mid=api.creativeExport(work,'mid');assert.equal(wav.name,'夜曲.wav');assert.equal(Buffer.from(wav.data.slice(0,4)).toString(),'RIFF');assert.equal(Buffer.from(wav.data.slice(8,12)).toString(),'WAVE');assert.ok(wav.data.slice(44).some(x=>x!==0));assert.equal(Buffer.from(mid.data.slice(0,4)).toString(),'MThd');assert.equal(api.creativeExport(work,'txt').data,'原创歌词');assert.throws(()=>api.normalizeMusic({tempo:1,tracks:[]}));assert.throws(()=>api.normalizeMusic({tempo:100,tracks:[{instrument:'piano',notes:[{pitch:60,start:64,duration:1,velocity:.7}]}]}))});
test('document preview escapes markup and exports original contents without executing it',async()=>{const api=await import('./phone-creative.mjs');const body='# 原创文稿\n<script>alert(1)</script>';const work=api.parseCreativeWork(JSON.stringify({title:'手稿',document:{format:'md',body}}));assert.equal(work.media.kind,'document');assert.ok(work.html.includes('&lt;script&gt;'));assert.ok(!work.html.includes('<script>'));assert.equal(api.creativeExport(work,'md').data,body);assert.throws(()=>api.parseCreativeWork(JSON.stringify({title:'x',document:{format:'exe',body:'x'}})));assert.throws(()=>api.parseCreativeWork(JSON.stringify({title:'x',document:{format:'txt',body:'x'},html:'<p>x</p>'})))});
test('creative tools are optional and available in ordinary chat and private drafts',async()=>{const api=await import('./phone-creative.mjs');const {readFileSync}=await import('node:fs');const html=readPhoneSource();assert.match(api.creativeMessages({},'写歌')[0].content,/music:\{/);assert.match(api.creativeMessages({},'写小说')[0].content,/document:\{/);assert.match(html,/真实 WAV\/MIDI/);assert.match(html,/current.media\?\{media:current.media\}/);assert.match(html,/source.media\?\{media:source.media\}/);});

test('creative intent fallback distinguishes offers from refusals and future plans; existing IDs are validated',async()=>{
 const {readFileSync}=await import('node:fs'),vm=await import('node:vm'),html=readPhoneSource(),ctx=vm.createContext({});
 vm.runInContext(html.slice(html.indexOf('function beStripSimulatedAttachment'),html.indexOf('function chatMessageParts'))+'\n'+html.slice(html.indexOf('function beCreativeFacts('),html.indexOf('function beCreativeMemory('))+'\n'+html.slice(html.indexOf('function beCreativeShareHint('),html.indexOf('async function bePlanCreativeShare(')),ctx);
 assert.equal(ctx.beCreativeShareHint('我把刚做的demo发给你'),true);
 assert.equal(ctx.beCreativeShareHint('给你听听我写的歌'),true);
 assert.equal(ctx.beCreativeShareHint('明天再发你demo'),false);
 assert.equal(ctx.beCreativeShareHint('我不想发我的手稿'),false);
 assert.equal(ctx.beCreativeShareHint('今天听了很多音乐'),false);
 assert.equal(ctx.beParseCreativePlan('{"action":"share","id":"real"}',[{id:'real'}],true).id,'real');
 assert.equal(ctx.beParseCreativePlan('{"action":"share","id":"fake"}',[{id:'real'}],true),null);
 assert.equal(ctx.beParseCreativePlan('{"action":"create","intent":"原创钢琴demo"}',[],false),null);
 assert.match(html,/beShareExistingCreative\(c,m,intent,sourceId\)/);
 assert.match(html,/creativeSourceId:sourceId/);
});

test('latest conversational reply can reroll after attached work cards, but later dialogue blocks side effects',async()=>{
 const {readFileSync}=await import('node:fs'),vm=await import('node:vm');const html=readPhoneSource(),ctx=vm.createContext({});
 vm.runInContext(html.slice(html.indexOf('function beCreativeRerollEligible'),html.indexOf('async function rerollChatReply')),ctx);
 const reply={role:'assistant',content:'发你我的demo'},attachment={role:'assistant',creativeWorkId:'w'},user={role:'user',content:'谢谢'};
 assert.equal(ctx.beCreativeRerollEligible([reply],0),true);assert.equal(ctx.beCreativeRerollEligible([reply,attachment],0),true);assert.equal(ctx.beCreativeRerollEligible([reply,attachment,user],0),false);assert.equal(ctx.beCreativeRerollEligible([reply,{role:'assistant',content:'后续聊天'}],0),false);
 const reroll=html.slice(html.indexOf('async function rerollChatReply'),html.indexOf('function favoriteParts'));assert.match(reroll,/envelope\?\?\{reply:raw\}/);assert.match(reroll,/latestEligible&&!alreadyShared/);assert.match(reroll,/作品意图判断未完成/);assert.match(html,/envelope\|\|beCreativeShareHint\(raw\)/);
});

test('simulated attachment placeholders are stripped without removing normal filenames or real tool markers',async()=>{
 const {readFileSync}=await import('node:fs'),vm=await import('node:vm');const html=readPhoneSource(),ctx=vm.createContext({});
 vm.runInContext(html.slice(html.indexOf('function beStripSimulatedAttachment'),html.indexOf('function chatMessageParts')),ctx);
 for(const input of ['【音频文件：未命名Demo_03.wav】','[文件: song.mp3]','【文档：手稿.pdf】','[图片]','📎 demo.wav','附件：demo.wav']){assert.equal(ctx.beSafeAttachmentReply(input),'',input);assert.equal(ctx.beStripSimulatedAttachment(input).removed,true,input)}
 assert.equal(ctx.beSafeAttachmentReply('来了来了\n【音频文件：未命名Demo_03.wav】\n一定要戴耳机听！'),'来了来了\n一定要戴耳机听！');
 for(const input of ['我把文件命名为demo.wav','这个文件：demo.wav 是我的小样','[[MEAL_SHARE:{"share":true}]]','[VOICE_CALL]'])assert.equal(ctx.beSafeAttachmentReply(input),input);
 assert.match(html,/!entry.creativeWorkId\?beSafeAttachmentReply\(entry.content\)/);
 assert.match(html,/reply=beSafeAttachmentReply\(coupleResult.content/);
 assert.match(html,/content=beSafeAttachmentReply\(parsedContent\)/);
});

test('saved music facts distinguish written lyrics from vocal recording and remain available after sharing',async()=>{
 const {readFileSync}=await import('node:fs'),vm=await import('node:vm');const html=readPhoneSource();
 const song={id:'song',cid:'c',title:'Demo',media:{kind:'music',music:{tempo:120,lyrics:'窗外的雨',tracks:[{name:'钢琴',instrument:'piano',notes:[{start:0,duration:2}]}]}}},other={...song,id:'other',cid:'other'};
 const mask={id:'m',creativeWorks:[song,other]},ctx=vm.createContext({db:{masks:[mask]},beCreativeChatGate:w=>({open:!w.unlock})});
 vm.runInContext(html.slice(html.indexOf('function beCreativeFacts('),html.indexOf('function beCreativeMemory(')),ctx);
 assert.equal(ctx.beCreativeFacts(song).hasLyrics,true);assert.match(ctx.beCreativeFacts(song).lyricsStatus,/不含真人演唱/);assert.equal(ctx.beCreativeFacts(song).durationSeconds,1);
 assert.equal(ctx.beCreativeFacts({...song,media:{kind:'music',music:{...song.media.music,lyrics:''}}}).hasLyrics,false);
 assert.match(ctx.beCreativeAttachmentEvidence({creativeWorkId:'song',cid:'c',mid:'m'}),/窗外的雨/);
 assert.doesNotMatch(ctx.beCreativeAttachmentEvidence({creativeWorkId:'other',cid:'c',mid:'m'}),/窗外的雨/);
 assert.match(ctx.beCreativeFactsPrompt({id:'c'},mask,[{creativeWorkId:'song'}]),/不得说没有填词/);
 assert.equal(ctx.beCreativeFactsPrompt({id:'c'},mask,[]),'');
 song.unlock={type:'time'};assert.doesNotMatch(ctx.beCreativeAttachmentEvidence({creativeWorkId:'song',cid:'c',mid:'m'}),/窗外的雨/);
 assert.equal(ctx.beCreativeFactsPrompt({id:'c'},mask,[{creativeWorkId:'song'}]),'');
 assert.match(html,/实际作品内容：/);assert.match(html,/workFacts=role&&owner\?beCreativeFactsPrompt/);
});

test('committed creative requests keep the author decision and distinguish decline from invalid output',async()=>{const {creativeMessages,generateCreativeWork}=await import('./phone-creative.mjs');assert.match(creativeMessages({},'制作游戏',{committed:true})[0].content,/已确认的创作操作/);let count=0,outcome;const work=await generateCreativeWork({messages:[],committed:true,onOutcome:v=>outcome=v,run:async payload=>{if(++count===1)return {raw:'{"title":"test"}'};assert.ok(payload.some(x=>x.role==='assistant'&&x.content==='{"title":"test"}'));return {raw:'{"title":"test","html":"<p>ok</p>"}'}}});assert.equal(work.title,'test');assert.equal(outcome,'completed');assert.equal(await generateCreativeWork({messages:[],onOutcome:v=>outcome=v,run:async()=>({raw:'{"action":"decline"}'})}),null);assert.equal(outcome,'declined')});


test('creative generation recovers from transport errors and retains truncated concept',async()=>{const {generateCreativeWork}=await import('./phone-creative.mjs');let calls=0,outcome;const work=await generateCreativeWork({messages:[],committed:true,onOutcome:v=>outcome=v,run:async()=>{if(++calls===1)throw Error('network timeout');return {raw:'{"title":"Recovered","html":"<p>ok</p>"}'}}});assert.equal(work.title,'Recovered');assert.equal(calls,2);assert.equal(outcome,'completed');calls=0;await generateCreativeWork({messages:[],committed:true,run:async payload=>{if(++calls===1)return {raw:'{"title":"档案","archive":',finishReason:'length'};assert.ok(payload.some(x=>x.content.includes('档案')));return {raw:'{"title":"档案","html":"<p>ok</p>"}'}}});assert.equal(calls,2);});


test('explicit creative choice and in-chat performance use a new audio draft; another request cannot replay the last file',async()=>{
 const vm=await import('node:vm'),html=readPhoneSource();
 const c={id:'c'},m={id:'m',creativeWorks:[{id:'demo',cid:'c'}]},context=vm.createContext({
  db:{masks:[m]},beCreativeBusy:false,beRoleCreativeEnabled:()=>true,beStripSimulatedAttachment:()=>({removed:false}),beHereCreativeDrafts:()=>[],
  beCreativeFacts:()=>null,beCreativeChatGate:()=>({open:true}),request:()=>{throw Error('no decision call expected')}
 });
 vm.runInContext(html.slice(html.indexOf('function beCreativeShareHint('),html.indexOf('async function beShareExistingCreative('))+'\n'+html.slice(html.indexOf('function bePhoneActionIntent('),html.indexOf('function bePhoneActionDetail(')),context);
 const history=[{role:'assistant',creativeWorkId:'demo'},{role:'assistant',content:'没写完的半成品我也给你唱'}];
 const reply='让我决定啊\n行\n那你等我一下\n我拿一下吉他\n咳咳\n一段表演文字';
 const performance=await context.bePlanCreativeShare(null,c,m,{},0,{},history,'你决定就好',{reply});
 assert.equal(performance.action,'create');
 assert.equal(performance.format,'music');
 assert.equal(performance.reply,'让我决定啊\n行\n那你等我一下\n我拿一下吉他');
 assert.equal(context.beCreativePerformance('改天给你唱一段',history,'好'),null);
 assert.equal(context.beCreativePerformance('我拿一下吉他',[],'今天天气不错'),null);
 const direct=context.bePhoneActionIntent({phoneAction:{app:'creative',action:'create',intent:'自己写段新曲',format:'music'}});
 assert.equal((await context.bePlanCreativeShare(null,c,m,{},0,{},history,'好',{reply:'我来录一段'},direct)).format,'music');
 const share=context.bePhoneActionIntent({phoneAction:{app:'creative',action:'share',workId:'demo'}});
 assert.equal(await context.bePlanCreativeShare(null,c,m,{},0,{},history,'还有别的吗',{reply:'找找看'},share),null);
 assert.equal((await context.bePlanCreativeShare(null,c,m,{},0,{},history,'把刚才的再发一次',{reply:'行'},share)).id,'demo');
});

test('role reset removes that author’s works and drafts across masks and keeps the creative preference',async()=>{
 const vm=await import('node:vm'),html=readPhoneSource();
 const reset=vm.runInNewContext(html.slice(html.indexOf('function resetRoleData('),html.indexOf('function beRoleTaskOwner('))+'resetRoleData',{purgeExperimentData:()=>[]});
 const mask={creativeWorks:[{id:'w',cid:'c',favorite:true,progress:{}},{id:'x',cid:'other'}],creativeDrafts:[{id:'d',cid:'c'}]};
 const second={creativeWorks:[{id:'y',cid:'c'}],creativeDrafts:[{id:'z',cid:'other'}]};
 const data={cards:[{id:'c',creativeEnabled:true}],masks:[mask,second]};
 reset(data,'c');
 assert.deepEqual(mask.creativeWorks.map(work=>work.id),['x']);
 assert.equal(mask.creativeDrafts.length,0);
 assert.equal(second.creativeWorks.length,0);
 assert.equal(second.creativeDrafts[0].id,'z');
 assert.equal(data.cards[0].creativeEnabled,true);
});

test('a promised audio draft rejects an HTML substitute and saves only playable music',async()=>{
 const {generateCreativeWork,creativeMessages}=await import('./phone-creative.mjs');
 const messages=creativeMessages({},'写一段小样',{committed:true,requiredMedia:'music'});
 assert.match(messages[0].content,/必须提供可播放的原创音乐小样/);
 let runs=0;
 const work=await generateCreativeWork({messages,requiredMedia:'music',run:async payload=>{
  if(++runs===1)return {raw:'{"title":"网页","html":"<p>文字</p>"}'};
  assert.match(payload.at(-1).content,/可播放的 music/);
  return {raw:JSON.stringify({title:'试听',music:{tempo:100,tracks:[{name:'琴',instrument:'piano',notes:[{pitch:60,start:0,duration:1,velocity:.7}]}]}})};
 }});
 assert.equal(work.media.kind,'music');
 assert.equal(runs,2);
});
