import test from 'node:test';
import assert from 'node:assert/strict';
import {offlinePrompt,offlineNarrativeEchoes} from './phone-offline.mjs';
const chapter=content=>({role:'assistant',content});
const a=chapter('他愣住了，心跳加快，抱住了她。');
const b=chapter('他忽然沉默，呼吸乱了些，才向前靠近。');
const user={role:'user',content:'继续'};
test('different words, same order across complete chapters only',()=>{
 assert.deepEqual(offlineNarrativeEchoes([a,b]),[['局部顺序：停顿→身体反应→靠近',2]]);
 assert.deepEqual(offlineNarrativeEchoes([chapter(a.content+b.content),{...a,truncated:true},{...b,role:'user'}]),[]);
 assert.deepEqual(offlineNarrativeEchoes([a,...Array(4).fill(chapter('雨。')),b]),[]);
 assert.deepEqual(offlineNarrativeEchoes([a,chapter('他愣住，抱住了她，心跳加快。')]),[]);
});
test('grounded beats use prose order and repeated endings stay advisory',()=>{
 const sceneState={current:'门口',progress:{beats:['decision','plot','action'].map((kind,i)=>({kind,quote:['决定','雨停','开门'][i],summary:'现场'}))}};
 const row={...chapter('雨停，他决定开门。他终于明白。'),sceneState};
 const signals=offlineNarrativeEchoes([row,row,row]);
 assert.deepEqual(signals,[['进展顺序：plot→decision→action',3],['篇尾附近：顿悟',3]]);
 assert.deepEqual(offlineNarrativeEchoes([row,row,{...row,content:'雨停。'}]),[]);
});
test('old style snippets are not re-injected; current POV, personal cognition and unfinished scenes',()=>{
 const messages=[chapter('老钟走慢了十四分钟。'),user];
 const [system,...history]=offlinePrompt({messages,cognition:{aesthetic:['不喜欢钟表'],memory:['旧钟']}});
 assert.deepEqual(history,messages);
 assert.match(offlinePrompt({messages,historyWindow:{recent:[user]}})[0].content,/老钟走慢了十四分钟/);
 assert.doesNotMatch(system.content,/老钟走慢了十四分钟/);
 assert.match(system.content,/aesthetic、memory/);
 assert.match(system.content,/叙述的长短不改变实际经过的时间/);
 assert.match(system.content,/场景可以未完/);
 assert.doesNotMatch(offlinePrompt({})[0].content,/本轮认知可参考/);
});
