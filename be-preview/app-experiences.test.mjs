import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as api from './phone-offline.mjs';
const legacy=readFileSync(new URL('./phone-core-legacy.js',import.meta.url),'utf8');
const time='2025-02-01T12:00:00Z',cutoff=Date.parse(time),scope={roleId:'a',maskId:'b',active:true,cutoff,historical:true};
const row=(id,text=id,props={})=>({id,text,time,...props});
const home={id:'1',action:'钓鱼',ended:cutoff,participants:['card:a','mask:b'],result:'completed'};
test('shared timeline has visible, dated, deduplicated app events only',()=>{
 const data={...scope,space:[row('couple-meal:1'),row('couple-meal:1'),row('couple-love-note:1','心事'),row('couple-dates'),row('shared-film:1','明天',{editedAt:'2025-02-02'}),row('couple-post:1','未知',{time:''}),row('pet:1','成年',{basis:'情侣空间宠物档案'})],
 games:[row('gomoku:1','我和对方下了五子棋')],home:[home,home,{...home,id:'2',result:'failed'},{...home,id:'3',ended:cutoff+1}],
 works:[row('creative-draft:1','草稿'),row('creative-shared:1','私密创作内容')],commissions:[row('commission-memory-1','委托内心')]};
 const v=api.appExperienceView(data);
 assert.equal(v.shared.length,6);assert.doesNotMatch(JSON.stringify(v.shared),/心事|明天|未知|成年|草稿|私密创作内容|委托内心/);
 assert(v.memory.some(r=>r.text==='心事'));
 const snap=api.experienceTimelineSnapshot({},[],{cutoff,sharedRecords:v.shared});
 assert.equal(snap.apps.length,6);assert.equal(snap.couple.length,2);
 for(const mode of ['online','offline']){
 const out=api.timelineContextWindow(snap,'钓鱼 五子棋',{mode}).text;
 assert.match(out,/此前家园/);assert.match(out,/此前五子棋/);assert.doesNotMatch(out,/此前线下相处/);
 }
 assert.equal(api.appExperienceView({...data,cutoff:cutoff-1}).shared.length,0);
 assert.equal(api.appExperienceView({...data,active:false}).memory.filter(r=>r.id.startsWith('couple')).length,0);
 for(const diff of [{maskId:'z'},{roleId:'z'}])assert.equal(api.appExperienceView({...scope,...diff,home:[home]}).shared.length,0);
});
test('scoped read reflects deleted games, other roles and disabled spaces',()=>{
 const pick=(a,b)=>legacy.slice(legacy.indexOf('function '+a+'('),legacy.indexOf('\n}',legacy.indexOf('function '+a+'('))+2);
 const game=legacy.split('\n').find(l=>l.startsWith('function beGomokuMemory('));
 const profile=legacy.split('\n').filter(l=>/^function (?:beRoleProfile(?:Data|Moments|Questions)|beAnonymousRows)\(/.test(l)).join('\n');
 const db={coupleSpaces:{ab:{status:'active',mealBook:[row('couple-meal:x')]}},cognitiveHub:{lifeProfiles:{a:{sharedExperiences:[home]}}}};
 const read=new Function('window','db','pair','beCreativeMemory',[game,profile,pick('beAppExperienceView'),'return beAppExperienceView'].join('\n'))({__beOffline:api,__beCoupleMeals:{mealMemoryMaterials:b=>b}},db,(c,m)=>c.id+m.id,()=>[]);
 const c={id:'a'},m={id:'b',gomokuGames:[{id:1,cid:'a',time},{id:2,cid:'x',time}]};
 assert.equal(read(c,m).shared.length,3);m.gomokuGames=[];db.coupleSpaces.ab.status='closed';
 assert.deepEqual(read(c,m).shared.map(r=>r.source),['homestead']);assert.equal(read(c,{id:'x'}).shared.length,0);
 const post={id:'p',text:'角色公开动态',createdAt:time};
 db.roleProfiles={ab:{moments:[post,post]},ax:{moments:[{...post,text:'另一个面具的动态'}]},xb:{moments:[{...post,text:'另一个角色的动态'}]}};
 const visible=read(c,m).shared.filter(r=>r.source==='moment');
 assert.equal(visible.length,1);
 assert.match(visible[0].text,/角色公开动态/);
 assert.doesNotMatch(visible[0].text,/另一个/);
 assert.deepEqual(visible[0].provenance.scope,{roleId:'a',maskId:'b',branchId:'ab'});
 m.moments=[{...post,text:'当前面具公开动态',images:['private-image-payload']},{...post,text:'当前面具重复动态'}];
 const maskPosts=read(c,m).shared.filter(r=>r.source==='mask-moment');
 assert.equal(maskPosts.length,1);
 assert.match(maskPosts[0].text,/当前面具公开动态/);
 assert.match(maskPosts[0].knownText,/角色是否已读未知/);
 assert.doesNotMatch(JSON.stringify(maskPosts),/private-image-payload|另一个面具/);
 assert.deepEqual(maskPosts[0].provenance.scope,{roleId:'a',maskId:'b',branchId:'ab'});
 assert.equal(read(c,{id:'x',moments:[]}).shared.some(r=>r.source==='mask-moment'),false);
 db.roleProfiles.ab.moments=[];
 assert.equal(read(c,m).shared.some(r=>r.source==='moment'),false);
 assert.equal(read(c,m).shared.some(r=>r.source==='mask-moment'),true);
 m.moments=[];
 assert.equal(read(c,m).shared.some(r=>r.source==='mask-moment'),false);
 const qa={id:'qa',question:'匿名提问',answer:'角色公开回答',time,answeredAt:time};
 db.roleProfiles.ab.questions=[qa,{...qa,id:'pending',question:'未公开问题',answer:null}];
 db.roleProfiles.ax.questions=[{...qa,answer:'另一个分支的回答'}];
 db.anonymousQA={b:[{...qa,answer:'当前面具的公开回答',cid:'hidden-role',replyId:'hidden-reply'}],x:[{...qa,answer:'其他面具的回答'}]};
 const questions=read(c,m).shared.filter(r=>r.source==='anonymous-qa');
 assert.deepEqual(questions.map(r=>r.id),['anonymous-qa:role:qa','anonymous-qa:mask:qa']);
 assert.match(questions[0].text,/我的公开回答：角色公开回答/);
 assert.match(questions[1].text,/对方的公开回答：当前面具的公开回答/);
 assert.doesNotMatch(JSON.stringify(questions),/未公开|另一个分支|其他面具|hidden-role|hidden-reply/);
 delete db.anonymousQA.b;
 db.roleProfiles.ab.questions=[];
 assert.equal(read(c,m).shared.some(r=>r.source==='anonymous-qa'),false);
});
