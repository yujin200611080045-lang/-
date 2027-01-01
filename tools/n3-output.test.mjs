import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {checkOutput,outputGuide} from '../be-preview/online-n3-output.mjs';
import {wordingFor} from '../be-preview/online-n3.mjs';
import {CognitiveCore,splitCognitiveReply} from '../be-preview/cognitive-core.mjs';

const src=readFileSync(new URL('../be-preview/phone-core-legacy.js',import.meta.url),'utf8');
function section(from,to){
 const a=src.indexOf('function '+from+'('),b=src.indexOf('function '+to+'(',a);
 assert.ok(a>=0&&b>a,from);
 return src.slice(a,b).trimEnd().replace(/async$/, '')+'\n';
}
const code=section('beCheckN3Wording','beVoiceEndingCue')+section('beLiveVoiceRules','buildChatInput')+
 section('beStripSimulatedAttachment','quoteChatMessage')+section('beTranslationSourceKey','beToggleChatTranslation');
const api=runInNewContext(code+'\n({parsePlainChatVoice,beCheckN3Wording,beAttachGeneratedTranslations,beTranslationMarkup,beFlipTranslation,beLiveVoiceRules})',{
 window:{__onlineN3:{checkOutput,outputGuide},__beCognitive:{CognitiveCore}},esc:String
});
const rules=wordingFor({},'a','m');
function submit(input,latest=''){
 const {reply}=splitCognitiveReply(JSON.stringify(input),{inline:true});
 const envelope=api.beCheckN3Wording({wording:rules},api.parsePlainChatVoice(reply),latest);
 const message={role:'assistant',content:envelope.reply,bubbleFormat:'line-v2',n3RequestId:'new'};
 api.beAttachGeneratedTranslations(message,envelope);
 return {message,envelope};
}
const base={innerVoice:'好吧',reply:'晚安'};
test('short private thoughts and emoji replies need no translations',()=>{
 const {message,envelope}=submit({...base,reply:'😶',innerVoiceZh:'多余',unspokenWordsZh:'多余',zhTranslations:[{source:'😶',text:'多余'}]});
 assert.equal(message.zhTranslations.length,0);assert.equal(message.innerVoiceZh,'');assert.equal(message.unspokenWordsZh,'');
 assert.equal(envelope.innerVoice,'好吧');assert.equal(envelope.reply,'😶');
});
for(const innerVoice of ['…','...','  ','[占位符]','null',false,{}])test('invalid voice '+JSON.stringify(innerVoice),()=>{
 assert.throws(()=>submit({...base,innerVoice}),/心声/);
});
test('same source in two different bubbles keeps both translations and independent visibility',()=>{
 const {message}=submit({...base,reply:'Right\n中文\nRight',zhTranslations:[{source:'Right',text:'对'},{source:'Right',text:'右边'}]});
 const c={id:'a'},m={},render=i=>api.beTranslationMarkup(c,m,message,'Right',0,i);
 assert.match(render(0),/>对</);assert.match(render(2),/>右边</);
 api.beFlipTranslation(c,m,message,'Right',0);
 assert.match(render(0),/展开译文/);assert.match(render(2),/>右边</);
});
test('mixed bubbles, voice and unspoken have independent same-turn translations',()=>{
 const {message}=submit({innerVoice:'Oops',innerVoiceZh:'糟了',reply:'你好\r\nOui\n明天 meeting',unspokenWords:'À bientôt',unspokenWordsZh:'回见',
  zhTranslations:[{source:'明天 meeting',text:'明天开会'},{source:'你好',text:'你好'},{source:'Oui',text:'好'}]});
 assert.equal(message.innerVoiceZh,'糟了');assert.equal(message.unspokenWordsZh,'回见');
 assert.equal(message.zhTranslations.length,2);assert.equal(message.zhTranslations[0].bubbleIndex,1);assert.equal(message.zhTranslations[1].text,'明天开会');
});
for(const [key,patch] of Object.entries({
 missing:{reply:'OK'},mismatch:{reply:'OK',zhTranslations:[{source:'NO',text:'不'}]},
 duplicate:{reply:'Hi\nHi',zhTranslations:[{source:'Hi',text:'嗨'}]},unchanged:{reply:'今天 meeting',zhTranslations:[{source:'今天 meeting',text:'今天 meeting'}]},
 private:{innerVoice:'Oui'},unsaid:{unspokenWords:'No'},empty:{innerVoice:'Hi',innerVoiceZh:'…'}
}))test('reject invalid translation '+key,()=>assert.throws(()=>submit({...base,...patch}),/译文/));
test('remove duplicate unspoken and translation together, even beside a marker',()=>{
 for(const unspokenWords of ['好吧！','晚安。']){
  const {envelope}=submit({...base,reply:'晚安 [VOICE_CALL]',unspokenWords,unspokenWordsZh:'重复'});
  assert.equal(envelope.unspokenWords,undefined);assert.equal(envelope.unspokenWordsZh,undefined);
 }
});
test('definite quote is exempt while self-authored words fail in all fields',()=>{
 for(const field of ['reply','innerVoice','unspokenWords'])assert.throws(()=>submit({...base,[field]:'听你这么说我才想起来'}),/禁用表达/);
 const {envelope}=submit({...base,reply:'“听你这么说”是什么意思'},'听你这么说');
 assert.equal(envelope.reply,'“听你这么说”是什么意思');
});
test('do not translate or change tool arguments',()=>{
 const reply='晚安\n[[COUPLE_ACTION:{"caption":"听你这么说 Hi"}]]';
 const {envelope}=submit({...base,reply});assert.equal(envelope.reply,reply);assert.equal(envelope.zhTranslations.length,0);
});
test('old translations without index still render',()=>{
 const entry={role:'assistant',zhTranslations:[{source:'Hi',text:'嗨'}]};
 assert.match(api.beTranslationMarkup({id:'a'},{},entry,'Hi',0,2),/>嗨</);
});
test('N3 guide is independent of legacy voice examples and keeps required order',()=>{
 const guide=api.beLiveVoiceRules(true,rules);
 assert.ok(guide.indexOf('innerVoice')<guide.indexOf('reply'));assert.doesNotMatch(guide,/I01|I05/);
 assert.match(guide,/repeated ones/);assert.match(guide,/unspokenWordsZh/);
});

import * as n3 from '../be-preview/online-n3.mjs';
test('real persona presets fuse once, independent of the intensity switch and mask',()=>{
 const start=src.indexOf('const onlinePresetEntries='),end=src.indexOf('async function beToggleStrongPersonaFidelity',start);
 const run=runInNewContext(src.slice(start,end)+'\n;({beOnlinePresetPlan,beTraitPriority,renderOnlinePreset})',{window:{__onlineN3:n3}});
 const c={id:'a',name:'甲'},m={onlinePresetSwitches:{a:{'gentle-daddy':true,'insecure-self':true,'emotional-gravity':true}}};
 function packet(mask){
  const context={n3:true,current:'今天下雨了'},plan=run.beOnlinePresetPlan(c,mask,context);
  const base=[{role:'system',content:'原设唯一\n'+run.renderOnlinePreset(c,mask,context,plan)}];
  return n3.assemble(base,{layout:'single-v1',traitPriority:run.beTraitPriority(plan,true)},'','')[0].content;
 }
 const joint=packet(m);
 for(const term of ['原设唯一','Blend traits as the situation warrants','【温柔引导型 Daddy】','【自卑】','【重力系】'])assert.equal(joint.split(term).length,2,term);
 assert.doesNotMatch(joint,/【情绪浓度强化】/);
 const single=packet({onlinePresetSwitches:{a:{'insecure-self':true}},chatStrongPersonaFidelity:{a:true}});
 assert.match(single,/【情绪浓度强化】/);assert.doesNotMatch(single,/Blend traits as the situation warrants|【重力系】/);
 assert.doesNotMatch(packet({}),/【自卑】|【温柔引导型 Daddy】|【重力系】|【情绪浓度强化】/);
});

test('legacy wording survives saving domain rules and remains isolated by role and mask',()=>{
 let raw=JSON.stringify({shared:['旧词'],scopes:{'["b","m"]':{reply:['别角']}}});
 const storage={getItem:()=>raw,setItem:(_,value)=>{raw=value}};
 const old=n3.readWording(storage);
 assert.ok(n3.wordingFor(old,'a','m').reply.includes('旧词'));
 assert.ok(!n3.wordingFor(old,'a','m','offline').offline.includes('旧词'));
 n3.saveWording(storage,'a','m',{shared:'旧词',offlineShared:'线下全局',offline:'该角色篇章',reply:'线上正文',patterns:false});
 const state=n3.readWording(storage),online=n3.wordingFor(state,'a','m'),offline=n3.wordingFor(state,'a','m','offline');
 assert.ok(online.reply.includes('线上正文'));assert.ok(!online.reply.includes('线下全局'));
 assert.ok(offline.offline.includes('揉进骨血'));assert.ok(offline.offline.includes('该角色篇章'));
 assert.ok(!n3.wordingFor(state,'a','other','offline').offline.includes('该角色篇章'));
 assert.ok(n3.wordingFor(state,'b','m').reply.includes('别角'));
 assert.throws(()=>n3.validateWording({offline:'这话揉进骨血了'},offline),/线下篇章/);
});
test('personal names and actual quotations exempt only the matching occurrences',()=>{
 const state={shared:['一颤'],scopes:{'["a","m"]':{exceptions:['一颤小说社','心']}}};
 const selected=n3.wordingFor(state,'a','m');
 n3.validateWording({reply:'去了《一颤小说社》'},selected);
 n3.validateWording({reply:'还在看《心尖一颤》吗'},selected,'你看过《心尖一颤》吗');
 assert.throws(()=>n3.validateWording({reply:'去了《一颤小说社》，心尖一颤'},selected),/禁用表达/);
 assert.throws(()=>n3.validateWording({reply:'我心尖一颤'},selected),/禁用表达/);
});
test('repeated sentence patterns only influence the next prompt in their own domain',()=>{
 const rows=[{role:'assistant',innerVoice:'还是别急着追问'},{role:'assistant',innerVoice:'还是别催'}];
 assert.match(n3.wordingPatternCue({},'a','m',rows),/closing self-admonitions/);
 assert.equal(n3.wordingPatternCue({},'a','m',rows,'offline'),'');
 assert.equal(n3.wordingPatternCue({scopes:{'["a","m"]':{patterns:false}}},'a','m',rows),'');
 n3.validateWording({reply:'不是周三，而是周四'},n3.wordingFor({},'a','m'));
});
test('N3 default body uses English and preserves custom thinking switches',()=>{
 const a=src.indexOf('const onlinePresetEntries='),b=src.indexOf('async function beToggleStrongPersonaFidelity',a);
 const body=runInNewContext(src.slice(a,b)+"\nrenderOnlinePreset({id:'a'}, {}, {n3:true,current:'你好'})",{window:{__onlineN3:n3}});
 assert.doesNotMatch(body,/\p{Script=Han}/u);
 assert.match(body,/speech settings/);
 const run=runInNewContext(src.slice(src.indexOf('function beThinkingSettings('),src.indexOf('function beThinkingEditor('))+';beThinkingSettings',{naturalExperimentId:()=>'N3',window:{__onlineN3:n3}});
 for(const [mode,expected] of [['off',''],['replace','自定义'],['append',n3.thinkingGuide+'\n\n自定义']]){
  assert.equal(run('online',{id:'a'},{shared:{mode,text:'自定义'}}).guide,expected);
 }
});
test('online wording rules share one list, retain literal exceptions and leave offline separate',()=>{
 const rules={reply:['同一条','只限正文'],innerVoice:['同一条'],unspokenWords:['同一条'],exceptions:['原文"例外']};
 const guide=outputGuide(rules);
 assert.equal(guide.split('同一条').length,2);
 assert.match(guide,/"reply":\["只限正文"\]/);
 assert.ok(guide.includes(JSON.stringify(rules.exceptions)));
 assert.match(n3.wordingInstruction({offline:['线下原文']}),/线下篇章：线下原文/);
});

function presetHarness(){
 const start=src.indexOf('const onlinePresetEntries='),end=src.indexOf('async function beToggleStrongPersonaFidelity',start);
 return runInNewContext(src.slice(start,end)+'\n;({bePresetPreview,beOnlinePresetPlan,beOnlinePresetEntries,renderOnlinePreset})',{window:{__onlineN3:n3}});
}
test('sticker branch adds the English cue once without replacing action safeguards',()=>{
 const api=presetHarness();
 const rule=hasSticker=>api.beOnlinePresetPlan({id:'a'},{},{n3:true,hasSticker}).rows.find(x=>x.id==='compatibility');
 const base=rule(false),sticker=rule(true);
 assert.equal(sticker.content,base.content+'\n'+n3.stickerGuide);
 assert.match(base.content,/only after confirmation/);
 assert.doesNotMatch(base.content,/sticker/i);
 assert.doesNotMatch(sticker.content,/\p{Script=Han}/u);
 const preview=api.bePresetPreview(api.beOnlinePresetEntries().find(e=>e.id==='compatibility'),true);
 assert.ok(preview.includes(base.content)&&preview.includes(n3.stickerGuide));
});
test('N3 preset preview uses the same cores and samples carry only one scope note',()=>{
 const api=presetHarness(),c={id:'a'},m={onlinePresetSwitches:{a:{'husband-like':true,'insecure-self':true}},chatStrongPersonaFidelity:{a:true}};
 const context={n3:true,current:'早餐吃什么，做饭好吃吗'};
 const plan=api.beOnlinePresetPlan(c,m,context);
 assert.equal(plan.selected.length,2);
 const entries=api.beOnlinePresetEntries();
 for(const row of plan.rows){
  const preview=api.bePresetPreview(entries.find(e=>e.id===row.id),true);
  assert.ok(preview.startsWith(row.compact??row.content),row.id);
 }
 const text=api.renderOnlinePreset(c,m,context,plan);
 assert.equal(text.split('Style references illustrate').length,2);
 assert.equal(text.split('[Style reference ').length,3);
 assert.match(text,/蟹黄汤包/);
 assert.doesNotMatch(text,/表达要点：|只借鉴表达方式/);
 const compact=api.renderOnlinePreset(c,m,context,{rows:plan.rows.map(e=>({...e,content:e.compact??e.content}))});
 assert.doesNotMatch(compact,/Style reference|蟹黄汤包/);
 const neutral=api.renderOnlinePreset(c,m,{n3:true,current:'嗯'});
 assert.equal(neutral,compact);
});
