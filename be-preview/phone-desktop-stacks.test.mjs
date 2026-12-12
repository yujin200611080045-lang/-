import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as api from './phone-desktop.mjs';
const base='terrarium-l-a',wide='photo-w-a',square='photo-s-a',tiny='photo-h-a',tall='photo-t-a';
function p(id,page,row,col){const [cols,rows]=api.desktopSpan(id);return {id,page,row,col,cols,rows}}
const find=(a,id)=>a.find(q=>q.id===id);
test('overlays fit the maximum grid footprint, and ordinary apps cannot layer',()=>{
 assert.ok(api.stackCompatible(square,wide));assert.ok(api.stackCompatible(square,tall));assert.ok(api.stackCompatible(wide,base));assert.ok(!api.stackCompatible(wide,tall));
 assert.ok(!api.stackCompatible('settings',wide));assert.ok(!api.stackCompatible(square,'settings'));assert.ok(api.stackCompatible(square,'peaceapple-a'));
});
test('overlay keeps its identity, original grid size and exact chosen position; base stays in place',()=>{
 const original=[p(wide,0,2,0),p(square,1,0,0),p('social',0,0,0)];
 const next=api.gridStackAttach(original,square,wide,2,1);
 assert.deepEqual(find(next,wide),original[0]);
 assert.deepEqual(find(next,square),{...p(square,0,2,1),stackOn:wide,stackRow:0,stackCol:1});
 assert.deepEqual(find(next,'social'),original[2]);assert.equal(api.stackDepth(next,square),1);
 assert.equal(original[1].page,1);
});
test('a layered component can itself carry a smaller overlay; moving base across pages moves the whole group',()=>{
 const original=[p(base,0,0,0),p(wide,1,0,0),p(square,2,0,0),p(tiny,3,0,0),p('social',4,4,0)];
 let next=api.gridStackAttach(original,wide,base,1,0);
 next=api.gridStackAttach(next,square,wide,1,2);
 next=api.gridStackAttach(next,tiny,square,2,2);
 assert.equal(api.stackDepth(next,tiny),3);
 assert.deepEqual([...api.stackSubtree(next,base)].sort(),[base,wide,square,tiny].sort());
 next=api.gridStackMove(next,base,4,1,0,6);
 assert.equal(find(next,base).page,4);assert.equal(find(next,wide).row,2);assert.equal(find(next,square).col,2);assert.equal(find(next,tiny).row,3);assert.equal(find(next,tiny).page,4);
 assert.ok(find(next,'social'));assert.ok(!api.gridStackAttach(next,base,tiny,0,0));
});
test('dragging child into an empty grid area detaches only that subtree, leaves the original base in place',()=>{
 const original=[p(base,0,0,0),p(wide,1,0,0),p(square,2,0,0)];
 let next=api.gridStackAttach(original,wide,base,0,0);next=api.gridStackAttach(next,square,wide,0,1);
 next=api.gridStackMove(next,wide,1,2,0,5);
 assert.equal(find(next,wide).stackOn,undefined);assert.equal(find(next,wide).page,1);
 assert.equal(find(next,square).stackOn,wide);assert.equal(find(next,square).page,1);assert.equal(find(next,square).row,2);
 assert.deepEqual(find(next,base),original[0]);
});
test('normal grid displacement carries layers of the displaced base, without treating them as extra grid obstacles',()=>{
 const original=[p(wide,0,0,0),p(square,1,0,0),p('social',1,0,2)];
 let next=api.gridStackAttach(original,square,wide,0,2);
 next=api.gridStackMove(next,'social',0,0,0,5);
 assert.equal(find(next,square).stackOn,wide);assert.equal(find(next,square).row,find(next,wide).row);assert.equal(find(next,square).col,find(next,wide).col+2);
 assert.ok(find(next,wide).row>0);
});
test('siblings may overlap or fill the host maximum footprint, while fractional placement stays bounded',()=>{
 const second='photo-s-b',third='photo-h-b';
 let rows=[p(wide,0,0,0),p(square,1,0,0),p(second,2,0,0),p(third,3,0,0)];
 rows=api.gridStackAttach(rows,square,wide,0,.375);
 rows=api.gridStackAttach(rows,second,wide,-.9,1.625);
 assert.equal(find(rows,square).stackCol,.375);assert.equal(find(rows,second).stackCol,1.625);
 rows=api.gridStackAttach(rows,third,wide,8,20);
 assert.equal(find(rows,third).stackRow,1);assert.equal(find(rows,third).stackCol,2);
 assert.deepEqual(api.normalizeStackGrid(rows),rows);
 const moved=api.gridStackMove(rows,wide,1,1,0,6);
 assert.equal(find(moved,square).col,.375);assert.equal(find(moved,second).page,1);
});
test('hover selects the smallest compatible exposed host, and outside the host it returns no overlay',()=>{
 let rows=[p(base,0,0,0),p(wide,1,0,0),p(square,2,0,0)];
 rows=api.gridStackAttach(rows,wide,base,0,0);
 const hit=api.gridStackCandidate(rows,square,0,0,1,.5,1.5);
 assert.equal(hit.parent,wide);assert.equal(find(hit.layout,square).stackOn,wide);
 assert.equal(api.gridStackCandidate(rows,square,0,4,0,4.5,1),null);
});
test('normalization and complete desktop presets preserve stack links; deleting or shrinking parent detaches safely',()=>{
 const source=[p(wide,0,0,0),p(square,1,0,0)];
 const grid=api.gridStackAttach(source,square,wide,0,1);
 const state=api.normalizeDesktop({pages:[[wide,square]],photos:{[wide]:{},[square]:{}},grid});
 assert.equal(find(state.grid,square).stackOn,wide);
 const preset=api.editDesktopPreset(undefined,'create',{id:'stack',name:'叠放',desktop:state,wallpaper:''});
 delete state.photos[wide];state.pages=state.pages.map(page=>page.filter(id=>id!==wide));state.grid=state.grid.filter(q=>q.id!==wide);
 const next=api.normalizeDesktop(state);
 assert.equal(find(next.grid,square).stackOn,undefined);assert.ok(next.pages.flat().includes(square));
 const restored=api.restoreDesktopPreset(preset,'stack',next).desktop;assert.equal(find(restored.grid,square).stackOn,wide);
 const smallGrid=grid.map(q=>q.id===wide?{...q,id:tiny}:q.stackOn===wide?{...q,stackOn:tiny}:q);
 assert.equal(find(api.normalizeStackGrid(smallGrid),square).stackOn,undefined);
});
test('invalid links, duplicates and equal-size cycles never cause a circular or missing layout',()=>{
 const other='photo-s-b',grid=[p(wide,0,0,0),{...p(square,0,0,0),stackOn:wide,stackRow:0,stackCol:0},{...p(other,0,0,0),stackOn:wide,stackRow:0,stackCol:0},p(square,1,0,0)];
 const normalized=api.normalizeStackGrid(grid);assert.equal(normalized.length,3);assert.equal(find(normalized,other).stackOn,wide);
 const roots=normalized.filter(q=>!q.stackOn).map((q,i)=>({...q,page:i,row:0,col:0}));
 const resolved=api.resolveStackLayout(roots,normalized);assert.equal(resolved.length,3);
 const cycle=api.normalizeStackGrid([{...p(square,0,0,0),stackOn:other},{...p(other,0,0,0),stackOn:square}]);
 assert.equal(cycle.filter(q=>q.stackOn).length,1);
 assert.equal(api.resolveStackLayout(cycle.filter(q=>!q.stackOn),cycle).length,2);
});
test('production drag has hold feedback, explicit z-order, group movement and the original save path',()=>{
 const module=readFileSync(new URL('./phone-desktop.mjs',import.meta.url),'utf8'),html=readFileSync(new URL('./lab.html',import.meta.url),'utf8');
 assert.match(module,/now-a\.stackAt>=480/);assert.match(module,/gridStackCandidate\(a\.original/);assert.match(module,/gridStackMove\(a\.original/);
 assert.match(module,/stackDepth\(layout,p\.id\)/);assert.match(module,/a\.group=stackSubtree/);
 assert.match(html,/data-be-stack-target=ready/);assert.match(html,/dock,todoSide,grid\}/);assert.match(html,/q\.stackOn===id\?\{stackOn:nextId\}/);
});
