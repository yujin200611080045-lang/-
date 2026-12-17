import test from 'node:test';
import assert from 'node:assert/strict';
import {parseOffstage,offstageMessages,offstageSchedule} from './phone-offstage.mjs';
import {CognitiveCore as core} from './cognitive-core.mjs';
const scope={roleId:'r',maskId:'m',branchId:'b'},time='2026-12-17T08:00:00Z';
const article={title:'一个新的朋友',thread:'工作室',kind:'dramatic',reason:'意外相遇',summary:'我在工作室认识了小提琴手林岚。',body:'他在工作室遇到了小提琴手林岚，交换了姓名。'+'他们谈论音乐，决定下次共同排练。'.repeat(18),social:[{action:'meet',name:'林岚',context:'小提琴手',encounter:'在工作室相识',impression:'专业',evidence:'遇到了小提琴手林岚'}]};
test('wait does not generate an article; publish validates concrete evidence',()=>{
 assert.deepEqual(parseOffstage('{"action":"wait","nextMinutes":40}'),{minutes:40});
 const result=parseOffstage(JSON.stringify({action:'publish',nextMinutes:30,article:{...article,social:[...article.social,{action:'meet',name:'虚构',evidence:'不存在的证据'}]}}));
 assert.equal(result.article.social.length,1);assert.equal(result.article.title,article.title);
 assert.throws(()=>parseOffstage('{"action":"publish","nextMinutes":30}'));
 assert.match(offstageMessages({})[0].content,/不捏造用户参与/);
});
test('one saved fictional article creates one life encounter and remains scoped',()=>{
 const h=core.enable(null,scope,true),next=core.recordOffstage(h,scope,{id:'offstage-1',time,article});
 assert.equal(core.offstageArticles(next,scope).length,1);
 assert.equal(core.view(next,scope).state.personalLife.social.people[0].name,'林岚');
 assert.deepEqual(core.offstageArticles(next,{...scope,maskId:'other'}),[]);
 assert.equal(core.recordOffstage(next,scope,{id:'offstage-1',time,article}),next);
 assert.equal(core.recordOffstage(null,scope,{id:'offstage-2',time,article}),null);
});

test('multi-tag daily articles persist, with old classifications still accepted',()=>{
 const a={...article,kind:undefined,tags:['daily','social','daily','invalid']};
 const parsed=parseOffstage(JSON.stringify({action:'publish',nextMinutes:60,article:a})).article;
 assert.deepEqual(parsed.tags,['daily','social']);assert.equal(parsed.kind,'daily');
 const hub=core.enable(null,scope,true),next=core.recordOffstage(hub,scope,{id:'daily-1',time,article:parsed});
 assert.deepEqual(core.offstageArticles(next,scope)[0].tags,['daily','social']);
 assert.match(offstageMessages({})[0].content,/平凡但有具体细节/);
});
test('only evidenced changes in offstage update existing cognitive schedule',()=>{
 const hub=core.enable(null,scope,true);
 const a={...article,tags:['daily'],body:article.body+'他决定一小时后去图书馆。',lifeUpdate:{plans:[{action:'create',text:'去图书馆',dueInMinutes:60,evidence:'决定一小时后去图书馆'},{action:'create',text:'假的计划',evidence:'不存在'}]}};
 const next=core.recordOffstage(hub,scope,{id:'plan-1',time,article:a}),life=core.view(next,scope).state.personalLife;
 assert.equal(life.plans.length,1);assert.equal(life.plans[0].text,'去图书馆');
 const after=offstageSchedule(life,'2026-12-17T10:00:00Z','UTC');assert.equal(after.rows[0].status,'待确认');
 assert.equal(life.plans[0].status,'planned');
});
test('schedule shows actual plans and overdue activities without inventing completion',()=>{
 const life={activity:{id:'a',name:'练琴',status:'active',startedAt:'2026-12-17T07:00:00Z',updatedAt:'2026-12-17T07:00:00Z',expectedEnd:'2026-12-17T08:00:00Z'},plans:[{id:'p',text:'排练',status:'planned',dueAt:'2026-12-17T10:00:00Z',updatedAt:'2026-12-17T07:00:00Z'}]};
 const rows=offstageSchedule(life,'2026-12-17T09:00:00Z','Europe/Paris').rows;
 assert.equal(rows[0].status,'待确认');assert.equal(rows[1].time,'11:00');assert.equal(rows[1].status,'计划');
 assert.deepEqual(offstageSchedule({},time,'UTC').rows,[]);
});
