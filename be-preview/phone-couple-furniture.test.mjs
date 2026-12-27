import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mealJournalMarkup} from './phone-couple-meals.mjs';
import {surfaceMatrix} from './phone-couple-furniture-projection.mjs';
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
 assert.match(world,/r\.feature\.visible=true/);assert.match(world,/surfaceMatrix\(points/);assert.match(entry,/world\?\.back\(\)/);assert.doesNotMatch(css,/\.beTableRim|\.bePhotoWallBoard/);assert.match(ui,/wallDate/);assert.match(ui,/wallTime/);assert.match(ui,/wallNote/);
});

test('album has physical pages and hinge; dining never hides its original shell',()=>{
 const model=read('./phone-couple-album-model.mjs'),world=read('./phone-couple-memory-world.mjs'),ui=read('./phone-couple-furniture-ui.mjs');
 assert.match(model,/new T\.BoxGeometry/);assert.match(model,/hinge\.rotation\.y/);
 assert.match(world,/r\.opaque\.visible=true/);assert.match(world,/r\.glass\.visible=true/);assert.match(world,/album\.turn\(turn\.direction,q\)/);assert.match(ui,/be-album-turn/);
});
