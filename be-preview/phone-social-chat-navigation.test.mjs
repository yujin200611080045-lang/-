import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readPhoneSource();
const source=html.slice(html.indexOf('function experimentBusy('),html.indexOf('function clearChat('))+html.slice(html.indexOf('let socialOpenSerial='),html.indexOf('async function socialChangeIdentity('));
const gate=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
function fixture(){
 const rows=[{id:'c1'},{id:'c2'},{id:'c3'}],db={cards:rows,masks:[{id:'m'}],cid:'c1',mid:'m',pid:'p',presets:[{id:'p'}]};
 let busy='',backup=false,saveCount=0,waitCount=0,saveHook=async()=>{},waitHook=async()=>{};
 const alerts=[],opened=[];
 const ctx=vm.createContext({db,view:'social',socialTab:'messages',document:{hidden:true},updateChatControls(){},beContactRefresh(){},chatStatus:'',beChatWriteTail:Promise.resolve(),beChatMutation:async fn=>fn(),window:{__beBackupBusy:()=>backup,__beSavePending:()=>busy.includes('本地数据保存'),__beModelTasks:{foregroundBusy:()=>busy.includes('模型请求')},__beWaitForStore:async()=>{waitCount++;await waitHook()}},get pending(){return busy.includes('聊天生成')},get reviewing(){return busy.includes('认知回顾')},get building(){return busy.includes('人格构建')},beChatWrites:0,sendingBubble:false,beReflectionManual:false,beGroupBusy:new Set(),beChatSending:new Set(),beChatJobs:new Map(),card:()=>rows.find(r=>r.id===db.cid),storeExperiment:()=>{rows.find(r=>r.id===db.cid).session={pid:db.pid,mid:db.mid}},save:async()=>{saveCount++;await saveHook()},alert:x=>alerts.push(x),openApp:v=>{ctx.view=v;opened.push([v,db.cid,db.mid])}});
 vm.runInContext(source,ctx);
 return {ctx,db,opened,alerts,open:(id,mid='m')=>ctx.socialOpenChat(id,mid),busy:x=>busy=x,backup:x=>backup=x,waitHook:f=>waitHook=f,saveHook:f=>saveHook=f,counts:()=>[saveCount,waitCount]};
}
test('can reenter current conversation while background data saves or reply generates without any session mutation',async()=>{
 for(const busy of ['本地数据保存','聊天生成、模型请求','模型请求']){
  const f=fixture();f.busy(busy);await f.open('c1');
  assert.deepEqual(f.opened,[['chat','c1','m']]);assert.deepEqual(f.counts(),[0,0]);assert.deepEqual(f.alerts,[]);
  assert.equal(f.db.cards[0].session,undefined);
 }
});
test('other chat waits for a local save and then switches exactly once',async()=>{
 const f=fixture(),g=gate();f.busy('本地数据保存、模型请求、聊天生成');f.waitHook(()=>g.promise);
 const task=f.open('c2');await new Promise(r=>setImmediate(r));assert.deepEqual(f.counts(),[0,1]);assert.equal(f.db.cid,'c1');
 f.busy('模型请求、聊天生成');g.resolve();await task;assert.deepEqual(f.opened,[['chat','c2','m']]);assert.deepEqual(f.counts(),[1,1]);
});
test('newer click replaces older deferred navigation; do not auto-switch if user leaves the message list',async()=>{
 const f=fixture(),g=gate();f.busy('本地数据保存');f.waitHook(()=>g.promise);
 const old=f.open('c2'),latest=f.open('c3');f.busy('');g.resolve();await Promise.all([old,latest]);assert.deepEqual(f.opened,[['chat','c3','m']]);
 const h=fixture(),w=gate();h.busy('本地数据保存');h.waitHook(()=>w.promise);const pending=h.open('c2');h.ctx.view='home';h.busy('');w.resolve();await pending;assert.deepEqual(h.opened,[]);assert.equal(h.db.cid,'c1');
});
test('generation and model requests do not block conversation navigation; restore remains guarded',async()=>{
 const f=fixture();f.busy('模型请求、聊天生成');await f.open('c2');assert.deepEqual(f.alerts,[]);assert.deepEqual(f.counts(),[1,0]);assert.equal(f.db.cid,'c2');assert.deepEqual(f.opened,[['chat','c2','m']]);
 const h=fixture();h.backup(true);await h.open('c1');assert.match(h.alerts[0],/备份或恢复/);assert.deepEqual(h.opened,[]);
});
test('a failed conversation switch restores the old identity and session',async()=>{
 const f=fixture();f.saveHook(async()=>{throw Error('模拟写入失败')});await f.open('c2');
 assert.equal(f.db.cid,'c1');assert.equal(f.db.cards[0].session,undefined);assert.match(f.alerts[0],/模拟写入失败/);assert.deepEqual(f.opened,[['chat','c2','m'],['social','c1','m']]);
});

test('selected chat mounts before delayed durable save and stays guarded',async()=>{
 const f=fixture(),g=gate();f.saveHook(()=>g.promise);
 const task=f.open('c2');await new Promise(r=>setImmediate(r));
 assert.deepEqual(f.opened,[['chat','c2','m']]);assert.equal(f.db.cid,'c2');
 assert.equal(vm.runInContext('socialSwitchSaving',f.ctx),true);
 g.resolve();await task;assert.equal(vm.runInContext('socialSwitchSaving',f.ctx),false);
 assert.deepEqual(f.opened,[['chat','c2','m']]);assert.deepEqual(f.alerts,[]);
});
test('role meal generated in background waits for active chat, saves to the original space, and notifies only after commit',async()=>{
 const source=html.slice(html.indexOf('function beMountCoupleMealWall('),html.indexOf('const coupleCategories='));
 const c={id:'c1',name:'原角色'},m={id:'m1',name:'原面具'},key='c1/m1';
 const db={cid:'c1',mid:'m1',coupleSpaces:{[key]:{status:'active',mealBook:{records:[]}},'c2/m2':{status:'active',mealBook:{records:[]}}}};
 const order=[];let mounted,busy=true;
 const shell={querySelector:()=>({})};
 const api={mountMealWall:x=>mounted=x,putMeal:(book,{entry})=>({book:{records:[...book.records,entry]},recordKey:'meal-1'}),mealWallet:()=>0};
 const ctx=vm.createContext({db,shell,pair:(c,m)=>c.id+'/'+m.id,coupleDay:()=> '2026-12-16',window:{__beMountMealWall:api.mountMealWall,__beCoupleMeals:api,__beCoupleSpace:{notice:s=>s}},coupleSection:'meals',coupleMealMutation:fn=>fn(),experimentBusy:()=>busy?'聊天生成':'',setTimeout:fn=>{order.push('wait');db.cid='c2';db.mid='m2';busy=false;fn()},beSaveAppValue:async(owner,k,v)=>{assert.equal(busy,false);order.push('save');owner[k]=v},coupleNotify:(scope,id)=>{assert.equal(scope,key);assert.equal(id,'meal-share:meal-1');order.push('notice')}});
 vm.runInContext(source,ctx);ctx.beMountCoupleMealWall({c,m});
 await mounted.write('2026-12-16','assistant','other',{caption:'番茄汤'});
 assert.deepEqual(order,['wait','save','notice']);
 assert.equal(db.coupleSpaces[key].mealBook.records[0].caption,'番茄汤');assert.deepEqual(db.coupleSpaces['c2/m2'].mealBook.records,[]);
});

test('late meal wall import cannot mount after switching to another couple',async()=>{
 const source=html.slice(html.indexOf('function beMountCoupleMealWall('),html.indexOf('const coupleCategories='));
 let resolve,mounts=0;
 const pending=new Promise(r=>resolve=r),host={isConnected:true};
 const ctx=vm.createContext({view:'couplespace',coupleSection:'meals',coupleSelection:{cid:'a',mid:'m'},pair:()=> 'a/m',shell:{querySelector:()=>host},window:{__beLoadMealWall:()=>pending}});
 vm.runInContext(source,ctx);
 ctx.beMountCoupleMealWall({c:{id:'a'},m:{id:'m'}});
 assert.equal(host.textContent,'正在加载…');
 ctx.coupleSelection.cid='b';ctx.window.__beMountMealWall=()=>mounts++;ctx.coupleDay=()=>'';resolve();
 await new Promise(r=>setImmediate(r));
 assert.equal(mounts,0);
});
