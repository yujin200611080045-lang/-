import test from 'node:test';
import assert from 'node:assert/strict';
import {change,context,records,memories} from './phone-room-life.mjs';
import {applyAction,parseDecision} from './phone-couple-space.mjs';
import {memoryActions} from './phone-couple-memory-models.mjs';
const s={status:'active'},at={day:'2026-12-28',time:'2026-12-28T06:00:00Z',id:'a'};
const write=(room,more={})=>({type:'room-note',room,content:'一起去看海',...more});
test('one games entrance and no placeholder actions in the six rooms',()=>{
 assert.deepEqual(memoryActions.map(a=>a.length),[6,6,5,4,4,2]);
 assert.equal(new Set(memoryActions.flat().map(x=>x[1]).filter(Boolean)).size,27);
});
test('scheduled mail is excluded from shared context and reply until due',()=>{
 const a=change(s,write('letters',{date:'2027-01-01'}),at);
 assert.deepEqual(context(a,at.day),{});
 const reply=parseDecision(JSON.stringify({action:write('letters',{ref:'a',content:'好'})})).action;
 assert.equal(applyAction(a,reply,{...at,id:'b'}),null);
 const r=applyAction(a,reply,{...at,id:'b',day:'2027-01-01'});
 assert.equal(r.space.activities[0].kind,'room-letters');
 assert.equal(records(r.space,'letters')[1].actor,'assistant');
 assert.equal(applyAction(s,write('letters',{date:'2027-01-01'}),at).eventId,null);
 assert.equal(change({...s,status:'closed'},write('plans'),at),null);
});
test('plans, one-time draw and completion are pair scoped',()=>{
 for(const room of ['plans','capsules']){
  let a=change(s,write(room),at);
  if(room==='capsules'){
   assert.deepEqual(context(a,at.day),{});
   a=change(a,{type:'draw'},at);assert.equal(change(a,{type:'draw'},at),null);
  }
  assert.equal(change(a,{type:'toggle',id:'a'},at).roomLife[0].done,at.time);
  assert.equal(s.roomLife,undefined);
 }
});
test('book notes link an opted-in title and share a passage only on request',()=>{
 const a=change(s,{type:'link',room:'books',ref:'local',title:'书'},at);
 const b=change(a,write('books',{ref:'a'}),{...at,id:'b'});
 assert.equal(context(b,at.day).books[1].excerpt,undefined);
 assert.equal(change(b,write('books',{ref:'other'}),{...at,id:'c'}),null);
 assert.equal(change(b,{type:'remove',id:'a'},at).roomLife.length,0);
});
test('pet accessories debit only once, and trips settle once after returning',()=>{
 const p={id:'p',coins:10,log:[],feeds:{user:{count:6},assistant:{count:6}}},a={...s,pets:[p]};
 const wear={type:'wear',index:0,ref:'p'};
 const b=change(change(a,wear,at),wear,at);
 assert.equal(b.pets[0].coins,5);assert.equal(p.coins,10);
 const trip=change(b,{type:'go',ref:'p',job:'scout'},at),claim={type:'claim',ref:'p'};
 assert.equal(change(trip,claim,at),null);
 const later={...at,time:'2026-12-28T08:00:00Z'},c=change(trip,claim,later);
 assert.equal(c.pets[0].coins,13);assert.equal(change(c,claim,later),null);
});
test('quiz answers come from actual historical dates, never future plans',()=>{
 const a=change(s,write('travel',{title:'海边',date:at.day}),at);
 assert.equal(memories(a,at.day).length,1);
 assert.equal(memories(change(s,write('plans',{date:at.day}),at),at.day).length,0);
 assert.match(change(a,{type:'quiz',title:'海边',answer:at.day},{...at,id:'b'}).roomLife[1].content,/答对/);
});
