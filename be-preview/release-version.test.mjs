import {readPhoneSource} from './phone-core-source-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('published HTML title, settings, diagnostics and release manifest agree',()=>{
 const html=readPhoneSource();
 const manifest=JSON.parse(readFileSync(new URL('./lab-version.json',import.meta.url),'utf8'));
 const release=html.match(/<title>[^<]*V(\d+\.\d+\.\d+\.\d+)<\/title>/i)?.[1];
 assert.ok(release,'missing versioned title');
 assert.equal(String(Number(release.replace(/\./g,''))),manifest.version);
 for(const label of ['当前版本 V','导航栏位置检测 · V']){
  const found=html.match(new RegExp(label+'(\\d+\\.\\d+\\.\\d+\\.\\d+)'));
  assert.ok(found,label);
  assert.equal(found[1],release,label);
 }
});
