import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('./'+name,import.meta.url),'utf8');
test('classic core and version script are external and loaded in order',()=>{
 const html=read('lab.html'),boot=read('phone-boot.mjs'),core=read('phone-core-legacy.js');
 assert.doesNotMatch(html,/<script[^>]+id="beCoreScript"/);
 const versionSuffix=html.match(/<title>[^<]*V\d+\.\d+\.\d+\.(\d+)<\/title>/)?.[1];
 assert.ok(versionSuffix,'missing release title');
 assert.ok(html.includes('phone-entry.mjs?v='+versionSuffix));
 assert.ok(read('phone-entry.mjs').includes('phone-boot.mjs?v='+versionSuffix));
 const begin=boot.indexOf("pageTrace.mark('core-init-begin')"),ready=boot.indexOf("pageTrace.mark('core-init-ready')"),load=boot.indexOf("new URL('./phone-core-legacy.js?v="+versionSuffix+"'"),version=boot.indexOf("new URL('./phone-version-check.js?v=1'");
 assert.ok(begin>=0&&begin<load&&load<version&&version<ready);
 assert.match(boot.slice(begin,ready),/delete window\.__beLoadedRaw/);
 assert.match(boot.slice(begin,ready),/node\.onerror=/);
 assert.match(core,/JSON\.parse\(window\.__beLoadedRaw\)/);
});
