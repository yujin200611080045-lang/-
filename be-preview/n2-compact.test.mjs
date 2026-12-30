import assert from 'node:assert/strict';
import {splitCognitiveReply} from './cognitive-core.mjs';
import {CognitiveCore as C} from './cognitive-core.mjs';
import fs from 'node:fs';
const s=fs.readFileSync('phone-core-legacy.js','utf8'),cut=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
let [plan,render,voice]=Function("window",cut('const onlinePresetEntries=','async function beToggleStrongPersonaFidelity')+cut('function beLiveVoiceRules','function parsePlainChatVoice')+';return [beOnlinePresetPlan,renderOnlinePreset,beLiveVoiceRules]')({__beCognitive:{CognitiveCore:C}});
let c={id:'c',name:'陈允生'},m={id:'m',name:'觎烬'},scope={roleId:'c',maskId:'m',branchId:'b'},hub=C.enableForChat(null,scope),q='对哈哈哈哈哈',when='2026-12-30T08:00:00Z';
for(let ids of [[],['insecure-self'],['insecure-self','concealed-intensity','emotional-gravity'],['insecure-self','concealed-intensity','emotional-gravity','husband-like','gentle-daddy','strong-persona']]){
m.onlinePresetSwitches={c:Object.fromEntries(ids.map(x=>[x,true]))};m.chatStrongPersonaFidelity={c:ids.length===6};
let t={formalN2:true,current:q},p=plan(c,m,t),r=render(c,m,t,p),coverage={baseVariant:'N2-cn-v1',layout:'single-v1',sharingEnabled:true,relationshipScopeIncluded:C.hasRelationshipScope(r),traitPriority:p.rows.filter(e=>e.group==='人设强化').map(e=>e.name).join('、')};
let messages=[{role:'system',content:''},{role:'assistant',content:'我也喜欢那本书'},{role:'user',content:q}];
let prepared=C.prepare(hub,scope,q,when,undefined,{liveReply:true,rolePersona:'',peerName:'觎烬'}),o=C.replyPrompt(prepared,coverage,messages),tail=C.finalizeReplyLayout(messages,coverage)[0].content;

assert.ok(s.includes('beLiveVoiceRules()+beVoiceEndingCue'));
assert.match(voice(),/innerVoice 必须是非空字符串/);
assert.match(voice(),/zhTranslations/);
assert.doesNotMatch(voice(),/I16 /);
assert.ok(r.length+voice().length+tail.length+o.instruction.length<(ids.length?11500:7500));
assert.ok(!o.stateBlock.includes('contextBudget'));
assert.ok(prepared.context.contextBudget);
for(const key of ['event_update','relationship_confirmation','emotion_delta','life_update','social_edges','action_intentions','explicit_signals','experience_candidates'])assert.ok(o.protocolBlock.includes(key));
}
const identity=C.roleIdentityMaterial({name:'甲',persona:'人设原文',examples:'专属例句',worldBefore:'前置世界书',worldAfter:'后置世界书',purpose:'online-chat'});
for(const str of ['人设原文','专属例句','前置世界书','后置世界书'])assert.ok(identity.includes(str));
const maskQuote='我们做恋人吧',roleQuote='好，我们做恋人吧';
const first=JSON.stringify({appraisal:'我愿意',innerVoice:'有点开心',unspokenWords:'',reply:roleQuote,zhTranslations:[],innerVoiceZh:'',unspokenWordsZh:''});
const parse=body=>splitCognitiveReply(first+'\n<be_cognitive_v1>'+JSON.stringify(body)+'</be_cognitive_v1>');
assert.equal(parse({event_update:{importance:0}}).parse,'ok');
const data=parse({event_update:{importance:75},emotion_delta:[{label:'开心',delta:8,reason:'我很开心'}],life_update:{plans:[{action:'create',text:'去看画展'}]},relationship_confirmation:{stage:'恋人',maskQuote,roleQuote}});
assert.equal(data.parse,'ok');
const input={id:'e1',source:'chat',time:when,chatIndex:1,messageIds:['u1','a1'],replyId:'a1',observed:[{actor:'mask',text:maskQuote},{actor:'role',text:roleQuote}]};
const next=C.commit(hub,scope,input,data.delta),state=C.view(next,scope).state;
assert.equal(state.personalLife.plans[0].text,'去看画展');
assert.equal(state.relationshipSnapshot.confirmed.stage,'恋人');
assert.equal(state.emotion[0].label,'开心');
assert.equal(C.commit(next,scope,input,data.delta),next);
const pre=C.prepare(next,scope,'画展',when,undefined,{liveReply:true,rolePersona:'人设原文',peerName:'觎烬'});
const sent=C.replyPrompt(pre,{baseVariant:'N2-cn-v1'},[{role:'user',content:'画展'}]);
for(const key of ['去看画展','恋人','开心'])assert.ok(sent.stateBlock.includes(key),key);
