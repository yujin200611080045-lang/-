import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {CognitiveCore as core, cognitionBefore, dayRecall, originalChatText, hasOriginalChatText} from '../be-preview/cognitive-core.mjs';

const scope={roleId:'r',maskId:'m',branchId:'b'};
const at='2026-12-31T12:00:00Z';
const morning='2026-12-31T02:00:00Z';
const tomorrow='2027-01-01T04:00:00Z';

test('historical projection excludes later unindexed events and later edits',()=>{
 const branch=core.view(core.enableForChat({},scope),scope);
 const events=[{id:'morning',time:morning},{id:'at-target',time:at},{id:'tomorrow',time:tomorrow,source:'offstage'}];
 const history=events.map((e,index)=>({eventId:e.id,version:index+1,applied:false}));
 const userCorrections=[{time:morning},{time:tomorrow}];
 const projection=cognitionBefore({...branch,events,history,userCorrections},at);
 assert.deepEqual(projection.events.map(e=>e.id),['morning']);
 assert.deepEqual(projection.history.map(e=>e.eventId),['morning']);
 assert.deepEqual(projection.userCorrections,[userCorrections[0]]);
 assert.equal(events.length,3);
});

test('same-day recall can use morning details and skips already supplied originals',()=>{
 const text='今天上午复诊，下午不用去医院了';
 const branch={events:[{id:'a',source:'chat',time:morning,observed:[{actor:'mask',text}]}],history:[{eventId:'a'}]};
 const clock={roleLocal:{zone:'Asia/Shanghai',date:'2026-12-31'}};
 const recall=(messages=[],older=[])=>dayRecall(branch,at,clock,messages,'还记得今天复诊吗',{},older);
 assert.equal(recall()[0]?.excerpt,text);
 assert.deepEqual(recall([{role:'user',content:text}]),[]);
 assert.deepEqual(recall([],[{messages:[{role:'user',content:text}]}]),[]);
 assert.equal(recall([{role:'assistant',content:text}])[0]?.excerpt,text);
 const texts=originalChatText([{role:'user',content:text}]);
 assert.equal(hasOriginalChatText(texts,'mask','上午复诊'),false);
});

test('a partial or clipped raw recall must not replace the full summary',()=>{
 const source=readFileSync(new URL('../be-preview/phone-core-legacy.js',import.meta.url),'utf8');
 const code=source.slice(source.indexOf(' const olderChat=replyCoverage?.rawRecall'),source.indexOf(' const n3=replyCoverage?.baseVariant',source.indexOf(' const olderChat=replyCoverage?.rawRecall')));
 const history=[{id:'a',role:'user',content:'上午十点复诊'},{id:'b',role:'assistant',content:'好，我记得'}];
 const select=(messages,userEdited=false)=>{
  const materials={memory:[{start:0,end:2,userEdited}]};
  runInNewContext(code,{materials,history,replyCoverage:{recentStart:2,rawRecall:[{messages}]},chatMessageModelContent:row=>row.content});
  return materials.memory.length;
 };
 assert.equal(select([history[0]]),1);
 assert.equal(select([history[0],{...history[1],content:'好'}]),1);
 assert.equal(select(history),0);
 assert.equal(select(history,true),1);
});
