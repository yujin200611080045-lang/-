import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
test('hub and offstage share boot module URLs for cognition and offline',()=>{
 const boot=read('phone-boot.mjs');
 for(const [parent,child] of [['cognitive-hub','cognitive-core'],['phone-offstage','phone-offline']]){
  const spec=source=>source.match(new RegExp("from ['\"](\\./"+child+"\\.mjs[^'\"]*)['\"]"))?.[1];
  assert.ok(spec(boot),child);
  assert.equal(spec(read(parent+'.mjs')),spec(boot));
 }
});
test('optional UI entry points stay outside static boot imports',()=>{
 const boot=read('phone-boot.mjs');
 for(const page of ['phone-games-page','phone-video-settings','phone-image-settings','phone-couple-pet-ui','cognitive-hub']){
  assert.ok(boot.includes("import('./"+page+".mjs?"),page);
  assert.ok(!boot.includes("from './"+page+".mjs"),page);
 }
});
