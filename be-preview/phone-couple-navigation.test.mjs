import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
const css=readFileSync(new URL('./phone-couple-meals.css',import.meta.url),'utf8');
const source=html.slice(html.indexOf('const coupleCategories='),html.indexOf('function beLoadOptionalPage'));
function fixture(active=true){
 const state={status:active?'active':'pending',inviter:'assistant',startDate:'2026-12-01',dates:[{id:'d',title:'相遇',date:'2026-12-01'}]};
 const nodes=new Map();
 const node=(k)=>{if(!nodes.has(k)){const attrs=new Map([['aria-expanded','false']]);nodes.set(k,{style:{},dataset:{},hidden:true,classList:{toggle(){}},prepend(){},addEventListener(){},focus(){},querySelector:node,querySelectorAll:()=>[],setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k)})}return nodes.get(k)};
 const shell={innerHTML:'',querySelector:node,querySelectorAll:()=>[]};
 const c={id:'c',name:'角色'},m={id:'m',name:'面具'};
 let rendered='';
 const ctx=vm.createContext({shell,coupleSelection:{cid:c.id,mid:m.id},coupleSection:'home',db:{cards:[c],masks:[m],coupleSpaces:{}},coupleScope:()=>({c,m,s:state}),pair:()=> 'c-m',esc:String,coupleDays:()=>14,coupleNextDate:x=>x,coupleDay:()=> '2026-12-14',coupleLabels:{pending:'待确认'},avatarMarkup:()=>'',coupleSnowMarkup:()=>'',coupleSaveDetails(){},coupleAddDate(){},coupleRemoveDate(){},document:{createElement:()=>({style:{}})},window:{__beCoupleSpace:{unread:()=>2},__beCoupleMeals:{mealRewardsMarkup:()=> '实际成就',mealWallet:()=>5}},beMountCoupleMealWall(){rendered='meals'},coupleRenderExtra(){rendered=ctx.coupleSection},coupleShowSection(section){ctx.coupleSection=section;vm.runInContext('beCouplePage()',ctx)}});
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
 heart.onclick();assert.equal(menu.hidden,false);assert.equal(heart.getAttribute('aria-expanded'),'true');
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
 assert.match(f.open('future'),/id="coupleDetails"/);assert.match(f.shell.innerHTML,/相遇/);
 assert.match(f.open('collection'),/data-couple-link="rewards"/);
 assert.match(f.open('meals'),/data-couple-link="life">‹ 共同生活/);assert.equal(f.rendered(),'meals');
 assert.match(f.open('daily'),/data-couple-link="memories">‹ 回忆收藏/);assert.equal(f.rendered(),'daily');
 assert.match(f.open('rewards'),/实际成就/);assert.match(f.shell.innerHTML,/data-couple-link="collection"/);
 assert.match(f.open('activity'),/data-couple-notice-count/);assert.equal(f.rendered(),'activity');
});
test('pending spaces keep invitation actions and cannot access category menu',()=>{
 const f=fixture(false),markup=f.open('home');assert.match(markup,/接受邀请/);assert.doesNotMatch(markup,/beCoupleHeartNav|data-couple-tab=/);
});

test('each active feature is owned by exactly one category; no redundant chat shortcut',()=>{
 const f=fixture(),categories=['intimacy','memories','life','future','collection'];
 const markup=categories.map(k=>f.open(k));
 const featureRoutes=markup.flatMap(m=>[...m.matchAll(/class="beCoupleFeature" data-couple-link="([^"]+)"/g)].map(x=>x[1]));
 assert.deepEqual(featureRoutes.sort(),['daily','meals','rewards']);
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
