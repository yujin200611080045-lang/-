import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveCore as C,StateStore} from './cognitive-core.mjs';
import {networkView,networkContext} from './cognitive-social-network.mjs';
const scope={roleId:'r',maskId:'m',branchId:'m'},time='2026-12-16T10:00:00Z';
test('phone social history, graph and role context share one scoped event',()=>{
 let hub=C.enable(null,scope,true);
 const raw=JSON.stringify({threads:[{name:'林西',context:'朋友',messages:[['contact','周六见面吧'],['role','好啊，老朋友']]},{name:'玩家甲',messages:[['role','不要保存']]}],social_edges:[{from:'self',to:'林西',type:'friend',label:'朋友',quote:'好啊，老朋友',note:'林西是我的老朋友'}]});
 const args={id:'phone1',time,raw,roleName:'陈允生',maskName:'玩家甲'};
 hub=C.recordPhoneSocial(hub,scope,args);
 const b=StateStore.read(hub,scope),ts=C.phoneSocialThreads(hub,scope);assert.equal(ts.length,1);assert.equal(ts[0].messages.length,2);
 assert.equal(b.events.at(-1).audit.apiCalls,1);
 assert.equal(b.state.socialNetwork.people.length,1);
 assert.ok(b.state.socialNetwork.edges.some(e=>e.label==='朋友'));
 assert.equal(C.phoneSocialThreads(hub,{...scope,maskId:'other',branchId:'other'}).length,0);
 const ctx=C.prepare(hub,scope,'林西','2026-12-16T11:00:00Z',undefined,{}).context;
 assert.ok(ctx.phoneSocial.some(t=>t.name==='林西'));
 assert.equal(C.recordPhoneSocial(hub,scope,args),hub);
 assert.throws(()=>C.recordPhoneSocial(hub,scope,{...args,id:'duplicate'}),/没有可保存/);
 const g=networkView(b.state.socialNetwork,{role:{name:'陈允生'},mask:{name:'玩家甲'},relationship:{confirmed:{stage:'初识（互加联系方式）'}}});
 assert.ok(g.nodes.some(n=>n.name==='林西'));assert.ok(g.edges.every(e=>!e.label.includes('初识')));
});
test('legacy stage-only relationship edges are not injected or rendered',()=>{
 const g={people:[],edges:[{id:'1',from:'self',to:'peer',label:'初识（互加联系方式）',status:'active'},{id:'2',from:'self',to:'peer',label:'当前交流对象',status:'active'}]};
 assert.equal(networkContext(g).edges.length,0);
 const display=networkView(g,{role:{name:'角色'},mask:{name:'用户'}});assert.deepEqual(display.edges.map(e=>e.label),['联系人']);
});
