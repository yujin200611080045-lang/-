import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
test('engineering audit inventories main entry, dependency edges and globals',()=>{
 const out=JSON.parse(execFileSync(process.execPath,[new URL('./engineering-audit.mjs',import.meta.url).pathname],{encoding:'utf8',maxBuffer:32*1024*1024}));
 assert.equal(out.schema,1);
 const main=out.modules.find(x=>x.path==='be-preview/lab.html');
 const boot=out.modules.find(x=>x.path==='be-preview/phone-boot.mjs');
 const core=out.modules.find(x=>x.path==='be-preview/phone-core-legacy.js');
 assert.ok(main&&boot&&core);
 assert.ok(main.relativeDependencies.includes('be-preview/phone-boot.mjs'));
 assert.ok(boot.relativeDependencies.includes('be-preview/phone-role-messages.mjs'));
 assert.ok(boot.relativeDependencies.includes(core.path));
 assert.ok(boot.relativeDependencies.includes('be-preview/phone-version-check.js'));
 assert.ok(core.globalInterfaces.includes('__beRoleMessages'));
 assert.ok(out.globalInterfaces.__beRoleMessages.includes(core.path));
 assert.equal(out.files,out.modules.length);
 assert.equal(out.bytes,out.modules.reduce((n,m)=>n+m.bytes,0));
});
