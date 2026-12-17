import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
const take=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
test('retired N1 and legacy prompt paths are removed',()=>{
 assert.doesNotMatch(html,/naturalPromptV1|chatInnerVoicePrompt|originalBubblePrompt|roleLanguageMode|const requiredVoice=|【发送前核对】/);
 const formal=Function('relationData',take('function formalChatConfig(','function recentChatVoices(')+'\nreturn formalChatConfig;')(()=>({enabled:false}));
 assert.equal(formal({replyLanguageMode:'legacy',promptLayout:'layered-v1'}).c.formalLanguageMode,'natural');
 assert.equal(formal({promptLayout:'single-v1'}).c.formalPromptLayout,'single-v1');
 assert.match(html,/const splitBubbles=/);
 const voice=Function(take('function chatVoiceInstructions(','function parsePlainChatVoice(')+'\nreturn chatVoiceInstructions;')();
 assert.match(voice(),/innerVoice 必须是非空/);
});
test('chat capability schemas are contextual, but normal chats retain voluntary action entry points',()=>{
 let state=null,waiting=false,linked=null,calls=[];
 const fn=Function('coupleState','window','beRoleProfileQuestions','couplePrompt','beRoleProfilePrompt','beAnonymousPrompt','beCall',take('function beChatFunctionPrompt(','function couplePrompt(')+'\nreturn beChatFunctionPrompt;')(()=>state,{__beLinkedAccounts:{linkedState:()=>linked}},()=>waiting?[{}]:[],()=>{calls.push('space');return 'FULL_SPACE'},()=>{calls.push('profile');return 'FULL_PROFILE'},()=>{calls.push('anon');return 'FULL_ANON'},null);
 const quiet=fn({}, {}, '起床了吗', []);
 for(const token of ['COUPLE_INVITE','profileUpdate','anonymousQuestion','VOICE_CALL'])assert.ok(quiet.includes(token));
 assert.deepEqual(calls,[]);
 state={status:'active'};assert.match(fn({}, {}, '嗯', []),/MEAL_SHARE/);assert.deepEqual(calls,[]);
 assert.match(fn({}, {}, '分享晚餐照片', []),/FULL_SPACE/);
 assert.match(fn({}, {}, '发个朋友圈', []),/FULL_PROFILE/);
 state={status:'pending'};assert.match(fn({}, {}, '嗯', []),/FULL_SPACE/);
 state={status:'active'};waiting=true;assert.match(fn({}, {}, '嗯', []),/FULL_PROFILE/);
 linked={status:'pending'};assert.match(fn({}, {}, '嗯', []),/FULL_SPACE/);
});

test('all apps use raw role identity instead of retired network prompt',()=>{
 assert.doesNotMatch(html,/function (?:personaContext|layeredContext|diaFormat)\(|const memorySummaryPrompt=/);
 const persona=Function('resolveChatPlaceholders','chatMaskProfile',take('function chatPersonaContext(','function publicChatIdentity(')+'\nreturn chatPersonaContext;')(x=>x,()=>'');
 assert.equal(persona({prompt:'原始人设',personaMode:'network',network:{graph:'old'}},{}),'原始人设');
});
