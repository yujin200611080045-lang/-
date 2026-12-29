import {readFileSync} from 'node:fs';
import {CognitiveCore as core} from './cognitive-core.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const src=readFileSync(new URL('./phone-core-legacy.js',import.meta.url),'utf8');
const {plan,entries,render}=new Function('window',src.slice(src.indexOf('const onlinePresetEntries='),src.indexOf('async function beToggleStrongPersonaFidelity'))+';return {plan:beOnlinePresetPlan,entries:onlinePresetEntries,render:renderOnlinePreset}')({__beCognitive:{CognitiveCore:core}});
const role={id:'x',name:'A'},special=entries.filter(e=>e.group==='人设强化'&&e.id!=='strong-persona').map(e=>e.id);
function build(ids,current='床好舒服啊',recent='牙疼 夸你 想你'){
 const mask={name:'B',onlinePresetSwitches:{x:Object.fromEntries(ids.map(id=>[id,true]))}};
 const ctx={current,recent,formalN2:true};
 const p=plan(role,mask,ctx);
 return {...p,body:render(role,mask,ctx,p)};
}
test('one or many traits, no stale example triggers',()=>{
 assert.equal(special.length,5);
 for(let bits=0;bits<32;bits++){
  const ids=special.filter((_,i)=>bits&(1<<i)),p=build(ids);
  assert.deepEqual(p.selected,[]);assert(p.chars<p.fullChars);
  for(const id of special)assert.equal(p.rows.some(e=>e.id===id),ids.includes(id));
  if(ids.length<=1)console.log(ids,p.fullChars,p.chars);
  assert.equal(p.body.includes('Strict Language Restrictions'),ids.includes('gentle-daddy'));
 }
});
test('current evidence, example budget and strict language',()=>{
 for(const [i,q] of ['我牙疼','毛衣','你好帅','我写日记','想你'].entries()){
  const p=build([special[i]],q);assert.equal(p.selected.length,1,special[i]);assert.equal(p.selected[0].id,special[i]);
  assert.match(p.body,/表达参考/);console.log(special[i],p.selected[0].n,p.chars)
 }
 const mixed=build(special,'毛衣 牙疼 你好帅 日记 想你');assert(mixed.selected.length<=2);assert(mixed.body.includes('哥哥'));assert(mixed.body.includes('就直说'));
});
test('both layouts preserve full identity, time and final guards',()=>{
 const persona='原始设定甲：初识只称名字',before='世界书甲',after='世界书乙';
 const identity=core.roleIdentityMaterial({name:'A',persona,worldBefore:before,worldAfter:after,purpose:'online-chat'});
 for(const layout of ['layered-v1','single-v1'])for(const timed of [true,false]){
 const live=timed?core.roleClockInstruction(core.roleClock({when:new Date()})):'';
 const p=build(['insecure-self'],'你好帅');
 const result=core.finalizeReplyLayout([{role:'system',content:identity+'\n'+p.body+(layout==='single-v1'?live:'')},{role:'user',content:'你好帅'}],{baseVariant:'N2-cn-v1',layout,live,traitPriority:'自卑'});
 const merged=result.map(r=>r.content).join('\n');
 assert(merged.includes(identity));assert(merged.indexOf(before)<merged.indexOf(persona)&&merged.indexOf(persona)<merged.indexOf(after));
 for(const key of ['【人设经历与当前时间】','区分感情强度、实际了解','禁止以“被你这么说”','【本轮人设条件校验】','【整轮取舍】'])assert.equal(merged.split(key).length,2,key);
 }
});