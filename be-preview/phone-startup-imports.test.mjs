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
