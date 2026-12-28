import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mealJournalMarkup,diningPlaceSettings,diningNotesMarkup} from './phone-couple-meals.mjs';
import {surfaceMatrix} from './phone-couple-furniture-projection.mjs';
import {normalizeAlbumLayout,pageCount,pageItems,hitItem} from './phone-couple-album-layout.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('table filters selected meal while preserving both actor columns and old records',()=>{
 const day='2026-12-27',book={records:{[day+'|assistant|breakfast']:{caption:'ROLE_BREAKFAST',time:day+'T08:00:00Z'},[day+'|user|breakfast']:{caption:'USER_BREAKFAST',time:day+'T08:30:00Z'},[day+'|assistant|dinner']:{caption:'ROLE_DINNER',time:day+'T18:00:00Z'},[day+'|user|other']:{caption:'OLD_OTHER',time:day+'T12:00:00Z'}}};
 const markup=mealJournalMarkup({book,day,today:day,roleName:'角色',maskName:'用户',mealFilter:'breakfast'});
 assert.match(markup,/ROLE_BREAKFAST/);assert.match(markup,/USER_BREAKFAST/);assert.doesNotMatch(markup,/ROLE_DINNER|OLD_OTHER/);assert.match(markup,/data-actor="assistant"/);assert.match(markup,/data-actor="user"/);
 assert.match(mealJournalMarkup({book,day,today:day,mealFilter:'other'}),/OLD_OTHER/);
});
test('photo wall reads existing posts and furniture routes retain scene approach',()=>{
 const core=read('./phone-core-legacy.js'),world=read('./phone-couple-memory-world.mjs'),meals=read('./phone-couple-meals.mjs');
 assert.match(core,/mountPhotoAlbum/);assert.doesNotMatch(core,/bePhotoWallBoard/);assert.match(core,/api\.posts\(s\)/);assert.match(world,/approach\(route\)/);assert.match(meals,/moveDay\(dx<0\?1:-1\)/);assert.match(meals,/moveMeal\(dy<0\?1:-1\)/);
});

test('projected wall/table surface matches all four vertices including perspective',()=>{
 const points=[[16,18],[311,55],[283,244],[35,220]],w=320,h=184,raw=surfaceMatrix(points,w,h);
 assert.ok(raw?.startsWith('matrix3d('));const m=raw.slice(9,-1).split(',').map(Number);
 for(const [[x,y],[u,v]] of [[ [0,0],points[0] ],[[w,0],points[1]],[[w,h],points[2]],[[0,h],points[3]]]){
  const q=m[3]*x+m[7]*y+m[15];assert.ok(Math.abs((m[0]*x+m[4]*y+m[12])/q-u)<1e-6);assert.ok(Math.abs((m[1]*x+m[5]*y+m[13])/q-v)<1e-6);
 }
});
test('real furniture stage keeps original renderer and no CSS substitute surfaces',()=>{
 const world=read('./phone-couple-memory-world.mjs'),entry=read('./phone-couple-memory-entry.mjs'),css=read('./phone-couple-room.css')+read('./phone-couple-meals.css'),ui=read('./phone-couple-furniture-ui.mjs');
 assert.match(world,/r\.feature\.visible=true/);assert.doesNotMatch(world,/createDiningSettings/);assert.match(world,/if\(route==='meals'\)\{onNavigate\(route\);return\}/);assert.match(entry,/world\?\.back\(\)/);assert.doesNotMatch(css,/\.beTableRim|\.bePhotoWallBoard/);const layout=read('./phone-couple-album-layout.mjs');assert.match(layout,/wallDate/);assert.match(layout,/wallTime/);assert.match(layout,/wallNote/);assert.match(world,/album\.setSpread/);
});

test('album has physical pages and hinge; dining never hides its original shell',()=>{
 const model=read('./phone-couple-album-model.mjs'),world=read('./phone-couple-memory-world.mjs'),ui=read('./phone-couple-furniture-ui.mjs');
 assert.match(model,/new T\.ExtrudeGeometry/);assert.match(model,/new T\.TorusGeometry/);assert.match(model,/hinge\.rotation\.y/);assert.match(model,/new T\.CanvasTexture/);
 assert.match(world,/r\.opaque\.visible=true/);assert.match(world,/r\.glass\.visible=true/);assert.match(world,/album\.turn\(turn\.direction,q\)/);assert.match(ui,/be-album-turn/);
});

test('scrapbook migrates old posts by reference and supports several objects per page',()=>{
 const rows=Array.from({length:5},(_,i)=>({id:'p'+i,actor:i%2?'assistant':'user',caption:'记忆'+i}));
 const empty=normalizeAlbumLayout({});assert.equal(pageCount(empty,rows),8);
 const first=pageItems(empty,rows,'p0');assert.equal(first.items.length,2);assert.deepEqual(first.known,['p0','p1']);
 const sticker={id:'sticker',kind:'sticker',shape:'heart',x:100,y:100,angle:25,scale:1,color:'#b98c99'};
 const saved=normalizeAlbumLayout({pages:{p0:{items:[...first.items,sticker],known:first.known},front:{items:[sticker]}}});
 assert.equal(pageItems(saved,rows,'p0').items.length,3);assert.equal(pageItems(saved,rows,'front').items.length,1);assert.equal(hitItem([sticker],100,100).id,'sticker');
 const moved=normalizeAlbumLayout({pages:{p0:{items:[first.items[0]],known:first.known}}});
 assert.deepEqual(pageItems(moved,rows.slice(1),'p0').items.map(x=>x.postId),['p2']);
 assert.ok(!pageItems(moved,rows.slice(1),'p1').items.some(x=>x.postId==='p1'));
 assert.equal(pageCount(normalizeAlbumLayout({pages:{p6:{items:[],known:[]}}}),rows),8);
 assert.equal(normalizeAlbumLayout({pages:{p0:{items:[{id:'x',kind:'photo',src:'javascript:bad'}]}}}).pages.p0.items.length,0);
});
test('album has full-axis rotation, independent page-edge gestures and scoped persistence',()=>{
 const world=read('./phone-couple-memory-world.mjs'),entry=read('./phone-couple-memory-entry.mjs'),core=read('./phone-core-legacy.js');
 assert.match(world,/albumRotation\.premultiply\(qX\)\.premultiply\(qY\)/);
 assert.match(world,/album\.setClosed\(foldValue\)/);assert.match(entry,/world\.albumEdgeAt/);assert.match(entry,/!gesture\.edge/);assert.match(core,/albumLayout:\{\.\.\.layout,pages:/);
});

test('dining preserves fixed left and right seats including empty plates and multiple shares',()=>{
 const d='2026-12-27',user=[d+'|user|breakfast|1',{caption:'用户留言'}],role=[d+'|assistant|breakfast|2',{caption:'角色留言'}],extra=[d+'|user|breakfast|3',{caption:'另一份'}];
 const empty=diningPlaceSettings([],0);assert.deepEqual(empty.map(x=>x.actor),['assistant','user']);assert.ok(empty.every(x=>!x.record));
 const single=diningPlaceSettings([user]);assert.equal(single[0].record,null);assert.equal(single[1].record,user[1]);
 const both=diningPlaceSettings([user,role,extra]);assert.equal(both[0].record,role[1]);assert.equal(both[1].record,user[1]);assert.equal(diningPlaceSettings([user,role,extra],1)[1].record,extra[1]);
 assert.match(diningNotesMarkup(both),/角色留言/);assert.match(diningNotesMarkup(both),/用户留言/);assert.doesNotMatch(diningNotesMarkup(both),/beMealPhoto|beMealComic/);
 const model=read('./phone-couple-dining-model.mjs');assert.match(model,/new T\.CylinderGeometry/);assert.match(model,/new T\.CanvasTexture/);assert.match(model,/record\.contour/);
});

test('meal scrapbook uses the standalone page and offers original photos',()=>{
 const core=read('./phone-core-legacy.js'),world=read('./phone-couple-memory-world.mjs'),css=read('./phone-couple-meals.css'),meals=read('./phone-couple-meals.mjs');
 assert.match(core,/initialRoom=coupleSection==='love-notes'\?2:1/);assert.match(core,/beCouplePage\(\{initialRoom\}\)/);assert.match(core,/tableMode:coupleSection==='meals'/);
 assert.doesNotMatch(world,/import \{createDiningSettings\}/);
 assert.match(css,/data-couple-section="meals"\]\{background:#fff!important/);
 assert.match(meals,/data-original-meal/);assert.match(meals,/name="cutout"/);
});
