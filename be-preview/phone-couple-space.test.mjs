import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as space from './phone-couple-space.mjs';
import * as meal from './phone-couple-meals.mjs';
const day='2026-12-14',time=day+'T07:14:00.000Z',base={status:'active',startDate:'2026-12-13',openedAt:'2026-12-13T09:00:00Z',dates:[]},photo='data:image/png;base64,AAAA';
const apply=(s,a,id='x',at=time)=>space.applyAction(s,a,{id,time:at,day,putMeal:meal.putMeal});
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
 assert.equal(apply(base,{type:'edit-date',id:'nope',title:'错误',date:day}),null);
 assert.equal(apply({...base,status:'pending'},{type:'post',caption:'不允许'}),null);
});
test('decision may abstain and choose next check; autonomous important date edits blocked; invalid marker stripped',()=>{
 assert.deepEqual(space.parseDecision('{"action":null,"nextCheckMinutes":170}'),{action:null,minutes:170});
 assert.deepEqual(space.parseDecision('{"action":null,"nextCheckMinutes":1}'),{action:null,minutes:45});
 assert.deepEqual(space.parseDecision('{"action":{"type":"anniversary","date":"2026-12-10"},"nextCheckMinutes":10000}'),{action:null,minutes:240});
 assert.equal(space.parseDecision('{"action":{"type":"meal","imagePrompt":"nothing"}}'),null);
 const tag='[[COUPLE_ACTION:{"type":"post","caption":"一件小事"}]]';
 assert.equal(space.parseSpaceAction('你好 '+tag).action.type,'post');assert.equal(space.parseSpaceAction(tag,false).action,null);assert.equal(space.parseSpaceAction(tag+tag).action,null);
 assert.equal(space.parseSpaceAction('hi [[COUPLE_ACTION:{').content,'hi');
});
test('chat space and meal markers are mutually exclusive, hidden on reroll; role context stays scoped',()=>{
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8'),a=html.indexOf('function coupleState('),b=html.indexOf('function coupleCardMarkup',a);
 const x=apply(base,{type:'post',caption:'只属于A的日常'},'a').space;
 const ctx=vm.createContext({window:{__beCoupleMeals:meal,__beCoupleSpace:space},db:{coupleSpaces:{'a-m':x,'b-m':apply(base,{type:'post',caption:'只属于B的日常'},'b').space}},pair:(c,m)=>c.id+'-'+m.id,card:()=>({id:'a'}),mask:()=>({id:'m'}),uid:()=> 'id',Date});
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
 const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8'),auto=html.slice(html.indexOf('async function coupleAutoTick()'),html.indexOf('function coupleRenderExtra'));
 assert.match(auto,/document.hidden/);assert.match(auto,/nextCheckAt/);assert.match(auto,/beCognitiveMaterials\(c,m\)/);assert.match(auto,/beOnlineExperienceContext/);assert.match(auto,/beRoleClock/);assert.match(auto,/background:true,automatic:true/);
 assert.match(auto,/decision.action\?api.applyAction/);assert.ok(auto.indexOf('await beSaveAppValue')<auto.indexOf('coupleNotify(key,outcome.eventId)'));
 assert.match(html,/if\(committed&&coupleActivity\)coupleNotify/);
 assert.match(html,/be:couple-activity/);
});
