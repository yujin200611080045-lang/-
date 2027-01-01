import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {CognitiveCore as core,StateStore,CognitiveContextBuilder} from '../be-preview/cognitive-core.mjs';
const scope={roleId:'r',maskId:'m',branchId:'b'},time='2026-01-01T00:00:00Z';
const sources=[{id:'persona',type:'角色原始设定',text:'初见时我对她很好奇。'}];
const row={text:sources[0].text,kind:'subjective',basis:'初见',evidence:['persona']};
const input={id:'new',time,sources,raw:JSON.stringify({relationshipProfile:[row],memory:[row]})};
const view=(hub,s=scope,settingSources=sources)=>core.view(hub,s,'',{settingSources});
const base=core.initialize(core.enableForChat({},scope),scope,{...input,id:'old',raw:'{}'});
test('supplement preserves empty initialization, active history, current feelings and events',()=>{
 const branch=StateStore.read(base,scope);
 branch.history=[{version:2,eventId:'x'}];branch.events=[{id:'x'}];
 branch.state.relationshipSnapshot={feeling:'现在失望'};
 const old=StateStore.write(base,scope,branch),copy=structuredClone(old);
 const next=core.supplementPeer(old,scope,input),after=view(next);
 assert.deepEqual(old,copy);
 for(const k of ['state','history','events','initialization'])assert.deepEqual(after[k],branch[k]);
 assert.deepEqual(Object.keys(after.peerBaseline.data),['relationshipProfile']);
 assert.equal(core.supplementPeer(next,scope,input),next);
});
test('source, mask, branch and reset isolation',()=>{
 const next=core.supplementPeer(base,scope,input);
 assert.equal(view(next,{...scope,maskId:'z'}).peerBaseline,null);
 assert.equal(view(next,{...scope,branchId:'z'}).peerBaseline,null);
 assert.equal(view(next,scope,[]).peerBaseline,null);
 assert.equal(view(next,scope,[{...sources[0],text:'改过'}]).peerBaseline,null);
 assert.equal(view(core.resetRoleToInitial(next,'r')).peerBaseline.id,input.id);
});
test('no unsupported or duplicate feeling',()=>{
 for(const raw of ['{}',JSON.stringify({relationshipProfile:[{...row,kind:'unknown'}]})])
  assert.throws(()=>core.supplementPeer(base,scope,{...input,raw}),/未找到/);
 const initialized=core.initialize({},scope,input);
 assert.equal(core.supplementPeer(initialized,scope,input),initialized);
 assert.throws(()=>core.supplementPeer(base,scope,{...input,sources:[{...sources[0],type:'聊天消息'}]}));
});
test('late card evidence only fills missing chat context',()=>{
 const branch=StateStore.read(core.supplementPeer({},scope,input),scope);
 assert.ok(branch.enabled);
 const get=(when,settingSources=sources)=>CognitiveContextBuilder.build(branch,'',when,{settingSources}).relationships.initialSetting;
 assert.equal(get(time),row.text);
 assert.equal(get('2025-01-01T00:00:00Z'),undefined);
 assert.equal(get(time,[]),undefined);
 branch.state.relationshipSnapshot={feeling:'现在失望'};
 assert.equal(get(time),undefined);
});
test('one targeted call and recheck sources before writing',async()=>{
 const src=readFileSync(new URL('../be-preview/phone-core-legacy.js',import.meta.url),'utf8');
 const code=src.slice(src.indexOf('async function beSupplementPeer('),src.indexOf('async function beInitializeRoleFoundation('));
 let calls=0,writes=0,change=false;
 const db={cognitiveHub:base};
 const env={db,pending:false,experimentBusy:()=>false,beCognitiveTarget:()=>({c:{},m:{}}),window:{__beCognitive:{CognitiveCore:core,initializationMessages:()=>[{content:''}]}},beCognitiveSettingMaterials:()=>({settingSources:change&&calls?[]:sources}),beCognitivePreset:()=>({}),beCognitiveExperiment:()=>1,request:async()=>{calls++;return input.raw},uid:()=>input.id,beSaveCognitiveHub:async next=>{writes++;db.cognitiveHub=next},finishGeneration:()=>{}};
 const repair=runInNewContext(code+';beSupplementPeer',env);
 change=true;await assert.rejects(repair(scope),/已变化/);assert.equal(writes,0);
 calls=0;change=false;await repair(scope);await repair(scope);
 assert.equal(calls,1);assert.equal(writes,1);assert.equal(env.pending,false);
});
test('profile panel distinguishes saved, stale, missing and repaired states',()=>{
 const src=readFileSync(new URL('../be-preview/cognitive-hub.mjs',import.meta.url),'utf8');
 const code=src.slice(src.indexOf("  if(initializeRoleFoundation&&selected.layer"),src.indexOf("  const records=CognitiveCore.editableRecords(hub"));
 const output=branch=>{
  const env={initializeRoleFoundation:true,selected:{layer:'display',module:'now'},view:branch,role:{prompt:'x'},mask:{name:'甲'},scope,foundationWorldBookCount:()=>0,statusLine:()=>({}),button:label=>({label}),head:{append:rows=>env.rows=rows},node:(tag,value)=>value,block:(title,rows)=>rows,partialNotice:'',date:()=>time,CognitiveCore:core,supplementPeer:true,defaultChatOn:true};
  runInNewContext(code,env);return JSON.stringify(env.rows);
 };
 const profile=core.initializeRoleFoundation(base,'r',{persona:'x',time,id:'f',raw:'{"self":[],"social_edges":[]}'});
 const before=core.view(profile,scope,'x',{settingSources:sources});
 assert.match(output(before),/角色自身档案 · 已提取/);
 assert.match(output(before),/补提初始情感/);
 assert.match(output(view(profile)),/需重新提取/);
 const after=output(core.view(core.supplementPeer(profile,scope,input),scope,'x',{settingSources:sources}));
 assert.match(after,/对当前面具的初始感受 · 已提取/);
 assert.doesNotMatch(after,/补提初始情感/);
});
