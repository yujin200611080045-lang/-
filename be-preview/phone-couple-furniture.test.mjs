import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mealJournalMarkup} from './phone-couple-meals.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('table filters selected meal while preserving both actor columns and old records',()=>{
 const day='2026-12-27',book={records:{[day+'|assistant|breakfast']:{caption:'ROLE_BREAKFAST',time:day+'T08:00:00Z'},[day+'|user|breakfast']:{caption:'USER_BREAKFAST',time:day+'T08:30:00Z'},[day+'|assistant|dinner']:{caption:'ROLE_DINNER',time:day+'T18:00:00Z'},[day+'|user|other']:{caption:'OLD_OTHER',time:day+'T12:00:00Z'}}};
 const markup=mealJournalMarkup({book,day,today:day,roleName:'角色',maskName:'用户',mealFilter:'breakfast'});
 assert.match(markup,/ROLE_BREAKFAST/);assert.match(markup,/USER_BREAKFAST/);assert.doesNotMatch(markup,/ROLE_DINNER|OLD_OTHER/);assert.match(markup,/data-actor="assistant"/);assert.match(markup,/data-actor="user"/);
 assert.match(mealJournalMarkup({book,day,today:day,mealFilter:'other'}),/OLD_OTHER/);
});
test('photo wall reads existing posts and furniture routes retain scene approach',()=>{
 const core=read('./phone-core-legacy.js'),world=read('./phone-couple-memory-world.mjs'),meals=read('./phone-couple-meals.mjs');
 assert.match(core,/bePhotoWallBoard/);assert.match(core,/api\.posts\(s\)/);assert.match(world,/approach\(route\)/);assert.match(meals,/moveDay\(dx<0\?1:-1\)/);assert.match(meals,/moveMeal\(dy<0\?1:-1\)/);
});
