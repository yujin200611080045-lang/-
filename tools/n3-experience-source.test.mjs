import test from 'node:test';
import assert from 'node:assert/strict';
import {EventStore} from '../be-preview/cognitive-core.mjs';
import {appExperienceView,callExperienceRows,experienceTimelineSnapshot,timelineContextWindow} from '../be-preview/phone-offline.mjs';
import {memoryMaterials,putPost,roleContext} from '../be-preview/phone-couple-space.mjs';

test('couple voicemail and edited captions respect the original record and replay cutoff',()=>{
 const opened='2026-12-30T09:00:00Z',published='2026-12-30T10:00:00Z',edited='2026-12-30T12:00:00Z';
 const scope={roleId:'r',maskId:'m',branchId:'couple'};
 const original={status:'active',openedAt:opened,voiceNotes:[
  {id:'one',actor:'assistant',time:published,content:'把蓝鲸画册放在门口',audio:'private-payload'},
  {id:'future',actor:'assistant',time:edited,content:'稍后留言'},
  {id:'draft',actor:'assistant',content:'无时间留言'},
  {id:'wrong',actor:'user',time:published,content:'非角色留言'},
 ]};
 const initial=putPost(original,{id:'photo',actor:'assistant',caption:'画册的原文',time:published}).space;
 const photoOnly={...initial,posts:initial.posts.map(x=>({...x,photo:'private-image-payload',updatedAt:edited}))};
 const updated=putPost(photoOnly,{recordId:'photo',actor:'assistant',caption:'画册的新配文',time:edited}).space;
 const read=(s,cutoff,active=true)=>appExperienceView({...scope,active,historical:true,cutoff:Date.parse(cutoff),space:memoryMaterials(s)});
 const early=read(updated,published);
 assert.deepEqual(early.shared.map(row=>row.id),['couple-voice-note:one']);
 assert.equal(early.memory[0].kind,'reported');
 assert.equal(early.shared[0].provenance.id,'one');
 assert.equal(early.shared[0].provenance.evidenceKind,'published-voice-note');
 assert.match(read(photoOnly,published).shared.find(row=>row.source==='couple').text,/画册的原文/);
 assert.doesNotMatch(JSON.stringify(early),/稍后留言|无时间留言|非角色留言|private-payload|private-image-payload|画册的新配文/);
 const late=read(updated,edited);
 const caption=late.shared.find(row=>row.source==='couple');
 assert.match(caption.text,/画册的新配文/);
 assert.equal(caption.provenance.occurredAt,published);
 assert.equal(caption.provenance.recordedAt,edited);
 assert.equal(read(updated,edited,false).shared.length,0);
 assert.equal(read({...updated,voiceNotes:[]},edited).shared.some(row=>row.source==='voice-note'),false);
 const snapshot=experienceTimelineSnapshot({},[],{scope,cutoff:Date.parse(published),sharedRecords:early.shared});
 const {text}=timelineContextWindow(snapshot,'语音说的蓝鲸画册',{openingAfter:Date.parse(opened)});
 assert.match(text,/此前语音留言.*蓝鲸画册/s);
 assert.doesNotMatch(text,/若原话题已结束/);
 const room=JSON.parse(roleContext(updated));
 assert.equal(room.recentVoiceNotes.length,2);
 assert.doesNotMatch(JSON.stringify(room.recentDaily),/把蓝鲸画册放在门口/);
});

test('group recall keeps dated messages from the active mask and actual members',()=>{
 const time='2026-12-31T10:00:00Z',cutoff=Date.parse(time);
 const group={id:'reading',mid:'m',name:'读书会',members:['r','friend'],messages:[
  {role:'user',time,content:'蓝鲸这本书借到了'},
  {role:'assistant',cid:'r',time,content:'我周五带蓝鲸来'},
  {id:'named',role:'assistant',cid:'friend',time,content:'蓝鲸书封面很漂亮'},
  {id:'named',role:'assistant',cid:'friend',time,content:'重复的内容'},
  {role:'assistant',cid:'stranger',time,content:'外人内容'},
  {role:'assistant',cid:'r',time,content:'隐藏的内容',chatHidden:true},
  {role:'assistant',cid:'r',time:'2026-12-31T11:00:00Z',content:'以后才有的消息'},
 ]};
 const scope={roleId:'r',maskId:'m',branchId:'branch'};
 const view=appExperienceView({...scope,cutoff,historical:true,groupSpeakerName:()=> '小周',groupChats:[group,{...group,id:'outside',members:['friend']},{...group,id:'different-mask',mid:'different'}]});
 assert.equal(view.shared.length,3);
 assert.equal(new Set(view.shared.map(row=>row.provenance.id)).size,3);
 assert.equal(view.memory.every(row=>row.kind==='reported'),true);
 assert.doesNotMatch(JSON.stringify(view.shared),/外人|隐藏|以后才有|重复的内容|outside|different-mask/);
 assert.deepEqual(view.shared.map(row=>row.text),[
  '群聊「读书会」中，对方说：蓝鲸这本书借到了',
  '群聊「读书会」中，我说：我周五带蓝鲸来',
  '群聊「读书会」中，小周说：蓝鲸书封面很漂亮',
 ]);
 const snapshot=experienceTimelineSnapshot({},[],{scope,cutoff,sharedRecords:view.shared});
 const {text}=timelineContextWindow(snapshot,'你们在读书会说的蓝鲸',{openingAfter:cutoff-60000});
 assert.match(text,/此前群聊/);
 assert.doesNotMatch(text,/若原话题已结束/);
});

const ended='2026-12-31T10:00:00Z';
const summarized='2026-12-31T10:30:00Z';
const between=Date.parse('2026-12-31T10:15:00Z');
const late=Date.parse('2026-12-31T11:00:00Z');
const scope={roleId:'r',maskId:'m',branchId:'private'};
const call={
 id:'a',cid:'r',mid:'m',time:ended,callEvent:{
  duration:'2:00',summaryState:'done',summaryAt:summarized,summary:'后写的总结专用文字',
  transcript:[{role:'user',content:'黄色雨伞东西放在许愿池旁边。'},
   ...Array.from({length:20},()=>({role:'assistant',content:'接下来我们聊其他内容。'.repeat(30)}))],
 },
};

test('call recall finds a relevant early utterance and excludes future summaries',()=>{
 const query='黄色雨伞放在哪里';
 const replay=callExperienceRows([call],'r','m',between,{historical:true,query})[0];
 assert.match(replay.text,/对方："黄色雨伞/);
 assert.doesNotMatch(replay.text,/后写的总结/);
 const current=callExperienceRows([call],'r','m',late,{historical:true,query})[0];
 assert.match(current.text,/后写的总结/);
 assert.equal(current.summaryAt,summarized);
 const legacy={...call,callEvent:{...call.callEvent,summaryAt:undefined}};
 assert.doesNotMatch(callExperienceRows([legacy],'r','m',late,{historical:true})[0].text,/后写的总结/);
 assert.match(callExperienceRows([legacy],'r','m',late)[0].text,/后写的总结/);
});

test('app provenance stays within scope and private drafts never enter shared history',()=>{
 const draft={id:'creative-draft:1',time:ended,text:'私稿正文'};
 const rows=appExperienceView({...scope,cutoff:late,calls:[call,{...call,id:'b',mid:'other'},{...call,id:'c',chatHidden:true}],works:[draft]});
 assert.deepEqual(rows.shared.map(row=>row.id),['call:a']);
 const evidence=rows.shared[0].provenance;
 assert.deepEqual(evidence.scope,scope);
 assert.equal(evidence.id,'a');
 assert.equal(evidence.visibility,'shared');
 assert.equal(evidence.occurredAt,ended);
 assert.equal(evidence.recordedAt,summarized);
 assert.equal(rows.memory.find(row=>row.id===draft.id).provenance.visibility,'role-only');
});

test('common event ingestion keeps participant evidence separate from reflection or phone records',()=>{
 const event={id:'t',time:ended,source:'chat',visibility:'participated',observed:[{actor:'role',text:'原话'}]};
 const logged=EventStore.append({events:[]},event,scope)[0];
 assert.deepEqual(logged.observed,event.observed);
 assert.equal(logged.provenance.visibility,'shared');
 assert.equal(logged.provenance.evidenceKind,'observed');
 assert.deepEqual(logged.provenance.scope,scope);
 assert.equal(EventStore.append({events:[logged]},event,scope),null);
 const phone=EventStore.append({events:[]},{...event,source:'inspectphone'},scope)[0];
 assert.equal(phone.provenance.visibility,'role-only');
 const reflection=EventStore.append({events:[]},{...event,source:'reflection'},scope)[0];
 assert.equal(reflection.provenance.evidenceKind,'interpretation');
});

test('the timeline shares one scoped identity across conversation and app records',()=>{
 const rows=appExperienceView({...scope,cutoff:late,calls:[call]});
 const [shared]=rows.shared;
 const chat=[{id:'ignored',role:'user',content:'[通话]',time:ended,callEvent:call.callEvent},
  {id:'secret',role:'user',content:'隐藏对话',time:ended,chatHidden:true},
  {id:'a',role:'assistant',content:'线上原话',time:ended}];
 const other=appExperienceView({...scope,branchId:'other',calls:[call],cutoff:late}).shared[0];
 const read=(cutoff,sharedRecords)=>experienceTimelineSnapshot({},chat,{scope,cutoff,strictCutoff:true,sharedRecords});
 const snapshot=read(late,[shared,shared,other,{...shared,provenance:{...shared.provenance,visibility:'role-only'}}]);
 assert.deepEqual(snapshot.rows.map(r=>[r.provenance.source,r.provenance.id]),[['chat','a'],['call','a']]);
 assert.deepEqual(snapshot.apps[0].provenance,shared.provenance);
 assert.doesNotMatch(snapshot.online[0].text,/通话|隐藏对话/);
 assert.equal(read(between,[shared]).apps.length,0);
 assert.equal(read(between,appExperienceView({...scope,cutoff:between,historical:true,calls:[call]}).shared).apps.length,1);
 assert.equal(read(late,[other,{...shared,provenance:{...shared.provenance,visibility:'role-only'}}]).apps.length,0);
 const offline=experienceTimelineSnapshot({messages:[
  {id:'input',role:'user',content:'我递给他一杯茶',time:ended},
  {id:'chapter',role:'assistant',content:'他放下手里的东西。',time:ended},
 ]},[],{scope,cutoff:late}).offline[0];
 assert.deepEqual(offline.provenance,{source:'offline',id:'chapter',scope,occurredAt:ended,recordedAt:ended,visibility:'role-perceived',evidenceKind:'recorded-conversation'});
});

test('published role posts use the original text and comments available at the cutoff',()=>{
 const roleMoments=[{id:'p',createdAt:ended,text:'读完了山海画册',images:['base64-image-payload'],comments:[
  {id:'c1',name:'阿余',text:'哪一页最喜欢？',createdAt:ended},
  {id:'c2',authorId:'self',text:'海边那页。',createdAt:summarized},
  {id:'invalid',text:'时间未知的评论'},
 ]},{id:'edited',createdAt:ended,editedAt:summarized,text:'后改的正文'}];
 const read=cutoff=>appExperienceView({...scope,cutoff,historical:true,roleMoments});
 const early=read(between);
 assert.deepEqual(early.shared.map(r=>r.id),['role-moment:p']);
 assert.match(early.shared[0].text,/读完了山海画册\n阿余在该帖留言：哪一页最喜欢/);
 assert.doesNotMatch(early.shared[0].text,/图片|base64|海边那页|时间未知|后改/);
 assert.equal(Date.parse(early.shared[0].provenance.recordedAt),Date.parse(ended));
 assert.equal(early.memory[0].kind,'reported');
 const current=read(late);
 assert.match(current.shared[0].text,/我在该帖留言：海边那页/);
 assert.equal(current.shared[0].provenance.evidenceKind,'published-post');
 assert.equal(Date.parse(current.shared[0].provenance.recordedAt),Date.parse(summarized));
 const snapshot=experienceTimelineSnapshot({},[],{scope,cutoff:late,sharedRecords:current.shared});
 for(const mode of ['online','offline']){
  const context=timelineContextWindow(snapshot,'你朋友圈的山海画册',{mode,openingAfter:Date.parse(ended)-1000}).text;
  assert.match(context,/此前角色朋友圈.*我发布的朋友圈原文：读完了山海画册/s);
  assert.doesNotMatch(context,/若原话题已结束/);
 }
});

test('anonymous questions become recallable at publication without carrying the questioner identity',()=>{
 const answered={id:'qa',time:ended,answeredAt:summarized,question:'可以聊聊蓝鲸吗？',answer:'我喜欢蓝鲸的歌。',cid:'private-author',replyId:'private-origin'};
 const roleQuestions=[answered,answered,{...answered,id:'old',answeredAt:undefined,question:'时间不明'},{...answered,id:'pending',answer:'',question:'待回答问题'}];
 const read=cutoff=>appExperienceView({...scope,cutoff,historical:true,roleQuestions});
 assert.deepEqual(read(between),{memory:[],shared:[]});
 const current=read(late);
 assert.equal(current.memory[0].kind,'reported');
 assert.deepEqual(current.shared.map(r=>r.id),['anonymous-qa:role:qa']);
 const [row]=current.shared;
 assert.equal(Date.parse(row.time),Date.parse(summarized));
 assert.equal(row.provenance.recordedAt,summarized);
 assert.equal(row.provenance.evidenceKind,'published-answer');
 assert.doesNotMatch(JSON.stringify(current),/private-author|private-origin|待回答问题|时间不明/);
 const snapshot=experienceTimelineSnapshot({},[],{scope,cutoff:late,sharedRecords:current.shared});
 for(const mode of ['online','offline']){
  const {text}=timelineContextWindow(snapshot,'你公开回答里说的蓝鲸',{mode,openingAfter:between});
  assert.match(text,/匿名来访者问：可以聊聊蓝鲸吗？\n我的公开回答：我喜欢蓝鲸的歌。/);
  assert.doesNotMatch(text,/若原话题已结束/);
 }
});


test('mask Moments are published claims, never evidence of readership or a shared activity',()=>{
 const post={id:'p',text:'明天计划去蓝鲸馆',createdAt:ended,images:['payload'],comments:[{id:'c',text:'not in mask feed'}]};
 const maskMoments=[post,post,{...post,id:'edited',editedAt:summarized,text:'后改原文'},{...post,id:'future',createdAt:'2027-01-02T00:00:00Z'},{...post,id:'unknown',createdAt:undefined}];
 const read=cutoff=>appExperienceView({...scope,cutoff,historical:true,maskMoments,roleMoments:[{...post,text:'角色的动态'}]});
 const early=read(between);
 assert.deepEqual(early.shared.map(r=>r.source),['moment','mask-moment']);
 assert.equal(early.shared[1].provenance.evidenceKind,'published-post');
 assert.equal(early.memory.find(r=>r.id==='mask-moment:p').kind,'reported');
 assert.match(early.shared[1].knownText,/角色是否已读未知.*明天计划去蓝鲸馆/);
 assert.doesNotMatch(JSON.stringify(early),/payload|not in mask feed|后改原文/);
 assert.equal(read(late).shared.filter(r=>r.source==='mask-moment').length,2);
 const snapshot=experienceTimelineSnapshot({},[],{scope,cutoff:late,sharedRecords:read(late).shared});
 for(const mode of ['online','offline']){
  const context=timelineContextWindow(snapshot,'你朋友圈里提到的蓝鲸馆',{mode,openingAfter:Date.parse(ended)-1000}).text;
  assert.match(context,/此前对方朋友圈.*角色是否已读未知.*蓝鲸馆/s);
  assert.doesNotMatch(context,/若原话题已结束/);
 }
});
