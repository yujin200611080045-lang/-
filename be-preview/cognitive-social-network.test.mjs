import test from 'node:test';
import assert from 'node:assert/strict';
import {CognitiveCore as C,StateStore,StateHistory} from './cognitive-core.mjs';
import {emptyNetwork,parseNetworkOps,evolveNetwork,networkContext,networkView,networkWithLife,mergeRoleSocialNetwork} from './cognitive-social-network.mjs';
const scope={roleId:'r',maskId:'m',branchId:'["r","m"]'},time='2026-12-10T12:00:00.000Z';
const quote='阿林和小陈是同事，我跟阿林是朋友。';
const event={id:'evt',time,observed:[{actor:'mask',text:quote}]};
const op=(from,to,type,label,extra={})=>({from,to,type,label,note:'我听说他们的关系。',action:'record',kind:'reported',actor:'mask',quote,eventId:'evt',...extra});
test('third-party relationships, multiple non-romantic links and exact evidence validation',()=>{
 const edges=parseNetworkOps([op('阿林','小陈','work','同事'),op('peer','阿林','friend','朋友'),op('阿林','小陈','friend','好友',{quote:'不存在的原文'}),op('阿林','陌生名字','family','家人')],emptyNetwork(),[event]);
 assert.equal(edges.length,2);
 const state=evolveNetwork(emptyNetwork(),{id:'evt',time,networkOps:edges});assert.equal(state.people.length,2);assert.equal(state.edges.length,2);
 assert.equal(state.edges[0].kind,'reported');assert.ok(state.edges[0].from.startsWith('person:'));assert.ok(state.edges[0].to.startsWith('person:'));
 assert.equal(networkContext(state,'小陈').edges[0].label,'同事');
 assert.equal(evolveNetwork(state,{id:'evt',time,networkOps:edges}).edges[0].evidence.length,1);
 const view=networkView(state,{role:{name:'我'},mask:{name:'你'},life:[{id:'life1',name:'阿林',context:'同事'}],linked:[{key:'room',peerName:'阿林'}]});
 assert.equal(view.nodes.filter(n=>n.name==='阿林').length,3);
});
test('initial configuration only when source provided, independent of actual relationship',()=>{
 const setting='阿林是我的高中同学。';
 const row=op('self','阿林','study','高中同学',{actor:'setting',kind:'configured',quote:setting,eventId:''});
 assert.equal(parseNetworkOps([row],emptyNetwork(),[],{setting,allowSetting:false}).length,0);
 const valid=parseNetworkOps([row],emptyNetwork(),[],{setting,allowSetting:true});
 assert.equal(valid.length,1);assert.equal(valid[0].kind,'configured');
 assert.equal(parseNetworkOps([{...row,quote:'捏造设定'}],emptyNetwork(),[],{setting,allowSetting:true}).length,0);
});
test('same-call graph committed to cognition and rewind removes invalidated sources',()=>{
 let hub=C.enable(null,scope,true);
 const delta={event_update:{importance:20,closed:true},social_edges:[op('阿林','小陈','work','同事',{eventId:''})]};
 hub=C.commit(hub,scope,{id:'event1',source:'chat',time,chatIndex:1,replyId:'a1',messageIds:['u1','a1'],observed:[{actor:'mask',text:quote,messageId:'u1'},{actor:'role',text:'哦，原来他们认识。',messageId:'a1'}],audit:{parse:'ok',context:{}}},delta);
 const branch=StateStore.read(hub,scope);assert.equal(branch.state.socialNetwork.edges.length,1);
 assert.equal(branch.events.at(-1).networkOps[0].evidence.sourceId,'event1');
 assert.ok(C.prepare(hub,scope,'小陈',time,undefined,{}).context.socialNetwork.edges.length);
 assert.equal(StateHistory.rewind(branch,1,'2026-12-11T12:00:00.000Z').state.socialNetwork.edges.length,0);
 const other=C.view(hub,{roleId:'r',maskId:'other',branchId:'["r","other"]'});assert.equal(other.state.socialNetwork.edges.length,0);
});
test('challenge/end requires existing edge and preserves earlier evidence',()=>{
 const base=evolveNetwork(emptyNetwork(),{id:'evt',time,networkOps:parseNetworkOps([op('阿林','小陈','work','同事')],emptyNetwork(),[event])});
 const edge=base.edges[0],later={id:'evt2',time:'2026-12-11T12:00:00.000Z',observed:[{actor:'mask',text:'阿林和小陈已经不是同事了。'}]};
 const change=op(edge.from,edge.to,'work','同事',{action:'end',edgeId:edge.id,eventId:'evt2',quote:later.observed[0].text});
 const next=evolveNetwork(base,{id:'evt2',time:later.time,networkOps:parseNetworkOps([change],base,[later])});
 assert.equal(next.edges[0].status,'ended');assert.equal(next.edges[0].evidence.length,2);assert.equal(next.edges[0].revisions[0].status,'active');
});

test('autonomous life uses its stable person id, and cannot masquerade as ordinary external observation',()=>{
 const life={social:{people:[{id:'life1',name:'阿林',context:'同事'}]}};
 const graph=networkWithLife(emptyNetwork(),life),e={id:'evt',time,observed:[{actor:'life',text:'阿林和小陈在办公室一起做项目。'}]};
 const edges=parseNetworkOps([op('life:life1','小陈','work','同事',{actor:'life',quote:e.observed[0].text,kind:'observed'})],graph,[e]);
 assert.equal(edges[0].from,'life:life1');assert.equal(edges[0].kind,'simulated');
 const state=evolveNetwork(emptyNetwork(),{id:'evt',time,networkOps:edges});
 const display=networkView(state,{role:{name:'我'},mask:{name:'你'},life:life.social.people});assert.equal(display.nodes.filter(n=>n.id==='life:life1').length,1);
});
import {mountRelationshipNetwork} from './cognitive-network-view.mjs';
test('interactive graph mounts, selects nodes and exposes all people via picker',()=>{
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.textContent='';this.attrs={};}
  append(...xs){this.children.push(...xs)}
  replaceChildren(...xs){this.children=xs}
  setAttribute(k,v){this.attrs[k]=v}
  addEventListener(){}
 }
 const prev=global.document;global.document={createElement:tag=>new Element(tag),createElementNS:(ns,tag)=>new Element(tag)};
 try{
  const g=networkView(evolveNetwork(emptyNetwork(),{id:'evt',time,networkOps:parseNetworkOps([op('阿林','小陈','work','同事')],emptyNetwork(),[event])}),{role:{name:'我'},mask:{name:'你'}});
  const root=mountRelationshipNetwork(g);
  const flatten=e=>[e,...e.children.flatMap(flatten)],nodes=flatten(root);
  assert.ok(nodes.some(e=>e.tag==='svg'));assert.ok(nodes.some(e=>e.tag==='g'&&e.attrs['aria-label']?.includes('阿林 到 小陈')));
  const picker=nodes.find(e=>e.tag==='select');assert.equal(picker.children.length,g.nodes.length);
  picker.value=g.nodes.find(n=>n.name==='阿林').id;picker.onchange();
  assert.ok(flatten(root).some(e=>e.tag==='button'&&e.textContent.includes('小陈')));
 }finally{global.document=prev}
});

test('background reflection integrates missed third-party links without rewriting immediate replies',()=>{
 let hub=C.enable(null,scope,true);
 hub=C.commit(hub,scope,{id:'evt',source:'chat',time,chatIndex:0,replyId:'a',messageIds:['u','a'],observed:[{actor:'mask',text:quote,messageId:'u'}],audit:{parse:'ok',context:{}}},{event_update:{importance:60,closed:true}});
 const plan=C.reflectionPlan(hub,scope,true);assert.ok(plan);
 const raw=JSON.stringify({summary:'我得知两个人是同事',self_review:{assessment:'insufficient',insight:'没有自我评价变化',sourceIds:[]},belief_ops:[],social_edges:[op('阿林','小陈','work','同事')]});
 const next=C.commitReflection(hub,scope,plan,{id:'reflection',time:'2026-12-11T12:00:00.000Z',raw});
 const branch=StateStore.read(next,scope);assert.equal(branch.state.socialNetwork.edges.length,1);assert.equal(branch.events.at(-1).networkOps[0].evidence.sourceId,'evt');assert.equal(branch.events[0].observed[0].text,quote);
 assert.equal(StateHistory.rewind(branch,0,'2026-12-12T12:00:00.000Z').state.socialNetwork.edges.length,0);
});

test('saved full role card extracts only third-party connections',()=>{
 const persona='我和阿林是朋友。阿林和小陈是同事。我和{{user}}是同事。我和晴晴是朋友。';
 const rows=[
  {from:'self',to:'阿林',type:'friend',label:'朋友',note:'阿林是我的朋友',quote:'我和阿林是朋友。'},
  {from:'阿林',to:'小陈',type:'work',label:'同事',note:'他们是同事',quote:'阿林和小陈是同事。'},
  {from:'self',to:'peer',type:'work',label:'同事',quote:'我和{{user}}是同事。'},
  {from:'self',to:'晴晴',type:'friend',label:'朋友',quote:'我和晴晴是朋友。'},
  {from:'self',to:'虚构人',type:'family',label:'妹妹',note:'虚构',quote:'无原文'},
  {from:'self',to:'peer',type:'romance',label:'恋人',note:'不应保存',quote:'我和阿林是朋友。'}
 ];
 const other={...scope,maskId:'n',branchId:'n'},when='2026-12-11T12:00:00Z';let hub=C.enable(null,scope,true);hub=C.enable(hub,other,true);
 hub=C.initializeRoleFoundation(hub,scope.roleId,{persona,raw:JSON.stringify({social_edges:rows}),time,id:'saved-card',peerName:'晴晴'});
 const baseline=C.view(hub,scope,persona).roleFoundation.socialNetwork;assert.equal(baseline.edges.length,2);assert.equal(baseline.people.length,2);
 assert.equal(C.view(hub,other,persona).roleFoundation.socialNetwork.edges.length,2);
 assert.equal(C.view(hub,scope,persona+'修改').roleFoundation.socialNetwork,undefined);
 assert.equal(C.prepare(hub,scope,'阿林',when,undefined,{rolePersona:persona}).context.socialNetwork.edges.length,2);
 assert.equal(StateStore.read(hub,scope).state.socialNetwork.edges.length,0);
 const edge=baseline.edges.find(e=>e.type==='work');
 const observed=[{actor:'mask',text:'阿林和小陈已经不是同事了。'},{actor:'role',text:'明白'}];
 hub=C.commit(hub,scope,{id:'change',source:'chat',time:when,chatIndex:0,replyId:'a',messageIds:['u','a'],observed,rolePersona:persona,audit:{parse:'ok',context:{}}},{event_update:{importance:40},social_edges:[op(edge.from,edge.to,'work','同事',{action:'end',edgeId:edge.id,eventId:'change',quote:observed[0].text})]});
 assert.equal(mergeRoleSocialNetwork(baseline,StateStore.read(hub,scope).state.socialNetwork).edges.find(e=>e.id===edge.id).status,'ended');
 assert.equal(mergeRoleSocialNetwork(baseline,StateStore.read(hub,other).state.socialNetwork).edges.find(e=>e.id===edge.id).status,'active');
 const oldPeer={id:'old-peer',from:'self',to:'peer',label:'同事',kind:'configured'};
 const oldName={id:'old-name',from:'self',to:'named-pair',label:'朋友',kind:'configured'};
 const confirmedPeer={id:'observed-peer',from:'self',to:'peer',label:'恋人',kind:'observed'};
 const stored={people:[...baseline.people,{id:'named-pair',name:'晴晴'}],edges:[...baseline.edges,oldPeer,oldName]};
 const combined=mergeRoleSocialNetwork(stored,{people:[],edges:[oldPeer,confirmedPeer]},{peerName:'晴晴'});
 assert.equal(combined.edges.some(e=>e.id==='old-peer'||e.id==='old-name'),false);
 assert.ok(combined.edges.includes(confirmedPeer));
 const initialRelationship='认识三年的同学';
 assert.equal(C.prepare(hub,scope,'你好',when,undefined,{rolePersona:persona,peerName:'晴晴',initialRelationship}).context.relationships.initialSetting,initialRelationship);
 const shown=networkView(combined,{initialRelationship,relationship:{confirmed:{stage:'恋人',origin:'turn'}}});
 assert.ok(shown.edges.some(e=>e.id==='current-identity'&&e.label==='恋人'));
 const plan=C.reflectionPlan(hub,scope,true,null,10,persona);assert.equal(plan.roleNetworkId,'saved-card');
 assert.ok(plan.socialNetwork.edges.some(e=>e.id===edge.id&&e.status==='ended'));
 const changedPersona='我没有其他朋友。';hub=C.initializeRoleFoundation(hub,scope.roleId,{persona:changedPersona,raw:'{"social_edges":[]}',time:when,id:'updated'});
 assert.equal(C.view(hub,scope,changedPersona).roleFoundation.socialNetwork.edges.length,0);
 assert.equal(StateStore.read(hub,scope).state.socialNetwork.edges[0].status,'ended');
});
