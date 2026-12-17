import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCommissionRequest,parseCommissionPlan,revealedCommissions,commissionSceneInstruction,startCommission,parseCommissionStep,applyCommissionStep,commissionClueInstruction,pendingCommission,commissionMemoryMaterials,mountCommissionArchive,commissionClueStatus,commissionStepMessages,commissionAdvisorFor,commissionDirectorMessages,commissionArchiveTimeline,commissionDeliveryInstruction,commissionEvidence,commissionWorkText} from './phone-love-commission.mjs';
const plan=parseCommissionPlan(JSON.stringify({title:'惊喜',reply:'准备回信',setup:'准备礼物',cue:'他把一张蓝色纸片收进抽屉',reveal:'他取出亲手装订的画册送给她',conditions:'一起在家时'}));
const record={id:'p1',createdAt:'2026-12-17T01:00:00Z',requestedAt:'2026-12-17T00:59:00Z',brief:'秘密委托',plan};
const ch=(id,time,content,role='assistant',truncated=false)=>({id,time,content,role,truncated});
const cue=ch('1','2026-12-17T02:00:00Z',plan.cue),reveal=ch('2','2026-12-17T03:00:00Z',plan.reveal);
test('archive unlocks only after a later accepted chapter and an earlier real clue',()=>{
 assert.equal(revealedCommissions([record],[]).length,0);
 assert.equal(revealedCommissions([record],[cue]).length,0);
 assert.equal(revealedCommissions([record],[ch('0','2026-12-17T00:00:00Z',plan.cue),reveal]).length,0);
 assert.equal(revealedCommissions([record],[{...cue,content:plan.cue+plan.reveal}]).length,0);
 assert.equal(revealedCommissions([record],[cue,{...reveal,role:'user'}]).length,0);
 assert.equal(revealedCommissions([record],[cue,{...reveal,truncated:true}]).length,0);
 assert.equal(revealedCommissions([record],[{...cue,content:'改写'},reveal]).length,0);
 const rows=revealedCommissions([record,{...record,id:'p2',createdAt:'2026-12-17T04:00:00Z'}],[cue,reveal]);
 assert.equal(rows.length,1);assert.equal(rows[0].reveal.id,'2');assert.equal(rows[0].cue.id,'1');
});
test('pre-reveal prompt cannot expose the reveal and a role may decline a commission',()=>{
 assert.ok(!commissionSceneInstruction(record,[]).includes(plan.reveal));
 assert.ok(commissionSceneInstruction(record,[cue]).includes(plan.reveal));
 assert.equal(commissionSceneInstruction(record,[cue,reveal]),'');
 assert.equal(parseCommissionRequest('{"action":"wait","nextMinutes":120}').minutes,120);
});

test('staged commissions require actual consultation history and never expose pending archives',()=>{
 let r=startCommission(record);
 assert.equal(r.timeline.length,2);assert.equal(r.phase,'consultation');
 assert.equal(commissionSceneInstruction(r,[cue]),'');
 const t='2026-12-18T02:00:00Z',step=parseCommissionStep(JSON.stringify({action:'advance',nextMinutes:1,messages:[{sender:'role',text:'再改一版'},{sender:'advisor',text:'好，明天确认'}],note:'不想太隆重',clue:{channel:'chat',text:'你最近有没有想听的曲子'}}),r,t);
 assert.equal(step.minutes,1440);r=applyCommissionStep(r,{...step,revision:{setup:'修订后方案'}},t);assert.equal(r.plan.setup,'修订后方案');assert.equal(r.revisions.length,2);
 assert.equal(r.phase,'design');assert.equal(r.timeline.length,4);assert.equal(r.notes.length,1);
 assert.ok(commissionClueInstruction(r,'chat',[]).includes(step.clue.text));
 const clueRow={id:'clue-chat',time:'2026-12-18T03:00:00Z',role:'assistant',channel:'chat',content:step.clue.text};
 assert.equal(commissionClueInstruction(r,'chat',[clueRow]),'');
 assert.equal(revealedCommissions([r],[clueRow,reveal]).length,0);
 r=applyCommissionStep(r,{action:'advance',messages:[],note:'',clue:null},'2026-12-19T02:00:00Z');
 r=applyCommissionStep(r,{action:'advance',messages:[],note:'',clue:null},'2026-12-20T02:00:00Z');
 const later={...reveal,time:'2026-12-21T03:00:00Z'};
 const archive=revealedCommissions([r],[clueRow,later]);assert.equal(archive.length,1);assert.equal(archive[0].cue.channel,'chat');assert.equal(archive[0].timeline.length,4);
 assert.equal(pendingCommission([r],[clueRow,later]),null);assert.equal(commissionMemoryMaterials([r],[clueRow]).length,0);assert.equal(commissionMemoryMaterials([r],[clueRow,later]).length,1);
});

test('commission mounts an isolated scroll region, bottom navigation and working heart back',()=>{
 const old=globalThis.document;
 const node=tag=>({tag,children:[],dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v},append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},querySelectorAll(t){return this.children.filter(c=>c.tag===t)}});
 globalThis.document={createElement:node,createElementNS:(ns,tag)=>node(tag)};
 try{
  const root=node('section');let backs=0;mountCommissionArchive(root,[],{roleName:'角色',back:()=>backs++});
  assert.equal(root.className,'commissionStudio');
  const [style,scroll,nav,heart]=root.children;
  assert.equal(scroll.tag,'div');assert.equal(scroll.className,'csBody');assert.equal(nav.className,'csNav');assert.equal(nav.children.length,3);
  assert.equal(nav.children[0].attrs['aria-current'],'page');nav.children[1].onclick();assert.equal(nav.children[1].attrs['aria-current'],'page');nav.children[2].onclick();assert.equal(nav.children[2].attrs['aria-current'],'page');
  assert.equal(heart.attrs['aria-label'],'返回角色手机桌面');heart.onclick();assert.equal(backs,1);assert.ok(style.textContent.includes('grid-template-rows:minmax(0,1fr) auto'));
 }finally{globalThis.document=old}
});

test('consultation can continue in the same phase and cannot repeat a planned clue',()=>{
 const t='2026-12-18T02:00:00Z';
 const initial=startCommission(record);
 const raw={action:'discuss',nextMinutes:120,messages:[{sender:'role',text:'我还想再考虑一下'},{sender:'advisor',text:'可以，我们先不确定方案'}],revision:{setup:'新方案'},clue:{channel:'chat',text:'你最近有没有想听的曲子'}};
 const step=parseCommissionStep(JSON.stringify(raw),initial,t),r=applyCommissionStep(initial,step,t);
 assert.equal(step.minutes,120);assert.equal(r.phase,'consultation');assert.equal(r.plan.setup,'新方案');assert.equal(r.timeline.length,4);
 assert.equal(parseCommissionStep(JSON.stringify(raw),r,t).clue,null);
 assert.throws(()=>parseCommissionStep(JSON.stringify({...raw,messages:[]}),r,t));
 assert.equal(commissionClueStatus(r,[])[1].status,'planned');
 const evidence={id:'chat-1',time:'2026-12-18T03:00:00Z',channel:'chat',role:'assistant',content:raw.clue.text};
 assert.equal(commissionClueStatus(r,[{...evidence,role:'user'}])[1].status,'planned');
 assert.equal(commissionClueStatus(r,[{...evidence,truncated:true}])[1].status,'planned');
 assert.equal(commissionClueStatus(r,[evidence])[1].evidenceId,'chat-1');
 assert.equal(JSON.parse(commissionStepMessages({},r,[evidence])[1].content).clueStatus[1].status,'observed');
});
test('ready timestamp survives waiting and legacy ready records keep their original gate',()=>{
 const ready={...startCommission(record),phase:'ready',updatedAt:'2026-12-20T02:00:00Z'};
 const wait=parseCommissionStep('{"action":"wait","nextMinutes":90}',ready,'2026-12-22T02:00:00Z');
 const r=applyCommissionStep(ready,wait,'2026-12-22T02:00:00Z');
 assert.equal(r.readyAt,ready.updatedAt);assert.equal(r.phase,'ready');
 const later={...reveal,time:'2026-12-21T03:00:00Z'};
 assert.equal(revealedCommissions([r],[cue,later]).length,1);
 assert.equal(revealedCommissions([r],[cue,{...later,time:'2026-12-19T03:00:00Z'}]).length,0);
 const repeated=parseCommissionStep(JSON.stringify({action:'advance',nextMinutes:120,messages:[{sender:'role',text:'再等几天'},{sender:'advisor',text:'好'}]}),r,'2026-12-23T02:00:00Z');
 assert.equal(repeated.action,'discuss');assert.equal(applyCommissionStep(r,repeated,'2026-12-23T02:00:00Z').readyAt,r.readyAt);
});

test('advisor is stable per scope, assigned name cannot be changed by model, legacy keeps name',()=>{
 const a=commissionAdvisorFor('role/mask'),b=commissionAdvisorFor('role/mask');
 assert.deepEqual(a,b);
 const assigned=parseCommissionPlan(JSON.stringify({...plan,advisor:'临时名字'}),a);
 assert.equal(assigned.advisor,a.name);assert.deepEqual(assigned.advisorProfile,a);
 assert.equal(commissionAdvisorFor('different-scope',[{plan:assigned}]).id,a.id);
 assert.equal(JSON.parse(commissionDirectorMessages({},'测试',a)[1].content).advisor.id,a.id);
 assert.equal(parseCommissionPlan(JSON.stringify({...plan,advisor:'原策划师'})).advisor,'原策划师');
});
test('archive chronologically merges actual conversations, revisions, notes and evidence, with no future or duplicate clue',()=>{
 const r={...startCommission(record),phase:'ready',readyAt:'2026-12-20T02:00:00Z'};
 const later={...reveal,time:'2026-12-21T03:00:00Z'};
 const row=revealedCommissions([r],[cue,later])[0];
 row.notes=[{time:'2026-12-22T02:00:00Z',text:'未来不能显示'},{time:'2026-12-18T02:00:00Z',text:'当时的手记'}];
 const timeline=commissionArchiveTimeline(row);
 assert.equal(timeline.filter(x=>x.kind==='clue').length,1);
 assert.equal(timeline.filter(x=>x.kind==='message').length,2);
 assert.equal(timeline.at(-1).kind,'reveal');
 assert.ok(!timeline.some(x=>x.text==='未来不能显示'));
 assert.deepEqual(commissionArchiveTimeline(r),[]);
 assert.ok(timeline.every((x,i)=>!i||Date.parse(x.time)>=Date.parse(timeline[i-1].time)));
});

test('chat and space delivery require prior clue, ready time, distinct saved evidence and correct channel',()=>{
 for(const channel of ['chat','space']){
  const p=parseCommissionPlan(JSON.stringify({...plan,cueChannel:'chat',revealChannel:channel,cue:'你最近有没有想听的曲子',reveal:'这是我专门为你写的一首诗'}));
  const r={...startCommission({...record,plan:p}),phase:'ready',readyAt:'2026-12-20T02:00:00Z'};
  const clue={...cue,channel:'chat',content:p.cue};
  const later={...reveal,channel,time:'2026-12-21T03:00:00Z',content:p.reveal};
  const now=Date.parse(later.time);
  assert.ok(!commissionDeliveryInstruction(r,channel,[],now).includes(p.reveal));
  assert.ok(!commissionDeliveryInstruction(r,'offline',[clue],now).includes(p.reveal));
  assert.ok(commissionDeliveryInstruction(r,channel,[clue],now).includes(p.reveal));
  assert.equal(revealedCommissions([r],[later]).length,0);
  assert.equal(revealedCommissions([r],[clue,{...later,channel:'offline'}]).length,0);
  assert.equal(revealedCommissions([r],[clue,{...later,role:'user'}]).length,0);
  assert.equal(revealedCommissions([r],[clue,{...later,truncated:true}]).length,0);
  assert.equal(revealedCommissions([r],[clue,{...later,time:'2026-12-19T03:00:00Z'}]).length,0);
  const archive=revealedCommissions([r],[clue,later]);
  assert.equal(archive.length,1);assert.equal(archive[0].reveal.channel,channel);
  assert.equal(commissionDeliveryInstruction(r,channel,[clue,later],now),'');
 }
 assert.throws(()=>parseCommissionPlan(JSON.stringify({...plan,revealChannel:'offstage'})));
});

test('commission works are authored before delivery, freeze on ready, and never unlock from a draft',()=>{
 const p=parseCommissionPlan(JSON.stringify({...plan,workKind:'letter',cueChannel:'chat',revealChannel:'chat'}));
 let r={...startCommission({...record,plan:p}),phase:'preparing'};
 const t='2026-12-20T02:00:00Z',messages=[{sender:'role',text:'这一版可以'},{sender:'advisor',text:'确认完成'}];
 assert.throws(()=>parseCommissionStep(JSON.stringify({action:'advance',messages}),r,t));
 const w={title:'给你的信',dedication:'给你',sections:[{heading:'',body:'这是我们在漫长的冬日中写下的许多文字之一。我想把这些真切的感受认真地留给你。'}]};
 const first=parseCommissionStep(JSON.stringify({action:'discuss',messages,workDraft:w}),r,'2026-12-19T02:00:00Z');
 r=applyCommissionStep(r,first,'2026-12-19T02:00:00Z');
 assert.equal(r.phase,'preparing');assert.equal(r.workDrafts.length,1);
 assert.equal(revealedCommissions([r],[]).length,0);
 const ready=parseCommissionStep(JSON.stringify({action:'advance',messages}),r,t);
 r=applyCommissionStep(r,ready,t);
 assert.equal(r.phase,'ready');assert.equal(r.finalWork.title,w.title);
 const changed=parseCommissionStep(JSON.stringify({action:'discuss',messages,workDraft:{...w,title:'不能更改'}}),r,'2026-12-20T03:00:00Z');
 r=applyCommissionStep(r,changed,'2026-12-20T03:00:00Z');
 assert.equal(r.finalWork.title,w.title);assert.equal(r.workDrafts.length,1);
 const prior={...cue,channel:'chat'},later={...reveal,channel:'chat',time:'2026-12-21T03:00:00Z'};
 assert.equal(revealedCommissions([r],[later]).length,0);
 assert.equal(revealedCommissions([{...r,finalWork:null}],[prior,later]).length,0);
 const archive=revealedCommissions([r],[prior,later])[0];
 assert.equal(archive.work.title,w.title);assert.ok(commissionWorkText(archive.work).includes(w.sections[0].body));
 assert.ok(commissionArchiveTimeline(archive).some(x=>x.kind==='work'));
 assert.ok(commissionDeliveryInstruction(r,'chat',[prior],Date.parse(later.time)).includes(w.title));
 assert.ok(!commissionDeliveryInstruction(r,'chat',[],Date.parse(later.time)).includes(w.title));
});
