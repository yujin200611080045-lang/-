import test from 'node:test';
import assert from 'node:assert/strict';
import {createCognitionMemoryLinks,developmentFromMemory,memoryFromCognition,pruneOrphanCognitionMemory} from './cognitive-memory-links.mjs';
import {recallSelfDevelopment,eligibleSelfDevelopment} from './cognitive-self-development.mjs';
import {relatedDevelopmentIds} from './cognitive-development-recall.mjs';
import {CognitiveCore as C,StateStore as S,finalizeLiveCognitionBudget} from './cognitive-core.mjs';
const when='2026-12-18T10:00:00Z',time='2026-12-15T10:00:00Z';
const memory=(id,source,extra={})=>({memoryId:id,eventId:source,sourceIds:[source],text:'上次我没有机会自己选择',quote:'上次我没有机会自己选择',kind:'subjective',score:4,match:'candidate',primaryScore:0,...extra});
const tendency=(extra={})=>({id:'d',category:'trait',topic:'自主决定',current:'我不喜欢别人替我决定事情',reason:'重视自己的选择',stage:'forming',updatedAt:time,evidence:[{eventId:'e',quote:'上次我没有机会自己选择'}],beliefIds:[],habitIds:[],...extra});
const branch=(ids,extra={})=>({events:ids.map(id=>({id,time,audit:{commit:'applied'},...extra[id]})),history:ids.map(eventId=>({eventId,applied:true}))});
test('current psychological cue can retrieve an unmatched original experience without expanding direct slots',()=>{
 const a=memory('m','e'),b=memory('direct','x',{text:'机票旅行',match:'wording',primaryScore:8}),state={selfDevelopment:[tendency()]};
 const links=createCognitionMemoryLinks([a,b],branch(['e','x']),when),dev=recallSelfDevelopment(state,'机票我替你订好了');
 const chosen=memoryFromCognition(links,state,dev,[b],'机票我替你订好了');
 assert.equal(chosen.row.memoryId,'m');assert.equal(chosen.anchorId,'d');assert.equal(chosen.match,'shared-quotation');
 assert.equal(memoryFromCognition(links,state,dev,[a,b],'机票我替你订好了'),null);
 assert.equal(memoryFromCognition(links,state,recallSelfDevelopment({selfDevelopment:[tendency({stage:'stable'})]},'晚安'),[],'晚安'),null);
});
test('only a strongly direct source memory can bring back an eligible tendency; no recursive links',()=>{
 const a=memory('m','e',{match:'wording',primaryScore:8}),state={selfDevelopment:[tendency({beliefIds:['b'],habitIds:['h']})],beliefs:[{id:'b',scope:'self',status:'active'}],behaviorHabits:[{id:'h'}]};
 const links=createCognitionMemoryLinks([a],branch(['e']),when),reverse=developmentFromMemory(links,eligibleSelfDevelopment(state),[a]);
 assert.equal(reverse.id,'d');const dev=recallSelfDevelopment(state,'那次比赛结果', '',reverse);
 assert.equal(dev[0].retrieval.match,'memory-evidence');
 assert.equal(relatedDevelopmentIds(dev,state).beliefIds.length,0);
 assert.equal(developmentFromMemory(links,eligibleSelfDevelopment(state),[{...a,match:'candidate',primaryScore:0}]),null);
 assert.equal(developmentFromMemory(links,eligibleSelfDevelopment({selfDevelopment:[tendency({stage:'contested'})]}),[a]),null);
});
test('ignore invalid, foreign, future, edited and ambiguous sibling memories',()=>{
 const a=memory('m','e'),sibling=memory('sib','e',{text:'晚餐吃了鱼',quote:'晚餐吃了鱼'}),source=tendency();
 let links=createCognitionMemoryLinks([a,sibling],branch(['e']),when);
 assert.equal(links.candidates(source,'development').length,1);
 assert.equal(links.candidates(tendency({evidence:[{eventId:'e',quote:'完全不同的原句'}]}),'development').length,0);
 const invalid=branch(['e']);invalid.history[0].invalidated=true;
 assert.equal(createCognitionMemoryLinks([a],invalid,when).candidates(source,'development').length,0);
 assert.equal(createCognitionMemoryLinks([a],branch(['x']),when).candidates(source,'development').length,0);
 assert.equal(createCognitionMemoryLinks([a],branch(['e'],{e:{time:'2099-01-01T00:00:00Z'}}),when).candidates(source,'development').length,0);
 assert.equal(createCognitionMemoryLinks([{...a,kind:'player-revision',sourceIds:[]}],branch(['e']),when).candidates(source,'development').length,0);
 assert.equal(createCognitionMemoryLinks([{...a,sourceIds:['e','missing']}],branch(['e']),when).candidates(source,'development').length,0);
});
test('directly relevant self belief or behavior habit may supply its own source, not superseded evidence',()=>{
 const a=memory('a','e'),b=memory('b','x',{text:'我宁愿先想清楚',quote:'我宁愿先想清楚'}),links=createCognitionMemoryLinks([a,b],branch(['e','x']),when);
 const belief={id:'b',scope:'self',status:'active',text:'自己决定更重要',evidence:[{action:'create',sourceIds:['e']},{action:'revise',sourceIds:['x'],quotes:[{eventId:'x',quote:'我宁愿先想清楚'}]}]};
 assert.equal(memoryFromCognition(links,{beliefs:[belief]},[],[],'自己决定').row.memoryId,'b');
 assert.equal(memoryFromCognition(links,{beliefs:[belief]},[],[],'自己决定','',{beliefs:[]}),null);
 const habit={id:'h',trigger:'需要自己决定',cues:[],attempts:[{sourceEventId:'e',roleQuote:a.quote}]};
 assert.equal(memoryFromCognition(links,{behaviorHabits:[habit]},[],[],'自己决定').module,'habit');
 const ctx={memory:[{id:'direct'},{id:'b',association:{type:'cognition-evidence',module:'belief',anchorId:'b'}}],beliefs:[]};
 pruneOrphanCognitionMemory(ctx);assert.equal(ctx.memory.length,1);assert.equal(ctx.memory[0].id,'direct');
});

test('real context builder exposes one provenance memory and budget pruning retains direct memories',()=>{
 const scope={roleId:'r',maskId:'m',branchId:'b'},date='2026-12-15T10:00:00Z';
 let hub=C.enable(null,scope,true);
 hub=C.commit(hub,scope,{id:'e',source:'chat',time:date,chatIndex:0,replyId:'a',messageIds:['u','a'],observed:[{actor:'mask',text:'那次比赛怎么样'},{actor:'role',text:'上次我没有机会自己选择'}],audit:{parse:'ok'}},{appraisal:'回想比赛',event_update:{importance:40,closed:true},experience_candidates:[{actor:'role',quote:'上次我没有机会自己选择',text:'上次我没有机会自己选择',focus:'self'}]});
 const b=S.read(hub,scope);
 hub=S.write(hub,scope,{...b,state:{...b.state,selfDevelopment:[tendency()]}});
 const ctx=C.prepare(hub,scope,'机票我替你订好了',when,undefined,{liveReply:true}).context;
 assert.ok(ctx.selfDevelopment.some(r=>r.id==='d'));
 const memory=ctx.memory.find(r=>r.association?.type==='cognition-evidence');
 assert.ok(memory);assert.equal(memory.association.anchorId,'d');
 assert.ok(memory.text.includes('自己选择'));
 assert.ok(ctx.memory.filter(r=>r.association).length<=1);
 const other=C.prepare(hub,scope,'晚安',when,undefined,{liveReply:true}).context;
 assert.ok(!other.memory.some(r=>r.association?.type==='cognition-evidence'));
 ctx.selfDevelopment=[];finalizeLiveCognitionBudget(ctx);
 assert.ok(!ctx.memory.some(r=>r.association?.type==='cognition-evidence'));
});
