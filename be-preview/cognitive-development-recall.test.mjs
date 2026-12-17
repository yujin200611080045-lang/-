import test from 'node:test';
import assert from 'node:assert/strict';
import {rankDevelopmentMatches,normalizeDevelopmentCues,relatedDevelopmentIds} from './cognitive-development-recall.mjs';
import {recallSelfDevelopment,parseDevelopmentOps,evolveSelfDevelopment,developmentPlan} from './cognitive-self-development.mjs';
import {CognitiveCore as C,StateStore as S,roleCognitionContext} from './cognitive-core.mjs';
const row=(id,extra={})=>({id,category:'trait',topic:'自主决定',current:'我不喜欢别人替我决定事情',reason:'重视自己的选择',stage:'forming',updatedAt:'2026-12-15T10:00:00Z',...extra});
test('psychological meaning can retrieve a tendency across different literal topics without deciding intent',()=>{
 const a=row('a'),b=row('b',{topic:'钢琴',current:'我最近喜欢练琴',reason:'音乐有趣'});
 const ranked=rankDevelopmentMatches([b,a],'机票我替你订好了，你就按照我的安排来吧');
 assert.equal(ranked[0].row.id,'a');assert.equal(ranked[0].match,'concept');
 assert.ok(!ranked.some(r=>r.row.id==='b'));
 assert.equal(rankDevelopmentMatches([a],'今晚吃什么').length,0);
 assert.equal(rankDevelopmentMatches([a],'晚安','之前在聊自主决定').length,0);
});
test('specific learned situation cues are grounded in accepted reflection, not proof or commands',()=>{
 const e={id:'e',source:'offstage',time:'2026-12-15T10:00:00Z',observed:[{actor:'role',text:'我想用创作记录一些无法说出口的感受'}]};
 const plan={developmentPolicy:1,sourceEventIds:[e.id],events:[e],selfDevelopment:[],beliefs:[]};
 const item={action:'create',category:'interest',topic:'视觉叙事',current:'逐渐重视用创作记录感受',reason:'开始用图像理解自己',recallCues:['把那些记不清的梦画下来','把那些记不清的梦画下来','日常生活','用照片保留生活片段'],evidence:[{eventId:'e',quote:e.observed[0].text,kind:'expression',context:'creation'}]};
 const ops=parseDevelopmentOps([item],plan),rows=evolveSelfDevelopment([],{id:'ref',time:'2026-12-15T10:05:00Z',developmentOps:ops});
 assert.equal(rows[0].recallCues.length,2);
 const ranked=rankDevelopmentMatches(rows,'我想把那些记不清的梦画下来');
 assert.equal(ranked[0].match,'learned-cue');
 assert.equal(rows[0].stage,'emerging');
 assert.equal(parseDevelopmentOps([{...item,evidence:[]}],plan).length,0);
 const e2={...e,id:'e2',time:'2026-12-16T10:00:00Z',observed:[{actor:'role',text:'我不再想用创作来记录情绪'}]};
 const revised=parseDevelopmentOps([{action:'revise',id:rows[0].id,current:'更喜欢单纯研究色彩',reason:'新的认识',evidence:[{eventId:e2.id,quote:e2.observed[0].text,kind:'expression',context:'creation'}],recallCues:['尝试新的颜色搭配']}],{...plan,sourceEventIds:[e2.id],events:[e2],selfDevelopment:developmentPlan({selfDevelopment:rows})});
 const next=evolveSelfDevelopment(rows,{id:'ref2',time:e2.time,developmentOps:revised});
 assert.equal(next[0].recallCues.length,1);assert.equal(next[0].recallCues[0],'尝试新的颜色搭配');
 assert.equal(normalizeDevelopmentCues(['任何情况','日常生活','',42]).length,0);
});
test('relevant older stable and tentative tendencies keep a slot; inactive links and irrelevant background do not expand recall',()=>{
 const stable=Array.from({length:6},(_,i)=>row('s'+i,{topic:'摄影'+i,current:'喜欢摄影'+i,reason:'记录生活',stage:'stable',updatedAt:'2026-12-1'+i+'T00:00:00Z'}));
 const older=row('old',{stage:'stable',updatedAt:'2026-11-01T00:00:00Z',beliefIds:['b1','bad'],habitIds:['h1','missing']});
 const recent=row('recent',{stage:'forming',topic:'选择权',current:'希望保留自主决定权',beliefIds:['b2'],habitIds:['h2']});
 const state={selfDevelopment:[...stable,older,recent],beliefs:[{id:'b1',scope:'self',status:'active'},{id:'b2',scope:'self',status:'active'},{id:'bad',scope:'self',status:'resolved'}],behaviorHabits:[{id:'h1'},{id:'h2'}]};
 // An inactive linked belief suppresses its tendency, even if semantically relevant.
 const selected=recallSelfDevelopment(state,'机票我替你订好了');
 assert.ok(selected.some(r=>r.id==='recent'));assert.ok(!selected.some(r=>r.id==='old'));assert.ok(selected.length<=6);
 const linked=relatedDevelopmentIds(selected,state);assert.equal(linked.beliefIds[0],'b2');assert.equal(linked.habitIds[0],'h2');
 assert.equal(relatedDevelopmentIds(recallSelfDevelopment(state,'晚安'),state).beliefIds.length,0);
 const cleared={...state,selfDevelopment:[...stable,{...older,beliefIds:['b1']},recent]};
 assert.ok(recallSelfDevelopment(cleared,'机票我替你订好了').some(r=>r.id==='old'));
});

test('real context builder retrieves relevant development and a bounded active belief/habit link',()=>{
 const scope={roleId:'r',maskId:'m',branchId:'b'},time='2026-12-17T10:00:00Z';
 let hub=C.enable(null,scope,true);const branch=S.read(hub,scope);
 const learned=row('learned',{beliefIds:['belief'],habitIds:['habit']});
 const belief={id:'belief',text:'我需要给重要选择留一点考虑时间',scope:'self',confidence:65,status:'active',evidence:[{eventId:'e',basis:'旧经历'}]};
 const habit={id:'habit',trigger:'需要表达自己的判断',cues:['先考虑再回应'],episodes:3,strategies:[{id:'s',label:'先考虑再回应',uses:3,episodes:3}],attempts:[],nextAdjustment:'按当前情境决定'};
 hub=S.write(hub,scope,{...branch,state:{...branch.state,selfDevelopment:[learned],beliefs:[belief],behaviorHabits:[habit]}});
 const prepared=C.prepare(hub,scope,'机票我替你订好了，你就按照我的安排来吧',time,undefined,{liveReply:true});
 assert.equal(prepared.context.selfDevelopment[0].id,'learned');
 assert.equal(prepared.context.selfDevelopment[0].retrieval.match,'concept');
 assert.ok(prepared.context.beliefs.some(r=>r.id==='belief'));
 assert.ok(prepared.context.behaviorHabits.some(r=>r.id==='habit'));
 assert.ok(roleCognitionContext(prepared.context).selfDevelopment.length);
 const unrelated=C.prepare(hub,scope,'晚安',time,undefined,{liveReply:true}).context;
 assert.equal(unrelated.selfDevelopment,undefined);
 assert.ok(!unrelated.behaviorHabits.some(r=>r.retrieval?.match==='development-link'));
});
