import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRelationshipGrowth,mountRelationshipGrowth} from './relationship-growth.mjs';
test('growth preserves record time, categories, original evidence and unknown dates; duplicate rows collapse',()=>{
 const rows=[{time:'2026-12-17T01:00:00Z',text:'约定见面',meta:'关系确认',details:['原话：好']},{time:'2026-12-16T01:00:00Z',text:'一起散步',meta:'经历记忆'},{text:'没有日期',meta:'其他'},{time:'2026-12-17T01:00:00Z',text:'约定见面',meta:'关系确认',details:['原话：好']}];
 const graph=buildRelationshipGrowth(rows);
 assert.equal(graph.length,3);assert.deepEqual(graph.map(x=>x.lane),['other','memory','turn']);
 assert.equal(graph[2].time,'2026-12-17T01:00:00.000Z');assert.equal(graph[0].time,null);assert.deepEqual(graph[2].details,['原话：好']);
 assert.deepEqual(buildRelationshipGrowth([...rows].reverse()).map(x=>x.id),graph.map(x=>x.id));
 assert.deepEqual(buildRelationshipGrowth([]),[]);
});
test('growth graph exposes evidence by clicking a node and supports an empty state',()=>{
 const original=global.document;
 class Element {constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.textContent=''}append(...c){this.children.push(...c)}replaceChildren(...c){this.children=c}setAttribute(k,v){this.attrs[k]=String(v)}}
 const flatten=e=>[e,...e.children.flatMap(flatten)];const content=e=>flatten(e).map(x=>x.textContent).join(' ');
 global.document={createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t)};
 try{
  const empty=mountRelationshipGrowth([]);assert.match(content(empty),/尚无可展示/);
  const root=mountRelationshipGrowth([{time:'2026-12-17T01:00:00Z',text:'约定见面',meta:'关系确认',details:['原话：好']}]);
  const target=flatten(root).find(e=>e.tag==='g'&&e.attrs.role==='button');assert.ok(target);target.onclick();
  assert.match(content(root),/约定见面/);assert.match(content(root),/原话：好/);
 }finally{global.document=original}
});
