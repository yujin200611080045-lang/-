import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readPhoneSource();
const take=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
test('retired N1 and legacy prompt paths are removed',()=>{
 assert.doesNotMatch(html,/naturalPromptV1|chatInnerVoicePrompt|originalBubblePrompt|roleLanguageMode|const requiredVoice=|【发送前核对】/);
 const formal=Function('relationData',take('function formalChatConfig(','function recentChatVoices(')+'\nreturn formalChatConfig;')(()=>({enabled:false}));
 assert.equal(formal({replyLanguageMode:'legacy',promptLayout:'layered-v1'}).c.formalLanguageMode,'natural');
 assert.equal(formal({promptLayout:'single-v1'}).c.formalPromptLayout,'single-v1');
 assert.match(html,/const splitBubbles=/);
 const voice=Function(take('function chatVoiceInstructions(','function parsePlainChatVoice(')+'\nreturn chatVoiceInstructions;')();
 assert.match(voice(),/innerVoice 必须是非空字符串，不限制字数/);
 assert.match(voice(),/用你平时说话的语气和措辞/);
 for(let i=1;i<=16;i++)assert.ok(voice().includes('I'+String(i).padStart(2,'0')+' '));
 assert.match(voice(),/不强制反差或解释/);
 assert.match(voice(),/单纯念头属于心声，已发送的话属于 reply/);
 assert.match(voice(),/想要、幻想、冲动、考虑、决定与实际行动彼此不同/);
 assert.match(voice(),/新消息可能改变感受，也可能不改变/);
 assert.match(voice(),/以下对照只用于 innerVoice/);
 assert.match(voice(),/无明确内言语时允许使用省略号/);
 assert.match(voice(),/unspokenWords 仅在确实有想说却没说的话时填写/);
 assert.match(voice(),/innerVoiceZh、unspokenWordsZh/);
});
test('chat offers every available capability independent of user words, loads details only on voluntary intent',async()=>{
 let space={status:'active'},linked={status:'active'},pendingQA=[{id:'q'}],calls=[],response=JSON.stringify({marker:'[[COUPLE_ACTION:{"type":"pet-feed","id":"pet1"}]]'}),fail=false,stale=false;
 const db={roleProfiles:{key:{}},anonymousQA:{m:[]}};
 const api=Function('coupleState','coupleOpeningAllowed','window','beOffstagePairs','beRoleProfileQuestions','beRoleProfilePrompt','beAnonymousPrompt','couplePrompt','beLinkedRolePrompt','beCall','db','pair','beCognitiveScope','request','beCommissionDelivery','beRoleCreativeEnabled','beCreativeBusy',take('function beChatFunctionPrompt(','function couplePrompt(')+'\nreturn {beChatFunctionPrompt,beChatResolvePhoneAction,bePhoneActionOutput};')(()=>space,()=>true,{__beLinkedAccounts:{linkedState:()=>linked}},()=>[{cid:'r',mid:'m'}],()=>pendingQA,()=> 'FULL_PROFILE',()=> 'FULL_ANON',()=> 'FULL_SPACE',()=> 'FULL_LINKED',null,db,()=> 'key',()=>({branchId:'key'}),async(p,msg,kind,n,t,o)=>{calls.push({msg,kind,o});o.metrics.apiCalls=1;if(fail)throw Error('network');if(stale)space={...space};return response},()=>'',()=>false,false);
 const c={id:'r',prompt:'原始人设'},m={id:'m'},cog={scope:{branchId:'key'},replyCoverage:{roleSource:{identityMaterial:'原始人设'}}},base={reply:'醒了',innerVoice:'想去喂猫'},metrics={apiCalls:1};
 const menu=api.beChatFunctionPrompt(c,m,'起床了吗',[]);
 for(const token of ['phoneAction','宠物','profile','anonymous','linked','VOICE_CALL'])assert.ok(menu.includes(token));
 assert.doesNotMatch(menu,/FULL_/);
 assert.equal(menu,api.beChatFunctionPrompt(c,m,'发个朋友圈',[]));
 assert.equal(await api.beChatResolvePhoneAction({},c,m,cog,1,metrics,[],'起床了吗',base),base);
 assert.equal(calls.length,0);assert.equal(metrics.apiCalls,1);
 const intent=app=>({...base,phoneAction:{app,intent:'自己确实想做这件事'}});
 let r=await api.beChatResolvePhoneAction({},c,m,cog,1,metrics,[],'起床了吗',intent('space'));
 assert.match(r.reply,/^醒了\n\[\[COUPLE_ACTION:/);assert.equal(metrics.apiCalls,2);
 assert.match(calls.at(-1).msg[0].content,/FULL_SPACE/);assert.doesNotMatch(calls.at(-1).msg[0].content,/FULL_PROFILE/);
 response='{"profileUpdate":{"answer":{"id":"q","answer":"你好"}},"reply":"错误覆盖"}';
 r=await api.beChatResolvePhoneAction({},c,m,cog,1,{},[],'嗯',intent('profile'));assert.equal(r.reply,'醒了');assert.equal(r.profileUpdate.answer.id,'q');
 response='{"anonymousQuestion":"今天看到什么书？"}';
 r=await api.beChatResolvePhoneAction({},c,m,cog,1,{},[],'嗯',intent('anonymous'));assert.equal(r.reply,'醒了');assert.ok(r.anonymousQuestion);
 response='{"marker":"[[LINK_OPEN]]"}';
 r=await api.beChatResolvePhoneAction({},c,m,cog,1,{},[],'嗯',intent('linked'));assert.match(r.reply,/\[\[LINK_OPEN\]\]$/);
 const x=intent('space');
 assert.equal(await api.beChatResolvePhoneAction({},c,m,cog,1,{},[],'嗯',x),x);
 response=JSON.stringify({marker:'[[COUPLE_ACTION:{"type":"pet-feed","id":"pet1"}]]'});
 stale=true;assert.equal(await api.beChatResolvePhoneAction({},c,m,cog,1,{},[],'嗯',x),x);
 stale=false;fail=true;assert.equal(await api.beChatResolvePhoneAction({},c,m,cog,1,{},[],'嗯',x),x);
 fail=false;const n=calls.length;
 await api.beChatResolvePhoneAction({},c,m,cog,1,{},[],'嗯',{...x,reply:'好\n[[MEAL_SHARE:{}]]'});assert.equal(calls.length,n);
 space=null;assert.equal(await api.beChatResolvePhoneAction({},c,m,cog,1,{},[],'嗯',x),x);assert.equal(calls.length,n);
 assert.match(api.beChatFunctionPrompt(c,m),/COUPLE_INVITE/);
});
test('all apps use raw role identity instead of retired network prompt',()=>{
 assert.doesNotMatch(html,/function (?:personaContext|layeredContext|diaFormat)\(|const memorySummaryPrompt=/);
 const persona=Function('resolveChatPlaceholders','chatMaskProfile',take('function chatPersonaContext(','function publicChatIdentity(')+'\nreturn chatPersonaContext;')(x=>x,()=>'');
 assert.equal(persona({prompt:'原始人设',personaMode:'network',network:{graph:'old'}},{}),'原始人设');
});

test('accepting either space invitation grants virtual linking in the same transition',()=>{
 const transition=Function(take('function coupleTransition(','const coupleLabels=')+'\nreturn coupleTransition;')();
 const time='2026-12-17T01:00:00Z';
 for(const actor of ['user','assistant']){
  const pending=transition(null,actor,'invite','invite-1',time,'2026-12-17',true);
  assert.equal(pending.linkedPhone,undefined);
  const active=transition(pending,actor==='user'?'assistant':'user','accept','accept-1',time,'2026-12-17',true);
  assert.equal(active.linkedPhone.status,'active');assert.equal(active.linkedPhone.id,'space:invite-1');assert.equal(active.linkedPhone.roleOpen,false);
 }
 assert.doesNotMatch(html,/function beLinkedUserAction\(|申请双向关联|等待角色确认/);
});

test('inner voice accepts natural short and repeated thoughts, rejects missing voice without cognitive fallback',async()=>{
 const {bePickChatVoice,beEnsureChatVoice}=Function(take('function bePickChatVoice(','function chatVoiceInstructions(')+'\nreturn {bePickChatVoice,beEnsureChatVoice};')();
 for(const value of ['嗯。','……','好吧','很长的心声'.repeat(1000)])assert.equal(bePickChatVoice([value]),value);
 assert.equal(bePickChatVoice(['  ']),'');
 const args=[null,null,null,0,{innerVoice:'好吧'},{delta:{inner_voice:'心理分析'}},[{role:'assistant',innerVoice:'好吧'}],'','好吧'];
 assert.equal(await beEnsureChatVoice(...args),'好吧');
 args[4]={innerVoice:' '};await assert.rejects(beEnsureChatVoice(...args),/缺少心声/);
 const core=readFileSync(new URL('./cognitive-core.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(core,/动作和心理描写留给心声|动作、感官和未表达的感受留在心声|心声仍独立完整输出/);
});

test('an invitation and affection cannot open the couple space without a confirmed relationship',()=>{
 const source=take('function coupleRelationship(','const coupleLabels=');
 let state={relationship:[{label:'好感与期待',value:40}]};
 const {allowed,transition}=Function('window','db','beCognitiveScope','relationPerson',source+'\nreturn {allowed:coupleOpeningAllowed,transition:coupleTransition};')(
  {__beCognitive:{CognitiveCore:{view:()=>({state})}}},{},()=>({}),()=>null);
 const m={id:'m'},c={initialRelationships:{m:'刚认识'}},time='2026-12-30T07:50:00Z';
 const pending=transition(null,'user','invite','invite-1',time,'2026-12-30',allowed(c,m));
 assert.equal(pending.status,'pending');
 assert.equal(transition(pending,'assistant','accept','accept-1',time,'2026-12-30',allowed(c,m)),null);
 assert.equal(transition(pending,'assistant','decline','decline-1',time,'2026-12-30',false).status,'declined');
 c.initialRelationships.m='还不是恋人';
 assert.equal(allowed(c,m),false);
 c.initialRelationships.m='我们是恋人';
 assert.equal(allowed(c,m),true);
 state={relationshipSnapshot:{confirmed:{stage:'已分开'}}};
 assert.equal(allowed(c,m),false);
 state={relationshipSnapshot:{confirmed:{stage:'伴侣'}}};
 assert.equal(transition(pending,'assistant','accept','accept-1',time,'2026-12-30',allowed(c,m)).status,'active');
});

test('role moments post once with scoped NPC conversations and respect automatic settings',async()=>{
 const role={id:'r',name:'小陈',prompt:'喜欢读书'},mask={id:'m',name:'读者'},db={cards:[role],masks:[mask]};
 let requests=0,writes=0;
 const data={text:'今天借到一本画册。',comments:[
  {authorId:'a',text:'还是那本绝版的？',replyTo:null},
  {authorId:'unknown',text:'冒充好友',replyTo:1},
  {authorId:'b',text:'我记得上次那间店有一本。',replyTo:1},
  {authorId:'self',text:'正是那本。',replyTo:3},
  {authorId:'b',text:'无效的回复目标',replyTo:2}
 ]};
 const make=Function('db','window','request','save',take('function beRoleProfileData(','function beRoleTarget(')+[
  "const pair=(c,m)=>JSON.stringify([c.id,m.id]);",
  "const uid=()=>String(++counter);let counter=0;",
  "const view='',socialTab='',beRoleScope=null;",
  "const beChatMutation=run=>run(),experimentBusy=()=>'',bePrivateChatBusy=()=>false;",
  "const beCognitivePreset=()=>({url:'https://example.com',model:'test'}),beCognitiveScope=()=>({}),beCognitiveExperiment=()=>1;",
  "const historyFor=()=>[],beRoleClock=()=>null,timeContext=()=>'',chatPersonaContext=c=>c.prompt,languageOriginal=()=>'';",
  "const beRoleFoundationWorldBook=()=>[];",
  "return {beRoleMomentGenerate,beRoleMomentReady,beRoleProfileUpdate,beRoleProfileMoments};"
 ].join('\n'));
 const core={view:()=>({state:{}}),phoneSocialGraph:()=>({
  people:[{id:'a',name:'阿余'},{id:'b',name:'小周'},{id:'peer',name:'读者'},{id:'ended',name:'旧联系人'}],
  edges:['a','b','peer','ended'].map(to=>({from:'self',to,label:'朋友',status:to==='ended'?'ended':'active'}))
 })};
 const window={__beCognitive:{CognitiveCore:core},__beDesktop:{orderedWorldBookEntries:()=>[],worldBookContext:()=>({})}};
 const api=make(db,window,async(_preset,messages)=>{
  requests++;assert.match(messages[1].content,/阿余/);assert.doesNotMatch(messages[1].content,/旧联系人|读者/);
  return JSON.stringify(requests===2?{text:null,comments:[]}:data);
 },async()=>{writes++});
 const key=JSON.stringify(['r','m']);
 assert.equal(api.beRoleProfileUpdate(role,mask,{moment:'忽略这条'},new Date().toISOString()),null);
 assert.equal(api.beRoleMomentReady(role,mask),false);
 await api.beRoleMomentGenerate(role,mask,{topic:'画册'});
 const post=api.beRoleProfileMoments(role,mask)[0];
 assert.equal(post.text,data.text);
 assert.deepEqual(post.comments.map(c=>[c.name,c.replyToName]),[['阿余',undefined],['小周','阿余'],['小陈','小周']]);
 assert.equal(requests,1);
 db.roleProfiles[key]={...db.roleProfiles[key],momentsAuto:true};
 assert.equal(api.beRoleMomentReady(role,mask),false);
 await api.beRoleMomentGenerate(role,mask,{automatic:true});
 assert.equal(requests,1);
 db.roleProfiles[key]={momentsAuto:true,moments:[]};
 assert.equal(api.beRoleMomentReady(role,mask),true);
 await api.beRoleMomentGenerate(role,mask,{automatic:true});
 assert.equal(api.beRoleProfileMoments(role,mask).length,0);
 assert.equal(api.beRoleMomentReady(role,mask),false);
 assert.equal(writes,2);
 db.roleProfiles[key]={momentsAuto:true,moments:[]};
 await api.beRoleMomentGenerate(role,mask,{automatic:true});
 assert.equal(api.beRoleProfileMoments(role,mask)[0].comments.length,3);
 assert.equal(api.beRoleMomentReady(role,mask),false);
 assert.equal(requests,3);
});

test('monochrome Couple Space cards retain invitation actions and disclosure',()=>{
 const render=Function('coupleState','coupleLabels','esc','chatMessageAttributes',take('function coupleCardMarkup(','async function coupleUserAction(')+'return coupleCardMarkup;');
 let state={inviteId:'i',status:'pending',inviter:'assistant'};
 const markup=render(()=>state,{pending:'等待回应',active:'已开通'},String,()=> ' data-chat-message="3:0"');
 const invitation={coupleAction:{inviteId:'i',action:'invite'}};
 const options={c:{id:'c'},m:{id:'m'},mono:true,cardOnly:true};
 assert.match(markup(invitation,3,options),/beMonoCoupleCard.*data-chat-message.*账号将互通.*coupleUserAction\('accept'\).*coupleUserAction\('decline'\)/);
 state={...state,inviter:'user'};
 assert.match(markup(invitation,3,options),/coupleUserAction\('cancel'\)/);
 state={...state,status:'active'};
 assert.match(markup(invitation,3,options),/已开通.*couplePageOpenCurrent/);
 assert.match(markup({coupleAction:{inviteId:'i',action:'accept'}},3,options),/邀请已接受/);
 assert.doesNotMatch(markup({coupleAction:{inviteId:'old',action:'invite'}},3,options),/onclick="couple/);
 assert.match(markup(invitation,3,{...options,mono:false}),/beCoupleInvite.*COUPLE SPACE/);
});
