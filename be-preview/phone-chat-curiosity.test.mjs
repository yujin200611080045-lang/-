import test from 'node:test';
import assert from 'node:assert/strict';
import {readPhoneSource} from './phone-core-source-fixture.mjs';

test('online curiosity follows the conversation switch in full and formal chat',()=>{
 const source=readPhoneSource();
 const render=Function('window',source.slice(source.indexOf('const onlinePresetEntries='),source.indexOf('async function beToggleStrongPersonaFidelity'))+';return renderOnlinePreset')({});
 const role={id:'r',name:'甲'};
 for(const context of [null,{formalN2:true,current:'后来呢',previousUser:'',recent:''}]){
  const prompt=render(role,{},context);
  assert.equal(prompt.split('【好奇心与探索欲】').length,2);
  assert.match(prompt,/对方回避或拒绝就停/);
  assert.doesNotMatch(render(role,{onlinePresetSwitches:{r:{conversation:false}}},context),/【好奇心与探索欲】/);
 }
});
