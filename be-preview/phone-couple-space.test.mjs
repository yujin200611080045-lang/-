import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import * as linked from './phone-linked-accounts.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as space from './phone-couple-space.mjs';
import * as meal from './phone-couple-meals.mjs';
const day='2026-12-14',time=day+'T07:14:00.000Z',base={status:'active',startDate:'2026-12-13',openedAt:'2026-12-13T09:00:00Z',dates:[]},photo='data:image/png;base64,AAAA';
const apply=(s,a,id='x',at=time)=>space.applyAction(s,a,{id,time:at,day,putMeal:meal.putMeal,putMealImpression:meal.putMealImpression});
test('role may choose late meal share, unlimited times; mutual points remain once daily',()=>{
 const first=meal.putMeal(null,{day,actor:'user',entry:{photo},today:day,now:time}).book;
 const a=apply({...base,mealBook:first},{type:'meal',caption:'中午开会，刚才吃上这碗面。',imagePrompt:'面条'},'a');
 assert.equal(a.photoJob.section,'meals');assert.equal(meal.earnedMealPoints(a.space.mealBook),5);
 assert.equal(a.space.mealBook.records[a.photoJob.recordId].time,time);
 const b=apply(a.space,{type:'meal',caption:'晚上想分享一份点心'},'b',day+'T12:20:00Z');
 assert.equal(meal.earnedMealPoints(b.space.mealBook),5);assert.equal(meal.mealDayEntries(b.space.mealBook,day).length,3);
 assert.equal(space.unread(b.space),2);assert.equal(base.activities,undefined);
});
test('role editing its own meal updates original, leaves reward and time unchanged; cannot edit partner record',()=>{
 const first=meal.putMeal(null,{day,actor:'user',entry:{photo,caption:'我的午餐'},today:day,now:time});
 const a=apply({...base,mealBook:first.book},{type:'meal',caption:'汤'},'a');
 assert.equal(apply(a.space,{type:'edit-meal',id:first.recordKey,caption:'假编辑'}),null);
 const edited=apply(a.space,{type:'edit-meal',id:a.photoJob.recordId,caption:'番茄汤'},'edit',day+'T13:00:00Z');
 assert.equal(edited.space.mealBook.records[a.photoJob.recordId].time,time);assert.equal(edited.space.mealBook.records[a.photoJob.recordId].caption,'番茄汤');assert.equal(meal.earnedMealPoints(edited.space.mealBook),5);
 assert.equal(edited.photoJob,undefined);assert.equal(space.activities(edited.space).at(-1).kind,'meal-edited');
});
test('general posts are scoped, role post edit preserves photo and partner authorship; notices are durable',()=>{
 const user=space.putPost(base,{id:'u',actor:'user',caption:'我的照片',photo,time}).space;
 assert.equal(apply(user,{type:'edit-post',id:'u',caption:'无法修改'}),null);
 const a=apply(user,{type:'post',caption:'今天买了本书',imagePrompt:'书店一角'},'p');
 assert.equal(a.photoJob.section,'daily'); assert.equal(space.unread(a.space),1);
 const b=apply(a.space,{type:'edit-post',id:'p',caption:'今天买了本旧书'},'p2');
 assert.equal(space.posts(b.space)[1].caption,'今天买了本旧书');assert.equal(space.posts(b.space)[1].time,time);
 assert.equal(space.unread(space.readActivities(b.space,time)),0);assert.equal(space.unread(b.space),2);
 const copy=space.notice(b.space,space.activities(b.space)[0]);assert.equal(copy,b.space);
 assert.match(JSON.stringify(space.memoryMaterials(b.space)),/本人在情侣空间分享日常：今天买了本旧书/);
 assert.doesNotMatch(JSON.stringify(space.memoryMaterials(b.space)),/base64|书店一角/);
 assert.equal(space.memoryMaterials(base).some(r=>r.text.includes('旧书')),false);
});
test('shared dates can be added and edited; duplicates, future and unauthorized edits rejected',()=>{
 const a=apply(base,{type:'add-date',title:'第一次看展',date:'2026-12-12',yearly:true});
 assert.equal(a.space.dates[0].id,'x');
 assert.equal(apply(a.space,{type:'add-date',title:'第一次看展',date:'2026-12-12',yearly:true}),null);
 const b=apply(a.space,{type:'edit-date',id:'x',title:'第一次看展',date:'2026-12-11',yearly:true},'b');
 assert.equal(b.space.dates.length,1);assert.equal(b.space.dates[0].date,'2026-12-11');
 assert.equal(apply(base,{type:'anniversary',date:'2027-01-01'}),null);
 assert.equal(apply(base,{type:'anniversary',date:'2026-12-10'}).space.startDate,'2026-12-10');
 assert.equal(apply({...base,status:'pending'},{type:'anniversary',date:'2026-12-10'}),null);
 assert.equal(space.parseDecision('{"action":{"type":"edit-date","id":"x","title":"改名","date":"2026-12-10","yearly":true}}').action.type,'edit-date');
 assert.equal(apply(base,{type:'edit-date',id:'nope',title:'错误',date:day}),null);
 assert.equal(apply({...base,status:'pending'},{type:'post',caption:'不允许'}),null);
});
test('decision may abstain and choose next check; autonomous date edits allowed; invalid marker stripped',()=>{
 assert.deepEqual(space.parseDecision('{"action":null,"nextCheckMinutes":170}'),{action:null,minutes:170});
 assert.deepEqual(space.parseDecision('{"action":null,"nextCheckMinutes":1}'),{action:null,minutes:45});
 assert.deepEqual(space.parseDecision('{"action":{"type":"anniversary","date":"2026-12-10"},"nextCheckMinutes":10000}'),{action:{type:'anniversary',date:'2026-12-10'},minutes:240});
 assert.equal(space.parseDecision('{"action":{"type":"meal","imagePrompt":"nothing"}}'),null);
 const tag='[[COUPLE_ACTION:{"type":"post","caption":"一件小事"}]]';
 assert.equal(space.parseSpaceAction('你好 '+tag).action.type,'post');assert.equal(space.parseSpaceAction(tag,false).action,null);assert.equal(space.parseSpaceAction(tag+tag).action,null);
 assert.equal(space.parseSpaceAction('hi [[COUPLE_ACTION:{').content,'hi');
});
test('chat space and meal markers are mutually exclusive, hidden on reroll; role context stays scoped',()=>{
 const html=readPhoneSource(),a=html.indexOf('function coupleState('),b=html.indexOf('function coupleCardMarkup',a);
 const x=apply(base,{type:'post',caption:'只属于A的日常'},'a').space;
 const ctx=vm.createContext({beLinkedRolePrompt:()=>'',window:{__beCoupleMeals:meal,__beCoupleSpace:space,__beLinkedAccounts:linked},db:{coupleSpaces:{'a-m':x,'b-m':apply(base,{type:'post',caption:'只属于B的日常'},'b').space}},pair:(c,m)=>c.id+'-'+m.id,card:()=>({id:'a'}),mask:()=>({id:'m'}),uid:()=> 'id',Date});
 vm.runInContext(html.slice(a,b),ctx);
 assert.match(vm.runInContext("couplePrompt({id:'a'},{id:'m'})",ctx),/只属于A的日常/);
 assert.doesNotMatch(vm.runInContext("couplePrompt({id:'a'},{id:'m'})",ctx),/只属于B的日常/);
 ctx.raw='hello [[COUPLE_ACTION:{"type":"post","caption":"hi"}]]';
 assert.equal(vm.runInContext("coupleParseReply(raw,{id:'a'},{id:'m'},'"+time+"')",ctx).spaceAction.type,'post');
 assert.equal(vm.runInContext("coupleParseReply(raw,{id:'a'},{id:'m'},'"+time+"',false)",ctx).spaceAction,undefined);
 ctx.raw+=' [[MEAL_SHARE:{"share":true,"caption":"面"}]]';
 const conflict=vm.runInContext("coupleParseReply(raw,{id:'a'},{id:'m'},'"+time+"')",ctx);
 assert.equal(conflict.spaceAction,undefined);assert.equal(conflict.mealShare,undefined);assert.equal(conflict.content,'hello');
});
test('foreground auto scheduler respects role scope, cognitive/time context, action and actual commit notification',()=>{
 const html=readPhoneSource(),auto=html.slice(html.indexOf('async function coupleAutoTick()'),html.indexOf('function coupleRenderExtra'));
 assert.match(auto,/document.hidden/);assert.match(auto,/autonomyDue/);assert.match(auto,/beCognitiveMaterials\(c,m\)/);assert.match(auto,/beOnlineExperienceContext/);assert.match(auto,/beRoleClock/);assert.match(auto,/background:true,automatic:true/);
 assert.match(auto,/decision.action&&!api.isRepeatedAutoShare/);assert.ok(auto.indexOf('await beSaveAppValue')<auto.indexOf('coupleNotify(key,outcome.eventId)'));
 assert.match(html,/if\(committed&&coupleActivity\)coupleNotify/);
 assert.match(html,/be:couple-activity/);
});

test('foreground checks reserve before API, survive reload, throttle across spaces, and back off after errors',()=>{
 const now=Date.parse(time),first=space.reserveAutonomy(base,now,'attempt-1');
 assert.equal(space.autonomyDue(base,now),Date.parse(base.openedAt)+300000);
 assert.equal(first.autonomy.nextCheckAt,now+900000);
 assert.equal(space.autonomyAvailable({a:first},now+60000),false);
 assert.equal(space.autonomyAvailable({a:first},now+120000),true);
 const reloaded=JSON.parse(JSON.stringify(first));
 assert.equal(space.reserveAutonomy(reloaded,now+1000,'duplicate'),null);
 const second=space.reserveAutonomy(reloaded,now+900000,'attempt-2');
 assert.equal(second.autonomy.nextCheckAt,now+2700000);
 assert.equal(space.completeAutonomy(second,'attempt-1',now,90),null);
 assert.equal(space.completeAutonomy({...second,autonomy:{...second.autonomy,enabled:false}},'attempt-2',now,90),null);
 const final=space.completeAutonomy(second,'attempt-2',now+900000,120);
 assert.equal(final.autonomy.nextCheckAt,now+8100000);
 assert.equal(final.autonomy.failures,0);
 assert.equal(final.autonomy.attemptId,undefined);
 assert.equal(space.autonomyDue({...base,autonomy:{enabled:false}},now),Infinity);
});
test('autonomy only deduplicates exact recent content; timestamped shares omit rewards and distinguish actors',()=>{
 const user=meal.putMeal(null,{day,actor:'user',entry:{photo,caption:'我的早餐'},today:day,now:time}).book;
 const a=apply({...base,mealBook:user},{type:'meal',caption:'这碗面好吃',imagePrompt:'面条'},'a');
 const now=Date.parse(time)+1000;
 assert.equal(space.isRepeatedAutoShare(a.space,{type:'meal',caption:'这碗面好吃！',imagePrompt:'面条'},now),true);
 assert.equal(space.isRepeatedAutoShare(a.space,{type:'meal',caption:'又吃了一碗',imagePrompt:'面条'},now),false);
 assert.equal(space.isRepeatedAutoShare(a.space,{type:'meal',caption:'这碗面好吃',imagePrompt:'面条'},now+5400000),false);
 const ctx=space.autonomyContext(a.space);
 assert.deepEqual(ctx.recentShares.map(x=>x.actor).sort(),['assistant','user']);
 assert.ok(ctx.recentShares.every(x=>x.sharedAt===time));
 assert.doesNotMatch(JSON.stringify(ctx),/积分|奖励|base64/);
 assert.match(meal.mealChatContext(a.space.mealBook,day),/发布时间/);
});
test('reading an individual event preserves other unread notices',()=>{
 const a=apply(base,{type:'post',caption:'买了书'},'a');
 const b=apply(a.space,{type:'post',caption:'看到小猫'},'b');
 const read=space.readActivities(b.space,time,a.eventId);
 assert.equal(space.unread(read),1);
 assert.equal(space.activities(read).find(x=>x.id===b.eventId).readAt,null);
 assert.equal(space.unread(b.space),2);
});
test('autonomy integration persists lease first; abstains, commits only actual records and does not retry on refresh',async()=>{
 const html=readPhoneSource();
 const code=html.slice(html.indexOf('async function coupleAutoTick()'),html.indexOf('function coupleRenderExtra'));
 const now=Date.parse(time);class Clock extends Date{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}
 const saved=[],notices=[],calls=[];
 const c={id:'a',name:'A',prompt:'爱看书'},m={id:'m',name:'M'},key='a-m';
 const db={cards:[c],masks:[m],coupleSpaces:{[key]:base}};
 const context=vm.createContext({Date:Clock,db,window:{__beCoupleSpace:space,__beCoupleMeals:meal,__beDesktop:{worldBookContext:()=>({}),orderedWorldBookEntries:()=>[]},__beMemorySummary:{selectSummaries:()=>[]},__beCognitive:{CognitiveCore:{prepareApp:()=>null}}},document:{hidden:false},coupleAutoRunning:false,beReflectionRunning:false,beOfflineRecoveryRunning:false,beOfflineSceneRunning:false,beOfflineEndRunning:false,experimentBusy:()=>false,view:'home',pair:(c,m)=>c.id+'-'+m.id,beCognitivePreset:()=>({url:'x',model:'x',visionEnabled:true}),beCommissionDelivery:()=>'',uid:()=> 'id'+saved.length,historyFor:()=>[],chatModelHistory:()=>[],beRoleClock:()=>null,timeContext:()=>'',memoryWindow:()=>({summaries:[]}),beCognitiveScope:()=>({}),beCognitiveMaterials:()=>({}),memoryContext:()=>'',beOnlineExperienceContext:()=>'',resolveChatPlaceholders:x=>x,chatMaskProfile:()=>({}),beCognitiveExperiment:()=>null,coupleDay:()=>day,coupleMealMutation:f=>f(),beChatMutation:f=>f(),beChatJobs:new Map(),beChatSending:new Set(),beSaveScopedValue:async(o,k,v)=>{o[k]=v;saved.push(v)},beSaveAppValue:async(o,k,v)=>{o[k]=v;saved.push(v)},request:async(p,messages)=>{assert.ok(saved.length%2===1);assert.ok(db.coupleSpaces[key].autonomy.attemptId);calls.push(messages);return context.result},result:'{"action":{"type":"post","caption":"买了本书"},"nextCheckMinutes":90}',coupleNotify:(k,id)=>notices.push([k,id]),coupleCompleteActionPhoto:()=>{},console});
 vm.runInContext(code,context);
 assert.equal(await vm.runInContext('coupleAutoTick()',context),true);
 assert.equal(saved.length,2);assert.equal(calls.length,1);assert.equal(notices.length,1);
 assert.equal(space.posts(db.coupleSpaces[key])[0].caption,'买了本书');
 assert.equal(db.coupleSpaces[key].autonomy.attemptId,undefined);
 assert.equal(await vm.runInContext('coupleAutoTick()',context),false);
 assert.equal(calls.length,1);
 db.coupleSpaces[key]={...db.coupleSpaces[key],autonomy:{enabled:true,nextCheckAt:now-1}};
 context.result='{"action":null,"nextCheckMinutes":180}';
 assert.equal(await vm.runInContext('coupleAutoTick()',context),true);
 assert.equal(saved.length,4);assert.equal(notices.length,1);assert.equal(space.posts(db.coupleSpaces[key]).length,1);
 assert.equal(db.coupleSpaces[key].autonomy.nextCheckAt,now+10800000);
 db.coupleSpaces[key]={...db.coupleSpaces[key],autonomy:{enabled:true,nextCheckAt:now-1}};
 context.result='invalid';
 assert.equal(await vm.runInContext('coupleAutoTick()',context),true);
 assert.equal(saved.length,5);assert.equal(notices.length,1);assert.equal(db.coupleSpaces[key].autonomy.nextCheckAt,now+900000);
 assert.equal(await vm.runInContext('coupleAutoTick()',context),false);
 // Photo is observed in the existing autonomous request, not invented by text.
 const photo='data:image/jpeg;base64,YQ==';
 const shared=meal.putMeal(undefined,{day,actor:'user',meal:'other',entry:{photo},today:day,now:time});
 db.coupleSpaces[key]={...db.coupleSpaces[key],mealBook:shared.book,autonomy:{enabled:true,nextCheckAt:now-1}};
 context.result=JSON.stringify({action:{type:'meal-impression',id:shared.recordKey,kind:'want',food:'看起来像面',detail:'想尝一下'},nextCheckMinutes:60});
 context.request=async(p,messages)=>{calls.push(messages);assert.equal(messages[1].content[1].type,'image_url');assert.equal(messages[1].content[1].image_url.url,photo);return context.result};
 assert.equal(await vm.runInContext('coupleAutoTick()',context),true);
 assert.match(meal.mealImpressionContext(db.coupleSpaces[key].mealBook),/想尝一下/);
 assert.equal(notices.length,1);assert.equal(meal.mealPhotoObservation(db.coupleSpaces[key].mealBook,db.coupleSpaces[key].mealObserved),null);
 // An image-incompatible endpoint falls back to text, never creating a photo-only wish.
 const another=meal.putMeal(undefined,{day,actor:'user',meal:'other',entry:{photo:'data:image/jpeg;base64,Yg=='},today:day,now:time});
 db.coupleSpaces[key]={...db.coupleSpaces[key],mealBook:another.book,mealObserved:{},autonomy:{enabled:true,nextCheckAt:now-1}};
 let attempts=0;
 context.request=async(p,messages)=>{attempts++;if(Array.isArray(messages[1].content))throw Object.assign(Error('HTTP 400 vision unsupported'),{httpStatus:400});return JSON.stringify({action:{type:'meal-impression',id:another.recordKey,kind:'want',food:'面',detail:'想吃'},nextCheckMinutes:90})};
 assert.equal(await vm.runInContext('coupleAutoTick()',context),true);assert.equal(attempts,2);assert.equal(meal.mealImpressionMaterials(db.coupleSpaces[key].mealBook).length,0);
 assert.ok(meal.mealPhotoObservation(db.coupleSpaces[key].mealBook,db.coupleSpaces[key].mealObserved));

});

test('private meal impression is role-authored and creates no share, notice or points',()=>{
 const shared=meal.putMeal(undefined,{day,actor:'user',meal:'other',entry:{photo:'data:image/jpeg;base64,YQ==',food:'烤饼'},today:day,now:time});
 const state={...base,mealBook:shared.book},result=apply(state,{type:'meal-impression',id:shared.recordKey,kind:'want',food:'烤饼',detail:'想尝尝'});
 assert.ok(result);assert.equal(result.eventId,null);assert.equal(space.activities(result.space).length,0);
 assert.equal(Object.keys(result.space.mealBook.records).length,1);assert.equal(meal.earnedMealPoints(result.space.mealBook),0);
 assert.match(meal.mealImpressionContext(result.space.mealBook),/烤饼/);
 assert.equal(apply(state,{type:'meal-impression',id:shared.recordKey,kind:'disliked',food:'烤饼',detail:'难吃'}),null);
});

test('role love notes are scoped, optional, durable and subjective without a photo job',()=>{
 const a={type:'love-note',title:'一点烦恼',content:'我还是不太知道怎么开口。\n今天想先自己待一会。'};
 assert.equal(space.validateAction({type:'love-note',content:'  '}),null);
 assert.equal(apply({...base,status:'pending'},a),null);
 const first=apply(base,a,'love-1');assert.equal(first.photoJob,undefined);assert.equal(base.loveNotes,undefined);
 assert.deepEqual(space.loveNotes(first.space),[{id:'love-1',actor:'assistant',time,title:a.title,content:a.content}]);
 assert.equal(space.activities(first.space)[0].section,'love-notes');assert.equal(space.activities(first.space)[0].label,'写了一则恋爱手记');
 assert.ok(!JSON.stringify(space.activities(first.space)).includes(a.content));
 assert.equal(apply(first.space,a,'love-2'),null);assert.equal(space.isRepeatedAutoShare(first.space,a,Date.parse(time)+1000),true);
 const later=apply(first.space,{type:'love-note',content:'现在我想主动和他谈谈。'},'love-2');
 assert.equal(space.loveNotes(later.space).length,2);assert.equal(space.loveNotes(base).length,0);
 const materials=space.memoryMaterials(later.space).filter(n=>n.id.startsWith('couple-love-note:'));assert.equal(materials.length,2);assert.ok(materials.every(n=>n.kind==='subjective'&&n.basis.includes('不是对方的真实动机')));
 assert.match(space.roleContext(later.space),/一点烦恼/);assert.doesNotMatch(space.roleContext(base),/一点烦恼/);
 const tag='[[COUPLE_ACTION:'+JSON.stringify(a)+']]';const parsed=space.parseSpaceAction('我在呢 '+tag);assert.equal(parsed.content,'我在呢');assert.equal(parsed.action.content,a.content);
 assert.equal(space.parseDecision(JSON.stringify({action:a,nextCheckMinutes:120})).action.type,'love-note');
 assert.equal(space.parseDecision('{"action":null,"nextCheckMinutes":120}').action,null);
});
