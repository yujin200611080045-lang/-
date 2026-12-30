import test from 'node:test';
import assert from 'node:assert/strict';
import {parseOffstage,offstageMessages,offstageSchedule,timelineMinute,timelineLayout,hereDayKey,hereCalendarMonth,hereShiftMonth,hereHistoryDays} from './phone-offstage.mjs';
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

test('director arrangements are private pending metadata until a supported article is saved',()=>{
 const h=core.enable(null,scope,true);
 const pending=core.addDirectorEntry(h,scope,{mode:'event',text:'遇见小提琴手',delay:0},{id:'d1',time});
 assert.equal(core.directorRecords(pending,scope)[0].status,'pending');
 assert.deepEqual(core.view(pending,scope).state.personalLife,core.view(h,scope).state.personalLife);
 assert.deepEqual(core.directorRecords(pending,{...scope,maskId:'other'}),[]);
 const bad={...article,director:{id:'d1',status:'declined',evidence:'遇到了小提琴手林岚'}};
 assert.equal(core.recordOffstage(pending,scope,{id:'bad',time,article:bad,directorId:'d1'}),pending);
 const good={...article,director:{id:'d1',status:'applied',evidence:'遇到了小提琴手林岚'}};
 const next=core.recordOffstage(pending,scope,{id:'realized',time,article:good,directorId:'d1'});
 assert.equal(core.directorRecords(next,scope)[0].status,'applied');assert.equal(core.directorRecords(next,scope)[0].articleId,'realized');
 assert.equal(core.recordOffstage(next,scope,{id:'duplicate',time,article:good,directorId:'d1'}),next);
 assert.equal(core.cancelDirectorEntry(next,scope,'d1',time),next);
});
test('scheduled and cancelled directives cannot be realized early or after cancellation',()=>{
 const h=core.enable(null,scope,true);
 const pending=core.addDirectorEntry(h,scope,{mode:'possibility',text:'认识一位新朋友',delay:30},{id:'d2',time});
 const a={...article,director:{id:'d2',status:'declined',evidence:'遇到了小提琴手林岚'}};
 assert.equal(core.recordOffstage(pending,scope,{id:'early',time,article:a,directorId:'d2'}),pending);
 const cancelled=core.cancelDirectorEntry(pending,scope,'d2',time);
 assert.equal(core.directorRecords(cancelled,scope)[0].status,'cancelled');
 assert.equal(core.recordOffstage(cancelled,scope,{id:'late',time:'2026-12-17T09:00:00Z',article:a,directorId:'d2'}),cancelled);
 assert.match(offstageMessages({director:{id:'d2'}}).map(m=>m.content).join('\n'),/不是已发生的经历/);
 assert.doesNotMatch(offstageMessages({})[0].content,/当前待演绎的导演安排/);
});

test('only evidenced new offstage experiences enter slow reflection, with no user utterance',()=>{
 const h=core.enable(null,scope,true),quote='他在工作室遇到了小提琴手林岚';
 const parsed=parseOffstage(JSON.stringify({action:'publish',nextMinutes:60,article:{...article,experience:{evidence:quote}}})).article;
 assert.equal(parsed.experience.evidence,quote);
 const bad=parseOffstage(JSON.stringify({action:'publish',nextMinutes:60,article:{...article,experience:{evidence:'不存在的正文'}}})).article;
 assert.equal(bad.experience,undefined);
 const old=core.recordOffstage(h,scope,{id:'old',time,article:bad});
 assert.equal(core.reflectionProgress(old,scope).pending,0);
 const next=core.recordOffstage(old,scope,{id:'new',time,article:parsed});
 assert.equal(core.reflectionProgress(next,scope).pending,1);
 const plan=core.reflectionPlan(next,scope,true);
 assert.deepEqual(plan.sourceEventIds,['new']);
 assert.deepEqual(plan.events[0].observed,[{actor:'role',text:quote,kind:'offstage-perception'}]);
 assert.equal(plan.events[0].offstagePerception.notDialogue,true);
 assert.equal(core.reflectionProgress(next,{...scope,maskId:'other'}).pending,0);
 assert.equal(core.recordOffstage(next,scope,{id:'new',time,article:parsed}),next);
});

test('offstage uses ordered system identity layers and a separate live context, or one compatible system',()=>{
 const identity=core.roleIdentityMaterial({name:'角色',persona:'原始人设',examples:'语言例句',worldBefore:'前置世界书',worldAfter:'后置世界书',purpose:'offstage'});
 const ctx={roleName:'角色',personalLife:{activity:'练琴'},director:{id:'d'}};
 for(const layout of ['layered-v1','single-v1']){
  const m=offstageMessages(ctx,{identity,layout});
  assert.equal(m.filter(r=>r.role==='system').length,layout==='layered-v1'?2:1);
  assert.equal(m.at(-1).role,'user');
  const stable=m[0].content;
  assert.ok(stable.indexOf('前置世界书')<stable.indexOf('原始人设'));
  assert.ok(stable.indexOf('原始人设')<stable.indexOf('后置世界书'));
  assert.match(stable,/语言例句/);assert.match(stable,/叙事主体/);
  assert.doesNotMatch(stable,/只以此人的身份与当前聊天对象交流/);
  assert.match(m.at(-2).content,/练琴/);
  assert.match(m.at(-2).content,/当前待演绎的导演安排/);
 }
 assert.match(core.roleIdentityMaterial({name:'角色'}),/当前回复身份/);
});

test('timeline uses exact minute positions, collision lanes, and keeps non-today or undated events separate',()=>{
 assert.equal(timelineMinute('08:18'),498);
 assert.equal(timelineMinute('00:00'),0);
 assert.equal(timelineMinute('23:59'),1439);
 assert.equal(timelineMinute('24:00'),null);
 assert.equal(timelineMinute('12-18 09:00'),null);
 const a=timelineLayout([
  {id:'a',time:'08:00–09:00'},{id:'b',time:'08:30–09:30'},{id:'c',time:'11:00'},
  {id:'d',time:'未定'},{id:'e',time:'12-18 09:00'},{id:'f',time:'09:00',sameDay:false}]);
 assert.deepEqual(a.events.map(r=>[r.id,r.startMinute,r.endMinute,r.lane]),[['a',480,540,0],['b',510,570,1],['c',660,null,0]]);
 assert.equal(a.laneCount,2);
 assert.equal(a.other.length,3);
 assert.equal(timelineLayout([]).laneCount,1);
});

test('offstage accepts harmless format deviations without inventing a fictional article',()=>{
 const a={action:'publish',nextMinutes:'30',article:{...article,tags:['daily']}};
 assert.equal(parseOffstage(JSON.stringify(a)).minutes,30);
 assert.equal(parseOffstage('```json\n'+JSON.stringify(a)+'\n```').article.title,article.title);
 assert.equal(parseOffstage('结果：\n'+JSON.stringify(a)).article.title,article.title);
 assert.equal(parseOffstage(JSON.stringify({article:a.article})).minutes,120);
 assert.deepEqual(parseOffstage('{"action":"wait"}'),{minutes:120});
 for(const raw of ['{"reply":"你好"}','{"action":"publish"}','{"action":"wait","article":{}}','{"action":"wait"}\n{"action":"publish"}','{"action":"publish","article":']){
  assert.throws(()=>parseOffstage(raw),{code:'OFFSTAGE_FORMAT'});
 }
 assert.match(offstageMessages({},{identity:'只返回聊天气泡'}).at(-1).content,/优先于资料中的聊天格式/);
});

test('life calendar groups accepted records by role-local date and does not display future days',()=>{
 const r={id:'r',time:'2026-12-17T00:30:00Z',text:'练琴',kind:'personal'};
 const a={id:'a',time:'2026-12-17T12:00:00Z',title:'日常'};
 assert.equal(hereDayKey(r.time,'America/Los_Angeles'),'2026-12-16');
 assert.equal(hereCalendarMonth('2028-02').filter(Boolean).length,29);
 assert.equal(hereShiftMonth('2026-12',1),'2027-01');
 const days=hereHistoryDays([r],[a],'America/Los_Angeles','2026-12-16');
 assert.equal(days.size,1);
 assert.equal(days.get('2026-12-16').records[0],r);
 assert.equal(days.has('2026-12-17'),false);
});

test('primary domain is exclusive for filtering while historical tags remain intact',async()=>{
 const {offstageCategories,offstagePrimary,offstageLabels,offstageTags,offstageQualities}=await import('./offstage-data.mjs');
 assert.deepEqual(Object.values(offstageCategories),['生活','学业与事业','人际关系','情感','兴趣与创造','内心世界']);
 const old={kind:'daily',tags:['daily','social','unexpected']};
 assert.equal(offstagePrimary(old),'daily');assert.deepEqual(offstageTags(old),['daily','social']);
 assert.deepEqual(offstageLabels(old),['生活','意外']);
 assert.deepEqual(offstageQualities({kind:'unexpected'}),['unexpected']);
 const fresh=parseOffstage(JSON.stringify({action:'publish',article:{...article,kind:undefined,tags:['social'],qualities:['encounter']}})).article;
 const h=core.enable(null,scope,true),next=core.recordOffstage(h,scope,{id:'quality-1',time,article:fresh});
 assert.deepEqual(core.offstageArticles(next,scope)[0].qualities,['encounter']);
 assert.deepEqual(offstageLabels(core.offstageArticles(next,scope)[0]),['人际关系','偶遇']);
});
test('routine push cooldown is per role and never suppresses important, social, director or manual notifications',async()=>{
 const {offstageNotificationPolicy}=await import('./phone-offstage.mjs');
 const now=Date.parse(time),lastRoutinePushAt=now-60*60000,opts={now,lastRoutinePushAt};
 assert.equal(offstageNotificationPolicy({kind:'daily'},opts).notify,false);
 assert.equal(offstageNotificationPolicy({kind:'daily'},{now,lastRoutinePushAt:now-720*60000}).notify,true);
 assert.equal(offstageNotificationPolicy({kind:'daily'},{now}).notify,true);
 for(const a of [{kind:'social'},{kind:'daily',qualities:['unexpected']},{kind:'daily',social:[{action:'interact'}]},{kind:'creative'}])assert.equal(offstageNotificationPolicy(a,opts).notify,true);
 assert.equal(offstageNotificationPolicy({kind:'daily'},{...opts,manual:true}).notify,true);
 assert.equal(offstageNotificationPolicy({kind:'daily'},{...opts,director:true}).notify,true);
});

test('Here reuses configured acquaintance identity across encounters without inventing first meeting',()=>{
 const persona='林岚是我的小提琴手朋友。';
 let hub=core.enable(null,scope,true);
 hub=core.initializeRoleFoundation(hub,scope.roleId,{persona,raw:JSON.stringify({social_edges:[{from:'self',to:'林岚',type:'friend',label:'朋友',quote:persona,note:'我的朋友'}]}),time,id:'card'});
 const id=core.phoneSocialGraph(hub,scope,persona,'玩家').people.find(p=>p.name==='林岚').id;
 const a={...article,tags:['social'],social:[{action:'interact',id,encounter:'和林岚讨论音乐',impression:'专业',evidence:'遇到了小提琴手林岚'}]};
 hub=core.recordOffstage(hub,scope,{id:'known-1',time,article:a,rolePersona:persona,peerName:'玩家'});
 let life=core.view(hub,scope).state.personalLife.social;
 assert.equal(life.people.length,1);assert.equal(life.people[0].networkId,id);assert.equal(life.people[0].firstMetAt,null);assert.equal(life.people[0].firstRecordedAt,time);
 hub=core.recordOffstage(hub,scope,{id:'known-2',time:'2026-12-18T08:00:00Z',article:a,rolePersona:persona,peerName:'玩家'});
 life=core.view(hub,scope).state.personalLife.social;
 assert.equal(life.people.length,1);assert.equal(life.encounters.length,2);
 assert.equal(core.phoneSocialGraph(hub,scope,persona,'玩家').people.filter(p=>p.name==='林岚').length,1);
 const bad={...a,social:[{...a.social[0],id:'unknown'}]};
 hub=core.recordOffstage(hub,scope,{id:'known-3',time:'2026-12-19T08:00:00Z',article:bad,rolePersona:persona,peerName:'玩家'});
 assert.equal(core.view(hub,scope).state.personalLife.social.encounters.length,2);
});
test('social opportunity context measures recorded contact and not invented first meetings',async()=>{
 const {hereSocialContext}=await import('./phone-offstage.mjs');
 const ctx=hereSocialContext({instant:time,personalLife:{social:{people:[{id:'p',name:'林岚',networkId:'known',firstMetAt:null,firstRecordedAt:time,lastMetAt:time}],encounters:[{personId:'p',time}]}},socialNetwork:{people:[{id:'known',name:'林岚'}]},roleSchedule:{today:[{title:'排练'}]},previous:[{time,kind:'social'}]});
 assert.equal(ctx.people[0].visibleEncounterCount,1);assert.equal(ctx.recentNewContacts,0);assert.equal(ctx.recordedSocialChaptersLast7Days,1);assert.equal(ctx.opportunities[0].title,'排练');
 assert.match(offstageMessages({instant:time})[0].content,/不按天数或固定概率创造新人/);
});

test('quiet checks back off, ordinary schedule does not override, director remains exact',async()=>{
 const {hereNextCheck}=await import('./phone-offstage.mjs'),now=Date.parse(time),min=60000;
 assert.equal(hereNextCheck(now,15),now+90*min);
 assert.equal(hereNextCheck(now,15,{quiet:1}),now+90*min);
 assert.equal(hereNextCheck(now,15,{quiet:2}),now+120*min);
 assert.equal(hereNextCheck(now,15,{quiet:3}),now+150*min);
 assert.equal(hereNextCheck(now,15,{quiet:3,nextDirectorAt:now+10*min}),now+10*min);
 assert.equal(hereNextCheck(now,15,{quiet:3,nextImportantAt:now+15*min}),now+30*min);
});
test('only appointments and dated exceptions wake Here at schedule boundaries',async()=>{
 const {nextScheduleAt}=await import('./role-schedule.mjs');
 const entries=[{id:'routine',kind:'routine',start:'09:00',end:'09:30',days:[4],date:null},{id:'meeting',kind:'appointment',start:'11:00',end:'12:00',days:[4],date:null}];
 assert.equal(nextScheduleAt({entries},time,'UTC'),Date.parse('2026-12-17T09:00:00Z'));
 assert.equal(nextScheduleAt({entries},time,'UTC',{offstage:true}),Date.parse('2026-12-17T11:00:00Z'));
 assert.equal(nextScheduleAt({entries:entries.slice(0,1)},time,'UTC',{offstage:true}),null);
});
test('Here sends bounded social projection while counting entire local history',async()=>{
 const {hereModelContext}=await import('./phone-offstage.mjs');
 const people=Array.from({length:60},(_,i)=>({id:'p'+i,name:'人物'+i,context:'同事',firstMetAt:time,lastMetAt:time}));
 const encounters=people.map(p=>({personId:p.id,time,text:'LOCAL_RAW_HISTORY'}));
 const history=Array.from({length:30},()=>({time,kind:'social',body:'LOCAL_RAW_CHAPTER'}));
 const ctx=hereModelContext({instant:time,personalLife:{activity:{name:'人物59'}},socialHistory:{people,encounters},chapterHistory:history,fullSocialGraph:{people},previous:history.slice(0,6).map(({body,...p})=>p)});
 assert.equal(ctx.socialContext.people.length,12);assert.equal(ctx.socialContext.known.length,20);
 assert.equal(ctx.socialContext.people[0].name,'人物59');assert.equal(ctx.socialContext.recentNewContacts,60);assert.equal(ctx.socialContext.recordedSocialChaptersLast7Days,30);
 assert.equal(ctx.socialHistory,undefined);assert.equal(ctx.chapterHistory,undefined);assert.equal(ctx.fullSocialGraph,undefined);
 assert.doesNotMatch(JSON.stringify(ctx),/LOCAL_RAW_CHAPTER/);
});

test('recent daily chapters change the brief without overriding director',async()=>{
 const {hereFocus,hereNextCheck}=await import('./phone-offstage.mjs');
 const chapterHistory=['social','daily','daily'].map(kind=>({kind,tags:[kind]}));
 assert.match(hereFocus({chapterHistory}),/起居只作背景/);
 assert.equal(hereFocus({chapterHistory,director:{id:'d'}}),'');
 assert.equal(hereNextCheck(0,10080,{quiet:3}),240*60000);
});
