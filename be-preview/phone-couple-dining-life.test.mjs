import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {diningLife,applyDining,startCook,changeCook,recordHomeMeal,diningMemory,diningContext,normalizeDiningAction} from './phone-couple-dining-life.mjs';
import {applyAction,parseSpaceAction,parseDecision,memoryMaterials} from './phone-couple-space.mjs';
import {putMeal,putMealImpression,diningMealEvidence} from './phone-couple-meals.mjs';
const time='2026-12-28T08:00:00Z',base={status:'active',startDate:'2026-12-01'},user={id:'u',time,actor:'user'},role={id:'r',time,actor:'assistant'};
const record=(collection,extra={})=>({type:'dining-record',collection,title:'番茄',content:'我的感受',...extra});
test('dining records preserve other space state, validate owner and allow corrections',()=>{
 const s=applyDining(base,record('recipes',{kind:'失败',ingredients:'番茄',method:'煮'}),user);
 assert.equal(diningLife(s).recipes[0].kind,'失败');assert.equal(base.diningLife,undefined);
 assert.equal(applyDining(s,record('recipes',{id:'u'}),role),null);
 assert.equal(applyDining(s,{type:'dining-remove',collection:'recipes',id:'u'},role),null);
 const updated=applyDining(s,record('recipes',{id:'u',kind:'做过',content:'后来做成功了'}),user);
 assert.equal(diningLife(updated).recipes.length,1);assert.equal(diningLife(updated).recipes[0].kind,'做过');
 assert.equal(applyDining(base,record('tastes',{subject:'partner'}),role),null);
 const tastes=applyDining(updated,record('tastes',{subject:'partner',basis:'对方说不吃香菜',kind:'不喜欢'}),role);
 assert.equal(diningLife(tastes).tastes.length,1);assert.match(diningMemory(tastes).find(x=>x.id.includes(':tastes:')).basis,/主观/);
 assert.equal(applyDining({...base,status:'pending'},record('recipes'),user),null);
});
test('fridge replies link to actual messages; both sides may leave notes and remove only their own',()=>{
 const a=applyDining(base,record('fridge'),user),b=applyDining(a,record('fridge',{parentId:'u',content:'我看到了'}),role);
 assert.equal(diningLife(b).fridge[1].parentId,'u');
 assert.equal(applyDining(a,record('fridge',{parentId:'missing'}),role),null);
 const c=applyDining(b,{type:'dining-remove',collection:'fridge',id:'r'},role);assert.equal(diningLife(c).fridge.length,1);
 const f=applyDining(c,record('favorites',{kind:'想尝试'}),role);assert.equal(diningLife(f).favorites[0].kind,'想尝试');
});
test('virtual cooking advances in order, only assigned actor may finish their steps, and persists completed history',()=>{
 const s=startCook(base,{id:'cook',time,title:'番茄面',ingredients:'番茄、面',partner:true});
 assert.equal(startCook(s,{id:'other',time,title:'另一个',ingredients:'米'}),null);
 const step=(state,actor,n)=>applyDining(state,{type:'cook-step',id:'cook',step:n,content:'操作完成'},{...actor,time});
 assert.equal(step(s,role,1),null);assert.equal(step(s,role,0),null);
 const a=step(s,user,0);assert.equal(step(a,user,1),null);
 const b=step(a,role,1),c=step(b,user,2);assert.equal(diningLife(c).cooks[0].status,'completed');assert.equal(step(c,user,2),null);
 assert.match(diningMemory(c)[0].basis,/虚拟厨房/);assert.ok(diningContext(s).activeCook);
 const solo=changeCook(a,'cook','solo',time);assert.equal(diningLife(solo).cooks[0].steps[1].actor,'user');
 const cancel=changeCook(a,'cook','cancel',time);assert.equal(diningLife(cancel).cooks[0].status,'cancelled');assert.equal(step(cancel,role,1),null);
 const home=recordHomeMeal(c,{id:'home',time,actor:'assistant'});assert.equal(diningLife(home).homeMeals.length,1);assert.equal(recordHomeMeal(home,{id:'home',time,actor:'assistant'}),null);
});
test('role protocol integrates actual dining writes and notifications, not fabricated chat or photos',()=>{
 const a=record('fridge'),tag='[[COUPLE_ACTION:'+JSON.stringify(a)+']]';
 assert.equal(parseSpaceAction('你好 '+tag).content,'你好');assert.equal(parseDecision(JSON.stringify({action:a})).action.collection,'fridge');
 const result=applyAction(base,a,{id:'role-note',time,day:time.slice(0,10),putMeal,putMealImpression});
 assert.equal(result.space.activities[0].section,'fridge');assert.equal(result.photoJob,undefined);assert.equal(diningLife(result.space).fridge[0].actor,'assistant');
 assert.ok(memoryMaterials(result.space).some(x=>x.id.startsWith('couple-dining:')));
 assert.equal(normalizeDiningAction({type:'cook-step',id:'x',step:3}),null);
});
test('read-through meal evidence is unchanged when dining features are written',()=>{
 const day=time.slice(0,10),r=putMeal(null,{day,actor:'assistant',meal:'lunch',entry:{caption:'太好吃了',food:'面'},today:day,now:time}),book=putMealImpression(r.book,{recordId:r.recordKey,impression:{kind:'loved',food:'面',detail:'喜欢这个口味'},now:time});
 assert.equal(diningMealEvidence(book)[0].kind,'loved');
 const a=applyDining({...base,mealBook:book},record('recipes'),user);assert.equal(a.mealBook,book);
});
test('home stove bridge runs after saving, and dining pages use current scoped records',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8'),app=read('./homestead/app.mjs'),core=read('./phone-core-legacy.js'),ui=read('./phone-couple-dining-ui.mjs');
 assert.match(app,/await commitIsland\(a.name==='烹饪'\?prepareMeal\(island\):eatMeal\(island\),\[\]\);.*await onMealPrepared\(a.person\)/);
 assert.match(core,/beDiningHomePrepared\(owner,person\)/);assert.match(core,/person\?\.key==='mask:'\+owner.id/);assert.match(core,/mountDiningLife\(host/);
 assert.match(ui,/data-work-choice/);assert.match(ui,/data-cook-step/);assert.match(ui,/data-dining-reply/);
});
