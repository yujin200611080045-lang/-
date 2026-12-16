import assert from 'node:assert/strict';
import {lifeSocialContext,lifeContext} from './cognitive-life.mjs';
const time=i=>new Date(Date.UTC(2026,0,1+i)).toISOString();
const people=Array.from({length:20},(_,i)=>({id:'p'+i,name:i===0?'林老师':'朋友'+i,context:i===0?'钢琴合奏课':'普通同学',firstMetAt:time(i),lastMetAt:time(i)}));
const encounters=people.map((p,i)=>({id:'e'+i,personId:p.id,time:time(i),text:i===0?'讨论巴赫赋格的指法':'闲聊午饭',impression:'普通认识'}));
const social={people,encounters},when=time(21),before=JSON.stringify(social);
assert.equal(lifeSocialContext(social,when).people.length,12);
assert.equal(lifeSocialContext(social,when).people.some(p=>p.id==='p0'),false);
for(const options of [{query:'想问林老师'},{query:'巴赫赋格'},{activity:'钢琴合奏课'}]){
 const r=lifeSocialContext(social,when,options);
 assert.ok(r.people.some(p=>p.id==='p0'));
 assert.ok(r.encounters.some(e=>e.id==='e0'));
 assert.ok(r.people.length<=12&&r.encounters.length<=6);
}
assert.equal(lifeSocialContext(social,when,{full:true}).people.length,20);
assert.equal(lifeSocialContext(social,time(0),{query:'朋友19'}).people.length,1);
assert.equal(JSON.stringify(social),before);
assert.ok(lifeContext({activity:null,plans:[{status:'planned',updatedAt:time(0),text:'钢琴合奏课'}],events:[],body:null,social},when).social.people.some(p=>p.id==='p0'));
