import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {outdoorCatalog} from './outdoor-catalog.mjs';
import {outdoorBuildEntries,outdoorBuildCategories} from './build-outdoor-catalog.mjs';
test('all existing outdoor models are listed in build and real previews are available',()=>{
 const all=new Map(outdoorBuildEntries());
 assert.equal(all.size,Object.keys(outdoorCatalog).length);
 for(const [group,ids] of Object.entries({lighting:['park-lantern','post-lantern','yard-light'],leisure:['garden-swing','garden-slide','garden-seesaw','picnic-blanket','picnic-basket'],garden:['park-bench','park-fountain','monstera']})){
  assert.ok(outdoorBuildCategories[group]);
  const groupEntries=new Map(outdoorBuildEntries(group));
  for(const id of ids){
   const entry=groupEntries.get(id);assert.ok(entry,id);
   assert.ok(existsSync(new URL('./assets/furniture/'+entry.asset+'.glb',import.meta.url)),id);
   assert.ok(existsSync(new URL('./assets/furniture/'+entry.asset+'.webp',import.meta.url)),id);
  }
 }
});
test('outdoor catalog selection forwards item ID into actual placement',()=>{
 const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
 const board=read('./build-app.mjs'),app=read('./app.mjs'),outdoor=read('./outdoor-ui.mjs');
 assert.match(board,/data-build-tab="outdoor">户外设施/);
 assert.match(board,/button\('','outdoor-kind',id\)/);
 assert.match(board,/openOutdoor\(entry.category,kind\)/);
 assert.match(app,/openOutdoor:\(category,kind\)=>outdoor.open\(category,kind\)/);
 assert.match(outdoor,/open\(category,kind\)\{show\(category\);if\(kind&&outdoorCatalog\[kind\]\?\.category===category\)edit\(kind\)\}/);
});
