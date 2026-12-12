import test from 'node:test';
import assert from 'node:assert/strict';
import {createHistoryIndex} from './phone-history-index.mjs';
const row=(cid,mid,id,extra={})=>({cid,mid,id,role:'user',time:'2026-12-12T00:00:00Z',content:id,...extra});
function expected(h,c,m){const all=h.filter(x=>x.cid===c&&x.mid===m),model=all.filter(x=>!x.chatHidden&&!x.callEvent&&!/^\[语音通话 · /.test(x.content||'')),visible=all.filter(x=>!x.chatHidden&&(x.role!=='assistant'||x.action!=='silent'));return {all,model,visible,latest:visible.reduce((best,x)=>!best||String(x.time||'')>=String(best.time||'')?x:best,null),pending:model.at(-1)?.role==='user'}}
function check(idx,h,c,m){const exp=expected(h,c,m);assert.deepEqual(idx.all(h,c,m),exp.all);assert.deepEqual(idx.model(h,c,m),exp.model);assert.deepEqual(idx.visible(h,c,m),exp.visible);assert.equal(idx.latestVisible(h,c,m),exp.latest);assert.equal(idx.hasUnanswered(h,c,m),exp.pending)}
test('matches existing filters for all roles/masks, silent, hidden, call and timestamp ties',()=>{
 const idx=createHistoryIndex(),h=[row('c','m','a'),row('c','x','other mask'),row('x','m','other role'),row('c','m','b',{role:'assistant',action:'silent'}),row('c','m','c',{role:'assistant',callEvent:{}}),row('c','m','d',{chatHidden:true}),row('c','m','e',{content:'[语音通话 · test]'}),row('c','m','f',{time:'2025-01-01'})];
 for(const [c,m] of [['c','m'],['c','x'],['x','m'],['unknown','m']])check(idx,h,c,m);
 assert.deepEqual(idx.masks(h,'c'),['m','x']);
 const copy=idx.all(h,'c','m');copy.length=0;check(idx,h,'c','m');
 // Fields can change without altering identity or length.
 h[3].action='speak';h[4].chatHidden=true;h[5].chatHidden=false;check(idx,h,'c','m');
});
test('append, truncate, splice rollback, array replacement and same-length edit',()=>{
 const idx=createHistoryIndex();let h=[row('c','m','a'),row('x','m','b')];check(idx,h,'c','m');
 h.push(row('c','m','c'));check(idx,h,'c','m');
 h.length=2;check(idx,h,'c','m');
 h.splice(0,1);h.push(row('c','m','d'));idx.invalidate();check(idx,h,'c','m');
 h=[row('c','m','e'),row('x','m','f')];check(idx,h,'c','m');
 h[0]=row('x','m','g');idx.invalidate();check(idx,h,'c','m');
});
test('after indexing, append reads only new source rows, not other conversations',()=>{
 const idx=createHistoryIndex(),h=Array.from({length:50000},(_,i)=>row('r'+(i%100),'m',String(i)));let reads=0;
 const p=new Proxy(h,{get(t,k,r){if(/^\d+$/.test(String(k)))reads++;return Reflect.get(t,k,r)}});
 idx.model(p,'r1','m');assert.equal(reads,50001);reads=0;
 for(let i=0;i<100;i++)idx.latestVisible(p,'r'+i,'m');
 assert.equal(reads,200); // one tail identity check on entry and exit per lookup
 h.push(row('r1','m','new'));reads=0;assert.equal(idx.model(p,'r1','m').at(-1).id,'new');assert.ok(reads<=3);
});
