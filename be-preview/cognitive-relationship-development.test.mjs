import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveCore as C,StateStore as S,reflectionMessages} from './cognitive-core.mjs';
import {parseRelationshipDevelopment} from './cognitive-relationship-development.mjs';
import {readFileSync} from 'node:fs';
const scope={roleId:'r',maskId:'m',branchId:'b'};
const time=n=>new Date(Date.UTC(2026,11,16,0,n)).toISOString();
const seed={id:'seed',time:time(0),stage:'普通朋友',development:{phase:'exploring',direction:'approaching',background:'认识一周，偶尔分享日常。'}};
const e1={id:'e1',time:time(1),source:'chat',observed:[{actor:'mask',text:'你上次说的考试怎么样了？'},{actor:'role',text:'还好，谢谢你还记得。'}]};
const e2={id:'e2',time:time(61),source:'chat',observed:[{actor:'mask',text:'有烦心事也可以跟我说。'},{actor:'role',text:'我确实有点紧张，和你说说好多了。'}]};
const evidence=[{actor:'mask',eventId:'e1',quote:e1.observed[0].text},{actor:'role',eventId:'e2',quote:e2.observed[1].text}];
const plan={sourceEventIds:['e2'],events:[e2],relationshipEvidence:[e1],prior:{}};
test('UI is qualitative, new starting scenario has no invented numbers, old values remain backward compatible',()=>{
 const lab=readPhoneSource(),form=lab.split('function chooseStartingRelationship(m)')[1].split('async function newCard')[0];
 assert.ok(form.includes('目前的相处程度'));assert.ok(form.includes('已有经历'));assert.ok(!form.includes('type="number"'));assert.ok(!form.includes('relationshipAxes'));
 const hub=C.seedRelationship(null,scope,seed),b=S.read(hub,scope),r=C.relationshipSummary(b.state);
 assert.equal(b.state.relationships.length,0);assert.equal(r.development.phase,'exploring');assert.equal(r.developmentView.phase,'逐渐了解');assert.equal(r.confirmed.stage,'普通朋友');
 assert.equal(C.prepare(hub,scope,'你好',time(2),0).context.relationships.current.development.background,seed.development.background);
 assert.throws(()=>C.seedRelationship(null,scope,{...seed,development:{...seed.development,phase:'arbitrary'}}));
});
test('stable phases need separated interactions, both participants, and new current evidence; direction can change without phase',()=>{
 const proposal={phase:'close',direction:'approaching',insight:'我现在更愿意和她分享烦恼。',evidence,facets:[{id:'openness',level:'愿意分享感受',note:'我可以告诉她我很紧张。',evidence:[evidence[1]]}]};
 let d=parseRelationshipDevelopment(proposal,plan);assert.equal(d.phase,'close');assert.equal(d.facets[0].id,'openness');
 const onlyOne={...plan,relationshipEvidence:[]};d=parseRelationshipDevelopment({...proposal,evidence:[{actor:'mask',eventId:'e2',quote:e2.observed[0].text},evidence[1]]},onlyOne);
 assert.equal(d.phase,null);assert.equal(d.direction,'approaching');assert.equal(d.facets.length,1);
 assert.equal(parseRelationshipDevelopment({...proposal,evidence:[{...evidence[0],quote:'伪造'},evidence[1]],facets:[]},plan),null);
 assert.equal(parseRelationshipDevelopment({...proposal,evidence:[evidence[0]],facets:[]},plan),null);
 assert.equal(parseRelationshipDevelopment({...proposal,phase:'invalid',direction:'invalid',facets:[]},plan),null);
 const strained=parseRelationshipDevelopment({direction:'strained',insight:'我有些顾虑。',evidence:[{actor:'mask',eventId:'e2',quote:e2.observed[0].text},evidence[1]]},plan);assert.equal(strained.phase,null);assert.equal(strained.direction,'strained');
 const downgrade=parseRelationshipDevelopment({phase:'initial',direction:'strained',insight:'我仍在意，但有争执。',evidence:[{actor:'mask',eventId:'e2',quote:e2.observed[0].text},evidence[1]]},{...plan,prior:{relationshipSnapshot:{development:{phase:'close'}}}});assert.equal(downgrade.phase,null);assert.equal(downgrade.direction,'strained');
});
test('reflection uses historical witness window, records development without identity changes, replay restores initial qualitative phase',()=>{
 let h=C.seedRelationship(null,scope,seed);
 function turn(e,i){const context=C.prepare(h,scope,e.observed[0].text,e.time,i).context;h=C.commit(h,scope,{...e,chatIndex:i,replyId:'a'+i,messageIds:['u'+i,'a'+i],audit:{parse:'ok',context}},{event_update:{importance:90,closed:true}})}
 function reflect(id,p,extra={}){h=C.commitReflection(h,scope,p,{id,time:time(id==='r1'?2:62),raw:JSON.stringify({summary:'相处',self_review:{assessment:'insufficient',insight:'尚未有新自我认识',sourceIds:[]},belief_ops:[],relationship_delta:[],mood_delta:[],...extra})})}
 turn(e1,1);reflect('r1',C.reflectionPlan(h,scope,true));turn(e2,2);
 const p=C.reflectionPlan(h,scope,true);
 assert.ok(p.relationshipEvidence.some(e=>e.id==='e1'));assert.ok(reflectionMessages(p)[0].content.includes('relationship_development'));
 reflect('r2',p,{relationship_development:{phase:'close',direction:'approaching',insight:'我愿意分享我真正的烦恼了。',evidence,facets:[{id:'openness',level:'愿意分享感受',note:'我能和她说自己的烦恼。',evidence:[evidence[1]]}]}});
 let state=S.read(h,scope).state;assert.equal(state.relationshipSnapshot.development.phase,'close');assert.equal(state.relationshipSnapshot.confirmed.stage,'普通朋友');assert.equal(state.relationshipSnapshot.development.facets.openness.level,'愿意分享感受');
 assert.equal(C.prepare(h,scope,'你好',time(63),3).context.relationships.current.development.phase,'亲近与信任');
 h=C.rewind(h,scope,2);state=S.read(h,scope).state;assert.equal(state.relationshipSnapshot.development.phase,'exploring');assert.deepEqual(state.relationshipSnapshot.development.facets,{});
});
