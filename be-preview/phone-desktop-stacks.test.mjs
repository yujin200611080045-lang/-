import {readPhoneSource} from './phone-core-source-fixture.mjs';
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
test('production drag attaches immediately, maintains explicit z-order, group movement and the original save path',()=>{
 const module=readFileSync(new URL('./phone-desktop.mjs',import.meta.url),'utf8'),html=readPhoneSource();
 assert.match(module,/const ready=!!candidate;/);assert.doesNotMatch(module,/now-a\.stackAt>=480/);assert.match(module,/gridStackCandidate\(a\.original/);assert.match(module,/gridStackMove\(a\.original/);
 assert.match(module,/stackDepth\(layout,p\.id\)/);assert.match(module,/a\.group=stackSubtree/);
 assert.match(html,/data-be-stack-target=ready/);assert.match(html,/dock,todoSide,grid\}/);assert.match(html,/q\.stackOn===id\?\{stackOn:nextId\}/);
});
test('production free drag gives a shared-size axis real travel instead of locking it at zero',()=>{
 const same='photo-s-b',original=[p(square,0,1,1),p(same,1,0,0)];
 const topLeft=api.gridStackCandidate(original,same,0,1,1,1.1,1.1,{free:true});
 const bottomRight=api.gridStackCandidate(original,same,0,2.5,2.5,2.8,2.8,{free:true});
 assert.equal(topLeft.parent,square);assert.equal(find(topLeft.layout,same).stackScale,undefined);assert.equal(find(topLeft.layout,same).stackFree,true);
 assert.ok(find(bottomRight.layout,same).stackRow>find(topLeft.layout,same).stackRow);
 assert.ok(find(bottomRight.layout,same).stackCol>find(topLeft.layout,same).stackCol);
 const room=api.stackRange(same,square,1);
 assert.ok(room.minRow<0&&room.minCol<0&&room.maxRow>0&&room.maxCol>0);
 const after=api.gridStackCandidate(bottomRight.layout,same,0,1.1,1.1,1.3,1.3,{free:true});
 assert.equal(after.parent,square);assert.ok(find(after.layout,same).stackCol<find(bottomRight.layout,same).stackCol);
});
test('fractional free placement and scaling keep actual pixel bounds inside host, including nested layers and different screen gaps',()=>{
 let layout=[p(base,0,0,0),p(wide,1,0,0),p(square,2,0,0)];
 layout=api.gridStackAttach(layout,wide,base,2,1,.61);
 layout=api.gridStackAttach(layout,square,wide,4,4,.52);
 assert.ok(Math.abs(api.stackVisualScale(layout,square)-.61*.52)<1e-10);
 for(const [cs,rs,gap] of [[91,83,10],[50,37,10],[120,120,8]]){
  const host=api.stackPixelRect(layout,base,cs,rs,gap),mid=api.stackPixelRect(layout,wide,cs,rs,gap),child=api.stackPixelRect(layout,square,cs,rs,gap);
  for(const [a,b] of [[host,mid],[mid,child]]){
   assert.ok(b.x>=a.x-1e-8&&b.y>=a.y-1e-8);
   assert.ok(b.x+b.w<=a.x+a.w+1e-8&&b.y+b.h<=a.y+a.h+1e-8);
  }
 }
 const moved=api.gridStackMove(layout,base,1,1,0,6);
 assert.equal(find(moved,square).stackScale,.52);
 const detached=api.gridStackMove(moved,wide,2,0,0,6);
 assert.equal(find(detached,wide).stackScale,undefined);
 assert.equal(find(detached,square).stackScale,.52);
});
test('existing layer prefers its own host over a sibling and free scale survives save, restore, and resize',()=>{
 const sibling='photo-s-b';let layout=[p(wide,0,0,0),p(square,1,0,0),p(sibling,2,0,0)];
 layout=api.gridStackAttach(layout,square,wide,.2,.3,.65);
 layout=api.gridStackAttach(layout,sibling,wide,.2,.3,.85);
 const candidate=api.gridStackCandidate(layout,square,0,.4,.6,.8,1,{free:true});
 assert.equal(candidate.parent,wide);assert.equal(find(candidate.layout,square).stackScale,.65);
 const state=api.normalizeDesktop({pages:[[wide,square,sibling]],photos:{[wide]:{},[square]:{},[sibling]:{}},grid:candidate.layout});
 const preset=api.editDesktopPreset(undefined,'create',{id:'a',name:'自由叠放',desktop:state,wallpaper:''});
 const restored=api.restoreDesktopPreset(preset,'a',{}).desktop;
 assert.deepEqual(restored.grid,state.grid);assert.equal(find(restored.grid,square).stackScale,.65);
 const bad=api.normalizeStackGrid([{...p(wide,0,0,0)},{...p(square,0,0,0),stackOn:wide,stackRow:999,stackCol:999,stackScale:0}]);
 assert.equal(find(bad,square).stackScale,.35);
 const detached=api.normalizeStackGrid(bad,new Set([square]));assert.equal(detached[0].stackScale,undefined);
});
test('scaled and rotated tile uses its actual unrotated visual rectangle for finger tracking',()=>{
 const t={dataset:{beStackScale:'0.5'},offsetWidth:200,offsetHeight:100,getBoundingClientRect:()=>({left:75,top:0,width:50,height:100})};
 assert.deepEqual(api.widgetGridRect(t),{left:50,top:25,width:100,height:50});
 const code=readFileSync(new URL('./phone-desktop.mjs',import.meta.url),'utf8');
 assert.match(code,/\{free:true\}/);assert.match(code,/叠放横向位置/);assert.match(code,/叠放纵向位置/);assert.match(code,/叠放大小/);
 assert.match(code,/await onRotate\(id,value,layout\)/);
 assert.match(code,/Math.min\(4-p.cols,Math.floor\(p.col/);
});
test('free placement admits negative offsets and overhangs every edge at original size',()=>{
 const host='photo-s-host',child='photo-s-child',layout=[p(host,0,2,1),p(child,1,0,0)];
 const corners=[[1.45,.45],[1.45,1.55],[2.55,.45],[2.55,1.55]];
 for(const [row,col] of corners){
  const next=api.gridStackAttach(layout,child,host,row,col,1,{free:true});
  const item=find(next,child);assert.equal(item.stackFree,true);assert.equal(item.stackScale,undefined);
  assert.ok(Math.abs(item.row-row)<.001&&Math.abs(item.col-col)<.001);
  const a=api.stackPixelRect(next,host,85,85,10),b=api.stackPixelRect(next,child,85,85,10);
  assert.ok(Math.abs(b.x-col*85)<.1&&Math.abs(b.y-row*85)<.1);
  assert.equal(b.w,a.w);assert.equal(b.h,a.h);
  assert.ok(b.x<a.x||b.x+b.w>a.x+a.w);
  assert.ok(b.y<a.y||b.y+b.h>a.y+a.h);
  assert.deepEqual(api.normalizeStackGrid(next),next);
 }
});
test('release coordinates are preserved without snapping; overhanging grab stays attached to current host',()=>{
 const host='photo-s-host',child='photo-s-child';
 let layout=[p(host,0,2,1),p(child,1,0,0)];
 const drop=api.gridStackCandidate(layout,child,0,1.61,.72,2.51,1.62,{free:true});
 let item=find(drop.layout,child);assert.equal(item.stackFree,true);assert.equal(item.stackScale,undefined);
 assert.ok(Math.abs(item.row-1.61)<.001&&Math.abs(item.col-.72)<.001);
 layout=drop.layout;
 // Finger lies outside the host on the overhanging section, but the child
 // center is inside the allowed range, so this moves the same existing layer.
 const next=api.gridStackCandidate(layout,child,0,1.37,.46,1.41,.5,{free:true});
 assert.equal(next.parent,host);item=find(next.layout,child);
 assert.ok(Math.abs(item.row-1.37)<.001&&Math.abs(item.col-.46)<.001);
 const detached=api.gridStackCandidate(next.layout,child,0,5,0,5.1,.1,{free:true});
 assert.equal(detached,null);
});
test('overhanging offsets persist in presets and are bounded only at the anchor region',()=>{
 const host='photo-s-host',child='photo-s-child',raw=[p(host,0,2,1),p(child,1,0,0)];
 const grid=api.gridStackAttach(raw,child,host,1.35,.55,1,{free:true});
 const state=api.normalizeDesktop({pages:[[host,child]],photos:{[host]:{},[child]:{}},grid});
 const preset=api.editDesktopPreset(undefined,'create',{id:'free',name:'自由',desktop:state,wallpaper:''});
 const restored=api.restoreDesktopPreset(preset,'free',{}).desktop;
 assert.deepEqual(restored.grid,state.grid);assert.equal(find(restored.grid,child).stackFree,true);
 const limit=api.gridStackAttach(raw,child,host,-999,999,1,{free:true});
 const range=api.stackRange(child,host,1);assert.equal(find(limit,child).stackRow,range.minRow);assert.equal(find(limit,child).stackCol,range.maxCol);
 const moved=api.gridStackMove(restored.grid,host,1,1,0,6);
 assert.ok(Math.abs(find(moved,child).stackRow+.65)<1e-8);
 assert.ok(Math.abs(find(moved,child).stackCol+.45)<1e-8);
 const detached=api.gridStackMove(moved,child,2,0,0,6);assert.equal(find(detached,child).stackFree,undefined);
});
