import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as linked from './phone-linked-accounts.mjs';

const html=readPhoneSource();
const css=readFileSync(new URL('./phone-couple-meals.css',import.meta.url),'utf8');
const backgroundSource=html.slice(html.indexOf('const beSolidWallpapers='),html.indexOf('function beDefaultBackgroundSettings'));
const source=backgroundSource+html.slice(html.indexOf('function beApplyCouplePalette('),html.indexOf('function beCoupleChooser()'))+html.slice(html.indexOf('function beLinkedStatus('),html.indexOf('function beLinkedPairs()'))+html.slice(html.indexOf('function beLinkedSettingsMarkup('),html.indexOf('function beLinkedOpenCouple()'))+html.slice(html.indexOf('const coupleCategories='),html.indexOf('function beLoadOptionalPage'));
function fixture(active=true){
 const state={status:active?'active':'pending',inviter:'assistant',startDate:'2026-12-01',dates:[{id:'d',title:'相遇',date:'2026-12-01'}], gifts:[{id:'gift1',name:'手工围巾',date:'2026-12-02',giver:'assistant',photo:'data:image/png;base64,abc='}], mealBook:{unlocks:{first:'2026-12-01'}},posts:[{id:'p',photo:'data:image/png;base64,abc=',caption:'第一次约会'}]};
 const nodes=new Map();
 const node=(k)=>{if(!nodes.has(k)){const attrs=new Map([['aria-expanded','false']]);nodes.set(k,{style:{},dataset:{},hidden:true,classList:{toggle(){}},prepend(){},addEventListener(){},focus(){},querySelector:node,querySelectorAll:()=>[],setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k)})}return nodes.get(k)};
 const shell={innerHTML:'',querySelector:node,querySelectorAll:()=>[]};
 const c={id:'c',name:'角色'},m={id:'m',name:'面具'};
 let rendered='';
 const ctx=vm.createContext({shell,coupleSelection:{cid:c.id,mid:m.id},coupleSection:'home',db:{cards:[c],masks:[m],mid:m.id,coupleSpaces:{}},mask:()=>m,coupleScope:()=>({c,m,s:state}),pair:()=> 'c-m',esc:String,coupleDays:()=>14,coupleNextDate:x=>x,coupleValidDate:x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x)),coupleDay:()=> '2026-12-14',coupleLabels:{pending:'待确认'},avatarMarkup:()=>'',coupleSnowMarkup:()=>'',coupleSaveDetails(){},coupleAddDate(){},coupleRemoveDate(){},document:{documentElement:{dataset:{}},querySelector:()=>null,createElement:()=>({style:{}})},window:{__beLinkedAccounts:linked,__beCoupleSpace:{unread:()=>2,posts:s=>s.posts||[]},__beCoupleMeals:{mealRewardsMarkup:()=> '实际成就',mealWallet:()=>5,mealAchievements:[['first','初次同桌'],['seven','未解锁的成就']]}},beMountCoupleMealWall(){rendered=ctx.coupleSection},coupleBindPets(){rendered=ctx.coupleSection},coupleRenderExtra(){rendered=ctx.coupleSection},coupleShowSection(section){ctx.coupleSection=section;vm.runInContext('beCouplePage()',ctx)}});
 vm.runInContext(source,ctx);
 ctx.coupleMountDashboard=()=>{};
 return {ctx,shell,node,state,open:section=>{ctx.coupleSection=section;vm.runInContext('beCouplePage()',ctx);return shell.innerHTML},rendered:()=>rendered};
}
test('dashboard starts in memory-only layout, with a live clock and settings drawer',()=>{
 const f=fixture(),markup=f.open('home');
 assert.match(markup,/id="coupleDashboardRoom"/);assert.match(markup,/data-clock-unit="3"/);
 assert.match(markup,/id="coupleDrawer"[^>]*hidden/);assert.match(markup,/data-couple-drawer-toggle/);
 assert.doesNotMatch(markup,/beCoupleHeartNav|data-couple-tab=/);
 assert.match(markup,/data-memory-open="true"/);assert.match(markup,/data-memory-direct="true"/);assert.doesNotMatch(markup,/beCoupleDashboardGroups|coupleDateRail|coupleHomeDisplay|beCoupleLivingLinks|roomGlass/);
 assert.deepEqual(Array.from(f.ctx.coupleElapsed('2026-12-01',new Date(2026,11,2,3,4,5).getTime())),[1,3,4,5]);
});
test('feature subpages retain their routes without bottom navigation',()=>{
 const f=fixture();for(const [section,title] of Object.entries({intimacy:'双向信箱',memories:'旅行冰箱贴',life:'领养宠物',future:'纪念日',collection:'金币与成就'})){const markup=f.open(section);assert.ok(markup.includes(title));assert.match(markup,/data-couple-link="home"/);assert.doesNotMatch(markup,/beCoupleHeartNav/)}
 f.open('meals');assert.equal(f.rendered(),'meals');f.open('daily');assert.equal(f.rendered(),'daily');assert.match(f.open('rewards'),/实际成就/);assert.match(f.open('rewards'),/金币商店/);f.open('activity');assert.equal(f.rendered(),'activity');
});
test('pending spaces keep invitation actions and cannot access category menu',()=>{
 const f=fixture(false),markup=f.open('home');assert.match(markup,/接受邀请/);assert.doesNotMatch(markup,/beCoupleHeartNav|data-couple-tab=/);
});

test('each active feature is owned by exactly one category; no redundant chat shortcut',()=>{
 const f=fixture(),categories=['intimacy','memories','life','future','collection'];
 // Scope ownership to page content, not the global management drawer.
 const markup=categories.map(k=>f.open(k).split('<div class="beCoupleDrawerShade"')[0]);
 const featureRoutes=markup.flatMap(m=>[...m.matchAll(/class="beCoupleFeature" data-couple-link="([^"]+)"/g)].map(x=>x[1]));
 assert.deepEqual(featureRoutes.sort(),['daily','food-favorites','fridge','gifts','kitchen','love-notes','meals','pets','recipes','rewards','settings-linked','tastes']);
 assert.equal(new Set(featureRoutes).size,featureRoutes.length);
 assert.doesNotMatch(markup.join(''),/coupleGoChat\(\)|两个人的聊天|去找对方说说话|餐食照片墙|心事角落|关系修复|恋爱档案|专属纪念物<\/strong>|积分兑换<\/strong>/);
 assert.match(f.open('life'),/饭菜分享 · 餐食手账/);
 assert.match(f.open('memories'),/照片册/);
 assert.match(f.open('future'),/共享日历、旅行与约会安排/);
 assert.match(f.open('intimacy'),/互写信件、悄悄话与心事/);
 assert.match(f.open('collection'),/礼物收藏/);
 // A not-yet-opened space may still need the invitation-specific chat action.
 assert.match(fixture(false).open('home'),/coupleGoChat\(\)/);
});

test('memory home never renders legacy showcases; existing data and editing routes remain',()=>{
 const f=fixture(),markup=f.open('home');
 for(const label of ['值得纪念的日子','相遇','礼物展示','手工围巾','初次同桌','第一次约会'])assert.ok(!markup.includes(label),label);
 assert.match(f.open('future'),/相遇/);assert.match(f.open('gifts'),/手工围巾/);assert.match(f.open('achievements'),/初次同桌/);
 assert.doesNotMatch(markup,/<form|data-gift-form|data-gift-remove|data-remove=|未解锁的成就|beCoupleHeartNav/);
 assert.match(markup,/data-couple-drawer-toggle/);
 assert.doesNotMatch(f.open('future'),/id="coupleDetails"|id="coupleDateForm"|data-remove=/);
 assert.doesNotMatch(f.open('gifts'),/data-gift-form|data-gift-remove/);
 assert.match(f.open('settings-dates'),/id="coupleDetails"/);
 assert.match(f.shell.innerHTML,/id="coupleDateForm"|data-remove="d"/);
 assert.match(f.open('settings-gifts'),/data-gift-form/);
 assert.match(f.shell.innerHTML,/data-gift-remove="gift1"/);
 assert.match(f.open('appearance'),/id="coupleAlpha"/);
 for(const section of ['life','future','gifts','appearance','daily','meals','rewards'])assert.doesNotMatch(f.open(section),/beCoupleHeading|beCoupleBackLink|beCoupleNoticeLink/);
});
test('gift edit preserves other scope data, keeps original image unless removed, and rejects inactive spaces',()=>{
 const f=fixture();const original=f.state;
 const record={id:'gift1',name:'暖暖的围巾',date:'2026-12-02',giver:'assistant',note:'冬天',photo:'',updatedAt:'2026-12-14T00:00:00Z'};
 const update=(state,record,id)=>f.ctx.coupleGiftUpdate(state,record,id);
 const updated=update(original,record,'gift1');
 assert.equal(updated.gifts[0].name,'暖暖的围巾');
 assert.equal(updated.gifts[0].photo,original.gifts[0].photo);
 assert.equal(updated.dates,original.dates);
 assert.equal(original.gifts[0].name,'手工围巾');
 assert.equal(update(updated,{...record,clearPhoto:true},'gift1').gifts[0].photo,'');
 assert.throws(()=>update({...original,status:'pending'},record,'gift1'),/尚未开通/);
 assert.throws(()=>update(original,{...record,date:'2026-12-15'},'gift1'),/有效/);
 assert.throws(()=>update(original,record,'does-not-exist'),/不存在/);
});


test('settings is one utility and owns all existing management routes',()=>{
 const f=fixture(),home=f.open('home');
 assert.match(home,/id="coupleDrawer"[^>]*hidden/);
 assert.match(home,/data-couple-link="appearance"/);
 const settings=f.open('settings');
 for(const section of ['appearance','settings-linked','settings-dates','settings-gifts','settings-daily','settings-meals','settings-pets'])assert.match(settings,new RegExp('data-couple-link="'+section+'"'));
 assert.match(settings,/data-couple-autonomy/);
 assert.match(f.open('settings-linked'),/仅互通该角色绑定面具的聊天 APP 账号/);
 assert.doesNotMatch(fixture(false).open('settings-linked'),/登录对方账号/);
 assert.match(settings,/data-couple-link="home"/);
 assert.match(f.open('activity'),/id="coupleDrawer"[^>]*hidden/);
 assert.match(f.open('appearance'),/data-couple-link="settings"/);
 assert.match(f.shell.innerHTML,/id="coupleAlpha"/);
 for(const section of ['settings-daily','settings-meals','settings-pets']){
  f.open(section);assert.equal(f.rendered(),section);
 }
 const pending=fixture(false);
 assert.match(pending.open('settings'),/data-couple-link="appearance"/);
 assert.doesNotMatch(pending.shell.innerHTML,/data-couple-autonomy|data-couple-link="settings-gifts"/);
});
test('a stale selected mask goes back to chooser instead of rendering old private data',()=>{
 const f=fixture();f.ctx.coupleSelection.mid='other-mask';f.ctx.beCoupleChooser=()=>{f.shell.innerHTML='chooser'};
 assert.equal(f.open('home'),'chooser');assert.equal(f.ctx.coupleSelection,null);
});

test('couple scope reads current chat mask, stale scope cannot access another pair, and activity cannot change it',()=>{
 const c={id:'c'},m1={id:'m1'},m2={id:'m2'};
 const db={cards:[c],masks:[m1,m2],cid:c.id,mid:m1.id,coupleSpaces:{'c:m1':{status:'active',name:'first'},'c:m2':{status:'active',name:'second'}}};
 const pair=(a,b)=>a.id+':'+b.id,mask=()=>db.masks.find(x=>x.id===db.mid);
 let routed=0;
 const ctx=vm.createContext({db,mask,card:()=>c,coupleState:(a,b)=>db.coupleSpaces[pair(a,b)],view:'home',shell:{},openApp:()=>routed++,beCouplePage:()=>routed++});
 const scopeSource=html.slice(html.indexOf('let coupleSelection=null'),html.indexOf('function coupleDays('));
 const eventSource=html.slice(html.indexOf('function coupleOpenActivity('),html.indexOf('function coupleNotify('));
 vm.runInContext(scopeSource+'\n'+eventSource,ctx);
 vm.runInContext("coupleSelection={cid:'c',mid:'m1'}",ctx);
 assert.equal(ctx.coupleScope().s.name,'first');
 db.mid='m2';assert.equal(ctx.coupleScope().m.id,'m2');assert.equal(ctx.coupleScope().s,null);
 ctx.coupleOpenActivity(c,m1);assert.equal(routed,0);assert.equal(db.mid,'m2');
 ctx.coupleOpenActivity(c,m2);assert.equal(routed,1);assert.equal(ctx.coupleScope().s.name,'second');assert.equal(db.mid,'m2');
 assert.doesNotMatch(html,/coupleMaskId/);
});

test('all dates remain available in their own route without old dashboard markup',()=>{
 const f=fixture();f.state.birthdays={role:'2000-01-01',mask:'2000-02-02'};f.state.dates=Array.from({length:7},(_,i)=>({id:String(i),title:'纪念'+i,date:'2026-12-01',yearly:true}));
 assert.doesNotMatch(f.open('home'),/coupleDateRail|beCoupleDateStrip|beCoupleDashboardGroups/);
 const dates=f.open('future');for(let i=0;i<7;i++)assert.ok(dates.includes('纪念'+i));assert.match(dates,/角色的生日/);assert.match(dates,/面具的生日/);
});

test('memory navigation preserves living photo and date routes and separates achieved medals from wallet',()=>{
 const f=fixture(),home=f.open('home');assert.doesNotMatch(home,/beCoupleLivingLinks|data-memory-showcase/);assert.match(home,/data-memory-direct/);
 const achievements=f.open('achievements');assert.match(achievements,/共同成就/);assert.match(achievements,/初次同桌/);assert.doesNotMatch(achievements,/实际成就/);
});

test('love notes have a distinct readable page and a return to study',()=>{
 const f=fixture();assert.match(f.open('intimacy'),/恋爱手记/);
 assert.match(f.open('love-notes'),/id="coupleExtra"/);assert.match(f.shell.innerHTML,/返回书房/);assert.equal(f.rendered(),'love-notes');
 assert.doesNotMatch(fixture(false).open('love-notes'),/id="coupleExtra"/);
});

test('all dining furniture features lead to individual scoped pages',()=>{const f=fixture();for(const route of ['recipes','tastes','fridge','food-favorites','kitchen']){assert.match(f.open('life'),new RegExp('data-couple-link="'+route+'"'));assert.match(f.open(route),/id="coupleExtra"/);assert.match(f.shell.innerHTML,/返回餐厅/);assert.equal(f.rendered(),route);assert.doesNotMatch(fixture(false).open(route),/id="coupleExtra"/)}});
test('only anniversary screens build the full date list',()=>{
 const f=fixture();
 let reads=0;
 Object.defineProperty(f.state.dates[0],'title',{get(){reads++;return '纪念日专用标题'}});
 f.open('home');f.open('settings');f.open('gifts');
 assert.equal(reads,0);
 for(const section of ['future','settings-dates'])assert.match(f.open(section),/纪念日专用标题/);
});
