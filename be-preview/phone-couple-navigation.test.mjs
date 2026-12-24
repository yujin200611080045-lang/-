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
 return {ctx,shell,node,state,open:section=>{ctx.coupleSection=section;vm.runInContext('beCouplePage()',ctx);return shell.innerHTML},rendered:()=>rendered};
}
test('heart is the single collapsed navigation and five equal areas put shared life in the middle',()=>{
 const f=fixture(),markup=f.open('home');
 const keys=[...markup.matchAll(/data-couple-tab="(.*?)"/g)].map(x=>x[1]);
 assert.deepEqual(keys,['intimacy','memories','life','future','collection']);
 assert.match(markup,/id="coupleCategoryMenu" hidden/);assert.match(markup,/class="beCoupleHeart"[^>]*aria-expanded="false"/);
 assert.doesNotMatch(markup,/beCoupleTabs/);assert.match(css,/grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
 const heart=f.node('.beCoupleHeart'),menu=f.node('.beCoupleCategoryMenu'),outside=f.node('.beCoupleMenuOutside');
 assert.equal(menu.hidden,true);assert.equal(outside.hidden,true);
 // Both the grid and click shield must be truly hidden (rather than merely flagged)
 // because an authored display:grid overrides the browser's default hidden style.
 assert.match(css,/\.beCoupleCategoryMenu\[hidden\],#shell \.beCouplePage \.beCoupleMenuOutside\[hidden\]\{display:none!important;pointer-events:none!important\}/);
 assert.match(css,/\.beCoupleCategoryMenu:not\(\[hidden\]\)\{display:grid/);
 heart.onclick();assert.equal(menu.hidden,false);assert.equal(outside.hidden,false);assert.equal(heart.getAttribute('aria-expanded'),'true');
 heart.onclick();assert.equal(menu.hidden,true);assert.equal(outside.hidden,true);assert.equal(heart.getAttribute('aria-expanded'),'false');
 heart.onclick();assert.equal(menu.hidden,false);assert.equal(outside.hidden,false);
 outside.onclick();assert.equal(menu.hidden,true);assert.equal(heart.getAttribute('aria-expanded'),'false');
 heart.onclick();f.node('.beCouplePage').onkeydown({key:'Escape',preventDefault(){}});assert.equal(menu.hidden,true);
});
test('all five independently rendered pages retain real feature links and selected category',()=>{
 const f=fixture();
 const expected={intimacy:'双向信箱',memories:'旅行冰箱贴',life:'领养宠物',future:'纪念日',collection:'积分与成就'};
 for(const [section,title] of Object.entries(expected)){
  const markup=f.open(section);assert.match(markup,new RegExp('data-couple-section="'+section+'"'));assert.ok(markup.includes(title));assert.match(markup,new RegExp('data-couple-tab="'+section+'" aria-current="page"'));
 }
 assert.match(f.open('life'),/data-couple-link="meals"/);
 assert.match(f.open('memories'),/data-couple-link="daily"/);
 assert.doesNotMatch(f.open('future'),/id="coupleDetails"|data-remove=/);assert.match(f.shell.innerHTML,/相遇/);
 assert.match(f.open('collection'),/data-couple-link="rewards"/);
 assert.doesNotMatch(f.open('meals'),/beCoupleBackLink/);assert.equal(f.rendered(),'meals');
 assert.doesNotMatch(f.open('daily'),/beCoupleBackLink/);assert.equal(f.rendered(),'daily');
 assert.match(f.open('rewards'),/实际成就/);assert.match(f.shell.innerHTML,/data-couple-tab="collection" aria-current="page"/);
 assert.doesNotMatch(f.open('activity'),/data-couple-notice-count/);assert.equal(f.rendered(),'activity');
});
test('pending spaces keep invitation actions and cannot access category menu',()=>{
 const f=fixture(false),markup=f.open('home');assert.match(markup,/接受邀请/);assert.doesNotMatch(markup,/beCoupleHeartNav|data-couple-tab=/);
});

test('each active feature is owned by exactly one category; no redundant chat shortcut',()=>{
 const f=fixture(),categories=['intimacy','memories','life','future','collection'];
 const markup=categories.map(k=>f.open(k));
 const featureRoutes=markup.flatMap(m=>[...m.matchAll(/class="beCoupleFeature" data-couple-link="([^"]+)"/g)].map(x=>x[1]));
 assert.deepEqual(featureRoutes.sort(),['daily','gifts','meals','pets','rewards','settings-linked']);
 assert.equal(new Set(featureRoutes).size,featureRoutes.length);
 assert.doesNotMatch(markup.join(''),/coupleGoChat\(\)|两个人的聊天|去找对方说说话|餐食照片墙|心事角落|关系修复|恋爱档案|专属纪念物<\/strong>|积分兑换<\/strong>/);
 assert.match(f.open('life'),/饭菜分享 · 食物手账与照片墙/);
 assert.match(f.open('memories'),/照片与回忆/);
 assert.match(f.open('future'),/共享日历、旅行与约会安排/);
 assert.match(f.open('intimacy'),/互写信件、悄悄话与心事/);
 assert.match(f.open('collection'),/礼物收藏/);
 // A not-yet-opened space may still need the invitation-specific chat action.
 assert.match(fixture(false).open('home'),/coupleGoChat\(\)/);
});

test('home displays existing dates, gifts, unlocked achievements and photos but no editing controls',()=>{
 const f=fixture(),markup=f.open('home');
 for(const label of ['值得纪念的日子','相遇','礼物展示','手工围巾','初次同桌','第一次约会'])assert.ok(markup.includes(label),label);
 assert.doesNotMatch(markup,/<form|data-gift-form|data-gift-remove|data-remove=|未解锁的成就|beCoupleHeading|beCoupleBackLink|beCoupleNoticeLink|beCoupleAppearance/);
 assert.match(markup,/data-couple-link="home" aria-current="page"/);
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
 assert.match(home,/data-couple-link="settings"[^>]*>设置<\/button>/);
 assert.doesNotMatch(home,/data-couple-link="appearance"|>空间美化<\/button>/);
 const settings=f.open('settings');
 for(const section of ['appearance','settings-linked','settings-dates','settings-gifts','settings-daily','settings-meals','settings-pets'])assert.match(settings,new RegExp('data-couple-link="'+section+'"'));
 assert.match(settings,/data-couple-autonomy/);
 assert.match(f.open('settings-linked'),/仅互通该角色绑定面具的聊天 APP 账号/);
 assert.doesNotMatch(fixture(false).open('settings-linked'),/登录对方账号/);
 assert.match(settings,/data-couple-link="settings" aria-current="page"/);
 assert.doesNotMatch(f.open('activity'),/data-couple-autonomy/);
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
