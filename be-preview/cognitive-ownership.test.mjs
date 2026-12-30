import assert from 'node:assert/strict';
import test from 'node:test';
import {CognitiveCore as C,StateStore as S} from './cognitive-core.mjs';
import {roleFoundationMessages,buildRoleFoundation,scopedLife,readRoleFoundation} from './cognitive-ownership.mjs';
const persona='喜欢独处，热爱画画，重视独立性。与{{user}}的秘密约定。',t='2026-12-11T00:00:00Z',later='2026-12-11T00:01:00Z',old='2026-12-10T00:00:00Z',a={roleId:'r',maskId:'a',branchId:'a'},b={roleId:'r',maskId:'b',branchId:'b'},fork={roleId:'fork',maskId:'a',branchId:'fork'};
const raw=JSON.stringify({personality:[{text:'重视独立性',quote:'重视独立性'},{text:'错误材料',quote:'不存在'}],interests:[{text:'画画',quote:'热爱画画'}],personalNeeds:[{text:'独处',quote:'喜欢独处'}],personalGoals:[{text:'与用户的约定',quote:'与{{user}}的秘密约定'}],relationships:[{text:'不应保留',quote:'重视独立性'}]});
const msg=roleFoundationMessages(persona);
assert.equal(JSON.parse(msg[1].content).persona,persona);
let h=C.enable(null,a,true);h=C.enable(h,b,true);h=C.enable(h,fork,true);
const before=S.read(h,a).state;
h=C.initializeRoleFoundation(h,'r',{persona,raw,time:t,id:'foundation'});
assert.deepEqual(S.read(h,a).state,before);
assert.equal(C.view(h,a,persona).roleFoundation.status,'ready');
assert.equal(C.view(h,b,persona).roleFoundation.data.personality.length,1);
assert.equal(C.view(h,b,persona).roleFoundation.data.personalGoals.length,0);
assert.equal(C.view(h,b,persona).roleFoundation.data.relationships,undefined);
assert.equal(C.view(h,fork,persona).roleFoundation.status,'missing');
assert.equal(C.view(h,a,persona+'修改').roleFoundation.status,'stale');
assert.equal(readRoleFoundation(h,'r',persona,old).status,'not-yet-available');
assert.throws(()=>buildRoleFoundation('r',persona,'{}',t,'empty'),/没有通过/);
const pa=C.prepare(h,a,'画画',later,0,{rolePersona:persona}),pb=C.prepare(h,b,'画画',later,0,{rolePersona:persona});
assert.equal(pa.context.roleFoundation.id,pb.context.roleFoundation.id);
assert.ok(pa.instruction.includes('roleFoundation'));
assert.equal(C.prepare(h,fork,'画画',later,0,{rolePersona:persona}).context.roleFoundation,undefined);
assert.equal(C.prepare(h,a,'画画',later,0,{rolePersona:'新角色卡'}).context.roleFoundation,undefined);
assert.equal(C.replayContext(h,a,'画画',old,{rolePersona:persona}).roleFoundation,undefined);
h=C.commit(h,a,{id:'private-a',source:'chat',time:later,chatIndex:0,replyId:'ra',messageIds:['ua','ra'],observed:[{actor:'mask',text:'私密经历甲'},{actor:'role',text:'记住了'}],audit:{parse:'ok',context:pa.context}},{emotion_delta:[{label:'开心',delta:20,reason:'聊天'}],event_update:{importance:50}});
assert.equal(S.read(h,b).events.length,0);
assert.equal(S.read(h,b).state.emotion.length,0);
assert.equal(C.view(h,a,persona).roleFoundation.id,'foundation');
h={...h,lifeProfiles:{r:{mode:'auto',preferences:{base:1,privateName:42},frequency:{base:2},lifeState:{name:'甲私密生活'},history:[{reason:'甲隐私'}],sharedExperiences:[{id:'aa',action:'一起看书',result:'completed',participants:['card:r','mask:a'],ended:Date.parse(t)},{id:'bb',action:'一起做饭',result:'completed',participants:['card:r','mask:b'],ended:Date.parse(t)},{id:'xx',action:'其他角色',result:'completed',participants:['card:other','mask:a'],ended:Date.parse(t)},{id:'future',action:'未来',result:'completed',participants:['card:r','mask:a'],ended:Date.parse(later)+1}]}}};
const la=scopedLife(h,a,later),lb=scopedLife(h,b,later);
assert.deepEqual(la.sharedExperiences.map(x=>x.id),['aa']);
assert.deepEqual(lb.sharedExperiences.map(x=>x.id),['bb']);
assert.equal(la.lifeState,undefined);
assert.equal(la.history,undefined);
assert.equal(la.preferences.privateName,undefined);
assert.equal(scopedLife(h,a,old,{historical:true}),null);
assert.equal(scopedLife(h,a,later,{historical:true}).preferences,undefined);
assert.deepEqual(C.prepare(h,b,'今天',later,0,{rolePersona:persona}).context.aesthetic.sharedExperiences.map(x=>x.id),['bb']);
assert.equal(C.view(C.remove(h,'r','a'),b,persona).roleFoundation.status,'ready');
assert.equal(C.view(C.remove(h,'r'),b,persona).roleFoundation.status,'missing');

const compactPersona='我喜欢画画。我的姐姐陈姐与小李是同事。';
const compact=roleFoundationMessages(compactPersona,{networkOnly:true});
assert.ok(compact[0].content.includes('[from,to,type,label,quote'));
assert.ok(!compact[0].content.includes('personality'));
assert.equal(JSON.parse(compact[1].content).persona,compactPersona);
let compactHub=C.initializeRoleFoundation(null,'r',{persona:compactPersona,time:t,id:'original',raw:JSON.stringify({interests:[{text:'画画',quote:'我喜欢画画'}]})});
compactHub=C.initializeRoleFoundation(compactHub,'r',{persona:compactPersona,time:later,id:'compact',raw:JSON.stringify({social_edges:[['陈姐','小李','work','同事','我的姐姐陈姐与小李是同事。'],['self','陈姐','family','姐姐','我的姐姐陈姐与小李是同事。']]})});
const compactView=C.view(compactHub,a,compactPersona).roleFoundation;
assert.equal(compactView.socialNetwork.edges.length,2);assert.equal(compactView.data.interests[0].text,'画画');assert.equal(compactView.selfExtracted,true);
const graphOnly=C.initializeRoleFoundation(null,'r',{persona:compactPersona,time:t,id:'graph-only',raw:'{"social_edges":[]}'});
assert.equal(C.view(graphOnly,a,compactPersona).roleFoundation.selfExtracted,false);

test('role foundation accepts dedicated world-book evidence and checks each document separately',()=>{
 const quote='林岚是我的同事。',worldBook=[{id:'world-role-0',title:'工作与同事',body:quote+'我每天练琴。'},{id:'world-role-1',title:'补充设定',body:'喜欢下雨。'}];
 const longPersona='甲'.repeat(12001)+'重视诚实。';
 const doc=JSON.parse(roleFoundationMessages(longPersona,{worldBook})[1].content);
 assert.deepEqual(doc.worldBook,worldBook);
 const raw=JSON.stringify({
  interests:[{text:'每天练琴',quote:'我每天练琴。'},{text:'拼接引文',quote:'我每天练琴。喜欢下雨。'}],
  values:[{text:'重视诚实',quote:'重视诚实。'}],
  social_edges:[{from:'self',to:'林岚',type:'work',label:'同事',quote}]
 });
 const hub=C.initializeRoleFoundation(null,'r',{persona:longPersona,raw,time:t,id:'with-book',worldBook});
 const profile=C.view(hub,a,longPersona).roleFoundation;
 assert.equal(profile.data.interests.length,1);
 assert.equal(profile.data.interests[0].sourceTitle,'工作与同事');
 assert.equal(profile.data.values[0].source,'role-card');
 assert.equal(profile.socialNetwork.edges[0].evidence[0].sourceTitle,'工作与同事');
 assert.throws(()=>buildRoleFoundation('r',longPersona,raw,t,'no-book'),/原文校验/);
});

test('an NPC list recovers explicit relationships when generated evidence is rewritten',()=>{
 const rows=[
  '   - 网名: 苹果汁，本名: 彭果，年龄: 22，身份: 游戏与生活纪实类视频创作者，亲密度: 挚友，小群核心三人之一',
  '   - 网名: 明扬，本名: 李明扬，年龄: 26，身份: 临床医生，周树生线下知己，亲密度: 挚友',
  '   - 网名: 韦制，本名: 沈韦，外形: '+'资料'.repeat(160)+'，身份: 职业音乐制作人，亲密度: 合作伙伴',
  '   - 网名: 盐汽水，本名: 苏漾，年龄: 22，亲密度: 圈内普通朋友，游戏搭子'
 ];
 const card=['npc_setting:',' core_friend_npc:',...rows,'example:','   - 本名: 示例人物，亲密度: 挚友'].join('\n');
 const raw=JSON.stringify({social_edges:[{from:'self',to:'彭果',label:'挚友',type:'friend',quote:'彭果是周树生的挚友。'}]});
 const {socialNetwork}=buildRoleFoundation('r',card,raw,t,'npc-recovered');
 assert.deepEqual(socialNetwork.people.map(p=>p.name),['彭果','李明扬','沈韦','苏漾']);
 assert.ok(socialNetwork.edges.every(edge=>card.includes(edge.evidence[0].quote)));
 assert.ok(socialNetwork.edges.find(edge=>edge.label==='合作伙伴').evidence[0].quote.length>300);
});

test('a rejected model relation leaves verified self records and the prior network usable',()=>{
 const card='我每天练琴。我的挚友叫彭果。';
 const rows=[{from:'self',to:'彭果',label:'挚友',type:'friend',quote:'我的挚友叫彭果。'}];
 const prior=C.initializeRoleFoundation(null,'r',{persona:card,raw:JSON.stringify({social_edges:rows}),time:t,id:'old'});
 const raw=JSON.stringify({interests:[{text:'练琴',quote:'我每天练琴。'}],social_edges:[{...rows[0],quote:'我和彭果是密友。'}]});
 const hub=C.initializeRoleFoundation(prior,'r',{persona:card,raw,time:later,id:'partial',allowPartialNetwork:true});
 const foundation=C.view(hub,a,card).roleFoundation;
 assert.equal(foundation.data.interests[0].text,'练琴');
 assert.match(foundation.networkWarning,/原文校验/);
 assert.deepEqual(foundation.socialNetwork,C.view(prior,a,card).roleFoundation.socialNetwork);
 assert.throws(()=>C.initializeRoleFoundation(null,'r',{persona:card,raw,time:later,id:'strict'}),/原文校验/);
});
